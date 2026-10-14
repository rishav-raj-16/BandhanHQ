import { loadEnvConfig } from "@next/env";
import { randomBytes, randomUUID, createHmac } from "node:crypto";
import assert from "node:assert/strict";
import { getDatabaseConfig } from "../src/server/config";
import { connectDatabase, disconnectDatabase } from "../src/server/db/connection";
import { identityModels } from "../src/server/identity/models";
import { getAuthConfig } from "../src/server/identity/config";

loadEnvConfig(process.cwd(), true);

async function main() {
  let userId = "";
  const email = `http-test-${randomUUID()}@example.invalid`;
  const password = randomBytes(24).toString("base64url");
  try {
    assert.equal(getDatabaseConfig().environment, "test", "This command requires an explicitly selected test database and test-configured server.");
    const { origin } = getAuthConfig();
    const probe = await fetch(`${origin}/api/v1/auth/session`);
    assert.equal(probe.headers.get("X-BandhanHQ-Test-Runtime"), "1", "The running server must explicitly select the test database.");
    await connectDatabase();
    const signup = await fetch(`${origin}/api/v1/auth/signup`, {
      method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ name: "HTTP test organizer", email, password, confirmPassword: password }),
    });
    assert.equal(signup.status, 201);
    userId = (await signup.json()).data.user.id;
    const signupCookie = signup.headers.get("set-cookie")!.split(";")[0];
    assert.equal((await fetch(`${origin}/api/v1/auth/session`, { headers: { cookie: signupCookie } })).status, 200);
    assert.equal((await fetch(`${origin}/auth-check`, { headers: { cookie: signupCookie }, redirect: "manual" })).status, 200);
    const login = (submittedEmail = email, submittedPassword = password) => fetch(`${origin}/api/v1/auth/login`, {
      method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ email: submittedEmail, password: submittedPassword }), redirect: "manual",
    });
    const anonymous = await fetch(`${origin}/auth-check`, { redirect: "manual" });
    assert.equal(anonymous.status, 307); assert.equal(new URL(anonymous.headers.get("location")!, origin).pathname, "/signin");
    const wrong = await login(email, "wrong"); const missing = await login(`missing-${email}`, "wrong");
    assert.equal(wrong.status, 401); assert.equal(missing.status, 401);
    assert.deepEqual((await wrong.json()).error, (await missing.json()).error);
    const first = await login(); const second = await login();
    assert.equal(first.status, 200); assert.equal(second.status, 200);
    assert.match(first.headers.get("set-cookie")!, /HttpOnly/i);
    const cookie = first.headers.get("set-cookie")!.split(";")[0];
    const secondCookie = second.headers.get("set-cookie")!.split(";")[0];
    const protectedPage = await fetch(`${origin}/auth-check`, { headers: { cookie }, redirect: "manual" });
    assert.equal(protectedPage.status, 200); assert.match(protectedPage.headers.get("cache-control")!, /no-store/);
    assert.equal((await fetch(`${origin}/api/v1/auth/session`, { headers: { cookie } })).status, 200);
    const csrf = await fetch(`${origin}/api/v1/auth/logout`, { method: "POST", headers: { origin: "https://attacker.invalid", cookie } });
    assert.equal(csrf.status, 403);
    const logout = await fetch(`${origin}/api/v1/auth/logout`, { method: "POST", headers: { origin, cookie } });
    assert.equal(logout.status, 200); assert.equal((await logout.json()).data.redirectTo, "/");
    assert.match(logout.headers.get("set-cookie")!, /Max-Age=0/);
    assert.equal((await fetch(`${origin}/api/v1/auth/session`, { headers: { cookie } })).status, 401);
    assert.equal((await fetch(`${origin}/auth-check`, { headers: { cookie }, redirect: "manual" })).status, 307);
    assert.equal((await fetch(`${origin}/api/v1/auth/session`, { headers: { cookie: secondCookie } })).status, 200);
    console.info("HTTP authentication flow passed: real signup and automatic session, uniform login failures, protected redirect/access, CSRF rejection, logout, post-logout rejection, and independent devices.");
  } catch {
    console.error("HTTP authentication verification failed. Ensure the server and command explicitly use the test database. Secrets and response bodies were not printed.");
    process.exitCode = 1;
  } finally {
    if (userId) {
      const { User, Session, Counter } = identityModels(await connectDatabase());
      await Session.deleteMany({ userId });
      await User.deleteOne({ _id: userId, emailNormalized: email });
      const signals = [`login-email:${email}`, `login-email:missing-${email}`, `signup-email:${email}`];
      const keys = signals.map((value) => createHmac("sha256", getAuthConfig().AUTH_RATE_LIMIT_SECRET).update(value).digest("hex"));
      await Counter.deleteMany({ key: { $in: keys } });
    }
    await disconnectDatabase().catch(() => undefined);
  }
}

void main();
