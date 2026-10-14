import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadEnvConfig } from "@next/env";
import { randomBytes, randomUUID } from "node:crypto";
import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { connectDatabase, disconnectDatabase } from "../../src/server/db/connection";
import { identityIndexPlan, identityModels } from "../../src/server/identity/models";
import { hashPassword } from "../../src/server/identity/password";
import { digestToken, resolveOrganizer, signIn, signOut, throttleLogin } from "../../src/server/identity/service";
import { POST as loginRoute } from "../../src/app/api/v1/auth/login/route";
import { POST as logoutRoute } from "../../src/app/api/v1/auth/logout/route";
import { GET as sessionRoute } from "../../src/app/api/v1/auth/session/route";

const enabled = process.env.RUN_DATABASE_TESTS === "1";
const run = randomUUID();
const email = `auth-test-${run}@example.invalid`;
const password = randomBytes(24).toString("base64url");
let userId = "";
const tokens: string[] = [];
const bucketKeys = new Set<string>();

describe.skipIf(!enabled)("real Atlas identity persistence and API contracts", () => {
  beforeAll(async () => {
    loadEnvConfig(process.cwd(), true);
    process.env.BANDHANHQ_ENV = "test";
    const connection = await connectDatabase();
    expect(connection.name).toBe(process.env.MONGODB_TEST_DATABASE);
    for (const plan of identityIndexPlan) {
      const indexes = await connection.db!.collection(plan.collection).listIndexes().toArray();
      const actual = indexes.find((index) => index.name === plan.name);
      expect(actual?.key).toEqual(plan.key);
      if ("unique" in plan) expect(actual?.unique).toBe(true);
      if ("expireAfterSeconds" in plan) expect(actual?.expireAfterSeconds).toBe(0);
    }
    const { User } = identityModels(connection);
    userId = String((await User.create({ name: "Integration organizer", emailNormalized: email, passwordHash: await hashPassword(password) }))._id);
  }, 30000);

  afterAll(async () => {
    if (userId) {
      const { User, Session, Counter } = identityModels(await connectDatabase());
      await Session.deleteMany({ userId });
      await User.deleteOne({ _id: userId, emailNormalized: email });
      await Counter.deleteMany({ key: { $in: [...bucketKeys] } });
    }
    await disconnectDatabase();
  });

  // Counters are scoped to unique fixture signals. Capture their digests for record-only cleanup.
  async function captureCounters() {
    const { createHmac } = await import("node:crypto");
    const key = process.env.AUTH_RATE_LIMIT_SECRET!;
    for (const [scope, value] of [["login-email", email], ["login-email", `missing-${email}`], ["login-network", run], ["login-email", `race-${email}`], ["login-network", `race-${run}`]]) {
      bucketKeys.add(createHmac("sha256", key).update(`${scope}:${value}`).digest("hex"));
    }
  }

  it("creates digest-only persistent seven-day sessions and allows separate devices", async () => {
    await captureCounters();
    const now = new Date();
    const first = await signIn(email, password, run, now);
    const second = await signIn(email, password, run, now);
    tokens.push(first.token, second.token);
    expect(second.token).not.toBe(first.token);
    const { Session } = identityModels(await connectDatabase());
    const record = await Session.findOne({ tokenDigest: digestToken(first.token) }).select("+tokenDigest").lean();
    expect(record!.expiresAt.getTime() - record!.createdAt.getTime()).toBe(604800000);
    expect(JSON.stringify(record)).not.toContain(first.token);
    expect(await resolveOrganizer(first.token)).toMatchObject({ id: userId });
    expect(await resolveOrganizer(first.token, first.expiresAt)).toBeNull();
    expect(await resolveOrganizer(first.token, new Date(first.expiresAt.getTime() + 1))).toBeNull();
    await signOut(first.token);
    expect(await resolveOrganizer(first.token)).toBeNull();
    expect(await resolveOrganizer(second.token)).toMatchObject({ id: userId });
  });

  it("returns uniform failures for wrong password and missing identity", async () => {
    await expect(signIn(email, "wrong", run)).rejects.toMatchObject({ code: "AUTH_INVALID_CREDENTIALS", message: "Email or password is incorrect." });
    await expect(signIn(`missing-${email}`, "wrong", run)).rejects.toMatchObject({ code: "AUTH_INVALID_CREDENTIALS", message: "Email or password is incorrect." });
  });

  it("enforces atomic counters across concurrent attempts", async () => {
    const results = await Promise.allSettled(Array.from({ length: 12 }, () => throttleLogin(`race-${email}`, `race-${run}`)));
    expect(results.filter((value) => value.status === "fulfilled")).toHaveLength(5);
    expect(results.filter((value) => value.status === "rejected")).toHaveLength(7);
  });

  it("limits the network even when every attempt uses a different email", async () => {
    const network = `network-${run}`;
    const signals = Array.from({ length: 51 }, (_, index) => `network-${index}-${email}`);
    const key = process.env.AUTH_RATE_LIMIT_SECRET!;
    bucketKeys.add(createHmac("sha256", key).update(`login-network:${network}`).digest("hex"));
    for (const signal of signals) bucketKeys.add(createHmac("sha256", key).update(`login-email:${signal}`).digest("hex"));
    const results = await Promise.allSettled(signals.map((signal) => throttleLogin(signal, network)));
    expect(results.filter((value) => value.status === "fulfilled")).toHaveLength(50);
    expect(results.filter((value) => value.status === "rejected")).toHaveLength(1);
  }, 30000);

  it("sets a real cookie, exposes only a DTO, and revokes logout access", async () => {
    const origin = process.env.AUTH_ORIGIN!;
    const request = new NextRequest(`${origin}/api/v1/auth/login`, { method: "POST", headers: { origin, host: new URL(origin).host, "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
    const response = await loginRoute(request);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.user.id).toBe(userId);
    expect(JSON.stringify(body)).not.toMatch(/passwordHash|tokenDigest|authVersion/);
    const cookie = response.headers.get("set-cookie")!.split(";")[0];
    const sessionRequest = () => new NextRequest(`${origin}/api/v1/auth/session`, { headers: { cookie } });
    expect((await sessionRoute(sessionRequest())).status).toBe(200);
    const logout = await logoutRoute(new NextRequest(`${origin}/api/v1/auth/logout`, { method: "POST", headers: { cookie, origin, host: new URL(origin).host } }));
    expect(logout.status).toBe(200);
    expect((await logout.json()).data.redirectTo).toBe("/");
    expect(logout.headers.get("set-cookie")).toContain("Max-Age=0");
    expect((await sessionRoute(sessionRequest())).status).toBe(401);
  });

  it("invalidates old sessions when the user auth version changes", async () => {
    const { User } = identityModels(await connectDatabase());
    await User.updateOne({ _id: userId }, { $inc: { authVersion: 1 } });
    expect(await resolveOrganizer(tokens[1])).toBeNull();
  });
});
