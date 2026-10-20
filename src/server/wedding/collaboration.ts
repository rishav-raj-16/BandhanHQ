import "server-only";
import { createHmac } from "node:crypto";
import { type ClientSession } from "mongoose";
import { connectDatabase } from "../db/connection";
import { identityModels } from "../identity/models";
import { incrementBucket } from "../identity/repository";
import { AuthError, resolveOrganizer } from "../identity/service";
import { getAuthConfig } from "../identity/config";
import { invitationModels } from "./invitation-models";
import { weddingModels } from "./models";
import { assertAdmin, InvitationError } from "./invitation-repository";
import { findActiveMembership } from "./repository";
import { readHandoff } from "./invitation-handoff";

export async function throttleCollaboration(kind: "bootstrap" | "accept" | "remove", identity: string, limit: number, now = new Date()) {
  const ms = 900000; const start = new Date(Math.floor(now.getTime() / ms) * ms); const end = new Date(start.getTime() + ms);
  const key = createHmac("sha256", getAuthConfig().AUTH_RATE_LIMIT_SECRET).update(`collaboration-${kind}:${identity}`).digest("hex");
  if (await incrementBucket(key, start, end) > limit) throw new AuthError("RATE_LIMITED", 429, "Too many attempts. Please try again later.", Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 1000)));
}
const unavailable = (message = "This invitation is unavailable, expired, revoked or replaced. Ask the Admin for a fresh invitation."): never => { throw new InvitationError("INVITE_UNAVAILABLE", 410, message); };

export async function reviewInvitation(handoffToken: string | undefined, organizerToken: string | undefined) {
  const handoff = await readHandoff(handoffToken);
  if (!handoff) unavailable("Reopen the invitation from your email. The invitation review session may have expired.");
  const connection = await connectDatabase(); const { Invite } = invitationModels(connection); const { Wedding, Membership } = weddingModels(connection); const { User } = identityModels(connection);
  const invite = await Invite.findOne({ _id: handoff!.inviteId, tokenDigest: handoff!.inviteDigest }).lean();
  if (!invite || !["PENDING", "ACCEPTED"].includes(invite.status) || (invite.status === "PENDING" && invite.expiresAt <= new Date())) unavailable();
  const user = await resolveOrganizer(organizerToken);
  const identity = user ? await User.findOne({ _id: user.id, deletedAt: null }).select("emailNormalized").lean() : null;
  const matching = !!identity && identity.emailNormalized === invite!.emailNormalized;
  // A consumed credential discloses nothing unless the accepted organizer is currently authorized.
  if (invite!.status === "ACCEPTED" && (!matching || String(invite!.acceptedByUserId) !== user?.id || !await Membership.exists({ weddingId: invite!.weddingId, userId: user?.id, status: "ACTIVE", role: invite!.role, adminSlot: invite!.adminSlot }))) unavailable("This invitation was already used. Ask the Admin for a fresh invitation if access was removed.");
  const wedding = await Wedding.findById(invite!.weddingId).select("title brideName groomName").lean();
  if (!wedding) unavailable();
  const inviter = await User.findById(invite!.invitedByUserId).select("name").lean();
  const active = user ? await findActiveMembership(user.id) : null;
  const occupied = invite!.role === "ADMIN" && await Membership.exists({ weddingId: invite!.weddingId, role: "ADMIN", adminSlot: invite!.adminSlot, status: "ACTIVE", ...(user ? { userId: { $ne: user.id } } : {}) });
  const state = !user ? "SIGN_IN" : !matching ? "WRONG_ACCOUNT" : active && active.scope.weddingId !== String(invite!.weddingId) ? "OTHER_WEDDING" : invite!.status === "ACCEPTED" ? "ACCEPTED" : occupied ? "OCCUPIED" : active ? "ALREADY_MEMBER" : "READY";
  return { title: wedding!.title, brideName: wedding!.brideName, groomName: wedding!.groomName, inviter: inviter?.name ?? "Your wedding Admin", email: invite!.emailNormalized, role: invite!.role, adminSlot: invite!.adminSlot, expiresAt: invite!.expiresAt.toISOString(), state };
}

async function audit(session: ClientSession, weddingId: unknown, userId: string, entityId: unknown, action: "ORGANIZER_INVITE_ACCEPTED" | "MANAGER_REMOVED") {
  const { Activity } = invitationModels(await connectDatabase());
  await Activity.create([{ weddingId, actorType: "USER", actorUserId: userId, action, entityType: action === "MANAGER_REMOVED" ? "WEDDING_MEMBERSHIP" : "ORGANIZER_INVITE", entityId, outcome: "SUCCESS", createdAt: new Date() }], { session });
}
export async function acceptInvitation(organizerToken: string | undefined, handoffToken: string | undefined) {
  const user = await resolveOrganizer(organizerToken);
  if (!user) throw new AuthError("SESSION_REQUIRED", 401, "Sign in to accept this invitation.");
  await throttleCollaboration("accept", user.id, 10);
  const handoff = await readHandoff(handoffToken); if (!handoff) unavailable();
  const connection = await connectDatabase(); const { Invite } = invitationModels(connection); const { Wedding, Membership } = weddingModels(connection); const { User } = identityModels(connection);
  const session = await connection.startSession();
  try {
    await session.withTransaction(async () => {
      const first = await Invite.findOne({ _id: handoff!.inviteId, tokenDigest: handoff!.inviteDigest }).session(session).lean(); if (!first) unavailable();
      const wedding = await Wedding.findOneAndUpdate({ _id: first!.weddingId }, { $inc: { organizerInvitationRevision: 1 } }, { session, returnDocument: "after" }).lean(); if (!wedding) unavailable();
      const invite = await Invite.findOne({ _id: first!._id, tokenDigest: handoff!.inviteDigest }).session(session).lean(); if (!invite) unavailable();
      const identity = await User.findOne({ _id: user.id, deletedAt: null }).session(session).select("emailNormalized").lean();
      if (!identity || identity.emailNormalized !== invite!.emailNormalized) throw new InvitationError("INVITE_EMAIL_MISMATCH", 403, "This invitation belongs to a different email account. Switch accounts to continue.");
      const active = await Membership.findOne({ userId: user.id, status: "ACTIVE" }).session(session).lean();
      if (invite!.status === "ACCEPTED") {
        if (String(invite!.acceptedByUserId) === user.id && active && String(active.weddingId) === String(invite!.weddingId) && active.role === invite!.role && active.adminSlot === invite!.adminSlot) return;
        unavailable("This invitation was already used. Removed access needs a fresh invitation.");
      }
      if (invite!.status !== "PENDING" || invite!.expiresAt <= new Date() || handoff!.expiresAt <= new Date()) unavailable();
      if (active) throw new InvitationError("CONFLICT", 409, String(active.weddingId) === String(invite!.weddingId) ? "You already belong to this wedding." : "You may belong to only one active wedding. Your current membership has not changed.");
      if (invite!.role === "ADMIN" && await Membership.exists({ weddingId: invite!.weddingId, role: "ADMIN", adminSlot: invite!.adminSlot, status: "ACTIVE" }).session(session)) throw new InvitationError("CONFLICT", 409, "That Admin position has already joined.");
      const previous = await Membership.findOne({ weddingId: invite!.weddingId, userId: user.id }).session(session).lean();
      if (previous) {
        if (previous.status !== "REMOVED" || previous.role !== "MANAGER" || invite!.role !== "MANAGER") throw new InvitationError("CONFLICT", 409, "This invitation cannot change an existing organizer role.");
        await Membership.updateOne({ _id: previous._id, status: "REMOVED", role: "MANAGER" }, { $set: { status: "ACTIVE", removedAt: null, removedByUserId: null } }, { session });
      } else {
        await Membership.create([{ weddingId: invite!.weddingId, userId: user.id, role: invite!.role, adminSlot: invite!.adminSlot, status: "ACTIVE", joinedAt: new Date() }], { session });
      }
      await Invite.updateOne({ _id: invite!._id, status: "PENDING" }, { $set: { status: "ACCEPTED", acceptedByUserId: user.id, acceptedAt: new Date() } }, { session });
      await audit(session, invite!.weddingId, user.id, invite!._id, "ORGANIZER_INVITE_ACCEPTED");
    });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === 11000) throw new InvitationError("CONFLICT", 409, "Membership changed concurrently. Review your invitation again.");
    throw error;
  } finally { await session.endSession(); }
}

export async function removeManager(token: string | undefined, id: unknown) {
  const user = await resolveOrganizer(token); if (!user) throw new AuthError("SESSION_REQUIRED", 401, "Please sign in.");
  const member = await assertAdmin(user.id);
  if (typeof id !== "string" || !/^[a-f0-9]{24}$/.test(id)) throw new InvitationError("VALIDATION_FAILED", 422, "Choose a Manager membership.");
  await throttleCollaboration("remove", user.id, 20);
  const connection = await connectDatabase(); const { Wedding, Membership } = weddingModels(connection); const session = await connection.startSession();
  try {
    await session.withTransaction(async () => {
      if (!await Wedding.findOneAndUpdate({ _id: member.scope.weddingId }, { $inc: { organizerInvitationRevision: 1 } }, { session })) unavailable();
      await assertAdmin(user.id, member.scope, session);
      const target = await Membership.findOne({ _id: id, weddingId: member.scope.weddingId }).session(session).lean();
      if (!target) throw new InvitationError("RESOURCE_NOT_FOUND", 404, "Manager unavailable.");
      if (target.role !== "MANAGER") throw new InvitationError("ROLE_FORBIDDEN", 403, "Bride and Groom Admins cannot be removed or demoted.");
      if (target.status === "REMOVED") return;
      await Membership.updateOne({ _id: id, weddingId: member.scope.weddingId, role: "MANAGER", status: "ACTIVE" }, { $set: { status: "REMOVED", removedAt: new Date(), removedByUserId: user.id } }, { session });
      await audit(session, member.scope.weddingId, user.id, id, "MANAGER_REMOVED");
    });
  } finally { await session.endSession(); }
}
