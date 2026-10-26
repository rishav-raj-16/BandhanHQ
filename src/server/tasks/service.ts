import "server-only";
import { Types } from "mongoose";
import { z } from "zod";
import { connectDatabase } from "../db/connection";
import { resolveOrganizer, AuthError } from "../identity/service";
import { identityModels } from "../identity/models";
import { findActiveMembership } from "../wedding/repository";
import { weddingModels } from "../wedding/models";
import { eventModels } from "../events/models";
import { taskModels } from "./models";
import { calendarDate } from "@/shared/wedding";
import { taskCommand, taskQuery, taskToday, taskId, type TaskPage, type TaskView } from "@/shared/tasks";

export class TaskError extends Error { constructor(public code: string, public status: number, message: string) { super(message); } }
const unavailable = (): never => { throw new TaskError("RESOURCE_NOT_FOUND", 404, "Task unavailable."); };
async function actor(token: string | undefined) {
  const user = await resolveOrganizer(token); if (!user) throw new AuthError("SESSION_REQUIRED", 401, "Please sign in.");
  const member = await findActiveMembership(user.id); if (!member) throw new TaskError("ROLE_FORBIDDEN", 403, "An active wedding membership is required.");
  return { user, member };
}
export async function mutateTask(token: string | undefined, raw: unknown) {
  const { user, member } = await actor(token); const parsed = taskCommand.safeParse(raw);
  if (!parsed.success) throw new TaskError("VALIDATION_FAILED", 422, parsed.error.issues[0]?.message ?? "Check task details.");
  const command = parsed.data; const db = await connectDatabase(); const { Task, Activity } = taskModels(db); const { Wedding, Membership } = weddingModels(db); const { Event } = eventModels(db);
  const session = await db.startSession(); let resultId = ""; let replayed = false;
  try {
    await session.withTransaction(async () => {
      // Same guard as Manager removal and Event deletion: reference checks and access cannot race those writes.
      if (!await Wedding.findOneAndUpdate({ _id: member.scope.weddingId }, { $inc: { organizerInvitationRevision: 1 } }, { session })) unavailable();
      const current = await findActiveMembership(user.id, session);
      if (!current || current.scope.weddingId !== member.scope.weddingId) throw new TaskError("ROLE_FORBIDDEN", 403, "Your wedding access has changed.");
      const scope = { weddingId: member.scope.weddingId };
      if (command.action === "CREATE") {
        const previous = await Task.findOne({ ...scope, operationId: command.operationId }).session(session).lean();
        if (previous) { if (previous.deletedAt) unavailable(); resultId = String(previous._id); replayed = true; return; }
      }
      const previous = command.action === "CREATE" ? null : await Task.findOne({ ...scope, _id: command.id, deletedAt: null }).session(session).lean();
      if (command.action !== "CREATE" && !previous) unavailable();
      if (command.action !== "CREATE" && previous!.version !== command.version) throw new TaskError("CONFLICT", 409, "This task changed. Refresh before saving again.");
      const id = previous?._id ?? new Types.ObjectId(); resultId = String(id); const now = new Date();
      const audit = async (action: string, metadata: Record<string, unknown> = {}) => { await Activity.create([{ ...scope, actorType: "USER", actorUserId: user.id, action, entityType: "TASK", entityId: id, outcome: "SUCCESS", metadata, createdAt: now }], { session }); };
      if (command.action === "DELETE") {
        await Task.updateOne({ ...scope, _id: id, version: command.version }, { $set: { deletedAt: now, deletedByUserId: user.id }, $inc: { version: 1 } }, { session }); await audit("TASK_DELETED"); return;
      }
      const data = command.action === "STATUS" ? { status: command.status } : command.input;
      if ("assignedToUserId" in data && data.assignedToUserId && String(previous?.assignedToUserId) !== data.assignedToUserId && !await Membership.exists({ ...scope, userId: data.assignedToUserId, status: "ACTIVE" }).session(session)) throw new TaskError("VALIDATION_FAILED", 422, "Choose an active member of this wedding.");
      if ("eventId" in data && data.eventId && String(previous?.eventId) !== data.eventId && !await Event.exists({ ...scope, _id: data.eventId, deletedAt: null }).session(session)) throw new TaskError("VALIDATION_FAILED", 422, "Choose an available event from this wedding.");
      const changedStatus = !previous || previous.status !== data.status;
      const completion = data.status === "COMPLETED" ? { completedAt: changedStatus ? now : previous!.completedAt, completedByUserId: changedStatus ? user.id : previous!.completedByUserId } : { completedAt: null, completedByUserId: null };
      const values = { ...data, ...completion, ...("dueDate" in data ? { dueDate: data.dueDate ? calendarDate(data.dueDate) : null, dueSort: data.dueDate ? calendarDate(data.dueDate) : new Date("9999-12-31T23:59:59.999Z"), priorityRank: { HIGH: 0, MEDIUM: 1, LOW: 2 }[data.priority] } : {}) };
      if (command.action === "CREATE") await Task.create([{ ...scope, ...values, _id: id, version: 1, operationId: command.operationId, createdByUserId: user.id }], { session });
      else await Task.updateOne({ ...scope, _id: id, version: command.version }, { $set: values, $inc: { version: 1 } }, { session, runValidators: true });
      await audit(command.action === "CREATE" ? "TASK_CREATED" : "TASK_UPDATED");
      if ("assignedToUserId" in data && data.assignedToUserId !== (previous?.assignedToUserId ? String(previous.assignedToUserId) : null)) await audit("TASK_ASSIGNED", { previousAssigneeId: previous?.assignedToUserId ?? null, assignedToUserId: data.assignedToUserId });
      if (changedStatus && data.status === "COMPLETED") await audit("TASK_COMPLETED", { previousStatus: previous?.status ?? null, status: data.status });
      if (previous?.status === "COMPLETED" && data.status !== "COMPLETED") await audit("TASK_REOPENED", { previousStatus: previous.status, status: data.status });
    }); return { id: resultId, replayed };
  } finally { await session.endSession(); }
}
export async function listTasks(token: string | undefined, raw: unknown): Promise<TaskPage> {
  const { user, member } = await actor(token); const parsed = taskQuery.safeParse(raw);
  if (!parsed.success) throw new TaskError("INVALID_REQUEST", 400, "Check task filters.");
  const query = parsed.data; const db = await connectDatabase(); const { Task } = taskModels(db); const { Membership } = weddingModels(db); const { User } = identityModels(db); const { Event } = eventModels(db);
  const scope = { weddingId: member.scope.weddingId, deletedAt: null }; const today = taskToday();
  // Only scalar validated fields enter the Mongo query; search is escaped literal text.
  const filter: Record<string, unknown> = { ...scope };
  if (query.status) filter.status = query.status; if (query.priority) filter.priority = query.priority;
  if (query.incomplete) { if (query.status === "COMPLETED") filter._id = { $in: [] }; else filter.status = query.status || { $ne: "COMPLETED" }; }
  if (query.mine) filter.assignedToUserId = user.id;
  if (query.assignee) { const selected = query.assignee === "unassigned" ? null : query.assignee; if (query.mine && selected !== user.id) filter._id = { $in: [] }; else filter.assignedToUserId = selected; }
  if (query.event) filter.eventId = query.event === "none" ? null : query.event;
  if (query.search) filter.title = { $regex: query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  if (query.overdue) { filter.dueDate = { $ne: null, $lt: calendarDate(today) }; if (query.status === "COMPLETED") filter._id = { $in: [] }; else filter.status = query.status || { $ne: "COMPLETED" }; }
  const field = { due: "dueSort", priority: "priorityRank", created: "createdAt", updated: "updatedAt" }[query.sort]; const direction = query.sort === "created" || query.sort === "updated" ? -1 : 1;
  if (query.cursor) {
    try {
      const cursor = z.object({ sort: z.literal(query.sort), value: z.union([z.number().int().min(0).max(2), z.iso.datetime()]), id: taskId }).strict().parse(JSON.parse(Buffer.from(query.cursor, "base64url").toString()));
      if ((query.sort === "priority") !== (typeof cursor.value === "number")) throw Error();
      const value = typeof cursor.value === "number" ? cursor.value : new Date(cursor.value); const op = direction === 1 ? "$gt" : "$lt";
      filter.$or = [{ [field]: { [op]: value } }, { [field]: value, _id: { [op]: cursor.id } }];
    } catch { throw new TaskError("INVALID_REQUEST", 400, "Invalid task page. Reset filters to continue."); }
  }
  const [rows, counts, active] = await Promise.all([
    Task.find(filter).sort({ [field]: direction, _id: direction }).limit(31).lean(),
    Task.aggregate([{ $match: { weddingId: new Types.ObjectId(member.scope.weddingId), deletedAt: null } }, { $group: { _id: null, total: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] } }, todo: { $sum: { $cond: [{ $eq: ["$status", "TODO"] }, 1, 0] } }, inProgress: { $sum: { $cond: [{ $eq: ["$status", "IN_PROGRESS"] }, 1, 0] } }, overdue: { $sum: { $cond: [{ $and: [{ $ne: ["$status", "COMPLETED"] }, { $ne: ["$dueDate", null] }, { $lt: ["$dueDate", calendarDate(today)] }] }, 1, 0] } } } }]),
    Membership.find({ weddingId: member.scope.weddingId, status: "ACTIVE" }).select("userId role adminSlot").limit(53).lean(),
  ]);
  if (active.length > 52) throw new TaskError("LIMIT_EXCEEDED", 409, "This wedding has too many organizers to display safely.");
  const page = rows.slice(0, 30); const ids = [...new Set([...active.map(row => String(row.userId)), ...page.flatMap(row => row.assignedToUserId ? [String(row.assignedToUserId)] : [])])];
  const [people, events, history] = await Promise.all([User.find({ _id: { $in: ids } }).select("name").lean(), Event.find({ weddingId: member.scope.weddingId, _id: { $in: page.flatMap(row => row.eventId ? [row.eventId] : []) } }).select("name deletedAt").lean(), Membership.find({ weddingId: member.scope.weddingId, userId: { $in: ids } }).select("userId").lean()]);
  const names = new Map(people.map(row => [String(row._id), row.name])); const historical = new Set(history.map(row => String(row.userId))); const live = new Set(active.map(row => String(row.userId))); const eventMap = new Map(events.map(row => [String(row._id), row]));
  // Revalidate after reading: removed organizers must not receive a stale personalized response.
  const current = await findActiveMembership(user.id); if (!current || current.scope.weddingId !== member.scope.weddingId) throw new TaskError("ROLE_FORBIDDEN", 403, "Your wedding access has changed.");
  const items: TaskView[] = page.map(row => ({ id: String(row._id), title: row.title!, description: row.description ?? "", status: row.status as TaskView["status"], priority: row.priority as TaskView["priority"], dueDate: row.dueDate?.toISOString().slice(0, 10) ?? "", assignedToUserId: row.assignedToUserId ? String(row.assignedToUserId) : null, eventId: row.eventId ? String(row.eventId) : null, version: row.version!, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(), createdByUserId: String(row.createdByUserId), completedAt: row.completedAt?.toISOString() ?? null, completedByUserId: row.completedByUserId ? String(row.completedByUserId) : null, assigneeName: row.assignedToUserId && historical.has(String(row.assignedToUserId)) ? names.get(String(row.assignedToUserId)) ?? "Organizer" : null, assigneeActive: live.has(String(row.assignedToUserId)), eventName: eventMap.get(String(row.eventId))?.name ?? null, eventAvailable: !!eventMap.get(String(row.eventId)) && !eventMap.get(String(row.eventId))!.deletedAt }));
  const last = page.at(-1); const value = last ? (query.sort === "priority" ? last.priorityRank : query.sort === "due" ? last.dueSort?.toISOString() : query.sort === "created" ? last.createdAt.toISOString() : last.updatedAt.toISOString()) : null;
  return { items, nextCursor: rows.length > 30 && last ? Buffer.from(JSON.stringify({ sort: query.sort, value, id: String(last._id) })).toString("base64url") : null, stats: counts[0] ? { total: counts[0].total, completed: counts[0].completed, todo: counts[0].todo, inProgress: counts[0].inProgress, overdue: counts[0].overdue } : { total: 0, completed: 0, todo: 0, inProgress: 0, overdue: 0 }, today, userId: user.id, members: active.map(row => ({ id: String(row.userId), name: names.get(String(row.userId)) ?? "Organizer", role: row.role === "ADMIN" ? `${row.adminSlot === "BRIDE" ? "Bride" : "Groom"} Admin` : "Manager" })) };
}
