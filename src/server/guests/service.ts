import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Types, type ClientSession } from "mongoose";
import { z } from "zod";
import { connectDatabase } from "../db/connection";
import { resolveOrganizer, AuthError } from "../identity/service";
import { findActiveMembership } from "../wedding/repository";
import { weddingModels } from "../wedding/models";
import { eventModels } from "../events/models";
import { guestModels } from "./models";
import { guestCommand, guestId, partyDuplicateKey, validateAttendance, type GuestPage, type GuestSummary, type PartyInput } from "@/shared/guests";
import { getAuthConfig } from "../identity/config";
import { ResendSendError, sendEmail } from "../integrations/resend";

export class GuestError extends Error { constructor(public code: string, public status: number, message: string) { super(message); } }
export function notFound(): never { throw new GuestError("RESOURCE_NOT_FOUND", 404, "This invitation is unavailable."); };
export function conflict(): never { throw new GuestError("CONFLICT", 409, "This record changed. Refresh before continuing."); };
export const digest = (token: string) => createHash("sha256").update(token).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
export async function guestActor(token: string | undefined) {
  const user = await resolveOrganizer(token); if (!user) throw new AuthError("SESSION_REQUIRED", 401, "Please sign in.");
  const member = await findActiveMembership(user.id); if (!member) throw new GuestError("ROLE_FORBIDDEN", 403, "An active wedding membership is required.");
  return { user, weddingId: member.scope.weddingId };
}
export async function recheckActor(actor: Awaited<ReturnType<typeof guestActor>>, session?: ClientSession) {
  const current = await findActiveMembership(actor.user.id, session);
  if (!current || current.scope.weddingId !== actor.weddingId) throw new GuestError("ROLE_FORBIDDEN", 403, "Your wedding access has changed.");
}
export async function organizerTransaction<T>(token: string | undefined, work: (context: Awaited<ReturnType<typeof guestActor>>, session: ClientSession) => Promise<T>) {
  const actor = await guestActor(token), db = await connectDatabase(), session = await db.startSession(); let result!: T;
  try { await session.withTransaction(async () => {
    if (!await weddingModels(db).Wedding.findOneAndUpdate({ _id: actor.weddingId }, { $inc: { organizerInvitationRevision: 1 } }, { session })) notFound();
    await recheckActor(actor, session); result = await work(actor, session);
  }); return result; } finally { await session.endSession(); }
}
export async function auditParty(weddingId: string, userId: string | null, partyId: string, action: string, metadata: unknown, session?: ClientSession) {
  const { Audit } = guestModels(await connectDatabase());
  await Audit.create([{ weddingId, actorType: userId ? "USER" : "GUEST", ...(userId ? { actorUserId: userId } : { actorGuestPartyId: partyId }), entityId: partyId, action, metadata, createdAt: new Date() }], { session });
}
async function verifyAssignments(weddingId: string, input: PartyInput, session: ClientSession, retainedIds: string[] = []) {
  const ids = input.eventInvitations.map(e => e.eventId).filter(id => !retainedIds.includes(id));
  if (ids.length !== await eventModels(await connectDatabase()).Event.countDocuments({ weddingId, _id: { $in: ids }, deletedAt: null }).session(session)) throw new GuestError("VALIDATION_FAILED", 422, "Choose available events from this wedding.");
}
function inputValues(input: PartyInput) { const { email, phone, eventInvitations: _events, ...rest } = input; void _events; return { ...rest, emailNormalized: email, phoneNormalized: phone, duplicateKey: partyDuplicateKey(input) }; }
export async function mutateGuest(token: string | undefined, raw: unknown) {
  const parsed = guestCommand.safeParse(raw); if (!parsed.success) throw new GuestError("VALIDATION_FAILED", 422, parsed.error.issues[0]?.message ?? "Check guest details.");
  const command = parsed.data; const db = await connectDatabase(), { Party, Delivery } = guestModels(db); let issued: string | undefined;
  const result = await organizerTransaction(token, async (actor, session) => {
    const scope = { weddingId: actor.weddingId, deletedAt: null };
    if (command.action === "CREATE") {
      const previous = await Party.findOne({ weddingId: actor.weddingId, operationId: command.operationId }).session(session).lean();
      if (previous) { if (previous.deletedAt) notFound(); return { id: String(previous._id), replayed: true }; }
      await verifyAssignments(actor.weddingId, command.input, session);
      const id = new Types.ObjectId();
      await Party.create([{ ...inputValues(command.input), _id: id, weddingId: actor.weddingId, operationId: command.operationId, eventInvitations: command.input.eventInvitations }], { session });
      await auditParty(actor.weddingId, actor.user.id, String(id), "GUEST_CREATED", {}, session); return { id: String(id) };
    }
    const row = await Party.findOne({ ...scope, _id: command.id }).session(session).lean(); if (!row) notFound();
    if (command.action === "SEND") {
      if (row.access?.revokedAt || !row.access?.tokenDigest || digest(command.token) !== row.access.tokenDigest) notFound();
      await reserveSend(actor.weddingId, row, command.operationId, session); await auditParty(actor.weddingId, actor.user.id, command.id, "GUEST_EMAIL_REQUESTED", {}, session); issued = command.token; return { id: command.id, send: true };
    }
    if (command.action === "ISSUE") {
      const replay = await Delivery.findOne({ weddingId: actor.weddingId, operationId: command.operationId }).session(session).lean();
      if (replay) { if (String(replay.partyId) !== command.id) conflict(); return { id: command.id, replayed: true, emailStatus: replay.state }; }
    }
    if (row.version !== command.version) conflict();
    const now = new Date();
    if (command.action === "UPDATE") {
      await verifyAssignments(actor.weddingId, command.input, session, row.eventInvitations.map(e => String(e.eventId)));
      const removed = row.eventInvitations.filter(e => !command.input.eventInvitations.some(n => String(e.eventId) === n.eventId));
      if (removed.some(e => e.rsvpStatus !== "PENDING")) throw new GuestError("CONFLICT", 409, "Reset the event response to Pending before removing its assignment. Response history is retained in the audit record.");
      const entries = command.input.eventInvitations.map(e => {
        const old = row.eventInvitations.find(o => String(o.eventId) === e.eventId);
        if (old && old.attendingCount > (e.invitedCountOverride ?? command.input.defaultInvitedCount)) throw new GuestError("CONFLICT", 409, "Correct the existing attendance before lowering this allowance.");
        return { eventId: e.eventId, invitedCountOverride: e.invitedCountOverride, rsvpStatus: old?.rsvpStatus ?? "PENDING", attendingCount: old?.attendingCount ?? 0, respondedAt: old?.respondedAt ?? null, message: old?.message ?? "" };
      });
      await Party.updateOne({ ...scope, _id: row._id, version: command.version }, { $set: { ...inputValues(command.input), eventInvitations: entries }, $inc: { version: 1 } }, { session });
    } else if (command.action === "CORRECT") {
      const entry = row.eventInvitations.find(e => String(e.eventId) === command.eventId); if (!entry || !await eventModels(db).Event.exists({ weddingId: actor.weddingId, _id: command.eventId, deletedAt: null }).session(session)) notFound();
      try { validateAttendance(command.response, entry.invitedCountOverride ?? row.defaultInvitedCount); } catch (e) { throw new GuestError("VALIDATION_FAILED", 422, (e as Error).message); }
      await Party.updateOne({ ...scope, _id: row._id, version: command.version, "eventInvitations.eventId": command.eventId }, { $set: { "eventInvitations.$.rsvpStatus": command.response.status, "eventInvitations.$.attendingCount": command.response.attendingCount, "eventInvitations.$.message": command.response.message, "eventInvitations.$.respondedAt": now, invitationState: "RSVP_RECEIVED" }, $inc: { version: 1 } }, { session });
      await auditParty(actor.weddingId, actor.user.id, command.id, "GUEST_RSVP_CORRECTED", { eventId: command.eventId, previous: { status: entry.rsvpStatus, attendingCount: entry.attendingCount }, next: command.response }, session);
    } else if (command.action === "ISSUE") {
      if (!await eventModels(db).Event.exists({ weddingId: actor.weddingId, _id: { $in: row.eventInvitations.map(e => e.eventId) }, deletedAt: null }).session(session)) throw new GuestError("VALIDATION_FAILED", 422, "Assign an available event before issuing an invitation.");
      issued = newToken(); const generation = randomUUID();
      await Party.updateOne({ ...scope, _id: row._id, version: command.version }, { $set: { access: { tokenDigest: digest(issued), issuedAt: now, revokedAt: null, generation } }, $inc: { version: 1 } }, { session });
      if (command.send) await reserveSend(actor.weddingId, { ...row, access: { generation } }, command.operationId, session);
    } else {
      await Party.updateOne({ ...scope, _id: row._id, version: command.version }, { $set: { "access.revokedAt": now, ...(command.action === "DELETE" ? { deletedAt: now, deletedByUserId: actor.user.id } : {}) }, $inc: { version: 1 } }, { session });
    }
    await auditParty(actor.weddingId, actor.user.id, command.id, `GUEST_${command.action}`, {}, session);
    return { id: command.id, ...(issued ? { token: issued, link: `${getAuthConfig().origin}/i/${issued}` } : {}), send: command.action === "ISSUE" && command.send };
  }).catch(error => { if (error?.code === 11000) throw new GuestError("CONFLICT", 409, "This party or send already exists. Refresh to see its current status."); throw error; });
  if ("send" in result && result.send && issued) return { ...result, ...(await deliverGuest(token, result.id, issued)) };
  return result;
}
// One durable intent per credential generation. Unknown/abandoned intents can never be blindly retried.
async function reserveSend(weddingId: string, row: { _id: Types.ObjectId; emailNormalized?: string; access?: { generation?: string | null } | null }, operationId: string, session: ClientSession) {
  const { Delivery } = guestModels(await connectDatabase());
  if (!row.emailNormalized) throw new GuestError("VALIDATION_FAILED", 422, "Add an email address or copy a secure invitation link.");
  if (!row.access?.generation) notFound();
  const previous = await Delivery.findOne({ weddingId, partyId: row._id, generation: row.access?.generation }).session(session).lean();
  if (previous) return;
  const recent = new Date(Date.now() - 3600000);
  if (await Delivery.countDocuments({ weddingId, recipient: row.emailNormalized, createdAt: { $gte: recent } }).session(session) >= 5 || await Delivery.countDocuments({ weddingId, createdAt: { $gte: recent } }).session(session) >= 200) throw new GuestError("RATE_LIMITED", 429, "Invitation sending is temporarily limited. Please try again later.");
  await Delivery.create([{ weddingId, partyId: row._id, operationId, generation: row.access?.generation, recipient: row.emailNormalized, state: "INTENT" }], { session });
}
async function deliverGuest(token: string | undefined, id: string, rawToken: string) {
  const actor = await guestActor(token), db = await connectDatabase(), { Party, Delivery } = guestModels(db);
  const party = await Party.findOne({ _id: id, weddingId: actor.weddingId, deletedAt: null, "access.tokenDigest": digest(rawToken), "access.revokedAt": null }).lean(); if (!party) notFound();
  // Atomic ownership claim before network I/O; even a process crash leaves UNKNOWN and cannot cause a duplicate send.
  const intent = await Delivery.findOneAndUpdate({ weddingId: actor.weddingId, partyId: id, generation: party.access?.generation, state: "INTENT" }, { $set: { state: "UNKNOWN" } }, { returnDocument: "after" }).lean();
  if (!intent) return { emailStatus: "ALREADY_REQUESTED", message: "This invitation already has a send request. Review its status before reissuing." };
  const wedding = await weddingModels(db).Wedding.findOne({ _id: actor.weddingId }).select("title brideName groomName").lean(); if (!wedding) notFound();
  await recheckActor(actor);

  try {
    const result = await sendEmail({ to: intent.recipient, subject: `${process.env.BANDHANHQ_ENV === "production" ? "" : "[BandhanHQ Development Test] "}You’re invited — ${wedding.title}`, text: `${party.displayName},\n\n${wedding.brideName} & ${wedding.groomName} invite you to celebrate with them. View your invitation and respond for your family:\n\n${getAuthConfig().origin}/i/${rawToken}\n\nKeep this private link safe. Anyone with it can respond for your party. No account is needed.`, tags: [{ name: "bandhan_guest_send", value: String(intent._id) }], idempotencyKey: `guest/${intent._id}` });
    await Delivery.updateOne({ _id: intent._id }, { $set: { state: "ACCEPTED", providerMessageId: result.providerMessageId } });
    await Party.updateOne({ _id: party._id, weddingId: actor.weddingId, invitationState: "NOT_SENT" }, { $set: { invitationState: "SENT", invitationSentAt: new Date() } });
    return { emailStatus: "ACCEPTED", message: "Your invitation is on its way. Delivery hasn’t been confirmed yet; the guest may also need to check Spam." };
  } catch (error) {
    const state = error instanceof ResendSendError && error.outcome === "rejected" ? "FAILED" : "UNKNOWN";
    await Delivery.updateOne({ _id: intent._id, providerMessageId: { $exists: false } }, { $set: { state, ...(error instanceof ResendSendError && error.status ? { providerStatus: error.status } : {}) } });
    return { emailStatus: state, message: state === "FAILED" ? "Email was rejected. Check delivery settings before explicitly reissuing." : "Sending could not be confirmed. Do not resend until the provider status is checked." };
  }
}
export async function guestSummary(weddingId: string): Promise<GuestSummary> {
  const db = await connectDatabase(), { Party } = guestModels(db);
  const scope = { weddingId: new Types.ObjectId(weddingId), deletedAt: null };
  const [counts, events, grouped] = await Promise.all([
    Party.aggregate([{ $match: scope }, { $group: { _id: null, parties: { $sum: 1 }, invitedPeople: { $sum: "$defaultInvitedCount" }, sent: { $sum: { $cond: [{ $ne: [{ $ifNull: ["$invitationSentAt", null] }, null] }, 1, 0] } }, viewed: { $sum: { $cond: [{ $in: ["$invitationState", ["VIEWED", "RSVP_RECEIVED"]] }, 1, 0] } }, respondedParties: { $sum: { $cond: [{ $eq: ["$invitationState", "RSVP_RECEIVED"] }, 1, 0] } } } }]),
    eventModels(db).Event.find({ weddingId, deletedAt: null }).sort({ startAt: 1 }).select("name").limit(101).lean(),
    Party.aggregate([{ $match: scope }, { $unwind: "$eventInvitations" }, { $group: { _id: "$eventInvitations.eventId", invitedParties: { $sum: 1 }, invitedPeople: { $sum: { $ifNull: ["$eventInvitations.invitedCountOverride", "$defaultInvitedCount"] } }, pending: { $sum: { $cond: [{ $eq: ["$eventInvitations.rsvpStatus", "PENDING"] }, 1, 0] } }, attendingParties: { $sum: { $cond: [{ $eq: ["$eventInvitations.rsvpStatus", "ATTENDING"] }, 1, 0] } }, confirmedPeople: { $sum: { $cond: [{ $eq: ["$eventInvitations.rsvpStatus", "ATTENDING"] }, "$eventInvitations.attendingCount", 0] } }, declinedParties: { $sum: { $cond: [{ $eq: ["$eventInvitations.rsvpStatus", "NOT_ATTENDING"] }, 1, 0] } } } }]),
  ]);
  if (events.length > 100) throw new GuestError("LIMIT_EXCEEDED", 409, "This wedding exceeds the 100-event invitation limit.");
  const stats = counts[0] ?? { parties: 0, invitedPeople: 0, sent: 0, viewed: 0, respondedParties: 0 };
  return { parties: stats.parties, invitedPeople: stats.invitedPeople, sent: stats.sent, viewed: stats.viewed, respondedParties: stats.respondedParties, events: events.map(e => { const r = grouped.find(g => String(g._id) === String(e._id)); return { id: String(e._id), name: e.name, invitedParties: r?.invitedParties ?? 0, invitedPeople: r?.invitedPeople ?? 0, pending: r?.pending ?? 0, attendingParties: r?.attendingParties ?? 0, confirmedPeople: r?.confirmedPeople ?? 0, declinedParties: r?.declinedParties ?? 0 }; }) };
}
export async function listGuests(token: string | undefined, raw: unknown): Promise<GuestPage> {
  const actor = await guestActor(token), db = await connectDatabase(), { Party, Delivery } = guestModels(db);
  const q = z.object({ search: z.string().max(160).default(""), side: z.enum(["", "BRIDE", "GROOM", "COMMON"]).default(""), state: z.enum(["", "NOT_SENT", "SENT", "VIEWED", "RSVP_RECEIVED"]).default(""), event: z.union([guestId, z.literal("")]).default(""), rsvp: z.enum(["", "PENDING", "ATTENDING", "NOT_ATTENDING"]).default(""), cursor: z.union([guestId, z.literal("")]).default("") }).strict().safeParse(raw);
  if (!q.success) throw new GuestError("INVALID_REQUEST", 400, "Check guest filters."); const query = q.data;
  const filter: Record<string, unknown> = { weddingId: actor.weddingId, deletedAt: null };
  if (query.cursor) filter._id = { $gt: query.cursor }; if (query.side) filter.side = query.side; if (query.state) filter.invitationState = query.state;
  if (query.event || query.rsvp) filter.eventInvitations = { $elemMatch: { ...(query.event ? { eventId: new Types.ObjectId(query.event) } : {}), ...(query.rsvp ? { rsvpStatus: query.rsvp } : {}) } };
  if (query.search) { const pattern = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); filter.$or = ["displayName", "primaryContactName", "emailNormalized"].map(field => ({ [field]: { $regex: pattern, $options: "i" } })); }
  const [rows, summary, wedding] = await Promise.all([Party.find(filter).sort({ _id: 1 }).limit(31).lean(), guestSummary(actor.weddingId), weddingModels(db).Wedding.findOne({ _id: actor.weddingId }).select("weddingCard").lean()]);
  const page = rows.slice(0, 30), logs = await Delivery.aggregate([{ $match: { weddingId: new Types.ObjectId(actor.weddingId), partyId: { $in: page.map(r => r._id) } } }, { $sort: { _id: -1 } }, { $group: { _id: "$partyId", record: { $first: "$$ROOT" } } }, { $replaceRoot: { newRoot: "$record" } }]);
  await recheckActor(actor);
  return { items: page.map(row => { const log = logs.find(l => String(l.partyId) === String(row._id)); return { id: String(row._id), displayName: row.displayName, primaryContactName: row.primaryContactName, email: row.emailNormalized ?? "", phone: row.phoneNormalized ?? "", relationship: row.relationship ?? "", side: row.side, defaultInvitedCount: row.defaultInvitedCount, notes: row.notes ?? "", version: row.version, invitationState: row.invitationState, accessState: row.access?.revokedAt ? "REVOKED" : row.access?.tokenDigest ? "ACTIVE" : "NOT_ISSUED", emailStatus: log?.state ?? "NOT_REQUESTED", deliveryStatus: log?.deliveryStatus ?? "UNCONFIRMED", lastEmailId: log ? String(log._id) : null, eventInvitations: row.eventInvitations.map(e => ({ eventId: String(e.eventId), invitedCountOverride: e.invitedCountOverride ?? null, rsvpStatus: e.rsvpStatus, attendingCount: e.attendingCount, message: e.message ?? "", respondedAt: e.respondedAt?.toISOString() ?? null })) }; }), nextCursor: rows.length > 30 ? String(page.at(-1)!._id) : null, summary, events: summary.events.map(e => ({ id: e.id, name: e.name })), card: wedding?.weddingCard ? { fileName: wedding.weddingCard.fileName!, mimeType: wedding.weddingCard.mimeType!, sizeBytes: wedding.weddingCard.sizeBytes!, revision: wedding.weddingCard.revision! } : null, storageConfigured: !!process.env.S3_CARD_BUCKET && !!process.env.AWS_REGION };
}
