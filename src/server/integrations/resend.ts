import "server-only";
import { z } from "zod";

const mailbox = z.string().max(320).refine((value) => {
  if (/[\r\n]/.test(value)) return false;
  const match = /^(?:[^<>]+ <([^<>]+)>|([^<>\s]+))$/.exec(value);
  return !!match && z.email().safeParse(match[1] ?? match[2]).success;
});

const configSchema = z.object({
  RESEND_API_KEY: z.string().regex(/^re_[A-Za-z0-9_-]+$/),
  RESEND_FROM_EMAIL: mailbox,
});

export function getResendConfig() {
  const parsed = configSchema.safeParse(process.env);
  // Never include validation input or credentials in errors.
  if (!parsed.success) throw new Error("Set a valid RESEND_API_KEY and RESEND_FROM_EMAIL in the server environment.");
  return { apiKey: parsed.data.RESEND_API_KEY, from: parsed.data.RESEND_FROM_EMAIL };
}

const messageSchema = z.object({
  to: z.email(),
  subject: z.string().min(1).max(998).regex(/^[^\r\n]+$/),
  text: z.string().min(1).max(100_000),
  html: z.string().min(1).max(100_000).optional(),
  tags: z.array(z.object({ name: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/), value: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/) }).strict()).max(5).optional(),
  idempotencyKey: z.string().min(1).max(256).regex(/^[A-Za-z0-9_:/.-]+$/),
}).strict();

export class ResendSendError extends Error {
  constructor(public readonly outcome: "rejected" | "unknown", public readonly status?: number) {
    super(outcome === "unknown"
      ? "Email acceptance is unknown. Reconcile before retrying; preserve the send identity."
      : "Resend rejected the email. Check sender verification, credentials and recipient restrictions.");
    this.name = "ResendSendError";
  }
}

/** Transport only. Feature services must authorize recipients and persist send intent first.
 * Provider acceptance does not mean delivery. Never automatically retry ambiguous requests.
 */
export async function sendEmail(input: z.infer<typeof messageSchema>): Promise<{ providerMessageId: string }> {
  const parsed = messageSchema.safeParse(input);
  if (!parsed.success) throw new Error("Invalid email message or send identity.");
  const message = parsed.data;
  const config = getResendConfig();
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": message.idempotencyKey,
      },
      body: JSON.stringify({ from: config.from, to: [message.to], subject: message.subject, text: message.text, ...(message.html ? { html: message.html } : {}), ...(message.tags ? { tags: message.tags } : {}) }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ResendSendError("unknown");
  }
  if (!response.ok) {
    throw new ResendSendError(response.status >= 500 || response.status === 408 ? "unknown" : "rejected", response.status);
  }
  try {
    const result = z.object({ id: z.string().min(1) }).parse(await response.json());
    return { providerMessageId: result.id };
  } catch {
    throw new ResendSendError("unknown");
  }
}
