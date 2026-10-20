import { z } from "zod";
export type PartnerState = "HIDDEN" | "INVITE" | "PENDING" | "EXPIRED" | "FAILED" | "UNKNOWN";
export type InvitationReview = { title: string; brideName: string; groomName: string; inviter: string; email: string; role: "ADMIN" | "MANAGER"; adminSlot: "BRIDE" | "GROOM" | null; expiresAt: string; state: "SIGN_IN" | "WRONG_ACCOUNT" | "OTHER_WEDDING" | "OCCUPIED" | "ALREADY_MEMBER" | "ACCEPTED" | "READY" };

export const issueInviteInput = z.object({
  kind: z.enum(["PARTNER", "MANAGER"]),
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  operationId: z.uuid(),
}).strict();
export const manageInviteInput = z.object({
  action: z.enum(["REVOKE", "REISSUE"]),
  id: z.string().regex(/^[a-f0-9]{24}$/),
  operationId: z.uuid(),
}).strict();
export type InvitationView = {
  id: string; email: string; role: "ADMIN" | "MANAGER"; adminSlot: "BRIDE" | "GROOM" | null;
  status: "PENDING" | "EXPIRED" | "REVOKED" | "ACCEPTED";
  issuedAt: string; expiresAt: string;
  sendStatus: "REQUESTED" | "ACCEPTED" | "FAILED" | "UNKNOWN";
  replacementId: string | null;
};
