import { z } from "zod";

// A calendar day, never a browser-local instant. setUTCFullYear also handles years 0001–0099.
export function calendarDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1) return null;
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return date.toISOString().slice(0, 10) === value ? date : null;
}

const text = (label: string, max: number) => z.string().trim().min(1, `${label} is required.`).max(max, `Use at most ${max} characters.`);
export const weddingInput = z.object({
  adminSlot: z.enum(["BRIDE", "GROOM"], { error: "Choose Bride or Groom." }),
  brideName: text("Bride’s name", 120),
  groomName: text("Groom’s name", 120),
  title: text("Workspace name", 160),
  weddingDate: z.string().refine(value => calendarDate(value) !== null, "Choose a real calendar date."),
  city: z.string().trim().max(120, "Use at most 120 characters.").default(""),
  country: z.string().trim().max(120, "Use at most 120 characters.").default(""),
}).strict();

export type WeddingInput = z.infer<typeof weddingInput>;
export type WeddingField = keyof WeddingInput;
export type WeddingResult = { ok: true } | { ok: false; message: string; fields?: Partial<Record<WeddingField, string>> };
export type Workspace = {
  id: string; title: string; brideName: string; groomName: string; weddingDate: string;
  city: string; country: string; role: "ADMIN" | "MANAGER"; adminSlot: "BRIDE" | "GROOM" | null;
  /** Server-derived creator eligibility, not authorization evidence. */
  creationCelebrationPending?: boolean;
};

export type TeamMember = { id: string; name: string | null; role: "ADMIN" | "MANAGER"; adminSlot: "BRIDE" | "GROOM" | null; isYou: boolean };
export type TeamRoster = { members: TeamMember[]; hasMoreManagers: boolean };

export function formatWeddingDate(value: string) {
  const date = calendarDate(value);
  return date ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date) : "Date not selected";
}

export function suggestedWeddingTitle(bride: string, groom: string, version = 0) {
  if (!bride.trim() || !groom.trim()) return "";
  const couple = `${bride.trim()} & ${groom.trim()}`;
  return [`${couple}’s Wedding`, `${couple} — Our Forever Begins`, `Celebrating ${couple}`][((version % 3) + 3) % 3].slice(0, 160);
}

export function coupleInitials(bride: string, groom: string) {
  const first = (name: string) => [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(name.trim())][0]?.segment.toLocaleUpperCase("en") ?? "";
  return [first(bride), first(groom)].filter(Boolean).join("&") || "♡";
}
