import { describe, expect, it } from "vitest";
import { signupInput, validateNewPassword } from "../../src/server/identity/password";

describe("signup input boundaries", () => {
  const password = "  a gentle 🌸 celebration  ";
  const input = { name: " Palak ", email: " PALAK@Example.com ", password, confirmPassword: password };
  it("normalizes identity and preserves both password inputs exactly", () => {
    expect(signupInput.parse(input)).toEqual({ ...input, name: "Palak", email: "palak@example.com" });
    expect(() => validateNewPassword(password)).not.toThrow();
  });
  it("rejects mismatched confirmation, invalid names and client authority claims", () => {
    expect(signupInput.safeParse({ ...input, confirmPassword: password.trim() }).success).toBe(false);
    expect(signupInput.safeParse({ ...input, name: "   " }).success).toBe(false);
    expect(signupInput.safeParse({ ...input, name: "x".repeat(101) }).success).toBe(false);
    expect(signupInput.safeParse({ ...input, role: "ADMIN", weddingId: "untrusted" }).success).toBe(false);
  });
  it("enforces Unicode code-point boundaries without composition rules", () => {
    expect(() => validateNewPassword("🌸".repeat(15))).not.toThrow();
    expect(() => validateNewPassword("🌸".repeat(128))).not.toThrow();
    expect(() => validateNewPassword("🌸".repeat(14))).toThrow();
    expect(() => validateNewPassword("🌸".repeat(129))).toThrow();
    expect(() => validateNewPassword("a".repeat(15))).not.toThrow();
  });
});
