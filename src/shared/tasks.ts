import { z } from "zod";
import { calendarDate } from "./wedding";

export const taskId = z.string().regex(/^[a-f0-9]{24}$/);
export const taskInput = z.object({
  title: z.string().trim().min(1, "Give your task a title.").max(160),
  description: z.string().trim().max(3000).default(""),
  status: z.enum(["TODO", "IN_PROGRESS", "COMPLETED"]).default("TODO"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  dueDate: z.string().refine(value => value === "" || calendarDate(value) !== null, "Choose a real due date.").default(""),
  assignedToUserId: taskId.nullable().default(null), eventId: taskId.nullable().default(null),
}).strict();
export type TaskInput = z.infer<typeof taskInput>;
export const taskCommand = z.discriminatedUnion("action", [
  z.object({ action: z.literal("CREATE"), operationId: z.uuid(), input: taskInput }).strict(),
  z.object({ action: z.literal("UPDATE"), id: taskId, version: z.number().int().positive(), input: taskInput }).strict(),
  z.object({ action: z.literal("STATUS"), id: taskId, version: z.number().int().positive(), status: z.enum(["TODO", "IN_PROGRESS", "COMPLETED"]) }).strict(),
  z.object({ action: z.literal("DELETE"), id: taskId, version: z.number().int().positive() }).strict(),
]);
export const taskQuery = z.object({
  search: z.string().trim().max(160).default(""), status: z.enum(["", "TODO", "IN_PROGRESS", "COMPLETED"]).default(""),
  priority: z.enum(["", "LOW", "MEDIUM", "HIGH"]).default(""), assignee: z.union([z.literal(""), z.literal("unassigned"), taskId]).default(""),
  event: z.union([z.literal(""), z.literal("none"), taskId]).default(""), mine: z.enum(["", "1"]).default(""),
  overdue: z.enum(["", "1"]).default(""), sort: z.enum(["due", "priority", "created", "updated"]).default("due"), cursor: z.string().max(1024).default(""),
  incomplete: z.enum(["", "1"]).default(""),
}).strict();
export const emptyTask: TaskInput = { title: "", description: "", status: "TODO", priority: "MEDIUM", dueDate: "", assignedToUserId: null, eventId: null };
export const taskStatusLabels = { TODO: "To do", IN_PROGRESS: "In progress", COMPLETED: "Completed" };
export function taskToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type)!.value).join("-");
}
export function taskOverdue(task: Pick<TaskInput, "dueDate" | "status">, today: string) { return !!task.dueDate && task.dueDate < today && task.status !== "COMPLETED"; }
export type TaskView = TaskInput & { id: string; version: number; createdAt: string; updatedAt: string; createdByUserId: string; completedAt: string | null; completedByUserId: string | null; assigneeName: string | null; assigneeActive: boolean; eventName: string | null; eventAvailable: boolean };
export type TaskStats = { total: number; completed: number; todo: number; inProgress: number; overdue: number };
export type TaskPage = { items: TaskView[]; nextCursor: string | null; stats: TaskStats; today: string; userId: string; members: { id: string; name: string; role: string }[] };
