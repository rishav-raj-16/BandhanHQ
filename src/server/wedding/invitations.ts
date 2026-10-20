import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { Types } from "mongoose";
import { AuthError, digestToken, resolveOrganizer } from "../identity/service";
import { incrementBucket } from "../identity/repository";
import { getResendConfig, ResendSendError, sendEmail } from "../integrations/resend";
import { issueInviteInput, manageInviteInput, type InvitationView } from "@/shared/organizer-invites";
import { invitationConfig } from "./invitation-config";
import { invitationEmail } from "./invitation-email";
import * as repository from "./invitation-repository";

export { InvitationError } from "./invitation-repository";

async function adminContext(token: string | undefined) {
  const user = await resolveOrganizer(token);
  if (!user) throw new AuthError("SESSION_REQUIRED", 401, "Please sign in to continue.");
  const membership = await repository.assertAdmin(user.id);
  return { user, scope: membership.scope };
}

async function throttle(userId: string, email: string, now: Date) {
  const config = invitationConfig();
  const ms = config.INVITE_WINDOW_SECONDS * 1000;
  const start = new Date(Math.floor(now.getTime() / ms) * ms);
  const end = new Date(start.getTime() + ms);
  const key = (kind: string, value: string) => createHmac("sha256", config.secret).update(`organizer-invite-${kind}:${value}`).digest("hex");
  const [actor, recipient] = await Promise.all([
    incrementBucket(key("actor", userId), start, end), incrementBucket(key("recipient", email), start, end),
  ]);
  if (actor > config.INVITE_ORGANIZER_ATTEMPTS || recipient > config.INVITE_RECIPIENT_ATTEMPTS) throw new AuthError("RATE_LIMITED", 429, "Too many invitation attempts. Please try again later.", Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 1000)));
}

export async function listOrganizerInvitations(token: string | undefined, cursor?: string) {
  const { user, scope } = await adminContext(token);
  if (cursor && !/^[a-f0-9]{24}$/.test(cursor)) throw new repository.InvitationError("INVALID_REQUEST", 400, "Invalid invitation cursor.");
  const { rows, nextCursor } = await repository.listInvitations(scope, cursor);
  await repository.assertAdmin(user.id, scope);
  const now = Date.now();
  const invitations: InvitationView[] = rows.map(row => ({ id: String(row._id), email: row.emailNormalized,
    role: row.role, adminSlot: row.adminSlot, status: row.status === "PENDING" && row.expiresAt.getTime() <= now ? "EXPIRED" : row.status,
    issuedAt: row.issuedAt.toISOString(), expiresAt: row.expiresAt.toISOString(),
    sendStatus: row.sendStatus, replacementId: row.replacementId ? String(row.replacementId) : null,
  }));
  return { invitations, nextCursor };
}

export async function manageOrganizerInvitation(token: string | undefined, input: unknown, mode: "ISSUE" | "MANAGE", now = new Date()) {
  const { user, scope } = await adminContext(token);
  const parsed = mode === "ISSUE" ? issueInviteInput.safeParse(input) : manageInviteInput.safeParse(input);
  if (!parsed.success) throw new AuthError("VALIDATION_FAILED", 422, "Enter a valid email address and invitation action.");
  const data = parsed.data;
  const action = "kind" in data ? "ISSUE" : data.action;
  let email = "email" in data ? data.email : undefined;
  if ("id" in data) {
    const target = await repository.readTarget(scope, data.id);
    if (!target) throw new repository.InvitationError("RESOURCE_NOT_FOUND", 404, "Invitation unavailable.");
    email = target.emailNormalized;
  }
  if (action !== "REVOKE") {
    const config = invitationConfig();
    if (!config.recipients.includes(email!)) throw new repository.InvitationError("RECIPIENT_RESTRICTED", 422, "Development preview sends are limited to explicitly authorized test recipients.");
    getResendConfig(); // Fail before creating durable send intent on missing configuration.
    await throttle(user.id, email!, now);
  }
  const raw = randomBytes(32).toString("base64url");
  const result = await repository.mutateInvitation({ scope, userId: user.id, operationId: data.operationId, now, action,
    id: new Types.ObjectId(), digest: digestToken(raw), ...("kind" in data ? { kind: data.kind, email: data.email } : { targetId: data.id }),
  });
  if (!result) throw new Error("Invitation operation unavailable.");
  if (!result.send) return { message: action === "REVOKE" ? "Invitation revoked." : "This submission was already recorded. Check its email status; no duplicate email was sent." };
  const invite = result.invite;
  const config = invitationConfig();
  // Fragment never reaches HTTP access logs/referrers. The landing page removes it before lookup.
  const link = `${config.origin}/join#${raw}`;
  let status: "ACCEPTED" | "FAILED" | "UNKNOWN" = "UNKNOWN";
  let providerId: string | undefined;
  let errorCode: string | undefined;
  try {
    const message = invitationEmail({ inviter: user.name, title: result.weddingTitle,
      position: invite.role === "ADMIN" ? `${invite.adminSlot === "BRIDE" ? "Bride" : "Groom"} Admin` : "a wedding Manager", link, expiresAt: invite.expiresAt });
    const sent = await sendEmail({ ...message, to: invite.emailNormalized, idempotencyKey: `organizer-invite/${invite._id}` });
    status = "ACCEPTED"; providerId = sent.providerMessageId;
  } catch (error) {
    status = error instanceof ResendSendError && error.outcome === "rejected" ? "FAILED" : "UNKNOWN";
    errorCode = status === "FAILED" ? "PROVIDER_REJECTED" : "OUTCOME_UNKNOWN";
  }
  try { await repository.recordSend(scope, String(invite._id), status, providerId, errorCode); }
  catch { return { message: "Invitation created. The email outcome could not be saved; treat it as unknown. Do not blindly resend. Refresh to review the recorded invitation." }; }
  return { message: status === "ACCEPTED" ? "Invitation created. Resend accepted the email request; inbox delivery is not yet confirmed."
    : status === "FAILED" ? "Invitation created, but Resend rejected the email request. The invitation remains pending. Review configuration before reissuing."
      : "Invitation created. Email acceptance is unknown. Check the provider and inbox before choosing to reissue a replacement link." };
}

export async function organizerInvitationPreview(input: unknown) {
  if (typeof input !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(input)) return false;
  return repository.previewValidity(digestToken(input), new Date());
}
