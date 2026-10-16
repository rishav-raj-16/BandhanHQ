import { describe, expect, it } from "vitest";
import { calendarDate, coupleInitials, formatWeddingDate, suggestedWeddingTitle, weddingInput } from "../../src/shared/wedding";

const base = { adminSlot: "BRIDE", brideName: "Palak", groomName: "Rishav", title: "Our wedding", weddingDate: "2028-02-29" };
describe("wedding calendar day and input boundaries", () => {
  it.each(["0001-01-01", "0099-12-31", "1900-02-28", "2000-02-29", "2028-02-29", "9999-12-31", "1990-01-01", new Date().toISOString().slice(0, 10)])("preserves valid date %s at UTC midnight", value => {
    expect(calendarDate(value)?.toISOString()).toBe(`${value}T00:00:00.000Z`);
    expect(weddingInput.safeParse({ ...base, weddingDate: value }).success).toBe(true);
  });
  it.each(["0000-01-01", "1900-02-29", "2026-02-29", "2026-04-31", "2026-00-01", "2026-13-01", "2026-01-00", "2026-01-32", "2026-2-01", "2026-01-01T00:00:00Z", "not a date", ""]) ("rejects impossible/noncanonical date %s", value => {
    expect(calendarDate(value)).toBeNull(); expect(weddingInput.safeParse({ ...base, weddingDate: value }).success).toBe(false);
  });
  it("formats without a local-timezone day shift", () => {
    expect(formatWeddingDate("2028-02-29")).toBe("29 February 2028");
    expect(formatWeddingDate("2026-10-24")).toBe("24 October 2026");
  });
  it("normalizes bounded display text, supports Unicode and optional location", () => {
    expect(weddingInput.parse({ ...base, brideName: "  पलक  " })).toMatchObject({ brideName: "पलक", city: "", country: "" });
    for (const changes of [{ adminSlot: "MANAGER" }, { brideName: " " }, { groomName: "x".repeat(121) }, { title: "" }, { title: "x".repeat(161) }, { city: "x".repeat(121) }, { weddingId: "untrusted" }, { role: "ADMIN" }, { createdByUserId: "untrusted" }]) {
      expect(weddingInput.safeParse({ ...base, ...changes }).success).toBe(false);
    }
  });
});

it("cycles exactly three bounded title suggestions using the current couple names", () => {
  const titles = Array.from({ length: 6 }, (_, index) => suggestedWeddingTitle(" Palak ", "Rishav", index));
  expect(titles.slice(0, 3)).toEqual(["Palak & Rishav’s Wedding", "Palak & Rishav — Our Forever Begins", "Celebrating Palak & Rishav"]);
  expect(titles.slice(3)).toEqual(titles.slice(0, 3));
  expect(suggestedWeddingTitle("", "Rishav", 2)).toBe("");
  expect(suggestedWeddingTitle("पलक", "Rishav", 2)).toContain("पलक");
  expect(suggestedWeddingTitle("a".repeat(120), "b".repeat(120), 1).length).toBeLessThanOrEqual(160);
});

it("uses grapheme-safe couple initials rather than a fixed brand abbreviation", () => {
  expect(coupleInitials(" Palak", "Rishav ")).toBe("P&R");
  expect(coupleInitials("पलक", "रिशव")).toBe("प&रि");
  expect(coupleInitials("", "")).toBe("♡");
  expect(coupleInitials("👩‍❤️‍👩 Name", "Rishav")).toBe("👩‍❤️‍👩&R");
});
