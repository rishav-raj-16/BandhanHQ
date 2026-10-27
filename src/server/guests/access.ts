import "server-only";
import { createHmac } from "node:crypto";
import { connectDatabase } from "../db/connection";
import { guestModels } from "./models";
import { digest, newToken, notFound, GuestError, conflict, auditParty } from "./service";
import { weddingModels } from "../wedding/models";
import { eventModels } from "../events/models";
import { getAuthConfig } from "../identity/config";
import { guestId, rsvpInput, validateAttendance, type GuestInvitation } from "@/shared/guests";
import { youtubeVideoUrl } from "@/shared/events";
import { z } from "zod";
export const GUEST_SESSION_SECONDS = 7 * 24 * 60 * 60;
export const guestCookieName = () => process.env.NODE_ENV === "production" ? "__Host-bandhanhq_guest" : "bandhanhq_guest";
export const guestCookieOptions = (expires: Date) => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", expires });
export async function guestThrottle(network: string, operation: string, max = 40) {
  const now = Date.now(), window = 15 * 60 * 1000;
  const key = createHmac("sha256", getAuthConfig().AUTH_RATE_LIMIT_SECRET).update(`${operation}:${network}:${Math.floor(now / window)}`).digest("hex");
  const { Throttle } = guestModels(await connectDatabase());
  const row = await Throttle.findOneAndUpdate({ _id: key }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now + window * 2) } }, { upsert: true, returnDocument: "after" }).lean();
  if (!row || row.count! > max) throw new GuestError("RATE_LIMITED", 429, "Too many requests. Please try again later.");
}
export async function bootstrapGuest(rawToken: string, network: string) {
  await guestThrottle(network, "bootstrap");
  if (!/^[A-Za-z0-9_-]{43}$/.test(rawToken)) notFound();
  const db = await connectDatabase(), { Party, GuestSession } = guestModels(db);
  const party = await Party.findOne({ "access.tokenDigest": digest(rawToken), "access.revokedAt": null, deletedAt: null }).select("weddingId access").lean();
  if (!party || !party.access?.generation || !await weddingModels(db).Wedding.exists({ _id: party.weddingId })) notFound();
  const token = newToken(), expires = new Date(Date.now() + GUEST_SESSION_SECONDS * 1000);
  await GuestSession.create({ weddingId: party.weddingId, partyId: party._id, generation: party.access.generation, tokenDigest: digest(token), expiresAt: expires });
  return { token, expires };
}
export async function resolveGuest(token: string | undefined) {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new GuestError("SESSION_REQUIRED", 401, "Open your invitation link to continue.");
  const db = await connectDatabase(), { Party, GuestSession } = guestModels(db);
  const session = await GuestSession.findOne({ tokenDigest: digest(token), expiresAt: { $gt: new Date() }, revokedAt: null }).lean();
  if (!session) throw new GuestError("SESSION_REQUIRED", 401, "Your guest session has ended. Open your invitation link again.");
  const party = await Party.findOne({ _id: session.partyId, weddingId: session.weddingId, deletedAt: null, "access.generation": session.generation, "access.revokedAt": null }).lean();
  if (!party || !await weddingModels(db).Wedding.exists({ _id: session.weddingId })) notFound();
  return { party, session, weddingId: String(session.weddingId) };
}
export async function guestInvitation(token: string | undefined): Promise<GuestInvitation> {
  const context = await resolveGuest(token), db = await connectDatabase(), { Party } = guestModels(db);
  const wedding = await weddingModels(db).Wedding.findOne({ _id: context.weddingId }).select("title brideName groomName weddingDate primaryEventId weddingCard").lean(); if (!wedding) notFound();
  const events = await eventModels(db).Event.find({ weddingId: context.weddingId, deletedAt: null, _id: { $in: [...context.party.eventInvitations.map(e => e.eventId), ...(wedding.primaryEventId ? [wedding.primaryEventId] : [])] } }).sort({ startAt: 1 }).limit(101).lean();
  await Party.updateOne({ _id: context.party._id, weddingId: context.weddingId, deletedAt: null, "access.generation": context.session.generation, "access.revokedAt": null, invitationState: { $in: ["NOT_SENT", "SENT"] } }, { $set: { invitationState: "VIEWED", invitationViewedAt: new Date() } });
  await resolveGuest(token);
  return { partyName: context.party.displayName, version: context.party.version, wedding: { title: wedding.title, brideName: wedding.brideName, groomName: wedding.groomName, date: wedding.weddingDate.toISOString().slice(0, 10) }, card: wedding.weddingCard ? { fileName: wedding.weddingCard.fileName! } : null, events: events.map(e => {
    const entry = context.party.eventInvitations.find(r => String(r.eventId) === String(e._id));
    const basic = { id: String(e._id), name: e.name, startLocal: e.startLocal, startAt: e.startAt.toISOString(), timeZone: e.timeZone, ...(e.liveStream?.enabled && youtubeVideoUrl(e.liveStream.youtubeUrl ?? "") ? { streamUrl: youtubeVideoUrl(e.liveStream.youtubeUrl!)! } : {}), invited: !!entry };
    return entry ? { ...basic, description: e.description ?? "", venue: [e.venue?.name, e.venue?.address, e.venue?.city, e.venue?.state, e.venue?.postalCode, e.venue?.country].filter(Boolean).join(", "), allowance: entry.invitedCountOverride ?? context.party.defaultInvitedCount, response: { eventId: String(entry.eventId), invitedCountOverride: entry.invitedCountOverride ?? null, rsvpStatus: entry.rsvpStatus, attendingCount: entry.attendingCount, message: entry.message ?? "", respondedAt: entry.respondedAt?.toISOString() ?? null } } : basic;
  }) };
}
export async function guestRsvp(token: string | undefined, raw: unknown) {
  const command = z.object({ eventId: guestId, version: z.number().int().positive(), response: rsvpInput }).strict().safeParse(raw);
  if (!command.success) throw new GuestError("VALIDATION_FAILED", 422, "Check your response and attendance count.");
  const context = await resolveGuest(token), db = await connectDatabase(), { Party } = guestModels(db), session = await db.startSession();
  try { await session.withTransaction(async () => {
    // Serialize with organizer assignment edits, event deletion, and credential revocation.
    if (!await weddingModels(db).Wedding.findOneAndUpdate({ _id: context.weddingId }, { $inc: { organizerInvitationRevision: 1 } }, { session })) notFound();
    const row = await Party.findOne({ _id: context.party._id, weddingId: context.weddingId, deletedAt: null, "access.generation": context.session.generation, "access.revokedAt": null }).session(session).lean(); if (!row) notFound();
    if (!await guestModels(db).GuestSession.exists({ _id: context.session._id, revokedAt: null, expiresAt: { $gt: new Date() } }).session(session)) throw new GuestError("SESSION_REQUIRED", 401, "Open your invitation link again.");
    const c = command.data, entry = row.eventInvitations.find(e => String(e.eventId) === c.eventId);
    if (!entry || !await eventModels(db).Event.exists({ _id: c.eventId, weddingId: context.weddingId, deletedAt: null }).session(session)) notFound();
    if (row.version !== c.version) {
      if (entry.rsvpStatus === c.response.status && entry.attendingCount === c.response.attendingCount && (entry.message ?? "") === c.response.message) return;
      conflict();
    }
    try { validateAttendance(c.response, entry.invitedCountOverride ?? row.defaultInvitedCount); } catch (e) { throw new GuestError("VALIDATION_FAILED", 422, (e as Error).message); }
    await Party.updateOne({ _id: row._id, weddingId: context.weddingId, version: c.version, "eventInvitations.eventId": c.eventId }, { $set: { "eventInvitations.$.rsvpStatus": c.response.status, "eventInvitations.$.attendingCount": c.response.attendingCount, "eventInvitations.$.message": c.response.message, "eventInvitations.$.respondedAt": new Date(), invitationState: "RSVP_RECEIVED" }, $inc: { version: 1 } }, { session });
    await auditParty(context.weddingId, null, String(row._id), "GUEST_RSVP_UPDATED", { eventId: c.eventId, previous: { status: entry.rsvpStatus, attendingCount: entry.attendingCount }, next: c.response }, session);
  }); return { saved: true }; } finally { await session.endSession(); }
}
