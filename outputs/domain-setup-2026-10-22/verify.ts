import { loadEnvConfig } from "@next/env";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { sendEmail, ResendSendError } from "../../src/server/integrations/resend";

async function main() {
loadEnvConfig(process.cwd(), true);
const origin = "https://bandhanhq.online";
if (process.argv.includes("--send")) {
  assert.equal(process.env.RESEND_FROM_EMAIL, "BandhanHQ <invitations@bandhanhq.online>");
  for (const [index, to] of ["gs0506823@gmail.com", "rishabhraj291@gmail.com"].entries()) {
    try {
      const result = await sendEmail({
        to,
        subject: "[BandhanHQ development/test] Branded domain verification",
        text: "This is a controlled BandhanHQ development/test email to verify our new branded sender. Website: https://bandhanhq.online . This email contains no invitation token and grants no account or wedding access. Please confirm receipt in the Codex chat. Provider acceptance alone does not confirm inbox delivery.",
        idempotencyKey: `domain-setup-2026-10-22-branded-check-${index + 1}`,
      });
      console.log(JSON.stringify({ test: `branded-send-${index + 1}`, status: "provider-accepted", providerMessageId: result.providerMessageId, inboxReceipt: "unconfirmed" }));
    } catch (error) {
      console.log(JSON.stringify({ test: `branded-send-${index + 1}`, status: error instanceof ResendSendError ? error.outcome : "configuration-error", httpStatus: error instanceof ResendSendError ? error.status : undefined }));
      process.exitCode = 1;
    }
  }
} else {
  const landing = await fetch(origin);
  assert.equal(landing.status, 200);
  const www = await fetch("https://www.bandhanhq.online", { redirect: "manual" });
  assert.equal(www.status, 307);
  assert.equal(new URL(www.headers.get("location")!).origin, origin);
  const fixture = JSON.parse(await readFile(".env.vercel-smoke", "utf8"));
  const login = await fetch(`${origin}/api/v1/auth/login`, {
    method: "POST", headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ email: fixture.email, password: fixture.password }),
  });
  assert.equal(login.status, 200);
  const setCookie = login.headers.get("set-cookie")!;
  assert.match(setCookie, /__Host-bandhanhq_organizer=/);
  for (const attribute of [/Secure/i, /HttpOnly/i, /SameSite=Lax/i]) assert.match(setCookie, attribute);
  const cookie = setCookie.split(";")[0];
  for (const path of ["/api/v1/auth/session", "/dashboard", "/settings/team"]) {
    const response = await fetch(`${origin}${path}`, { headers: { cookie } });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control")!, /no-store/);
  }
  const foreign = await fetch(`${origin}/api/v1/auth/logout`, { method: "POST", headers: { origin: "https://attacker.invalid", cookie } });
  assert.equal(foreign.status, 403);
  const logout = await fetch(`${origin}/api/v1/auth/logout`, { method: "POST", headers: { origin, cookie } });
  assert.equal(logout.status, 200);
  const ended = await fetch(`${origin}/api/v1/auth/session`, { headers: { cookie } });
  assert.equal(ended.status, 401);
  console.log("PASS: custom HTTPS landing, www redirect, database-backed login, Secure/HttpOnly/SameSite session, scoped protected reads/private caching, foreign-origin denial, logout and session revocation. No account or wedding created.");
}
}

main().catch(() => { console.error("Domain verification failed; credentials and response bodies omitted."); process.exitCode = 1; });
