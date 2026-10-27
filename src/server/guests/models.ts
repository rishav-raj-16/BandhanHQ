import "server-only";
import { Schema, type Connection, type Model, type InferSchemaType } from "mongoose";
const options = { autoCreate: false, autoIndex: false, timestamps: true };
const response = new Schema({ eventId: { type: Schema.Types.ObjectId, required: true }, invitedCountOverride: { type: Number, default: null }, rsvpStatus: { type: String, enum: ["PENDING", "ATTENDING", "NOT_ATTENDING"], default: "PENDING" }, attendingCount: { type: Number, default: 0 }, message: { type: String, default: "" }, respondedAt: { type: Date, default: null } }, { _id: false });
const party = new Schema({
  weddingId: { type: Schema.Types.ObjectId, required: true }, displayName: { type: String, required: true }, primaryContactName: { type: String, required: true }, emailNormalized: { type: String, default: "" }, phoneNormalized: { type: String, default: "" }, relationship: { type: String, default: "" }, side: { type: String, enum: ["BRIDE", "GROOM", "COMMON"], required: true }, defaultInvitedCount: { type: Number, min: 1, max: 1000, required: true }, notes: { type: String, default: "" }, duplicateKey: { type: String, required: true },
  eventInvitations: { type: [response], default: [] }, access: { tokenDigest: { type: String }, issuedAt: { type: Date }, revokedAt: { type: Date, default: null }, generation: { type: String } },
  invitationState: { type: String, enum: ["NOT_SENT", "SENT", "VIEWED", "RSVP_RECEIVED"], default: "NOT_SENT" }, invitationSentAt: Date, invitationViewedAt: Date,
  version: { type: Number, default: 1 }, operationId: { type: String, required: true }, deletedAt: { type: Date, default: null }, deletedByUserId: Schema.Types.ObjectId,
}, { ...options, collection: "guest_parties" });
const session = new Schema({ weddingId: { type: Schema.Types.ObjectId, required: true }, partyId: { type: Schema.Types.ObjectId, required: true }, tokenDigest: { type: String, required: true }, generation: { type: String, required: true }, expiresAt: { type: Date, required: true }, revokedAt: { type: Date, default: null } }, { ...options, collection: "guest_sessions" });
const delivery = new Schema({ weddingId: { type: Schema.Types.ObjectId, required: true }, partyId: { type: Schema.Types.ObjectId, required: true }, operationId: { type: String, required: true }, generation: { type: String, required: true }, recipient: { type: String, required: true }, state: { type: String, enum: ["INTENT", "ACCEPTED", "FAILED", "UNKNOWN"], required: true }, providerMessageId: { type: String }, providerStatus: { type: Number }, deliveryStatus: { type: String, default: "UNCONFIRMED" }, lastEventAt: Date }, { ...options, collection: "guest_email_logs" });
const audit = new Schema({ weddingId: { type: Schema.Types.ObjectId, required: true }, actorType: { type: String, enum: ["USER", "GUEST"], required: true }, actorUserId: Schema.Types.ObjectId, actorGuestPartyId: Schema.Types.ObjectId, action: { type: String, required: true }, entityType: { type: String, default: "GUEST_PARTY" }, entityId: { type: Schema.Types.ObjectId, required: true }, outcome: { type: String, default: "SUCCESS" }, metadata: Schema.Types.Mixed, createdAt: { type: Date, required: true } }, { autoCreate: false, autoIndex: false, collection: "activities" });
const callback = new Schema({ eventId: { type: String, required: true }, providerMessageId: { type: String, required: true }, type: { type: String, required: true }, happenedAt: { type: Date, required: true } }, { ...options, collection: "guest_email_events" });
const upload = new Schema({ weddingId: { type: Schema.Types.ObjectId, required: true }, userId: { type: Schema.Types.ObjectId, required: true }, s3Key: { type: String, required: true }, mimeType: { type: String, required: true }, fileName: { type: String, required: true }, sizeBytes: { type: Number, required: true }, baseRevision: { type: String, default: null }, expiresAt: { type: Date, required: true }, completedAt: { type: Date, default: null } }, { ...options, collection: "wedding_card_uploads" });
const throttle = new Schema({ _id: String, count: Number, expiresAt: Date }, { autoCreate: false, autoIndex: false, collection: "guest_rate_limits" });
export function guestModels(db: Connection) {
  function model<S extends Schema>(name: string, schema: S): Model<InferSchemaType<S>> { return (db.models[name] ?? db.model(name, schema)) as Model<InferSchemaType<S>>; }
  return {
  Party: model("GuestParty", party), GuestSession: model("GuestSession", session),
  Delivery: model("GuestEmailLog", delivery), Audit: model("GuestActivity", audit),
  Callback: model("GuestEmailEvent", callback), Upload: model("WeddingCardUpload", upload), Throttle: model("GuestRateLimit", throttle),
}; }
export const guestIndexPlan = [
  { collection: "guest_parties", key: { weddingId: 1, operationId: 1 }, name: "guest_create_unique", unique: true },
  { collection: "guest_parties", key: { weddingId: 1, duplicateKey: 1 }, name: "guest_party_duplicate_unique", unique: true, partialFilterExpression: { deletedAt: null } },
  { collection: "guest_parties", key: { "access.tokenDigest": 1 }, name: "guest_access_unique", unique: true, partialFilterExpression: { "access.tokenDigest": { $type: "string" } } },
  { collection: "guest_parties", key: { weddingId: 1, deletedAt: 1, _id: 1 }, name: "guest_list" },
  { collection: "guest_parties", key: { weddingId: 1, "eventInvitations.eventId": 1 }, name: "guest_events" },
  { collection: "guest_sessions", key: { tokenDigest: 1 }, name: "guest_session_unique", unique: true },
  { collection: "guest_sessions", key: { expiresAt: 1 }, name: "guest_session_expiry", expireAfterSeconds: 0 },
  { collection: "guest_email_logs", key: { weddingId: 1, operationId: 1 }, name: "guest_send_unique", unique: true },
  { collection: "guest_email_logs", key: { weddingId: 1, partyId: 1, generation: 1 }, name: "guest_generation_send_unique", unique: true },
  { collection: "guest_email_logs", key: { providerMessageId: 1 }, name: "guest_provider_message", unique: true, partialFilterExpression: { providerMessageId: { $type: "string" } } },
  { collection: "guest_email_logs", key: { weddingId: 1, recipient: 1, createdAt: -1 }, name: "guest_recipient_send_rate" },
  { collection: "guest_email_events", key: { eventId: 1 }, name: "guest_callback_unique", unique: true },
  { collection: "guest_rate_limits", key: { expiresAt: 1 }, name: "guest_rate_expiry", expireAfterSeconds: 0 },
] as const;
