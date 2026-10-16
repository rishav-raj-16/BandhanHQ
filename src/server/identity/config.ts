import "server-only";
import { z } from "zod";
import { developmentOrigins } from "../development-origins";

export const SESSION_SECONDS = 7 * 24 * 60 * 60;
export const MAX_AUTH_BODY_BYTES = 10 * 1024;

const schema = z.object({
  AUTH_ORIGIN: z.url(),
  AUTH_RATE_LIMIT_SECRET: z.string().min(32),
  AUTH_EMAIL_ATTEMPTS: z.coerce.number().int().min(1).max(100).default(5),
  AUTH_NETWORK_ATTEMPTS: z.coerce.number().int().min(1).max(1000).default(50),
  AUTH_WINDOW_SECONDS: z.coerce.number().int().min(60).max(86400).default(900),
  AUTH_SIGNUP_EMAIL_ATTEMPTS: z.coerce.number().int().min(1).max(100).default(5),
  AUTH_SIGNUP_NETWORK_ATTEMPTS: z.coerce.number().int().min(1).max(1000).default(20),
});

export function getAuthConfig() {
  const result = schema.safeParse(process.env);
  if (!result.success) throw new Error("Authentication environment configuration is incomplete.");
  const origin = new URL(result.data.AUTH_ORIGIN);
  if (origin.origin !== result.data.AUTH_ORIGIN || origin.username || origin.password) {
    throw new Error("AUTH_ORIGIN must be an exact origin without a path or credentials.");
  }
  if (process.env.NODE_ENV === "production" && origin.protocol !== "https:") {
    throw new Error("Production authentication requires HTTPS.");
  }
  return { ...result.data, origin: origin.origin, allowedOrigins: [origin.origin, ...developmentOrigins(process.env)] };
}

export function sessionCookieName() {
  return process.env.NODE_ENV === "production" ? "__Host-bandhanhq_organizer" : "bandhanhq_organizer";
}

export function sessionCookieOptions(expires: Date) {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", expires };
}
