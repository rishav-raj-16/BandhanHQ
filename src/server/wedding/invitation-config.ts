import "server-only";
import { z } from "zod";
import { getAuthConfig } from "../identity/config";

export function invitationConfig() {
  const limits = z.object({
    INVITE_ORGANIZER_ATTEMPTS: z.coerce.number().int().min(1).max(100).default(10),
    INVITE_RECIPIENT_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(3),
    INVITE_WINDOW_SECONDS: z.coerce.number().int().min(60).max(86400).default(3600),
  }).safeParse(process.env);
  if (!limits.success) throw new Error("Invitation limits are not configured correctly.");
  // Existing trusted canonical origin, never the request Host or browser input.
  const { origin, AUTH_RATE_LIMIT_SECRET } = getAuthConfig();
  if (!["development", "test"].includes(process.env.BANDHANHQ_ENV ?? "")) throw new Error("Invitation preview requires development/test infrastructure.");
  const recipients = (process.env.INVITE_TEST_RECIPIENTS ?? "").split(",").map(email => email.trim().toLowerCase()).filter(Boolean);
  if (recipients.some(email => !z.email().safeParse(email).success)) throw new Error("Invitation test recipients are invalid.");
  return { ...limits.data, origin, secret: AUTH_RATE_LIMIT_SECRET, recipients };
}
