import "server-only";
import { resolveOrganizer, AuthError } from "../identity/service";
import { connectDatabase } from "../db/connection";
import { assertAdmin } from "./invitation-repository";
import { weddingModels } from "./models";
import { invitationModels } from "./invitation-models";
import type { PartnerState } from "@/shared/organizer-invites";

export async function getPartnerReminder(token: string | undefined) {
  const user = await resolveOrganizer(token); if (!user) throw new AuthError("SESSION_REQUIRED", 401, "Please sign in.");
  const { scope, adminSlot } = await assertAdmin(user.id);
  const { Wedding, Membership } = weddingModels(await connectDatabase()); const { Invite, Email } = invitationModels(await connectDatabase());
  const slot = adminSlot === "BRIDE" ? "GROOM" : "BRIDE";
  const wedding = await Wedding.findById(scope.weddingId).select("brideName groomName").lean(); if (!wedding) throw new Error("Wedding unavailable");
  if (await Membership.exists({ weddingId: scope.weddingId, role: "ADMIN", adminSlot: slot, status: "ACTIVE" })) return { state: "HIDDEN" as PartnerState };
  const invite = await Invite.findOne({ weddingId: scope.weddingId, role: "ADMIN", adminSlot: slot }).sort({ _id: -1 }).lean();
  let state: PartnerState = "INVITE";
  let sendStatus = "";
  if (invite && invite.status !== "REVOKED") {
    if (invite.status === "EXPIRED" || (invite.status === "PENDING" && invite.expiresAt <= new Date())) state = "EXPIRED";
    else if (invite.status === "PENDING") {
      sendStatus = (await Email.findOne({ weddingId: scope.weddingId, inviteId: invite._id }).select("providerStatus").lean())?.providerStatus ?? "UNKNOWN";
      state = sendStatus === "FAILED" ? "FAILED" : sendStatus === "ACCEPTED" ? "PENDING" : "UNKNOWN";
    } else state = "UNKNOWN";
  }
  await assertAdmin(user.id, scope);
  return { userId: user.id, weddingId: scope.weddingId, slot, name: slot === "BRIDE" ? wedding.brideName : wedding.groomName, state,
    fingerprint: `${invite?._id ?? "vacant"}:${invite?.status ?? "none"}:${state}:${sendStatus}` };
}
