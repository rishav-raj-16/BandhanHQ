import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { loadEnvConfig } from "@next/env";
import { connectDatabase, disconnectDatabase } from "../../src/server/db/connection";
import { identityModels } from "../../src/server/identity/models";
import { weddingModels } from "../../src/server/wedding/models";
import { invitationModels, invitationIndexPlan } from "../../src/server/wedding/invitation-models";
import { createWedding, getWeddingContext } from "../../src/server/wedding/service";
import { digestToken } from "../../src/server/identity/service";
import { listOrganizerInvitations, manageOrganizerInvitation, organizerInvitationPreview } from "../../src/server/wedding/invitations";
const transport = vi.hoisted(() => ({ send: vi.fn(), config: vi.fn() }));
vi.mock("../../src/server/integrations/resend", async original => ({ ...await original<typeof import("../../src/server/integrations/resend")>(), sendEmail: transport.send, getResendConfig: transport.config }));
import { findActiveMembership } from "../../src/server/wedding/repository";
import { mutateInvitation } from "../../src/server/wedding/invitation-repository";

const prefix = `phase2a-${randomUUID()}`;
const recipient = `${prefix}@example.invalid`;
const setup = { adminSlot: "BRIDE", brideName: "Palak", groomName: "Rishav", title: "BandhanHQ Development Test", weddingDate: "2027-02-10" };
let bride: { id: Types.ObjectId; token: string; weddingId: string };
let groom: typeof bride;
let manager: typeof bride;
let originalBrideToken = "";
const send = transport.send;

describe.skipIf(process.env.RUN_DATABASE_TESTS !== "1")("Atlas organizer invitation lifecycle (mocked email, retained fixtures)", () => {
  async function organizer(slot: "BRIDE" | "GROOM") {
    const { User, Session } = identityModels(await connectDatabase());
    const id = new Types.ObjectId(); const token = randomBytes(32).toString("base64url");
    await User.create({ _id: id, name: `Phase2A ${slot}`, emailNormalized: `${prefix}-${id}@example.invalid`, passwordHash: "fixture-not-for-login", authVersion: 0 });
    await Session.create({ tokenDigest: digestToken(token), userId: id, authVersion: 0, createdAt: new Date(), expiresAt: new Date(Date.now() + 3600000) });
    await createWedding(token, { ...setup, adminSlot: slot });
    return { id, token, weddingId: (await getWeddingContext(token))!.workspace!.id };
  }
  beforeAll(async () => {
    loadEnvConfig(process.cwd(), true); process.env.BANDHANHQ_ENV = "test";
    process.env.AUTH_ORIGIN = "http://localhost:3000";
    process.env.INVITE_TEST_RECIPIENTS = `${recipient},manager-${recipient}`;
    process.env.INVITE_ORGANIZER_ATTEMPTS = "100"; process.env.INVITE_RECIPIENT_ATTEMPTS = "20";
    expect((await connectDatabase()).name).toBe(process.env.MONGODB_TEST_DATABASE);
    transport.config.mockReturnValue({ apiKey: "mocked", from: "mock@example.invalid" });
    send.mockImplementation(async () => ({ providerMessageId: `mock-${randomUUID()}` }));
    bride = await organizer("BRIDE"); groom = await organizer("GROOM"); manager = await organizer("BRIDE");
    await weddingModels(await connectDatabase()).Membership.updateOne({ userId: manager.id }, { $set: { role: "MANAGER", adminSlot: null } });
  }, 60000);
  afterAll(async () => { vi.restoreAllMocks(); await disconnectDatabase(); });
  const issue = (kind: "PARTNER" | "MANAGER" = "PARTNER", operationId = randomUUID()) => ({ kind, email: recipient.toUpperCase(), operationId });

  it("verifies additive unique indexes", async () => {
    const db = (await connectDatabase()).db!;
    for (const { collection, name, key, ...options } of invitationIndexPlan) {
      const index = (await db.collection(collection).listIndexes().toArray()).find(row => row.name === name);
      expect(index?.key).toEqual(key); if ("unique" in options) expect(index?.unique).toBe(true);
    }
  });
  it("persists opposite partner slots, digest-only credentials, seven days and post-commit send intent", async () => {
    const { Invite, Email, Activity } = invitationModels(await connectDatabase());
    for (const actor of [bride, groom]) {
      send.mockResolvedValueOnce({ providerMessageId: `mock-${randomUUID()}` });
      await manageOrganizerInvitation(actor.token, issue(), "ISSUE");
      const invitation = await Invite.findOne({ weddingId: actor.weddingId }).select("+tokenDigest").lean();
      expect(invitation!.adminSlot).toBe(actor === bride ? "GROOM" : "BRIDE");
      expect(invitation!.expiresAt.getTime() - invitation!.issuedAt.getTime()).toBe(7 * 86400000);
      const message = send.mock.calls.at(-1)![0]; const raw = /\/join#([\w-]{43})/.exec(message.text)![1];
      if (actor === bride) originalBrideToken = raw;
      expect(invitation!.tokenDigest).toBe(digestToken(raw)); expect(JSON.stringify(invitation)).not.toContain(raw);
      expect(await Email.countDocuments({ inviteId: invitation!._id, providerStatus: "ACCEPTED" })).toBe(1);
      expect(await Activity.countDocuments({ entityId: invitation!._id })).toBe(1);
      expect(await organizerInvitationPreview(raw)).toBe(true);
    }
  });
  it("rejects Managers, anonymous and cross-wedding management without sending", async () => {
    await expect(manageOrganizerInvitation(undefined, issue(), "ISSUE")).rejects.toMatchObject({ status: 401 });
    await expect(manageOrganizerInvitation(manager.token, issue(), "ISSUE")).rejects.toMatchObject({ status: 403 });
    await expect(listOrganizerInvitations(manager.token)).rejects.toMatchObject({ status: 403 });
    const row = (await listOrganizerInvitations(bride.token)).invitations[0];
    await expect(manageOrganizerInvitation(groom.token, { id: row.id, action: "REVOKE", operationId: randomUUID() }, "MANAGE")).rejects.toMatchObject({ status: 404 });
  });
  it("replays the same submission without another email and rejects concurrent duplicates", async () => {
    const { Invite } = invitationModels(await connectDatabase());
    const row = await Invite.findOne({ weddingId: bride.weddingId }).lean();
    const count = send.mock.calls.length;
    await manageOrganizerInvitation(bride.token, issue("PARTNER", row!.operationId), "ISSUE"); expect(send.mock.calls.length).toBe(count);
    const result = await Promise.allSettled([manageOrganizerInvitation(bride.token, issue(), "ISSUE"), manageOrganizerInvitation(bride.token, issue(), "ISSUE")]);
    expect(result.every(row => row.status === "rejected")).toBe(true); expect(send.mock.calls.length).toBe(count);
  });
  it("atomically reissues once, retains history and invalidates old tokens", async () => {
    const old = (await listOrganizerInvitations(bride.token)).invitations[0];
    const oldRaw = originalBrideToken;
    const count = send.mock.calls.length;
    send.mockImplementation(async () => ({ providerMessageId: `mock-${randomUUID()}` }));
    const results = await Promise.allSettled([1, 2].map(() => manageOrganizerInvitation(bride.token, { id: old.id, action: "REISSUE", operationId: randomUUID() }, "MANAGE")));
    expect(results.filter(row => row.status === "fulfilled")).toHaveLength(1); expect(send.mock.calls.length).toBe(count + 1);
    expect(await organizerInvitationPreview(oldRaw)).toBe(false);
    const rows = (await listOrganizerInvitations(bride.token)).invitations; expect(rows).toHaveLength(2); expect(rows.find(row => row.id === old.id)?.replacementId).toBeTruthy();
    expect(await weddingModels(await connectDatabase()).Membership.countDocuments({ weddingId: bride.weddingId })).toBe(1);
  });
  it("deduplicates concurrent new Manager submissions without activating membership", async () => {
    send.mockImplementation(async () => ({ providerMessageId: `mock-${randomUUID()}` }));
    const count = send.mock.calls.length;
    const command = { ...issue("MANAGER"), email: `manager-${recipient}` };
    await Promise.all([manageOrganizerInvitation(bride.token, command, "ISSUE"), manageOrganizerInvitation(bride.token, command, "ISSUE")]);
    expect(send.mock.calls.length).toBe(count + 1);
    const { Invite } = invitationModels(await connectDatabase());
    const rows = await Invite.find({ weddingId: bride.weddingId, emailNormalized: command.email }).lean();
    expect(rows).toHaveLength(1); expect(rows[0].role).toBe("MANAGER"); expect(rows[0].adminSlot).toBeNull();
    expect(await weddingModels(await connectDatabase()).Membership.countDocuments({ weddingId: bride.weddingId })).toBe(1);
  });
  it("revokes repeatedly without another audit event and can reissue a revoked invitation", async () => {
    const row = (await listOrganizerInvitations(bride.token)).invitations.find(row => row.status === "PENDING" && row.role === "ADMIN")!;
    const command = { id: row.id, action: "REVOKE", operationId: randomUUID() };
    await manageOrganizerInvitation(bride.token, command, "MANAGE"); await manageOrganizerInvitation(bride.token, command, "MANAGE");
    const { Activity } = invitationModels(await connectDatabase()); expect(await Activity.countDocuments({ entityId: row.id, action: "ORGANIZER_INVITE_REVOKED" })).toBe(1);
    await manageOrganizerInvitation(bride.token, { ...command, action: "REISSUE", operationId: randomUUID() }, "MANAGE");
  });
  it("rolls back invitation and email intent when required Activity fails", async () => {
    const { Invite, Email, Activity } = invitationModels(await connectDatabase());
    const scope = (await findActiveMembership(groom.id.toString()))!.scope;
    const spy = vi.spyOn(Activity, "create").mockRejectedValueOnce(Error("audit failure"));
    const id = new Types.ObjectId();
    await expect(mutateInvitation({ scope, userId: groom.id.toString(), operationId: randomUUID(), now: new Date(), action: "ISSUE", kind: "MANAGER", email: `rollback-${recipient}`, id, digest: digestToken(randomUUID()) })).rejects.toThrow("audit failure");
    spy.mockRestore(); expect(await Invite.exists({ _id: id })).toBeNull(); expect(await Email.exists({ inviteId: id })).toBeNull();
  });
  it("derives expiry without TTL, rejects occupied slot and removed membership", async () => {
    const { Invite } = invitationModels(await connectDatabase()); const { Membership } = weddingModels(await connectDatabase());
    const pending = await Invite.findOne({ weddingId: groom.weddingId, status: "PENDING" }).lean();
    await Invite.updateOne({ _id: pending!._id }, { $set: { expiresAt: new Date(0) } });
    expect((await listOrganizerInvitations(groom.token)).invitations[0].status).toBe("EXPIRED");
    await manageOrganizerInvitation(groom.token, issue(), "ISSUE");
    const partnerId = new Types.ObjectId();
    await Membership.create({ weddingId: groom.weddingId, userId: partnerId, role: "ADMIN", adminSlot: "BRIDE", status: "ACTIVE", joinedAt: new Date() });
    await expect(manageOrganizerInvitation(groom.token, issue(), "ISSUE")).rejects.toMatchObject({ status: 409 });
    await Membership.updateOne({ userId: manager.id }, { $set: { status: "REMOVED" } });
    await expect(listOrganizerInvitations(manager.token)).rejects.toMatchObject({ status: 403 });
  });
});
