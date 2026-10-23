import "server-only";
import { Schema, type Connection } from "mongoose";

const eventSchema = new Schema({
  weddingId: { type: Schema.Types.ObjectId, required: true },
  name: { type: String, required: true, maxlength: 160 },
  startAt: { type: Date, required: true }, endAt: { type: Date, default: null },
  startLocal: { type: String, required: true }, endLocal: { type: String, default: "" }, timeZone: { type: String, required: true },
  venue: { name: String, address: String, city: String, state: String, postalCode: String, country: String },
  description: { type: String, maxlength: 3000, default: "" },
  status: { type: String, enum: ["UPCOMING", "ONGOING", "COMPLETED"], required: true },
  liveStream: { enabled: Boolean, youtubeUrl: String, title: String },
  version: { type: Number, required: true, default: 1 }, operationId: { type: String, required: true },
  createdByUserId: { type: Schema.Types.ObjectId, required: true },
  deletedAt: { type: Date, default: null }, deletedByUserId: { type: Schema.Types.ObjectId, default: null },
}, { timestamps: true, autoIndex: false, autoCreate: false, collection: "events" });
const activitySchema = new Schema({
  weddingId: { type: Schema.Types.ObjectId, required: true }, actorType: { type: String, enum: ["USER"], required: true },
  actorUserId: { type: Schema.Types.ObjectId, required: true },
  action: { type: String, enum: ["EVENT_CREATED", "EVENT_UPDATED", "EVENT_DELETED", "PRIMARY_EVENT_CHANGED", "EVENT_STREAM_UPDATED"], required: true },
  entityType: { type: String, enum: ["EVENT", "WEDDING"], required: true }, entityId: { type: Schema.Types.ObjectId, required: true },
  outcome: { type: String, enum: ["SUCCESS"], required: true }, createdAt: { type: Date, required: true },
}, { autoIndex: false, autoCreate: false, collection: "activities" });
export function eventModels(connection: Connection) {
  return {
    Event: connection.models.WeddingEvent ?? connection.model("WeddingEvent", eventSchema),
    Activity: connection.models.EventActivity ?? connection.model("EventActivity", activitySchema),
  };
}
export const eventIndexPlan = [
  { collection: "events", key: { weddingId: 1, deletedAt: 1, startAt: 1, _id: 1 }, name: "event_wedding_chronological" },
  { collection: "events", key: { weddingId: 1, operationId: 1 }, name: "event_create_operation_unique", unique: true },
] as const;
