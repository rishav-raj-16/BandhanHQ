import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { loadEnvConfig } from "@next/env";
import { NextRequest } from "next/server";
const transport = vi.hoisted(() => ({ send: vi.fn(), config: vi.fn() }));
vi.mock("../../src/server/integrations/resend", async original => ({ ...await original<typeof import("../../src/server/integrations/resend")>(), sendEmail: transport.send, getResendConfig: transport.config }));
import { connectDatabase, disconnectDatabase } from "../../src/server/db/connection";
import { identityModels } from "../../src/server/identity/models";
import { digestToken, resolveOrganizer, signOut, signIn } from "../../src/server/identity/service";
import { weddingModels } from "../../src/server/wedding/models";
import { invitationModels } from "../../src/server/wedding/invitation-models";
import { createWedding, getWeddingContext, getTeamContext } from "../../src/server/wedding/service";
import { manageOrganizerInvitation, listOrganizerInvitations } from "../../src/server/wedding/invitations";
import { acceptInvitation, reviewInvitation, removeManager, throttleCollaboration } from "../../src/server/wedding/collaboration";
import { establishInvitationHandoff, hasInvitationHandoff, readHandoff } from "../../src/server/wedding/invitation-handoff";
import { getPartnerReminder } from "../../src/server/wedding/partner-reminder";
import { POST as signupRoute } from "../../src/app/api/v1/auth/signup/route";
import { POST as loginRoute } from "../../src/app/api/v1/auth/login/route";
import { POST as acceptRoute } from "../../src/app/api/v1/organizer-invites/accept/route";

const prefix = `collab-${randomUUID()}`;
const setup = { brideName: "Palak", groomName: "Rishav", title: "Collaboration Development Test", weddingDate: "2027-02-10" };
type Actor = { id: string; token: string; email: string; weddingId?: string };
let admin: Actor; let other: Actor; let member: Actor; let partner: Actor;
const password = randomBytes(24).toString("base64url");
function request(path: string, body: unknown, cookie = "") {
  return new NextRequest(`http://localhost:3000/api/v1/${path}`, { method: "POST", headers: { origin: "http://localhost:3000", host: "localhost:3000", "content-type": "application/json", cookie }, body: JSON.stringify(body) });
}
describe.skipIf(process.env.RUN_DATABASE_TESTS !== "1")("Atlas collaboration: mocked email, retained isolated fixtures", () => {
  async function actor(slot?: "BRIDE" | "GROOM"): Promise<Actor> {
    const id = new Types.ObjectId(); const token = randomBytes(32).toString("base64url"); const email = `${prefix}-${id}@example.invalid`;
    const { User, Session } = identityModels(await connectDatabase());
    await User.create({ _id: id, name: "Collaboration Test", emailNormalized: email, passwordHash: "fixture-not-for-login", authVersion: 0 });
    await Session.create({ tokenDigest: digestToken(token), userId: id, authVersion: 0, createdAt: new Date(), expiresAt: new Date(Date.now() + 3600000) });
    if (slot) await createWedding(token, { ...setup, adminSlot: slot });
    return { id: String(id), token, email, weddingId: (await getWeddingContext(token))?.workspace?.id };
  }
  async function issue(recipient: string, kind: "MANAGER" | "PARTNER" = "MANAGER", by = admin) {
    process.env.INVITE_TEST_RECIPIENTS += `,${recipient}`;
    const operationId = randomUUID();
    await manageOrganizerInvitation(by.token, { kind, email: recipient, operationId }, "ISSUE");
    const row = await invitationModels(await connectDatabase()).Invite.findOne({ weddingId: by.weddingId, operationId }).lean();
    const raw = /\/join#([\w-]{43})/.exec(transport.send.mock.calls.at(-1)![0].text)![1];
    return { id: String(row!._id), raw, handoff: (await establishInvitationHandoff(raw)).token };
  }
  beforeAll(async () => {
    loadEnvConfig(process.cwd(), true); process.env.BANDHANHQ_ENV = "test"; process.env.AUTH_ORIGIN = "http://localhost:3000";
    process.env.INVITE_TEST_RECIPIENTS = `${prefix}@example.invalid`; process.env.INVITE_ORGANIZER_ATTEMPTS = "100"; process.env.INVITE_RECIPIENT_ATTEMPTS = "20";
    expect((await connectDatabase()).name).toBe(process.env.MONGODB_TEST_DATABASE);
    transport.config.mockReturnValue({ apiKey: "mocked", from: "mock@example.invalid" }); transport.send.mockImplementation(async () => ({ providerMessageId: `mock-${randomUUID()}` }));
    admin = await actor("BRIDE"); other = await actor("GROOM"); member = await actor(); partner = await actor();
  }, 60000);
  afterAll(async () => { vi.restoreAllMocks(); await disconnectDatabase(); });

  it("opening/review stores only digests and creates no account or membership", async () => {
    const email = `${prefix}-unregistered@example.invalid`; const invite = await issue(email);
    const { Handoff } = invitationModels(await connectDatabase());
    const record = await Handoff.findOne({ tokenDigest: digestToken(invite.handoff) }).select("+inviteDigest +tokenDigest").lean();
    expect(JSON.stringify(record)).not.toContain(invite.raw); expect(JSON.stringify(record)).not.toContain(invite.handoff);
    expect(record!.expiresAt.getTime() - record!.createdAt.getTime()).toBe(1800000);
    expect(await reviewInvitation(invite.handoff, undefined)).toMatchObject({ state: "SIGN_IN", email });
    expect(await identityModels(await connectDatabase()).User.countDocuments({ emailNormalized: email })).toBe(0);
    expect(await weddingModels(await connectDatabase()).Membership.countDocuments({ weddingId: admin.weddingId })).toBe(1);
    await manageOrganizerInvitation(admin.token, { action: "REVOKE", id: invite.id, operationId: randomUUID() }, "MANAGE");
    await expect(reviewInvitation(invite.handoff, undefined)).rejects.toMatchObject({ status: 410 });
  });
  it("new-user signup preserves the handoff but never activates membership; explicit accept clears cookie", async () => {
    const email = `${prefix}-signup@example.invalid`; const invite = await issue(email);
    const response = await signupRoute(request("auth/signup", { name: "New Manager", email, password, confirmPassword: password }, `bandhanhq_invitation=${invite.handoff}`));
    expect(response.status).toBe(201); expect((await response.json()).data.redirectTo).toBe("/join");
    const token = response.cookies.get("bandhanhq_organizer")!.value; const user = await resolveOrganizer(token);
    expect((await getWeddingContext(token))!.workspace).toBeNull();
    expect(await reviewInvitation(invite.handoff, token)).toMatchObject({ state: "READY", role: "MANAGER" });
    const accepted = await acceptRoute(request("organizer-invites/accept", {}, `bandhanhq_organizer=${token}; bandhanhq_invitation=${invite.handoff}`));
    expect(accepted.status).toBe(200); expect((await accepted.json()).data.redirectTo).toBe("/dashboard");
    expect(accepted.cookies.get("bandhanhq_invitation")!.value).toBe(""); expect(await hasInvitationHandoff(invite.handoff)).toBe(false);
    const membership = await weddingModels(await connectDatabase()).Membership.findOne({ userId: user!.id }).lean();
    expect(membership).toMatchObject({ role: "MANAGER", status: "ACTIVE", adminSlot: null }); expect(membership!.creationCelebrationVersion).toBeUndefined();
    await removeManager(admin.token, String(membership!._id)); expect((await getWeddingContext(token))!.workspace).toBeNull();
    expect(await resolveOrganizer(token)).toMatchObject({ id: user!.id });
    const fresh = await issue(email); await signOut(token);
    const login = await loginRoute(request("auth/login", { email, password }, `bandhanhq_invitation=${fresh.handoff}`));
    expect(login.status).toBe(200); expect((await login.json()).data.redirectTo).toBe("/join");
    const nextToken = login.cookies.get("bandhanhq_organizer")!.value;
    expect((await getWeddingContext(nextToken))!.workspace).toBeNull(); await acceptInvitation(nextToken, fresh.handoff);
    expect((await getWeddingContext(nextToken))!.workspace!.id).toBe(admin.weddingId);
    expect(String((await weddingModels(await connectDatabase()).Membership.findOne({ userId: user!.id }).lean())!._id)).toBe(String(membership!._id));
    await signOut(nextToken); const ordinary = await signIn(email, password, prefix); expect((await getWeddingContext(ordinary.token))!.workspace!.role).toBe("MANAGER");
  }, 60000);
  it("rejects wrong email, anonymous and other-wedding users without changing any membership", async () => {
    const invite = await issue(other.email);
    expect(await reviewInvitation(invite.handoff, member.token)).toMatchObject({ state: "WRONG_ACCOUNT" });
    await expect(acceptInvitation(member.token, invite.handoff)).rejects.toMatchObject({ status: 403 });
    await expect(acceptInvitation(undefined, invite.handoff)).rejects.toMatchObject({ status: 401 });
    expect(await reviewInvitation(invite.handoff, other.token)).toMatchObject({ state: "OTHER_WEDDING" });
    await expect(acceptInvitation(other.token, invite.handoff)).rejects.toMatchObject({ status: 409 });
    expect((await getWeddingContext(other.token))!.workspace!.id).toBe(other.weddingId);
  });
  it("serializes concurrent acceptance, records one membership and one audit, supports idempotent replay", async () => {
    const invite = await issue(member.email); const results = await Promise.allSettled([acceptInvitation(member.token, invite.handoff), acceptInvitation(member.token, invite.handoff)]);
    expect(results.every(result => result.status === "fulfilled")).toBe(true);
    const { Membership } = weddingModels(await connectDatabase()); const { Invite, Activity } = invitationModels(await connectDatabase());
    expect(await Membership.countDocuments({ userId: member.id, status: "ACTIVE" })).toBe(1); expect(await Activity.countDocuments({ action: "ORGANIZER_INVITE_ACCEPTED", entityId: invite.id })).toBe(1);
    expect(await Invite.findById(invite.id).lean()).toMatchObject({ status: "ACCEPTED" }); expect(await reviewInvitation(invite.handoff, member.token)).toMatchObject({ state: "ACCEPTED" });
    await expect(reviewInvitation(invite.handoff, other.token)).rejects.toMatchObject({ status: 410 });
    await expect(listOrganizerInvitations(member.token)).rejects.toMatchObject({ status: 403 }); await expect(getPartnerReminder(member.token)).rejects.toMatchObject({ status: 403 });
    await expect(removeManager(member.token, new Types.ObjectId().toString())).rejects.toMatchObject({ status: 403 });
    const membership = await Membership.findOne({ userId: member.id }).lean();
    await expect(removeManager(other.token, String(membership!._id))).rejects.toMatchObject({ status: 404 });
    const adminMembership = await Membership.findOne({ userId: admin.id }).lean(); await expect(removeManager(admin.token, String(adminMembership!._id))).rejects.toMatchObject({ status: 403 });
    await removeManager(admin.token, String(membership!._id)); await removeManager(admin.token, String(membership!._id));
    expect((await getWeddingContext(member.token))!.workspace).toBeNull(); expect(await resolveOrganizer(member.token)).not.toBeNull(); expect(await getTeamContext(member.token)).toMatchObject({ workspace: null, team: null });
    await expect(acceptInvitation(member.token, invite.handoff)).rejects.toMatchObject({ status: 410 });
    const fresh = await issue(member.email); await acceptInvitation(member.token, fresh.handoff);
    expect(await Membership.countDocuments({ userId: member.id, weddingId: admin.weddingId })).toBe(1); expect(String((await Membership.findOne({ userId: member.id }).lean())!._id)).toBe(String(membership!._id));
    expect(await Activity.countDocuments({ entityId: membership!._id, action: "MANAGER_REMOVED" })).toBe(1);
  }, 60000);
  it("rolls back membership and consumption when required audit fails", async () => {
    const target = await actor(); const invite = await issue(target.email); const { Activity, Invite } = invitationModels(await connectDatabase());
    const spy = vi.spyOn(Activity, "create").mockRejectedValueOnce(Error("simulated audit failure"));
    await expect(acceptInvitation(target.token, invite.handoff)).rejects.toThrow("simulated audit failure"); spy.mockRestore();
    expect(await Invite.findById(invite.id).lean()).toMatchObject({ status: "PENDING", acceptedAt: null });
    expect(await weddingModels(await connectDatabase()).Membership.countDocuments({ userId: target.id })).toBe(0);
  });
  it("rejects expired, replaced, missing, invalid and expired-handoff credentials", async () => {
    const target = await actor(); const invite = await issue(target.email); const { Invite, Handoff } = invitationModels(await connectDatabase());
    await Invite.updateOne({ _id: invite.id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(acceptInvitation(target.token, invite.handoff)).rejects.toMatchObject({ status: 410 });
    await manageOrganizerInvitation(admin.token, { id: invite.id, action: "REISSUE", operationId: randomUUID() }, "MANAGE");
    await expect(establishInvitationHandoff(invite.raw)).rejects.toMatchObject({ status: 410 }); await expect(acceptInvitation(target.token, invite.handoff)).rejects.toMatchObject({ status: 410 });
    await expect(establishInvitationHandoff("invalid")).rejects.toMatchObject({ status: 410 }); await expect(acceptInvitation(target.token, undefined)).rejects.toMatchObject({ status: 410 });
    await Handoff.updateOne({ tokenDigest: digestToken(invite.handoff) }, { $set: { expiresAt: new Date(0) } }); expect(await readHandoff(invite.handoff)).toBeNull();
  });
  it("derives every reminder status and activates the Groom slot without creator celebration", async () => {
    expect(await getPartnerReminder(admin.token)).toMatchObject({ state: "INVITE", name: "Rishav", slot: "GROOM" });
    const invite = await issue(partner.email, "PARTNER"); const { Invite, Email } = invitationModels(await connectDatabase());
    expect(await getPartnerReminder(admin.token)).toMatchObject({ state: "PENDING" });
    for (const [providerStatus, state] of [["FAILED", "FAILED"], ["UNKNOWN", "UNKNOWN"], ["REQUESTED", "UNKNOWN"]]) { await Email.updateOne({ inviteId: invite.id }, { $set: { providerStatus } }); expect(await getPartnerReminder(admin.token)).toMatchObject({ state }); }
    await Invite.updateOne({ _id: invite.id }, { $set: { expiresAt: new Date(0) } }); expect(await getPartnerReminder(admin.token)).toMatchObject({ state: "EXPIRED" });
    await manageOrganizerInvitation(admin.token, { id: invite.id, action: "REVOKE", operationId: randomUUID() }, "MANAGE"); expect(await getPartnerReminder(admin.token)).toMatchObject({ state: "INVITE" });
    const fresh = await issue(partner.email, "PARTNER"); await acceptInvitation(partner.token, fresh.handoff);
    expect((await getWeddingContext(partner.token))!.workspace).toMatchObject({ role: "ADMIN", adminSlot: "GROOM" }); expect(await getPartnerReminder(admin.token)).toEqual({ state: "HIDDEN" });
    expect((await weddingModels(await connectDatabase()).Membership.findOne({ userId: partner.id }).lean())!.creationCelebrationVersion).toBeUndefined();
  }, 60000);
  it("activates the Bride slot, blocks occupied slots, and enforces one active wedding under races", async () => {
    const bride = await actor(); const invite = await issue(bride.email, "PARTNER", other); await acceptInvitation(bride.token, invite.handoff);
    expect((await getWeddingContext(bride.token))!.workspace).toMatchObject({ role: "ADMIN", adminSlot: "BRIDE" });
    const target = await actor();
    // Simulate a pending credential issued before another serialized slot activation.
    const { Invite } = invitationModels(await connectDatabase()); const raw = randomBytes(32).toString("base64url");
    await Invite.create({ weddingId: other.weddingId, emailNormalized: target.email, role: "ADMIN", adminSlot: "BRIDE", tokenDigest: digestToken(raw), status: "PENDING", issuedAt: new Date(), expiresAt: new Date(Date.now() + 86400000), invitedByUserId: other.id, operationId: randomUUID() });
    const handoff = (await establishInvitationHandoff(raw)).token; expect(await reviewInvitation(handoff, target.token)).toMatchObject({ state: "OCCUPIED" }); await expect(acceptInvitation(target.token, handoff)).rejects.toMatchObject({ status: 409 });
    const racer = await actor(); const raceInvite = await issue(racer.email);
    const results = await Promise.allSettled([acceptInvitation(racer.token, raceInvite.handoff), createWedding(racer.token, { ...setup, adminSlot: "BRIDE" })]);
    expect(results.some(result => result.status === "fulfilled")).toBe(true); expect(await weddingModels(await connectDatabase()).Membership.countDocuments({ userId: racer.id, status: "ACTIVE" })).toBe(1);
  }, 60000);
  it("revoked sessions cannot accept, and collaboration rate limits are enforced", async () => {
    const target = await actor(); const invite = await issue(target.email); await signOut(target.token); await expect(acceptInvitation(target.token, invite.handoff)).rejects.toMatchObject({ status: 401 });
    await throttleCollaboration("bootstrap", prefix, 1); await expect(throttleCollaboration("bootstrap", prefix, 1)).rejects.toMatchObject({ status: 429 });
  });
  it("serializes acceptance against revoke/reissue without leaving a revoked active grant", async () => {
    for (const action of ["REVOKE", "REISSUE"] as const) {
      const target = await actor(); const invite = await issue(target.email);
      const results = await Promise.allSettled([acceptInvitation(target.token, invite.handoff), manageOrganizerInvitation(admin.token, { id: invite.id, action, operationId: randomUUID() }, "MANAGE")]);
      expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
      const row = await invitationModels(await connectDatabase()).Invite.findById(invite.id).lean();
      const active = await weddingModels(await connectDatabase()).Membership.exists({ userId: target.id, status: "ACTIVE" });
      expect(!!active).toBe(row!.status === "ACCEPTED");
    }
  }, 60000);
  it("rolls back Manager removal when its required audit fails", async () => {
    const { Membership } = weddingModels(await connectDatabase()); const { Activity } = invitationModels(await connectDatabase());
    const membership = await Membership.findOne({ userId: member.id, status: "ACTIVE" }).lean();
    const spy = vi.spyOn(Activity, "create").mockRejectedValueOnce(Error("simulated removal audit failure"));
    await expect(removeManager(admin.token, String(membership!._id))).rejects.toThrow("simulated removal audit failure"); spy.mockRestore();
    expect(await Membership.findById(membership!._id).lean()).toMatchObject({ status: "ACTIVE", removedAt: null });
  });
});
