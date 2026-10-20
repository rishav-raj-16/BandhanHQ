import { loadEnvConfig } from "@next/env";
import { randomBytes, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getDatabaseConfig } from "../src/server/config";
import { connectDatabase, disconnectDatabase } from "../src/server/db/connection";
import { identityModels } from "../src/server/identity/models";
import { weddingModels } from "../src/server/wedding/models";
import { invitationModels } from "../src/server/wedding/invitation-models";
import { digestToken } from "../src/server/identity/service";
import { mutateInvitation } from "../src/server/wedding/invitation-repository";
import { assertAdmin } from "../src/server/wedding/invitation-repository";
import { Types } from "mongoose";

process.env.BANDHANHQ_ENV = "test"; loadEnvConfig(process.cwd(), true);
async function main() {
  assert.equal(getDatabaseConfig().environment, "test");
  const qa = JSON.parse(await readFile(".env.phase2a-qa", "utf8")); const origin = qa.origin;
  const probe = await fetch(`${origin}/api/v1/auth/session`); assert.equal(probe.headers.get("x-bandhanhq-test-runtime"), "1");
  const run = randomUUID(); const email = `collaboration-http-${run}@example.invalid`; const password = randomBytes(24).toString("base64url");
  async function call(path: string, method = "GET", body?: unknown, cookie = "", requestOrigin = origin) {
    return fetch(`${origin}${path}`, { method, redirect: "manual", headers: { origin: requestOrigin, cookie, ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  }
  const cookie = (r: Response) => r.headers.get("set-cookie")!.split(";")[0];
  const login = await call("/api/v1/auth/login", "POST", { email: qa.accounts.bride.email, password: qa.accounts.bride.password }); assert.equal(login.status, 200); const adminCookie = cookie(login);
  const admin = await assertAdmin(qa.accounts.bride.userId);
  async function fixture() {
    // Simulated email transport: token exists only in process memory. Real issue/send is covered separately.
    const raw = randomBytes(32).toString("base64url");
    await mutateInvitation({ scope: admin.scope, userId: qa.accounts.bride.userId, operationId: randomUUID(), now: new Date(), action: "ISSUE", kind: "MANAGER", email, id: new Types.ObjectId(), digest: digestToken(raw) });
    const response = await call("/api/v1/organizer-invites/handoff", "POST", { token: raw }); assert.equal(response.status, 200); assert.match(response.headers.get("set-cookie")!, /HttpOnly/); assert.match(response.headers.get("set-cookie")!, /SameSite=lax/);
    return cookie(response);
  }
  let handoff = await fixture();
  const anonymous = await call("/api/v1/organizer-invites/review", "GET", undefined, handoff); assert.equal((await anonymous.json()).data.state, "SIGN_IN");
  assert.equal(await identityModels(await connectDatabase()).User.countDocuments({ emailNormalized: email }), 0);
  const signup = await call("/api/v1/auth/signup", "POST", { name: "HTTP invited Manager", email, password, confirmPassword: password }, handoff); assert.equal(signup.status, 201); const userId = (await signup.clone().json()).data.user.id; assert.equal((await signup.json()).data.redirectTo, "/join"); let memberCookie = cookie(signup);
  assert.equal((await (await call("/api/v1/auth/session", "GET", undefined, memberCookie)).json()).data.workspace, null);
  const ready = await call("/api/v1/organizer-invites/review", "GET", undefined, `${memberCookie}; ${handoff}`); assert.equal((await ready.json()).data.state, "READY");
  assert.equal((await call("/api/v1/organizer-invites/accept", "POST", {}, `${memberCookie}; ${handoff}`, "https://foreign.invalid")).status, 403);
  const accepts = await Promise.all([1, 2].map(() => call("/api/v1/organizer-invites/accept", "POST", {}, `${memberCookie}; ${handoff}`))); assert.ok(accepts.every(r => r.status === 200));
  const context = (await (await call("/api/v1/auth/session", "GET", undefined, memberCookie)).json()).data; assert.equal(context.workspace.id, admin.scope.weddingId); assert.equal(context.workspace.role, "MANAGER"); assert.equal(context.workspace.creationCelebrationPending, false);
  assert.equal((await call("/api/v1/organizer-invites", "GET", undefined, memberCookie)).status, 403); assert.equal((await call("/api/v1/team/partner", "GET", undefined, memberCookie)).status, 403);
  const { Membership } = weddingModels(await connectDatabase()); const membership = await Membership.findOne({ userId }).lean();
  const removePath = `/api/v1/team/managers/${membership!._id}`;
  assert.equal((await call(removePath, "DELETE", undefined, memberCookie)).status, 403); assert.equal((await call(removePath, "DELETE", undefined, adminCookie)).status, 200);
  assert.equal((await (await call("/api/v1/auth/session", "GET", undefined, memberCookie)).json()).data.workspace, null);
  assert.equal((await call("/api/v1/organizer-invites/accept", "POST", {}, `${memberCookie}; ${handoff}`)).status, 410);
  await call("/api/v1/auth/logout", "POST", undefined, memberCookie); assert.equal((await call("/api/v1/auth/session", "GET", undefined, memberCookie)).status, 401);
  handoff = await fixture(); const signin = await call("/api/v1/auth/login", "POST", { email, password }, handoff); assert.equal(signin.status, 200); assert.equal((await signin.clone().json()).data.redirectTo, "/join"); memberCookie = cookie(signin);
  assert.equal((await call("/api/v1/organizer-invites/accept", "POST", {}, `${memberCookie}; ${handoff}`)).status, 200);
  assert.equal(await Membership.countDocuments({ userId, weddingId: admin.scope.weddingId }), 1); assert.equal(String((await Membership.findOne({ userId }).lean())!._id), String(membership!._id));
  const after = (await (await call("/api/v1/team", "GET", undefined, memberCookie)).json()).data; assert.equal(after.workspace.id, admin.scope.weddingId); assert.ok(after.team.members.some((m: { isYou: boolean; role: string }) => m.isYou && m.role === "MANAGER"));
  assert.equal((await call("/api/v1/organizer-invites/review", "GET", undefined, "bandhanhq_invitation=invalid")).status, 410);
  assert.equal(await invitationModels(await connectDatabase()).Invite.countDocuments({ weddingId: admin.scope.weddingId, emailNormalized: email, status: "ACCEPTED" }), 2);
  console.info("HTTP collaboration passed: private handoff, signup/signin routing, explicit concurrent acceptance, CSRF, correct Dashboard/no celebration, Manager authorization, removal, revoked session, old-token rejection, same-row reinvitation/reactivation and missing-token safety. No provider email sent. Isolated fixtures retained.");
}
void main().catch(error => { console.error(`Collaboration HTTP verification failed (${error instanceof assert.AssertionError ? `assertion ${error.operator}` : "request/dependency error"}); secrets and response bodies withheld.`); process.exitCode = 1; }).finally(() => disconnectDatabase());
