import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { getAuthConfig, SESSION_SECONDS } from "./config";
import { getDummyHash, hashPassword, PasswordPolicyError, signupInput, validateNewPassword, verifyPassword } from "./password";
import * as repository from "./repository";
import { connectDatabase } from "../db/connection";
import { DependencyUnavailableError } from "../errors";

export class AuthError extends Error {
  constructor(readonly code: "AUTH_INVALID_CREDENTIALS" | "SESSION_REQUIRED" | "RATE_LIMITED" | "VALIDATION_FAILED" | "CONFLICT", readonly status: number, message: string, readonly retryAfter?: number) {
    super(message);
  }
}

export const digestToken = (token: string) => createHash("sha256").update(token).digest("hex");

async function throttleAuth(kind: "login" | "signup", email: string, network: string, now: Date) {
  const config = getAuthConfig();
  const windowMs = config.AUTH_WINDOW_SECONDS * 1000;
  const start = new Date(Math.floor(now.getTime() / windowMs) * windowMs);
  const end = new Date(start.getTime() + windowMs);
  const digest = (scope: string, value: string) => createHmac("sha256", config.AUTH_RATE_LIMIT_SECRET).update(`${scope}:${value}`).digest("hex");
  const [emailCount, networkCount] = await Promise.all([
    repository.incrementBucket(digest(`${kind}-email`, email), start, end),
    repository.incrementBucket(digest(`${kind}-network`, network), start, end),
  ]);
  const emailLimit = kind === "login" ? config.AUTH_EMAIL_ATTEMPTS : config.AUTH_SIGNUP_EMAIL_ATTEMPTS;
  const networkLimit = kind === "login" ? config.AUTH_NETWORK_ATTEMPTS : config.AUTH_SIGNUP_NETWORK_ATTEMPTS;
  if (emailCount > emailLimit || networkCount > networkLimit) {
    throw new AuthError("RATE_LIMITED", 429, `Too many ${kind === "login" ? "sign-in" : "signup"} attempts. Please try again later.`, Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 1000)));
  }
}

export const throttleLogin = (email: string, network: string, now = new Date()) => throttleAuth("login", email, network, now);

function prepareSession(user: { id: string; name: string; authVersion: number }, now: Date) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_SECONDS * 1000);
  return {
    token, expiresAt, user: { id: user.id, name: user.name },
    record: { tokenDigest: digestToken(token), userId: user.id, authVersion: user.authVersion, createdAt: now, expiresAt },
  };
}

export async function signUp(input: unknown, network: string, now = new Date()) {
  const parsed = signupInput.safeParse(input);
  if (!parsed.success) throw new AuthError("VALIDATION_FAILED", 422, "Check your name, email, and matching passwords.");
  const { name, email, password } = parsed.data;
  await throttleAuth("signup", email, network, now);
  try { validateNewPassword(password); }
  catch (error) {
    if (error instanceof PasswordPolicyError) throw new AuthError("VALIDATION_FAILED", 422, error.message);
    throw error;
  }
  const passwordHash = await hashPassword(password);
  const connection = await connectDatabase();
  const session = await connection.startSession();
  try {
    const result = await session.withTransaction(async () => {
      const user = await repository.createIdentity({ name, emailNormalized: email, passwordHash }, session);
      const prepared = prepareSession(user, now);
      await repository.insertSession(prepared.record, session);
      return { token: prepared.token, expiresAt: prepared.expiresAt, user: prepared.user };
    });
    if (!result) throw new DependencyUnavailableError();
    return result;
  } catch (error) {
    if (error instanceof repository.IdentityConflictError) {
      throw new AuthError("CONFLICT", 409, "We couldn't create an account with these details. Try signing in or use another email.");
    }
    throw new DependencyUnavailableError();
  } finally { await session.endSession(); }
}

export async function signIn(email: string, password: string, network: string, now = new Date()) {
  await throttleLogin(email, network, now);
  const dummy = await getDummyHash();
  const identity = await repository.findIdentity(email);
  const stored = identity?.passwordHash ?? dummy;
  const verified = await verifyPassword(stored, password);
  if (!identity || !verified) throw new AuthError("AUTH_INVALID_CREDENTIALS", 401, "Email or password is incorrect.");
  const prepared = prepareSession({ id: String(identity._id), name: identity.name, authVersion: identity.authVersion ?? 0 }, now);
  await repository.insertSession(prepared.record);
  return { token: prepared.token, expiresAt: prepared.expiresAt, user: prepared.user };
}

export async function resolveOrganizer(token: string | undefined, now = new Date()) {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const session = await repository.findLiveSession(digestToken(token), now);
  if (!session) return null;
  const user = await repository.findUser(String(session.userId));
  if (!user || (user.authVersion ?? 0) !== session.authVersion) return null;
  return { id: String(user._id), name: user.name };
}

export async function signOut(token: string | undefined, now = new Date()) {
  if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) await repository.revokeSession(digestToken(token), now);
}
