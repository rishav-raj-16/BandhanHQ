import { z } from "zod";
import { calendarDate } from "./wedding";

export const eventStatuses = ["UPCOMING", "ONGOING", "COMPLETED"] as const;
export const eventStatusLabel = { UPCOMING: "Upcoming", ONGOING: "Ongoing", COMPLETED: "Completed" };
export function validTimeZone(value: string) {
  try { new Intl.DateTimeFormat("en", { timeZone: value }).format(); return true; } catch { return false; }
}
function wallTime(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, era: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = (type: string) => parts.find(part => part.type === type)!.value;
  const utc = new Date(0);
  const year = Number(get("year"));
  utc.setUTCFullYear(get("era") === "BC" ? 1 - year : year, Number(get("month")) - 1, Number(get("day")));
  utc.setUTCHours(Number(get("hour")), Number(get("minute")), 0, 0);
  return utc.toISOString().slice(0, -8);
}
/** Reject nonexistent or repeated DST wall times rather than silently move an event. */
export function eventInstant(value: string, timeZone: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) || !calendarDate(value.slice(0, 10)) || !validTimeZone(timeZone)) return null;
  const hour = Number(value.slice(11, 13)), minute = Number(value.slice(14));
  if (hour > 23 || minute > 59) return null;
  const naive = new Date(`${value}:00.000Z`).getTime();
  const offsets = new Set<number>();
  for (let hours = -36; hours <= 36; hours += 6) {
    const stamp = naive + hours * 3600000;
    offsets.add(new Date(`${wallTime(new Date(stamp), timeZone)}:00.000Z`).getTime() - stamp);
  }
  const candidates = [...offsets].map(offset => new Date(naive - offset)).filter(date => wallTime(date, timeZone) === value);
  return candidates.length === 1 ? candidates[0] : null;
}
const short = z.string().trim().max(160);
const streamFields = { liveEnabled: z.boolean().default(false), youtubeUrl: z.string().trim().max(500).default(""), liveTitle: short.default("") };
export const liveStreamInput = z.object(streamFields).strict().superRefine((input, ctx) => {
  if (input.liveEnabled && !youtubeVideoUrl(input.youtubeUrl)) ctx.addIssue({ code: "custom", path: ["youtubeUrl"], message: "Enter a YouTube watch, live or youtu.be video URL." });
});
export type LiveStreamInput = z.infer<typeof liveStreamInput>;
export const eventInput = z.object({
  name: z.string().trim().min(1, "Enter an event name.").max(160),
  startLocal: z.string(), endLocal: z.string().default(""),
  timeZone: z.string().max(100).refine(validTimeZone, "Choose a valid time zone."),
  venueName: short.default(""), address: z.string().trim().max(500).default(""),
  city: short.default(""), state: short.default(""), postalCode: z.string().trim().max(32).default(""), country: short.default(""),
  description: z.string().trim().max(3000).default(""),
  status: z.enum(eventStatuses).default("UPCOMING"),
  ...streamFields,
  isPrimary: z.boolean().default(false),
}).strict().superRefine((input, ctx) => {
  const start = eventInstant(input.startLocal, input.timeZone);
  const end = input.endLocal ? eventInstant(input.endLocal, input.timeZone) : null;
  if (!start) ctx.addIssue({ code: "custom", path: ["startLocal"], message: "Choose a real, unambiguous date and time in this time zone." });
  if (input.endLocal && (!end || (start && end <= start))) ctx.addIssue({ code: "custom", path: ["endLocal"], message: "End must be a real, unambiguous time after the start." });
  if (input.liveEnabled && !youtubeVideoUrl(input.youtubeUrl)) ctx.addIssue({ code: "custom", path: ["youtubeUrl"], message: "Enter a YouTube watch, live or youtu.be video URL." });
});
export function youtubeVideoUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const host = url.hostname.toLowerCase();
    let id: string | null = null;
    if (host === "youtu.be") id = url.pathname.slice(1);
    else if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)) {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      else id = /^\/(?:live|embed)\/([^/]+)$/.exec(url.pathname)?.[1] ?? null;
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : null;
  } catch { return null; }
}
export type EventInput = z.infer<typeof eventInput>;
export type WeddingEvent = EventInput & { id: string; version: number; startAt: string; endAt: string | null };
export type EventList = { items: WeddingEvent[]; nextCursor: string | null; primaryEventId: string | null };
export const emptyEvent: EventInput = { name: "", startLocal: "", endLocal: "", timeZone: "Asia/Kolkata", venueName: "", address: "", city: "", state: "", postalCode: "", country: "", description: "", status: "UPCOMING", liveEnabled: false, youtubeUrl: "", liveTitle: "", isPrimary: false };
export function eventDateLabel(event: Pick<WeddingEvent, "startAt" | "timeZone">) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: event.timeZone, day: "numeric", month: "long", year: "numeric" }).format(new Date(event.startAt));
}
export function eventTimeLabel(instant: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-IN", { timeZone, hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(instant));
}
