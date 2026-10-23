import { describe, expect, it } from "vitest";
import { emptyEvent, eventInput, eventInstant, liveStreamInput, youtubeVideoUrl } from "../../src/shared/events";

describe("event input and time zones", () => {
  it("validates the narrow central livestream settings without event or ownership changes", () => {
    expect(liveStreamInput.safeParse({ liveEnabled: true, youtubeUrl: "https://youtu.be/AaBbCcDdEe1", liveTitle: "Our ceremony" }).success).toBe(true);
    expect(liveStreamInput.safeParse({ liveEnabled: false }).success).toBe(true);
    expect(liveStreamInput.safeParse({ liveEnabled: true, youtubeUrl: "https://youtube.com.evil.invalid/watch?v=AaBbCcDdEe1" }).success).toBe(false);
    expect(liveStreamInput.safeParse({ liveEnabled: false, weddingId: "forged" }).success).toBe(false);
    expect(liveStreamInput.safeParse({ liveEnabled: false, name: "Change event" }).success).toBe(false);
  });
  it("preserves India local time independently of the machine time zone", () => {
    expect(eventInstant("2027-02-10T18:30", "Asia/Kolkata")?.toISOString()).toBe("2027-02-10T13:00:00.000Z");
    expect(eventInstant("2027-02-10T00:15", "Asia/Kolkata")?.toISOString()).toBe("2027-02-09T18:45:00.000Z");
  });
  it("validates real calendar days, zone names and clock ranges", () => {
    for (const value of ["2027-02-29T10:00", "2027-01-01T24:00", "2027-01-01T10:60", "garbage"]) expect(eventInstant(value, "Asia/Kolkata")).toBeNull();
    expect(eventInstant("2028-02-29T10:00", "Asia/Kolkata")).not.toBeNull();
    expect(eventInstant("2027-02-10T10:00", "not/a-zone")).toBeNull();
    expect(eventInstant("0001-01-01T10:00", "UTC")?.toISOString()).toBe("0001-01-01T10:00:00.000Z");
    expect(eventInstant("9999-12-31T10:00", "UTC")?.toISOString()).toBe("9999-12-31T10:00:00.000Z");
  });
  it("rejects DST gaps and repeated times rather than shifting the celebration", () => {
    expect(eventInstant("2027-03-14T02:30", "America/New_York")).toBeNull();
    expect(eventInstant("2027-11-07T01:30", "America/New_York")).toBeNull();
    expect(eventInstant("2027-03-14T03:30", "America/New_York")?.toISOString()).toBe("2027-03-14T07:30:00.000Z");
  });
  it("allows past events and overnight ends, but rejects end before start and unknown claims", () => {
    const base = { ...emptyEvent, name: "Haldi", startLocal: "2020-02-10T22:00", endLocal: "2020-02-11T01:00" };
    expect(eventInput.safeParse(base).success).toBe(true);
    expect(eventInput.safeParse({ ...base, endLocal: base.startLocal }).success).toBe(false);
    expect(eventInput.safeParse({ ...base, weddingId: "client-claim" }).success).toBe(false);
    expect(eventInput.safeParse({ ...base, name: " ", status: "CANCELLED" }).success).toBe(false);
  });
  it("normalizes supported YouTube links without trusting arbitrary hosts or credentials", () => {
    for (const url of ["https://youtu.be/AaBbCcDdEe1?t=5", "https://www.youtube.com/live/AaBbCcDdEe1", "https://www.youtube.com/watch?v=AaBbCcDdEe1&feature=share"]) expect(youtubeVideoUrl(url)).toBe("https://www.youtube.com/watch?v=AaBbCcDdEe1");
    for (const url of ["https://youtube.com.evil.test/watch?v=dQw4w9WgXc", "javascript:alert(1)", "https://evil@youtube.com/watch?v=dQw4w9WgXc", "https://youtube.com/watch?v=bad", "http://youtu.be/dQw4w9WgXc"]) expect(youtubeVideoUrl(url)).toBeNull();
    expect(eventInput.safeParse({ ...emptyEvent, name: "Wedding", startLocal: "2027-02-10T10:00", liveEnabled: true }).success).toBe(false);
  });
});
