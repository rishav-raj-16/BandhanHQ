import "server-only";
import { Webhook } from "svix";
import { z } from "zod";
import { connectDatabase } from "../db/connection";
import { guestModels } from "./models";
import { GuestError } from "./service";
export function verifyGuestWebhook(payload: string, headers: Record<string, string>, secret = process.env.RESEND_WEBHOOK_SECRET) {
  if (!secret) throw new GuestError("DEPENDENCY_UNAVAILABLE", 503, "Email callbacks are not configured.");
  try { new Webhook(secret).verify(payload, headers); return JSON.parse(payload) as unknown; } catch { throw new GuestError("INVALID_SIGNATURE", 400, "Invalid email callback."); }
}
export async function processGuestWebhook(payload: string, headers: Record<string, string>) {
  const verified = verifyGuestWebhook(payload, headers);
  const data = z.object({ type: z.string().max(100), created_at: z.iso.datetime(), data: z.object({ email_id: z.string().min(1).max(200), tags: z.record(z.string(), z.string()).optional() }) }).safeParse(verified);
  if (!data.success) throw new GuestError("INVALID_REQUEST", 400, "Invalid email callback.");
  const taggedId = data.data.data.tags?.bandhan_guest_send;
  if (!taggedId || !/^[a-f0-9]{24}$/i.test(taggedId)) return { received: true };
  const eventId = headers["svix-id"]; if (!eventId || eventId.length > 200) throw new GuestError("INVALID_REQUEST", 400, "Invalid callback identity.");
  const { type, created_at, data: { email_id } } = data.data;
  const db = await connectDatabase(), { Delivery, Callback, Party } = guestModels(db), session = await db.startSession();
  try { await session.withTransaction(async () => {
    if (await Callback.exists({ eventId }).session(session)) return;
    const delivery = await Delivery.findOne({ _id: taggedId, $or: [{ providerMessageId: email_id }, { providerMessageId: { $exists: false } }] }).session(session).lean();
    // Unmatched callbacks retry: provider events can arrive before the send response is persisted.
    if (!delivery) throw new GuestError("CALLBACK_PENDING", 503, "Email is not yet reconciled.");
    await Delivery.updateOne({ _id: delivery._id }, { $set: { providerMessageId: email_id, state: "ACCEPTED" } }, { session });
    await Party.updateOne({ _id: delivery.partyId, weddingId: delivery.weddingId, invitationState: "NOT_SENT" }, { $set: { invitationState: "SENT", invitationSentAt: new Date(created_at) } }, { session });
    await Callback.create([{ eventId, providerMessageId: email_id, type, happenedAt: new Date(created_at) }], { session });
    const status = ({ "email.delivered": "DELIVERED", "email.bounced": "BOUNCED", "email.complained": "COMPLAINED", "email.failed": "FAILED", "email.delivery_delayed": "DELAYED" } as Record<string, string>)[type];
    // Arrival order does not rewrite more recent provider state. OPENED never changes product Viewed.
    if (status && (!delivery.lastEventAt || delivery.lastEventAt <= new Date(created_at))) await Delivery.updateOne({ _id: delivery._id }, { $set: { deliveryStatus: status, lastEventAt: new Date(created_at) } }, { session });
  }); return { received: true }; } catch (e) { if ((e as { code?: number }).code === 11000) return { received: true }; throw e; } finally { await session.endSession(); }
}
