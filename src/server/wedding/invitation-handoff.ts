import "server-only";
import { randomBytes } from "node:crypto";
import { digestToken } from "../identity/service";
import { connectDatabase } from "../db/connection";
import { invitationModels } from "./invitation-models";
import { InvitationError } from "./invitation-repository";

export const invitationCookieName = () => process.env.NODE_ENV === "production" ? "__Host-bandhanhq_invitation" : "bandhanhq_invitation";
export const invitationCookieOptions = (expires: Date) => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", expires });
export async function readHandoff(token: string | undefined, now = new Date()) {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const { Handoff } = invitationModels(await connectDatabase());
  return Handoff.findOne({ tokenDigest: digestToken(token), expiresAt: { $gt: now } }).select("+inviteDigest").lean();
}
export async function hasInvitationHandoff(token: string | undefined) {
  const handoff = await readHandoff(token); if (!handoff) return false;
  return !!await invitationModels(await connectDatabase()).Invite.exists({ _id: handoff.inviteId, tokenDigest: handoff.inviteDigest, status: "PENDING", expiresAt: { $gt: new Date() } });
}
export async function establishInvitationHandoff(raw: unknown, now = new Date()) {
  if (typeof raw !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(raw)) throw new InvitationError("INVITE_UNAVAILABLE", 410, "This invitation is unavailable. Reopen the latest invitation email.");
  const { Invite, Handoff } = invitationModels(await connectDatabase());
  const digest = digestToken(raw);
  const invite = await Invite.findOne({ tokenDigest: digest, status: { $in: ["PENDING", "ACCEPTED"] } }).lean();
  if (!invite || (invite.status === "PENDING" && invite.expiresAt <= now)) throw new InvitationError("INVITE_UNAVAILABLE", 410, "This invitation is expired, revoked or replaced. Ask the Admin for a fresh invitation.");
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(now.getTime() + 30 * 60000);
  await Handoff.create({ tokenDigest: digestToken(token), inviteId: invite._id, inviteDigest: digest, createdAt: now, expiresAt: expires });
  return { token, expires };
}
