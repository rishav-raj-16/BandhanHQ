import { describe, expect, it } from "vitest";
import { dictionary } from "@zxcvbn-ts/language-common";
import { hashPassword, loginInput, normalizeEmail, validateNewPassword, verifyPassword } from "../../src/server/identity/password";

describe("organizer password policy", () => {
  it("counts code points, accepts spaces and Unicode, and preserves exact bytes", async () => {
    const password = "  पलक ऋषव 🌸 welcome  ";
    expect(() => validateNewPassword(password)).not.toThrow();
    expect(() => validateNewPassword("🌸".repeat(14))).toThrow();
    expect(() => validateNewPassword("🌸".repeat(129))).toThrow();
    const stored = await hashPassword(password);
    expect(stored).toContain("$argon2id$");
    expect(stored).not.toContain(password);
    expect(await verifyPassword(stored, password)).toBe(true);
    expect(await verifyPassword(stored, password.trim())).toBe(false);
  });
  it("rejects listed common/compromised values at creation only", () => {
    const entry = dictionary["passwords-common"].find((value) => [...value].length >= 15 && [...value].length <= 128);
    expect(entry).toBeDefined();
    expect(() => validateNewPassword(entry!)).toThrow("blocklist");
  });
  it("normalizes email but does not impose creation policy during login", () => {
    expect(normalizeEmail(" RISHAV@Example.com ")).toBe("rishav@example.com");
    const parsed = loginInput.parse({ email: " RISHAV@Example.com ", password: "  old  " });
    expect(parsed.password).toBe("  old  ");
    expect(parsed.email).toBe("rishav@example.com");
    expect(loginInput.safeParse({ email: "invalid", password: "valid" }).success).toBe(false);
    expect(loginInput.safeParse({ email: "r@example.com", password: "x".repeat(129) }).success).toBe(false);
  });
});
