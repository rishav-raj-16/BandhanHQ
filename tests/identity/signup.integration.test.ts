import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { loadEnvConfig } from "@next/env";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { dictionary } from "@zxcvbn-ts/language-common";
import { connectDatabase, disconnectDatabase } from "../../src/server/db/connection";
import { identityModels } from "../../src/server/identity/models";
import { digestToken, resolveOrganizer, signUp, signOut, throttleLogin } from "../../src/server/identity/service";
import { verifyPassword } from "../../src/server/identity/password";
import * as repository from "../../src/server/identity/repository";
import { POST as signupRoute } from "../../src/app/api/v1/auth/signup/route";

const run = randomUUID();
const prefix = `signup-${run}`;
const email = `${prefix}@example.invalid`;
const password = randomBytes(24).toString("base64url");
const base = { name: "Palak", email, password, confirmPassword: password };
const fixtureEmails = new Set<string>();
const counterKeys = new Set<string>();

describe.skipIf(process.env.RUN_DATABASE_TESTS !== "1")("real signup persistence and session establishment", () => {
  beforeAll(async () => {
    loadEnvConfig(process.cwd(), true);
    process.env.BANDHANHQ_ENV = "test";
    expect((await connectDatabase()).name).toBe(process.env.MONGODB_TEST_DATABASE);
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    const { User, Session, Counter } = identityModels(await connectDatabase());
    const users = await User.find({ emailNormalized: { $in: [...fixtureEmails] } }).select("_id").lean();
    await Session.deleteMany({ userId: { $in: users.map((user) => user._id) } });
    await User.deleteMany({ emailNormalized: { $in: [...fixtureEmails] } });
    await Counter.deleteMany({ key: { $in: [...counterKeys] } });
    await disconnectDatabase();
  });
  function track(value: string, network: string = run) {
    fixtureEmails.add(value.trim().toLowerCase());
    for (const [scope, signal] of [["signup-email", value.trim().toLowerCase()], ["signup-network", network]]) {
      if (signal === "local-development") continue; // Shared bucket belongs to other local tests too; leave it to TTL.
      counterKeys.add(createHmac("sha256", process.env.AUTH_RATE_LIMIT_SECRET!).update(`${scope}:${signal}`).digest("hex"));
    }
  }
  function request(input: unknown, origin = process.env.AUTH_ORIGIN!) {
    return new NextRequest(`${process.env.AUTH_ORIGIN}/api/v1/auth/signup`, { method: "POST", headers: { origin, host: new URL(process.env.AUTH_ORIGIN!).host, "content-type": "application/json" }, body: JSON.stringify(input) });
  }
  it("commits only an identity and real seven-day session, with no role or wedding records", async () => {
    track(email, "local-development");
    const connection = await connectDatabase();
    const before = (await connection.db!.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name).sort();
    const weddingCount = await connection.db!.collection("weddings").countDocuments();
    const response = await signupRoute(request({ ...base, email: ` ${email.toUpperCase()} ` }));
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(Object.keys(body.data.user).sort()).toEqual(["id", "name"]);
    const token = response.cookies.get("bandhanhq_organizer")!.value;
    expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/);
    expect(await resolveOrganizer(token)).toEqual(body.data.user);
    const { User, Session } = identityModels(connection);
    const user = await User.findOne({ emailNormalized: email }).select("+passwordHash").lean();
    expect(await verifyPassword(user!.passwordHash, password)).toBe(true);
    expect(user).not.toHaveProperty("password"); expect(user).not.toHaveProperty("confirmPassword");
    expect(user).not.toHaveProperty("role"); expect(user).not.toHaveProperty("weddingId");
    const session = await Session.findOne({ tokenDigest: digestToken(token) }).select("+tokenDigest").lean();
    expect(session!.expiresAt.getTime() - session!.createdAt.getTime()).toBe(604800000);
    expect(JSON.stringify(session)).not.toContain(token);
    expect((await connection.db!.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name).sort()).toEqual(before);
    expect(await connection.db!.collection("weddings").countDocuments()).toBe(weddingCount);
    expect(await connection.db!.collection("wedding_memberships").countDocuments({ userId: user!._id })).toBe(0);
    await signOut(token); expect(await resolveOrganizer(token)).toBeNull();
  });
  it("preserves existing credentials on canonical-email duplicates and returns no cookie", async () => {
    const response = await signupRoute(request({ ...base, name: "Replacement", email: ` ${email.toUpperCase()} ` }));
    expect(response.status).toBe(409); expect(response.headers.get("set-cookie")).toBeNull();
    const text = await response.text();
    expect(text).not.toContain(email); expect(text).not.toContain("passwordHash");
    const { User } = identityModels(await connectDatabase());
    expect((await User.findOne({ emailNormalized: email }).lean())!.name).toBe("Palak");
    expect(await User.countDocuments({ emailNormalized: email })).toBe(1);
  });
  it("rolls back account creation when session persistence fails", async () => {
    const failureEmail = `${prefix}-failure@example.invalid`; track(failureEmail, "local-development");
    const failure = vi.spyOn(repository, "insertSession").mockRejectedValueOnce(new Error("private-session-failure"));
    try {
      const response = await signupRoute(request({ ...base, email: failureEmail }));
      expect(response.status).toBe(503); expect(response.headers.get("set-cookie")).toBeNull();
      expect(await response.text()).not.toContain("private-session-failure");
      const { User } = identityModels(await connectDatabase());
      expect(await User.findOne({ emailNormalized: failureEmail }).lean()).toBeNull();
    } finally { failure.mockRestore(); }
  });
  it("lets only one concurrent canonical-email signup succeed", async () => {
    const raceEmail = `${prefix}-race@example.invalid`; track(raceEmail);
    const results = await Promise.allSettled([
      signUp({ ...base, email: raceEmail }, run), signUp({ ...base, email: raceEmail.toUpperCase() }, run),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const { User, Session } = identityModels(await connectDatabase());
    const user = await User.findOne({ emailNormalized: raceEmail }).lean();
    expect(await User.countDocuments({ emailNormalized: raceEmail })).toBe(1);
    expect(await Session.countDocuments({ userId: user!._id })).toBe(1);
  });
  it("rejects invalid passwords/confirmation and cross-origin requests without account writes", async () => {
    const invalidEmail = `${prefix}-invalid@example.invalid`; track(invalidEmail, "local-development");
    const blocked = dictionary["passwords-common"].find((value) => [...value].length >= 15 && [...value].length <= 128)!;
    for (const input of [
      { ...base, email: invalidEmail, password: "short", confirmPassword: "short" },
      { ...base, email: invalidEmail, confirmPassword: "mismatch" },
      { ...base, email: invalidEmail, password: blocked, confirmPassword: blocked },
      { ...base, email: invalidEmail, role: "ADMIN" },
    ]) {
      const response = await signupRoute(request(input));
      expect(response.status).toBe(422); expect(response.headers.get("set-cookie")).toBeNull();
    }
    expect((await signupRoute(request({ ...base, email: invalidEmail }, "https://attacker.invalid"))).status).toBe(403);
    const { User } = identityModels(await connectDatabase());
    expect(await User.findOne({ emailNormalized: invalidEmail }).lean()).toBeNull();
  });

  it("throttles repeated signup attempts separately from login", async () => {
    const rateEmail = `${prefix}-rate@example.invalid`; const network = `rate-${run}`; track(rateEmail, network);
    const invalidPassword = { ...base, email: rateEmail, password: "short", confirmPassword: "short" };
    for (let index = 0; index < 5; index++) {
      await expect(signUp(invalidPassword, network)).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    }
    await expect(signUp(invalidPassword, network)).rejects.toMatchObject({ code: "RATE_LIMITED" });
    for (const signal of [`login-email:${rateEmail}`, `login-network:${network}`]) {
      counterKeys.add(createHmac("sha256", process.env.AUTH_RATE_LIMIT_SECRET!).update(signal).digest("hex"));
    }
    await expect(throttleLogin(rateEmail, network)).resolves.toBeUndefined();
  });
});
