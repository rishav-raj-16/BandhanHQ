import "server-only";
import { Schema, type Connection } from "mongoose";

const inviteSchema = new Schema({
  weddingId: { type: Schema.Types.ObjectId, required: true },
  emailNormalized: { type: String, required: true },
  role: { type: String, enum: ["ADMIN", "MANAGER"], required: true },
  adminSlot: { type: String, enum: ["BRIDE", "GROOM", null], default: null,
    validate: function (this: { role: string }, slot: string | null) { return this.role === "ADMIN" ? slot === "BRIDE" || slot === "GROOM" : slot === null; } },
  tokenDigest: { type: String, required: true, select: false },
  status: { type: String, enum: ["PENDING", "ACCEPTED", "REVOKED", "EXPIRED"], required: true },
  issuedAt: { type: Date, required: true }, expiresAt: { type: Date, required: true },
  invitedByUserId: { type: Schema.Types.ObjectId, required: true },
  acceptedByUserId: { type: Schema.Types.ObjectId, default: null }, acceptedAt: { type: Date, default: null },
  revokedAt: { type: Date, default: null }, replacementId: { type: Schema.Types.ObjectId, default: null },
  supersedesId: { type: Schema.Types.ObjectId }, operationId: { type: String, required: true },
}, { timestamps: true, autoIndex: false, autoCreate: false, collection: "organizer_invites" });

const emailSchema = new Schema({
  weddingId: { type: Schema.Types.ObjectId, required: true }, inviteId: { type: Schema.Types.ObjectId, required: true },
  type: { type: String, enum: ["ORGANIZER_INVITE"], required: true },
  recipientEmailNormalized: { type: String, required: true }, sentByUserId: { type: Schema.Types.ObjectId, required: true },
  idempotencyKey: { type: String, required: true }, providerMessageId: { type: String },
  providerStatus: { type: String, enum: ["REQUESTED", "ACCEPTED", "FAILED", "UNKNOWN"], required: true },
  errorCode: { type: String, enum: ["PROVIDER_REJECTED", "OUTCOME_UNKNOWN", "CONFIGURATION_UNAVAILABLE"] },
}, { timestamps: true, autoIndex: false, autoCreate: false, collection: "email_logs" });

const activitySchema = new Schema({
  weddingId: { type: Schema.Types.ObjectId, required: true }, actorType: { type: String, enum: ["USER"], required: true },
  actorUserId: { type: Schema.Types.ObjectId, required: true },
  action: { type: String, enum: ["ORGANIZER_INVITED", "ORGANIZER_INVITE_REVOKED", "ORGANIZER_INVITE_REISSUED", "ORGANIZER_INVITE_ACCEPTED", "MANAGER_REMOVED"], required: true },
  entityType: { type: String, enum: ["ORGANIZER_INVITE", "WEDDING_MEMBERSHIP"], required: true }, entityId: { type: Schema.Types.ObjectId, required: true },
  outcome: { type: String, enum: ["SUCCESS"], required: true }, createdAt: { type: Date, required: true },
}, { autoIndex: false, autoCreate: false, collection: "activities" });

const handoffSchema = new Schema({
  tokenDigest: { type: String, required: true, select: false },
  inviteId: { type: Schema.Types.ObjectId, required: true },
  inviteDigest: { type: String, required: true, select: false },
  expiresAt: { type: Date, required: true }, createdAt: { type: Date, required: true },
}, { autoIndex: false, autoCreate: false, collection: "organizer_invite_handoffs" });

export function invitationModels(connection: Connection) {
  return {
    Invite: connection.models.OrganizerInvite ?? connection.model("OrganizerInvite", inviteSchema),
    Email: connection.models.OrganizerInviteEmail ?? connection.model("OrganizerInviteEmail", emailSchema),
    Activity: connection.models.OrganizerInviteActivity ?? connection.model("OrganizerInviteActivity", activitySchema),
    Handoff: connection.models.OrganizerInviteHandoff ?? connection.model("OrganizerInviteHandoff", handoffSchema),
  };
}

export const invitationIndexPlan = [
  { collection: "organizer_invite_handoffs", key: { tokenDigest: 1 }, name: "invite_handoff_digest_unique", unique: true },
  { collection: "organizer_invite_handoffs", key: { expiresAt: 1 }, name: "invite_handoff_expiry", expireAfterSeconds: 0 },
  { collection: "organizer_invites", key: { tokenDigest: 1 }, name: "organizer_invite_digest_unique", unique: true },
  { collection: "organizer_invites", key: { weddingId: 1, emailNormalized: 1 }, name: "organizer_invite_pending_email_unique", unique: true, partialFilterExpression: { status: "PENDING" } },
  { collection: "organizer_invites", key: { weddingId: 1, adminSlot: 1 }, name: "organizer_invite_pending_slot_unique", unique: true, partialFilterExpression: { status: "PENDING", role: "ADMIN" } },
  { collection: "organizer_invites", key: { weddingId: 1, operationId: 1 }, name: "organizer_invite_operation_unique", unique: true },
  { collection: "organizer_invites", key: { supersedesId: 1 }, name: "organizer_invite_replacement_unique", unique: true, partialFilterExpression: { supersedesId: { $type: "objectId" } } },
  { collection: "organizer_invites", key: { weddingId: 1, _id: -1 }, name: "organizer_invite_recent" },
  { collection: "email_logs", key: { inviteId: 1 }, name: "organizer_invite_email_unique", unique: true, partialFilterExpression: { type: "ORGANIZER_INVITE" } },
  { collection: "email_logs", key: { providerMessageId: 1 }, name: "email_provider_id_unique", unique: true, partialFilterExpression: { providerMessageId: { $type: "string" } } },
] as const;
