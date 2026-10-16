import "server-only";
import { Schema, type ClientSession, type Types } from "mongoose";
import { connectDatabase } from "../db/connection";

const schema = new Schema({
  weddingId: { type: Schema.Types.ObjectId, required: true },
  actorType: { type: String, required: true, enum: ["USER"] },
  actorUserId: { type: Schema.Types.ObjectId, required: true },
  action: { type: String, required: true, enum: ["WEDDING_CREATED"] },
  entityType: { type: String, required: true, enum: ["WEDDING"] },
  entityId: { type: Schema.Types.ObjectId, required: true },
  outcome: { type: String, required: true, enum: ["SUCCESS"] },
  createdAt: { type: Date, required: true },
}, { autoIndex: false, autoCreate: false, collection: "activities" });

// Narrow first event; no arbitrary metadata or credentials accepted.
export async function recordWeddingCreation(weddingId: Types.ObjectId, actorUserId: string, session: ClientSession) {
  const connection = await connectDatabase();
  const Activity = connection.models.WeddingCreationActivity ?? connection.model("WeddingCreationActivity", schema);
  await Activity.create([{ weddingId, actorType: "USER", actorUserId, action: "WEDDING_CREATED", entityType: "WEDDING",
    entityId: weddingId, outcome: "SUCCESS", createdAt: new Date() }], { session });
}

export const creationActivityIndexPlan = [
  { collection: "activities", key: { weddingId: 1, createdAt: -1 }, name: "activity_wedding_recent" },
  { collection: "activities", key: { weddingId: 1, entityType: 1, entityId: 1, createdAt: -1 }, name: "activity_entity_recent" },
] as const;
