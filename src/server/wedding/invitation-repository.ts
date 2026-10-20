import "server-only";
import { Types, type ClientSession } from "mongoose";
import { connectDatabase } from "../db/connection";
import { weddingModels } from "./models";
import { invitationModels } from "./invitation-models";
import { findActiveMembership, type WeddingScope } from "./repository";

export class InvitationError extends Error {
  constructor(readonly code: string, readonly status: number, message: string) { super(message); }
}
const conflict = (message: string): never => { throw new InvitationError("CONFLICT", 409, message); };
export async function assertAdmin(userId: string, expected?: WeddingScope, session?: ClientSession) {
  const membership = await findActiveMembership(userId, session);
  if (!membership || (expected && expected.weddingId !== membership.scope.weddingId)) throw new InvitationError("MEMBERSHIP_REQUIRED", 403, "An active wedding membership is required.");
  if (membership.role !== "ADMIN") throw new InvitationError("ROLE_FORBIDDEN", 403, "Only Admins can manage organizer invitations.");
  return membership;
}

export async function listInvitations(scope: WeddingScope, cursor?: string) {
  const { Invite, Email } = invitationModels(await connectDatabase());
  const rows = await Invite.find({ weddingId: scope.weddingId, ...(cursor ? { _id: { $lt: cursor } } : {}) }).sort({ _id: -1 }).limit(21).lean();
  const visible = rows.slice(0, 20);
  const emails = await Email.find({ weddingId: scope.weddingId, inviteId: { $in: visible.map(row => row._id) } }).select("inviteId providerStatus").lean();
  return { rows: visible.map(row => ({ ...row, sendStatus: emails.find(email => String(email.inviteId) === String(row._id))?.providerStatus ?? "UNKNOWN" })), nextCursor: rows.length > 20 ? String(visible.at(-1)!._id) : null };
}

export async function findOperation(scope: WeddingScope, operationId: string) {
  const { Invite } = invitationModels(await connectDatabase());
  return Invite.findOne({ weddingId: scope.weddingId, operationId }).lean();
}

export async function mutateInvitation(input: {
  scope: WeddingScope; userId: string; operationId: string; now: Date;
  action: "ISSUE" | "REISSUE" | "REVOKE"; targetId?: string; kind?: "PARTNER" | "MANAGER";
  email?: string; id: Types.ObjectId; digest: string;
}) {
  const connection = await connectDatabase();
  const { Invite, Email, Activity } = invitationModels(connection);
  const { Wedding, Membership } = weddingModels(connection);
  const session = await connection.startSession();
  try {
    return await session.withTransaction(async () => {
      // Serialize invitation lifecycle/slot decisions per wedding. Future acceptance must use this same lock.
      const wedding = await Wedding.findOneAndUpdate({ _id: input.scope.weddingId }, { $inc: { organizerInvitationRevision: 1 } }, { session, returnDocument: "after" }).lean();
      if (!wedding) conflict("Wedding unavailable.");
      const membership = await assertAdmin(input.userId, input.scope, session);
      const existing = await Invite.findOne({ weddingId: input.scope.weddingId, operationId: input.operationId }).session(session).lean();
      if (existing) {
        if (input.action === "REVOKE" || (input.action === "REISSUE" ? String(existing.supersedesId) !== input.targetId : existing.emailNormalized !== input.email || existing.role !== (input.kind === "PARTNER" ? "ADMIN" : "MANAGER"))) conflict("This submission identity was already used. Refresh and try again.");
        return { invite: existing, send: false, weddingTitle: wedding!.title };
      }
      let target = null;
      if (input.action !== "ISSUE") {
        target = await Invite.findOne({ _id: input.targetId, weddingId: input.scope.weddingId }).session(session).lean();
        if (!target) throw new InvitationError("RESOURCE_NOT_FOUND", 404, "Invitation unavailable.");
        if (input.action === "REVOKE" && target.status === "REVOKED") return { invite: target, send: false, weddingTitle: wedding!.title };
        if (target.status === "ACCEPTED") conflict("Accepted invitations cannot be changed.");
        if (input.action === "REISSUE" && target.replacementId) conflict("A replacement already exists. Refresh the invitation list.");
        if (input.action === "REVOKE") {
          await Invite.updateOne({ _id: target._id, weddingId: input.scope.weddingId }, { $set: { status: "REVOKED", revokedAt: input.now } }, { session });
          await Activity.create([{ weddingId: input.scope.weddingId, actorType: "USER", actorUserId: input.userId, action: "ORGANIZER_INVITE_REVOKED", entityType: "ORGANIZER_INVITE", entityId: target._id, outcome: "SUCCESS", createdAt: input.now }], { session });
          return { invite: target, send: false, weddingTitle: wedding!.title };
        }
      }
      const email = target?.emailNormalized ?? input.email!;
      const role = target?.role ?? (input.kind === "PARTNER" ? "ADMIN" : "MANAGER");
      const slot = role === "ADMIN" ? (target?.adminSlot ?? (membership.adminSlot === "BRIDE" ? "GROOM" : "BRIDE")) : null;
      if (role === "ADMIN" && (!membership.adminSlot || slot === membership.adminSlot)) conflict("The partner Admin position is unavailable.");
      if (role === "ADMIN" && await Membership.exists({ weddingId: input.scope.weddingId, role: "ADMIN", adminSlot: slot, status: "ACTIVE" }).session(session)) conflict("That Admin position has already joined.");
      // Do not disclose another wedding's membership. Same-wedding joined identities cannot be invited again.
      const joined = await Membership.aggregate([
        { $match: { weddingId: new Types.ObjectId(input.scope.weddingId), status: "ACTIVE" } },
        { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "identity" } },
        { $match: { "identity.emailNormalized": email } }, { $limit: 1 }, { $project: { _id: 1 } },
      ]).session(session);
      if (joined.length) conflict("That organizer has already joined this wedding.");
      await Invite.updateMany({ weddingId: input.scope.weddingId, status: "PENDING", expiresAt: { $lte: input.now } }, { $set: { status: "EXPIRED" } }, { session });
      if (target) await Invite.updateOne({ _id: target._id, weddingId: input.scope.weddingId }, { $set: { status: "REVOKED", revokedAt: input.now, replacementId: input.id } }, { session });
      if (await Invite.exists({ weddingId: input.scope.weddingId, status: "PENDING", $or: [{ emailNormalized: email }, ...(slot ? [{ role: "ADMIN", adminSlot: slot }] : [])] }).session(session)) conflict("A pending invitation already exists for this email or Admin position. Use its reissue action.");
      const [invite] = await Invite.create([{
        _id: input.id, weddingId: input.scope.weddingId, emailNormalized: email, role, adminSlot: slot,
        tokenDigest: input.digest, status: "PENDING", issuedAt: input.now, expiresAt: new Date(input.now.getTime() + 7 * 86400000),
        invitedByUserId: input.userId, operationId: input.operationId, ...(target ? { supersedesId: target._id } : {}),
      }], { session });
      await Email.create([{ weddingId: input.scope.weddingId, inviteId: input.id, type: "ORGANIZER_INVITE", recipientEmailNormalized: email,
        sentByUserId: input.userId, idempotencyKey: `organizer-invite/${input.id}`, providerStatus: "REQUESTED" }], { session });
      await Activity.create([{ weddingId: input.scope.weddingId, actorType: "USER", actorUserId: input.userId, action: target ? "ORGANIZER_INVITE_REISSUED" : "ORGANIZER_INVITED", entityType: "ORGANIZER_INVITE", entityId: input.id, outcome: "SUCCESS", createdAt: input.now }], { session });
      return { invite: invite.toObject(), send: true, weddingTitle: wedding!.title };
    });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === 11000) conflict("An invitation was already created. Refresh before trying again.");
    throw error;
  } finally { await session.endSession(); }
}

export async function recordSend(scope: WeddingScope, id: string, outcome: "ACCEPTED" | "FAILED" | "UNKNOWN", providerMessageId?: string, errorCode?: string) {
  const { Email } = invitationModels(await connectDatabase());
  await Email.updateOne({ weddingId: scope.weddingId, inviteId: id, providerStatus: "REQUESTED" }, { $set: { providerStatus: outcome, ...(providerMessageId ? { providerMessageId } : {}), ...(errorCode ? { errorCode } : {}) } });
}
export async function readTarget(scope: WeddingScope, id: string) {
  const { Invite } = invitationModels(await connectDatabase());
  return Invite.findOne({ weddingId: scope.weddingId, _id: id }).lean();
}
// Narrow bearer bootstrap exception: only a generic validity result, no invitation identity/PII.
export async function previewValidity(digest: string, now: Date) {
  const { Invite } = invitationModels(await connectDatabase());
  return !!await Invite.exists({ tokenDigest: digest, status: "PENDING", expiresAt: { $gt: now } });
}
