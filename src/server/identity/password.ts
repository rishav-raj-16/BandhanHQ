import "server-only";
import { hash, verify, type Options } from "@node-rs/argon2";
import { dictionary } from "@zxcvbn-ts/language-common";
import { z } from "zod";

// 2 is Argon2id in the library's ambient const enum (isolatedModules cannot import it as a value).
export const ARGON_OPTIONS: Options = { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 };
const blocked = new Set(dictionary["passwords-common"].map((value) => value.toLowerCase()));
export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export const loginInput = z.object({
  email: z.string().max(320).transform(normalizeEmail).pipe(z.email().max(254)),
  // Creation minimum/blocklist are deliberately not login-time restrictions.
  password: z.string().min(1).refine((value) => [...value].length <= 128 && value.isWellFormed()),
}).strict();

export const signupInput = z.object({
  name: z.string().max(200).trim().min(1).max(100),
  email: loginInput.shape.email,
  password: loginInput.shape.password,
  confirmPassword: loginInput.shape.password,
}).strict().refine((value) => value.password === value.confirmPassword, {
  path: ["confirmPassword"], message: "Passwords must match exactly.",
});

export class PasswordPolicyError extends Error {}

export function validateNewPassword(password: string) {
  const count = [...password].length;
  if (!password.isWellFormed() || count < 15 || count > 128) {
    throw new PasswordPolicyError("Use a password between 15 and 128 Unicode characters.");
  }
  if (blocked.has(password.toLowerCase())) {
    throw new PasswordPolicyError("Choose a password that is not commonly used or present in the password blocklist.");
  }
}

export const hashPassword = (password: string) => hash(password, ARGON_OPTIONS);
export const verifyPassword = (stored: string, password: string) => verify(stored, password);

let dummyHash: Promise<string> | undefined;
export function getDummyHash() {
  // Unknown accounts still perform Argon2 verification. This is never a login credential.
  return dummyHash ??= hashPassword("BandhanHQ unknown identity verification");
}
