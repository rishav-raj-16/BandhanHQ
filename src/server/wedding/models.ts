import "server-only";
import { Schema, type Connection } from "mongoose";

const weddingSchema = new Schema({
  title: { type: String, required: true, maxlength: 160 },
  slug: { type: String, required: true },
  brideName: { type: String, required: true, maxlength: 120 },
  groomName: { type: String, required: true, maxlength: 120 },
  weddingDate: { type: Date, required: true },
  primaryLocation: { city: String, country: String },
  currencyCode: { type: String, required: true, default: "INR" },
  primaryEventId: { type: Schema.Types.ObjectId, default: null },
  createdByUserId: { type: Schema.Types.ObjectId, required: true },
  organizerInvitationRevision: { type: Number },
  weddingCard: { type: new Schema({ s3Key: String, fileName: String, mimeType: String, sizeBytes: Number, uploadedByUserId: Schema.Types.ObjectId, updatedAt: Date, revision: String, versionId: String }, { _id: false }), default: null },
}, { timestamps: true, autoIndex: false, autoCreate: false, collection: "weddings" });

const membershipSchema = new Schema({
  weddingId: { type: Schema.Types.ObjectId, required: true },
  userId: { type: Schema.Types.ObjectId, required: true },
  role: { type: String, enum: ["ADMIN", "MANAGER"], required: true },
  adminSlot: { type: String, enum: ["BRIDE", "GROOM", null], default: null,
    required: function (this: { role: string }): boolean { return this.role === "ADMIN"; },
    validate: function (this: { role: string }, slot: string | null): boolean { return this.role === "ADMIN" ? slot === "BRIDE" || slot === "GROOM" : slot === null; } },
  status: { type: String, enum: ["ACTIVE", "REMOVED"], required: true },
  joinedAt: { type: Date, required: true },
  removedAt: { type: Date, default: null },
  removedByUserId: { type: Schema.Types.ObjectId, default: null },
  // Explicit opt-in on new creator memberships; no default/backfill for legacy weddings.
  creationCelebrationVersion: { type: Number, enum: [1] },
  creationCelebrationAcknowledgedAt: { type: Date },
}, { timestamps: true, autoIndex: false, autoCreate: false, collection: "wedding_memberships" });

export function weddingModels(connection: Connection) {
  return {
    Wedding: connection.models.Wedding ?? connection.model("Wedding", weddingSchema),
    Membership: connection.models.WeddingMembership ?? connection.model("WeddingMembership", membershipSchema),
  };
}

export const weddingIndexPlan = [
  { collection: "weddings", key: { slug: 1 }, name: "wedding_slug_unique", unique: true },
  { collection: "wedding_memberships", key: { weddingId: 1, userId: 1 }, name: "membership_wedding_user_unique", unique: true },
  { collection: "wedding_memberships", key: { userId: 1 }, name: "membership_active_user_unique", unique: true, partialFilterExpression: { status: "ACTIVE" } },
  { collection: "wedding_memberships", key: { weddingId: 1, adminSlot: 1 }, name: "membership_active_admin_slot_unique", unique: true, partialFilterExpression: { role: "ADMIN", status: "ACTIVE" } },
] as const;
