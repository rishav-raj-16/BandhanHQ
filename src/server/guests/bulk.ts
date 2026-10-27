import "server-only";
import { z } from "zod";
import { digest, GuestError, guestActor, mutateGuest, recheckActor } from "./service";
import { assignment, guestId, parseGuestCsv, type PartyInput } from "@/shared/guests";
import { connectDatabase } from "../db/connection";
import { guestModels } from "./models";
const operation = (batch: string, index: string) => { const hex = digest(`${batch}:${index}`); return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`; };
export async function bulkGuests(token: string | undefined, raw: unknown) {
  const actor = await guestActor(token);
  const parsed = z.discriminatedUnion("action", [
    z.object({ action: z.literal("IMPORT"), operationId: z.uuid(), csv: z.string().max(256 * 1024) }).strict(),
    z.object({ action: z.literal("ASSIGN"), operationId: z.uuid(), ids: z.array(guestId).min(1).max(25), assignments: z.array(assignment).min(1).max(100) }).strict(),
    z.object({ action: z.literal("SEND_SELECTED"), operationId: z.uuid(), ids: z.array(guestId).min(1).max(10) }).strict(),
  ]).safeParse(raw);
  if (!parsed.success) throw new GuestError("VALIDATION_FAILED", 422, "Check the batch. Import up to 100 rows, assign up to 25 parties or send up to 10 invitations.");
  const command = parsed.data, results: { label: string; ok: boolean; message: string }[] = [];
  if (command.action === "IMPORT") {
    let inputs: PartyInput[]; try { inputs = parseGuestCsv(command.csv); } catch (e) { throw new GuestError("VALIDATION_FAILED", 422, (e as Error).message); }
    for (const [i, input] of inputs.entries()) {
      try { await mutateGuest(token, { action: "CREATE", operationId: operation(command.operationId, String(i)), input }); results.push({ label: input.displayName, ok: true, message: "Imported. No email sent." }); }
      catch (e) { results.push({ label: input.displayName, ok: false, message: e instanceof GuestError ? e.message : "Import could not be confirmed. Review the guest list." }); }
    }
  } else {
    if (new Set(command.ids).size !== command.ids.length) throw new GuestError("VALIDATION_FAILED", 422, "Choose each party once.");
    const { Party } = guestModels(await connectDatabase());
    for (const id of command.ids) {
      try {
        const row = await Party.findOne({ _id: id, weddingId: actor.weddingId, deletedAt: null }).lean(); if (!row) throw new GuestError("RESOURCE_NOT_FOUND", 404, "Party unavailable.");
        if (command.action === "SEND_SELECTED") {
          // Explicitly selected reissue: a digest cannot recover an old invitation link.
          const result = await mutateGuest(token, { action: "ISSUE", id, version: row.version, operationId: operation(command.operationId, id), send: true });
          const state = "emailStatus" in result ? String(result.emailStatus) : "UNKNOWN";
          results.push({ label: row.displayName, ok: state === "ACCEPTED", message: `Email ${state.toLowerCase()}. Provider acceptance is not inbox delivery.` });
        } else {
          const map = new Map(row.eventInvitations.map(e => [String(e.eventId), { eventId: String(e.eventId), invitedCountOverride: e.invitedCountOverride ?? null }]));
          for (const e of command.assignments) map.set(e.eventId, e);
          await mutateGuest(token, { action: "UPDATE", id, version: row.version, input: { displayName: row.displayName, primaryContactName: row.primaryContactName, email: row.emailNormalized, phone: row.phoneNormalized, relationship: row.relationship, side: row.side, defaultInvitedCount: row.defaultInvitedCount, notes: row.notes, eventInvitations: [...map.values()] } });
          results.push({ label: row.displayName, ok: true, message: "Events assigned. Existing responses preserved." });
        }
      } catch (e) { results.push({ label: id, ok: false, message: e instanceof GuestError ? e.message : "Outcome uncertain. Refresh before trying again." }); }
    }
  }
  await recheckActor(actor); return { results };
}
