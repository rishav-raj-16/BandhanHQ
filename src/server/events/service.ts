import "server-only";
import { z } from "zod";
import { Types } from "mongoose";
import { connectDatabase } from "../db/connection";
import { resolveOrganizer, AuthError } from "../identity/service";
import { findActiveMembership } from "../wedding/repository";
import { weddingModels } from "../wedding/models";
import { eventModels } from "./models";
import { eventInput, eventInstant, liveStreamInput, youtubeVideoUrl, type EventList, type WeddingEvent } from "@/shared/events";
import type { EventOverview } from "@/shared/dashboard";

export class EventError extends Error {
  constructor(public code: string, public status: number, message: string) { super(message); }
}
const missing = (): never => { throw new EventError("RESOURCE_NOT_FOUND", 404, "Event unavailable."); };
const conflict = (message: string): never => { throw new EventError("CONFLICT", 409, message); };
const id = z.string().regex(/^[a-f0-9]{24}$/);
const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("CREATE"), operationId: z.uuid(), input: eventInput, expectedPrimaryEventId: id.nullable() }).strict(),
  z.object({ action: z.literal("UPDATE"), id, version: z.number().int().positive(), input: eventInput, expectedPrimaryEventId: id.nullable() }).strict(),
  z.object({ action: z.literal("DELETE"), id, version: z.number().int().positive() }).strict(),
  z.object({ action: z.literal("STREAM"), id, version: z.number().int().positive(), input: liveStreamInput }).strict(),
]);
type EventRow = { _id: unknown; name: string; startAt: Date; endAt?: Date | null; startLocal: string; endLocal?: string; timeZone: string; description?: string; status: string; version: number; venue?: { name?: string; address?: string; city?: string; state?: string; postalCode?: string; country?: string }; liveStream?: { enabled?: boolean; youtubeUrl?: string; title?: string } };
function dto(row: EventRow, primary: string | null): WeddingEvent {
  return { id: String(row._id), name: row.name, startAt: row.startAt.toISOString(), endAt: row.endAt?.toISOString() ?? null,
    startLocal: row.startLocal, endLocal: row.endLocal ?? "", timeZone: row.timeZone, description: row.description ?? "", status: row.status as WeddingEvent["status"], version: row.version,
    venueName: row.venue?.name ?? "", address: row.venue?.address ?? "", city: row.venue?.city ?? "", state: row.venue?.state ?? "", postalCode: row.venue?.postalCode ?? "", country: row.venue?.country ?? "",
    liveEnabled: row.liveStream?.enabled ?? false, youtubeUrl: row.liveStream?.youtubeUrl ?? "", liveTitle: row.liveStream?.title ?? "", isPrimary: String(row._id) === primary };
}
async function actor(token: string | undefined) {
  const user = await resolveOrganizer(token);
  if (!user) throw new AuthError("SESSION_REQUIRED", 401, "Please sign in.");
  const member = await findActiveMembership(user.id);
  if (!member) throw new EventError("ROLE_FORBIDDEN", 403, "An active wedding membership is required.");
  return { user, member };
}
export async function listEvents(token: string | undefined, cursor?: string): Promise<EventList> {
  const { member } = await actor(token);
  const { Event } = eventModels(await connectDatabase()); const { Wedding } = weddingModels(await connectDatabase());
  let after: { at: string; id: string } | undefined;
  if (cursor) {
    try { if (cursor.length > 512) throw new Error("Oversized cursor."); after = z.object({ at: z.iso.datetime(), id }).strict().parse(JSON.parse(Buffer.from(cursor, "base64url").toString())); }
    catch { throw new EventError("INVALID_REQUEST", 400, "Invalid event page. Reload the events list."); }
  }
  const rows = await Event.find({ weddingId: member.scope.weddingId, deletedAt: null, ...(after ? { $or: [{ startAt: { $gt: new Date(after.at) } }, { startAt: new Date(after.at), _id: { $gt: after.id } }] } : {}) }).sort({ startAt: 1, _id: 1 }).limit(41).lean();
  const wedding = await Wedding.findById(member.scope.weddingId).select("primaryEventId").lean();
  if (!wedding) missing();
  const primaryEventId = wedding!.primaryEventId ? String(wedding!.primaryEventId) : null;
  const page = rows.slice(0, 40); const last = page.at(-1);
  return { items: page.map(row => dto(row, primaryEventId)), primaryEventId, nextCursor: rows.length > 40 && last ? Buffer.from(JSON.stringify({ at: last.startAt.toISOString(), id: String(last._id) })).toString("base64url") : null };
}
export async function getEventOverview(token: string | undefined): Promise<EventOverview> {
  const { user, member } = await actor(token); const connection = await connectDatabase(); const { Event } = eventModels(connection); const { Wedding } = weddingModels(connection);
  const [results, wedding] = await Promise.all([
    Event.aggregate([{ $match: { weddingId: new Types.ObjectId(member.scope.weddingId), deletedAt: null } }, { $facet: {
      counts: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
      active: [{ $match: { status: { $ne: "COMPLETED" } } }, { $sort: { startAt: 1, _id: 1 } }, { $limit: 3 }],
      recent: [{ $match: { status: "COMPLETED" } }, { $sort: { startAt: -1, _id: -1 } }, { $limit: 3 }],
    } }]),
    Wedding.findById(member.scope.weddingId).select("primaryEventId").lean(),
  ]);
  const current = await findActiveMembership(user.id); if (!current || current.scope.weddingId !== member.scope.weddingId) throw new EventError("ROLE_FORBIDDEN", 403, "Your wedding access has changed.");
  if (!wedding) missing();
  const result = results[0]; const counts = new Map<string, number>(result.counts.map((row: { _id: string; count: number }) => [row._id, row.count]));
  const upcoming = counts.get("UPCOMING") ?? 0, ongoing = counts.get("ONGOING") ?? 0, completed = counts.get("COMPLETED") ?? 0;
  const recent = !result.active.length && !!result.recent.length;
  return { total: upcoming + ongoing + completed, upcoming, ongoing, completed, recent, items: (recent ? result.recent : result.active).map((row: EventRow) => dto(row, wedding!.primaryEventId ? String(wedding!.primaryEventId) : null)) };
}
export async function mutateEvent(token: string | undefined, raw: unknown) {
  const { user, member } = await actor(token);
  const parsed = command.safeParse(raw);
  if (!parsed.success) throw new EventError("VALIDATION_FAILED", 422, parsed.error.issues[0]?.message ?? "Check event details.");
  const input = parsed.data;
  const connection = await connectDatabase(); const { Event, Activity } = eventModels(connection); const { Wedding } = weddingModels(connection);
  const session = await connection.startSession(); let resultId = "";
  try {
    await session.withTransaction(async () => {
      // Shared with membership removal: serializes primary/delete, stale edits and access revocation.
      const wedding = await Wedding.findOneAndUpdate({ _id: member.scope.weddingId }, { $inc: { organizerInvitationRevision: 1 } }, { session, returnDocument: "after" }).lean();
      if (!wedding) missing();
      const current = await findActiveMembership(user.id, session);
      if (!current || current.scope.weddingId !== member.scope.weddingId) throw new EventError("ROLE_FORBIDDEN", 403, "Your wedding access has changed.");
      const primary = wedding!.primaryEventId ? String(wedding!.primaryEventId) : null;
      const audit = async (action: string, entityId: unknown, entityType = "EVENT") => { await Activity.create([{ weddingId: wedding!._id, actorType: "USER", actorUserId: user.id, action, entityType, entityId, outcome: "SUCCESS", createdAt: new Date() }], { session }); };
      if (input.action === "CREATE") {
        const previous = await Event.findOne({ weddingId: wedding!._id, operationId: input.operationId }).session(session).lean();
        if (previous) { if (previous.deletedAt) missing(); resultId = String(previous._id); return; }
      }
      const existing = input.action !== "CREATE" ? await Event.findOne({ _id: input.id, weddingId: wedding!._id, deletedAt: null }).session(session).lean() : null;
      if (input.action !== "CREATE" && !existing) missing();
      if (input.action !== "CREATE" && existing!.version !== input.version) conflict("This event changed in another window. Reload before saving.");
      if (input.action === "STREAM") {
        const data = input.input;
        await Event.updateOne({ _id: input.id, weddingId: wedding!._id, version: input.version }, { $set: { liveStream: { enabled: data.liveEnabled, youtubeUrl: data.liveEnabled ? youtubeVideoUrl(data.youtubeUrl)! : "", title: data.liveEnabled ? data.liveTitle : "" } }, $inc: { version: 1 } }, { session, runValidators: true });
        await audit("EVENT_STREAM_UPDATED", existing!._id); resultId = input.id; return;
      }
      if (input.action === "DELETE") {
        if (primary === input.id) conflict("Choose another Primary Event or clear this designation before deleting.");
        await Event.updateOne({ _id: input.id, weddingId: wedding!._id, version: input.version }, { $set: { deletedAt: new Date(), deletedByUserId: user.id }, $inc: { version: 1 } }, { session });
        await audit("EVENT_DELETED", existing!._id); resultId = input.id; return;
      }
      const data = input.input;
      const eventId = existing?._id ?? new Types.ObjectId(); resultId = String(eventId);
      const nextPrimary = data.isPrimary ? resultId : primary === resultId ? null : primary;
      if (nextPrimary !== primary && input.expectedPrimaryEventId !== primary) conflict("The Primary Event changed. Reload before changing it again.");
      const values = { name: data.name, startAt: eventInstant(data.startLocal, data.timeZone)!, endAt: data.endLocal ? eventInstant(data.endLocal, data.timeZone) : null,
        startLocal: data.startLocal, endLocal: data.endLocal, timeZone: data.timeZone, status: data.status, description: data.description,
        venue: { name: data.venueName, address: data.address, city: data.city, state: data.state, postalCode: data.postalCode, country: data.country },
        liveStream: { enabled: data.liveEnabled, youtubeUrl: data.liveEnabled ? youtubeVideoUrl(data.youtubeUrl)! : "", title: data.liveEnabled ? data.liveTitle : "" } };
      if (input.action === "CREATE") await Event.create([{ ...values, _id: eventId, weddingId: wedding!._id, createdByUserId: user.id, operationId: input.operationId, version: 1 }], { session });
      else await Event.updateOne({ _id: eventId, weddingId: wedding!._id, version: input.version }, { $set: values, $inc: { version: 1 } }, { session, runValidators: true });
      await audit(input.action === "CREATE" ? "EVENT_CREATED" : "EVENT_UPDATED", eventId);
      if (nextPrimary !== primary) {
        await Wedding.updateOne({ _id: wedding!._id }, { $set: { primaryEventId: nextPrimary } }, { session });
        await audit("PRIMARY_EVENT_CHANGED", wedding!._id, "WEDDING");
      }
    });
    return { id: resultId };
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === 11000) conflict("A concurrent submission was already saved. Reload the events list.");
    throw error;
  } finally { await session.endSession(); }
}
