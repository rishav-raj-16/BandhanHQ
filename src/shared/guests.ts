import { z } from "zod";

export const guestId = z.string().regex(/^[a-f\d]{24}$/i);
export const capacity = z.number().int().min(1).max(1000);
export const assignment = z.object({ eventId: guestId, invitedCountOverride: capacity.nullable().default(null) }).strict();
export const partyInput = z.object({
  displayName: z.string().trim().min(1).max(160), primaryContactName: z.string().trim().min(1).max(120),
  email: z.union([z.email().max(254), z.literal("")]).transform(v => v.trim().toLowerCase()).default(""),
  phone: z.string().trim().max(40).default(""), relationship: z.string().trim().max(120).default(""),
  side: z.enum(["BRIDE", "GROOM", "COMMON"]).default("COMMON"), defaultInvitedCount: capacity,
  notes: z.string().trim().max(3000).default(""), eventInvitations: z.array(assignment).max(100).default([]),
}).strict().refine(v => new Set(v.eventInvitations.map(e => e.eventId)).size === v.eventInvitations.length, "Choose each event once.");
export const rsvpInput = z.object({ status: z.enum(["PENDING", "ATTENDING", "NOT_ATTENDING"]), attendingCount: z.number().int().min(0).max(1000), message: z.string().trim().max(1000).default("") }).strict()
  .refine(v => v.status === "ATTENDING" ? v.attendingCount >= 1 : v.attendingCount === 0, "Enter a valid attendance count.");
export const guestCommand = z.discriminatedUnion("action", [
  z.object({ action: z.literal("CREATE"), operationId: z.uuid(), input: partyInput }).strict(),
  z.object({ action: z.literal("UPDATE"), id: guestId, version: z.number().int().positive(), input: partyInput }).strict(),
  z.object({ action: z.literal("DELETE"), id: guestId, version: z.number().int().positive() }).strict(),
  z.object({ action: z.literal("REVOKE"), id: guestId, version: z.number().int().positive() }).strict(),
  z.object({ action: z.literal("ISSUE"), id: guestId, version: z.number().int().positive(), operationId: z.uuid(), send: z.boolean() }).strict(),
  z.object({ action: z.literal("SEND"), id: guestId, token: z.string().regex(/^[A-Za-z0-9_-]{43}$/), operationId: z.uuid() }).strict(),
  z.object({ action: z.literal("CORRECT"), id: guestId, version: z.number().int().positive(), eventId: guestId, response: rsvpInput }).strict(),
]);
export type PartyInput = z.infer<typeof partyInput>;
export type RsvpInput = z.infer<typeof rsvpInput>;
export type GuestEventResponse = { eventId: string; invitedCountOverride: number | null; rsvpStatus: RsvpInput["status"]; attendingCount: number; message: string; respondedAt: string | null };
export type PartyView = Omit<PartyInput, "eventInvitations"> & { id: string; version: number; eventInvitations: GuestEventResponse[]; invitationState: string; accessState: "NOT_ISSUED" | "ACTIVE" | "REVOKED"; emailStatus: string; deliveryStatus: string; lastEmailId: string | null };
export type GuestSummary = { parties: number; invitedPeople: number; sent: number; viewed: number; respondedParties: number; events: { id: string; name: string; invitedParties: number; invitedPeople: number; pending: number; attendingParties: number; confirmedPeople: number; declinedParties: number }[] };
export type GuestPage = { items: PartyView[]; nextCursor: string | null; summary: GuestSummary; events: { id: string; name: string }[]; card: { fileName: string; mimeType: string; sizeBytes: number; revision: string } | null; storageConfigured: boolean };
export type GuestInvitation = { partyName: string; version: number; wedding: { title: string; brideName: string; groomName: string; date: string }; events: { id: string; name: string; startLocal: string; startAt: string; timeZone: string; streamUrl?: string; description?: string; venue?: string; invited: boolean; allowance?: number; response?: GuestEventResponse }[]; card: { fileName: string } | null };

// Quoted CSV including embedded commas/newlines. No formula execution; imported cells are text.
export function parseGuestCsv(text: string): PartyInput[] {
  if (new TextEncoder().encode(text).length > 256 * 1024) throw Error("CSV must be at most 256 KiB.");
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') { if (quoted && text[i + 1] === '"') { cell += '"'; i++; } else if (!cell || quoted) quoted = !quoted; else throw Error("Invalid CSV quoting."); }
    else if (c === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((c === "\n" || c === "\r") && !quoted) { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); if (row.some(v => v.trim())) rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (quoted) throw Error("Unclosed CSV quote."); row.push(cell); if (row.some(v => v.trim())) rows.push(row);
  if (rows.length < 2 || rows.length > 101) throw Error("Import 1–100 parties at a time.");
  const headers = rows.shift()!.map(v => v.replace(/^\uFEFF/, "").trim());
  const allowed = ["displayName", "primaryContactName", "email", "phone", "relationship", "side", "defaultInvitedCount", "notes"];
  if (headers.some(h => !allowed.includes(h)) || new Set(headers).size !== headers.length || !["displayName", "primaryContactName", "defaultInvitedCount"].every(h => headers.includes(h))) throw Error("Use the supplied CSV headers.");
  const seen = new Set<string>();
  return rows.map((r, i) => {
    if (r.length !== headers.length) throw Error(`Row ${i + 2}: incorrect column count.`);
    const raw = Object.fromEntries(headers.map((h, j) => [h, r[j].trim()]));
    const result = partyInput.safeParse({ ...raw, defaultInvitedCount: Number(raw.defaultInvitedCount) });
    if (!result.success) throw Error(`Row ${i + 2}: ${result.error.issues[0]?.message}`);
    const key = partyDuplicateKey(result.data); if (seen.has(key)) throw Error(`Row ${i + 2}: duplicate party.`); seen.add(key); return result.data;
  });
}
export function partyDuplicateKey(input: Pick<PartyInput, "displayName" | "primaryContactName" | "email">) { return JSON.stringify([input.displayName, input.primaryContactName, input.email].map(v => v.trim().toLowerCase())); }
export function validateAttendance(response: RsvpInput, allowance: number) { if (response.attendingCount > allowance) throw Error("Attendance exceeds this event’s invitation allowance."); }
