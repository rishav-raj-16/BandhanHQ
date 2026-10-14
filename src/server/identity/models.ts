import "server-only";
import { Schema, type Connection } from "mongoose";

const userSchema = new Schema({
  name: { type: String, required: true },
  emailNormalized: { type: String, required: true },
  passwordHash: { type: String, required: true, select: false },
  authVersion: { type: Number, required: true, default: 0 },
  deletedAt: { type: Date, default: null },
}, { timestamps: true, autoIndex: false, autoCreate: false, collection: "users" });

const sessionSchema = new Schema({
  tokenDigest: { type: String, required: true, select: false },
  userId: { type: Schema.Types.ObjectId, required: true },
  authVersion: { type: Number, required: true },
  createdAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
}, { autoIndex: false, autoCreate: false, collection: "organizer_sessions" });

const counterSchema = new Schema({
  key: { type: String, required: true },
  windowStart: { type: Date, required: true },
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true },
}, { autoIndex: false, autoCreate: false, collection: "auth_abuse_counters" });

export function identityModels(connection: Connection) {
  return {
    User: connection.models.OrganizerUser ?? connection.model("OrganizerUser", userSchema),
    Session: connection.models.OrganizerSession ?? connection.model("OrganizerSession", sessionSchema),
    Counter: connection.models.AuthAbuseCounter ?? connection.model("AuthAbuseCounter", counterSchema),
  };
}

export const identityIndexPlan = [
  { collection: "users", key: { emailNormalized: 1 }, name: "user_email_unique", unique: true },
  { collection: "organizer_sessions", key: { tokenDigest: 1 }, name: "organizer_session_digest_unique", unique: true },
  { collection: "organizer_sessions", key: { userId: 1 }, name: "organizer_session_user" },
  { collection: "organizer_sessions", key: { expiresAt: 1 }, name: "organizer_session_expiry", expireAfterSeconds: 0 },
  { collection: "auth_abuse_counters", key: { key: 1, windowStart: 1 }, name: "auth_counter_bucket_unique", unique: true },
  { collection: "auth_abuse_counters", key: { expiresAt: 1 }, name: "auth_counter_expiry", expireAfterSeconds: 0 },
] as const;
