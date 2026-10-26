import "server-only";
import { Schema, type Connection } from "mongoose";

const schema = new Schema({
  weddingId: { type: Schema.Types.ObjectId, required: true }, title: { type: String, required: true, maxlength: 160 }, description: { type: String, maxlength: 3000, default: "" },
  status: { type: String, enum: ["TODO", "IN_PROGRESS", "COMPLETED"], required: true }, priority: { type: String, enum: ["LOW", "MEDIUM", "HIGH"], required: true }, priorityRank: { type: Number, required: true },
  dueDate: { type: Date, default: null }, dueSort: { type: Date, required: true },
  assignedToUserId: { type: Schema.Types.ObjectId, default: null }, eventId: { type: Schema.Types.ObjectId, default: null },
  createdByUserId: { type: Schema.Types.ObjectId, required: true }, completedAt: { type: Date, default: null }, completedByUserId: { type: Schema.Types.ObjectId, default: null },
  version: { type: Number, default: 1, required: true }, operationId: { type: String, required: true }, deletedAt: { type: Date, default: null }, deletedByUserId: { type: Schema.Types.ObjectId, default: null },
}, { timestamps: true, collection: "tasks", autoCreate: false, autoIndex: false });
const activity = new Schema({ weddingId: { type: Schema.Types.ObjectId, required: true }, actorType: { type: String, enum: ["USER"], required: true }, actorUserId: { type: Schema.Types.ObjectId, required: true }, action: { type: String, enum: ["TASK_CREATED", "TASK_UPDATED", "TASK_ASSIGNED", "TASK_COMPLETED", "TASK_REOPENED", "TASK_DELETED"], required: true }, entityType: { type: String, enum: ["TASK"], required: true }, entityId: { type: Schema.Types.ObjectId, required: true }, outcome: { type: String, enum: ["SUCCESS"], required: true }, metadata: { previousAssigneeId: Schema.Types.ObjectId, assignedToUserId: Schema.Types.ObjectId, previousStatus: String, status: String }, createdAt: { type: Date, required: true } }, { collection: "activities", autoCreate: false, autoIndex: false });
export function taskModels(connection: Connection) { return { Task: connection.models.WeddingTask ?? connection.model("WeddingTask", schema), Activity: connection.models.TaskActivity ?? connection.model("TaskActivity", activity) }; }
export const taskIndexPlan = [
  { collection: "tasks", key: { weddingId: 1, operationId: 1 }, name: "task_operation_unique", unique: true },
  { collection: "tasks", key: { weddingId: 1, deletedAt: 1, dueSort: 1, _id: 1 }, name: "task_due" },
  { collection: "tasks", key: { weddingId: 1, deletedAt: 1, assignedToUserId: 1, status: 1 }, name: "task_assignee" },
  { collection: "tasks", key: { weddingId: 1, deletedAt: 1, status: 1, dueDate: 1 }, name: "task_status" },
] as const;
