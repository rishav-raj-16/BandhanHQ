import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { loadEnvConfig } from "@next/env";
import { randomBytes, randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { NextRequest } from "next/server";
import { GET as sessionRoute } from "../../src/app/api/v1/auth/session/route";
import { connectDatabase, disconnectDatabase } from "../../src/server/db/connection";
import { identityModels } from "../../src/server/identity/models";
import { digestToken, signOut } from "../../src/server/identity/service";
import { weddingModels, weddingIndexPlan } from "../../src/server/wedding/models";
import { acknowledgeCreationCelebration, createWedding, getWeddingContext } from "../../src/server/wedding/service";
import * as repository from "../../src/server/wedding/repository";
import * as activity from "../../src/server/activity/creation";

const prefix = `wedding-${randomUUID()}`;
const fixtureIds: Types.ObjectId[] = [];
const input = { adminSlot: "BRIDE", brideName: "Palak", groomName: "Rishav", title: "Palak & Rishav’s Wedding", weddingDate: "2028-02-29", city: "Jaipur", country: "India" };

describe.skipIf(process.env.RUN_DATABASE_TESTS !== "1")("real wedding creation and access", () => {
  beforeAll(async () => {
    loadEnvConfig(process.cwd(), true); process.env.BANDHANHQ_ENV = "test";
    expect((await connectDatabase()).name).toBe(process.env.MONGODB_TEST_DATABASE);
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    const connection = await connectDatabase();
    const { Wedding, Membership } = weddingModels(connection);
    const { User, Session } = identityModels(connection);
    const weddings = await Wedding.find({ createdByUserId: { $in: fixtureIds } }).select("_id").lean();
    const weddingIds = weddings.map(item => item._id);
    await connection.db!.collection("activities").deleteMany({ weddingId: { $in: weddingIds } });
    await Membership.deleteMany({ userId: { $in: fixtureIds } });
    await Wedding.deleteMany({ createdByUserId: { $in: fixtureIds } });
    await Session.deleteMany({ userId: { $in: fixtureIds } });
    await User.deleteMany({ _id: { $in: fixtureIds } });
    await disconnectDatabase();
  });
  async function organizer() {
    const { User, Session } = identityModels(await connectDatabase());
    const id = new Types.ObjectId(); fixtureIds.push(id);
    await User.create({ _id: id, name: "Palak", emailNormalized: `${prefix}-${id}@example.invalid`, passwordHash: "not-used-for-login", authVersion: 0 });
    const token = randomBytes(32).toString("base64url");
    await Session.create({ tokenDigest: digestToken(token), userId: id, authVersion: 0, createdAt: new Date(), expiresAt: new Date(Date.now() + 600000) });
    return { id, token };
  }
  it("verifies the required index keys and uniqueness filters", async () => {
    const connection = await connectDatabase();
    for (const { collection, key, name, ...options } of weddingIndexPlan) {
      const index = (await connection.db!.collection(collection).listIndexes().toArray()).find(item => item.name === name);
      expect(index?.key).toEqual(key); expect(index?.unique).toBe(true);
      if ("partialFilterExpression" in options) expect(index?.partialFilterExpression).toEqual(options.partialFilterExpression);
    }
  });
  it("persists creator eligibility through refresh and acknowledges once across devices and concurrent requests", async () => {
    const user = await organizer();
    await createWedding(user.token, input);
    const initial = await getWeddingContext(user.token);
    const id = initial!.workspace!.id;
    expect(initial!.workspace!.creationCelebrationPending).toBe(true);
    expect((await getWeddingContext(user.token))!.workspace!.creationCelebrationPending).toBe(true);
    const { Session } = identityModels(await connectDatabase());
    const otherToken = randomBytes(32).toString("base64url");
    await Session.create({ tokenDigest: digestToken(otherToken), userId: user.id, authVersion: 0, createdAt: new Date(), expiresAt: new Date(Date.now() + 600000) });
    await Promise.all([acknowledgeCreationCelebration(user.token, id), acknowledgeCreationCelebration(otherToken, id)]);
    const { Membership } = weddingModels(await connectDatabase());
    const first = await Membership.findOne({ userId: user.id }).lean();
    expect(first!.creationCelebrationAcknowledgedAt).toBeInstanceOf(Date);
    await acknowledgeCreationCelebration(user.token, id);
    expect((await Membership.findOne({ userId: user.id }).lean())!.creationCelebrationAcknowledgedAt).toEqual(first!.creationCelebrationAcknowledgedAt);
    expect((await getWeddingContext(otherToken))!.workspace!.creationCelebrationPending).toBe(false);
  });
  it("does not enroll legacy creators with a missing acknowledgement or change their records on reads", async () => {
    const user = await organizer(); await createWedding(user.token, input);
    const { Membership } = weddingModels(await connectDatabase());
    await Membership.updateOne({ userId: user.id }, { $unset: { creationCelebrationVersion: 1 } });
    const before = await Membership.findOne({ userId: user.id }).lean();
    const context = await getWeddingContext(user.token);
    expect(context!.workspace!.creationCelebrationPending).toBe(false);
    await expect(acknowledgeCreationCelebration(user.token, context!.workspace!.id)).rejects.toThrow();
    expect(await Membership.findOne({ userId: user.id }).lean()).toEqual(before);
  });
  it("rejects other-wedding, partner, Manager, removed and expired-session acknowledgement", async () => {
    const creator = await organizer(); const other = await organizer(); const partner = await organizer();
    await createWedding(creator.token, input); await createWedding(other.token, input);
    const id = (await getWeddingContext(creator.token))!.workspace!.id;
    const { Membership } = weddingModels(await connectDatabase());
    await expect(acknowledgeCreationCelebration(other.token, id)).rejects.toThrow();
    // Even an erroneously marked non-creator cannot force creator eligibility.
    await Membership.create({ weddingId: id, userId: partner.id, role: "ADMIN", adminSlot: "GROOM", status: "ACTIVE", joinedAt: new Date(), creationCelebrationVersion: 1 });
    expect((await getWeddingContext(partner.token))!.workspace!.creationCelebrationPending).toBe(false);
    await expect(acknowledgeCreationCelebration(partner.token, id)).rejects.toThrow();
    await Membership.updateOne({ userId: partner.id }, { $set: { role: "MANAGER", adminSlot: null } });
    await expect(acknowledgeCreationCelebration(partner.token, id)).rejects.toThrow();
    await Membership.updateOne({ userId: creator.id }, { $set: { status: "REMOVED" } });
    await expect(acknowledgeCreationCelebration(creator.token, id)).rejects.toThrow();
    await signOut(other.token);
    await expect(acknowledgeCreationCelebration(other.token, id)).rejects.toMatchObject({ code: "SESSION_REQUIRED" });
  });
  it.each(["BRIDE", "GROOM"])("creates exactly one %s Admin, a calendar day and atomic audit, without ancillary product data", async adminSlot => {
    const user = await organizer();
    const connection = await connectDatabase();
    const ancillary = ["events", "organizer_invites", "payments", "expenses"];
    const counts = await Promise.all(ancillary.map(name => connection.db!.collection(name).countDocuments()));
    await createWedding(user.token, { ...input, adminSlot });
    const context = await getWeddingContext(user.token);
    expect(context?.workspace).toMatchObject({ title: input.title, weddingDate: "2028-02-29", role: "ADMIN", adminSlot, city: "Jaipur" });
    const { Wedding, Membership } = weddingModels(connection);
    const wedding = await Wedding.findOne({ createdByUserId: user.id }).lean();
    expect(wedding!.weddingDate.toISOString()).toBe("2028-02-29T00:00:00.000Z");
    expect(wedding!.primaryEventId).toBeNull(); expect(wedding!.currencyCode).toBe("INR");
    expect(await Membership.countDocuments({ weddingId: wedding!._id })).toBe(1);
    expect(await connection.db!.collection("activities").countDocuments({ weddingId: wedding!._id, action: "WEDDING_CREATED", actorUserId: user.id })).toBe(1);
    expect(await Promise.all(ancillary.map(name => connection.db!.collection(name).countDocuments()))).toEqual(counts);
  });
  it("rolls back wedding creation on membership or audit failure", async () => {
    const { Wedding, Membership } = weddingModels(await connectDatabase());
    for (const target of ["membership", "audit"]) {
      const user = await organizer();
      const failure = target === "membership" ? vi.spyOn(repository, "insertInitialMembership").mockRejectedValueOnce(new Error("private")) : vi.spyOn(activity, "recordWeddingCreation").mockRejectedValueOnce(new Error("private"));
      try { await expect(createWedding(user.token, input)).rejects.toMatchObject({ code: "DEPENDENCY_UNAVAILABLE" }); }
      finally { failure.mockRestore(); }
      expect(await Wedding.countDocuments({ createdByUserId: user.id })).toBe(0);
      expect(await Membership.countDocuments({ userId: user.id })).toBe(0);
      expect(await getWeddingContext(user.token)).toMatchObject({ workspace: null });
    }
  });
  it("rejects invalid dates and ownership fields before writes", async () => {
    const user = await organizer();
    for (const changes of [{ weddingDate: "2026-02-29" }, { weddingDate: "1900-02-29" }, { weddingDate: "2026-04-31" }, { createdByUserId: new Types.ObjectId().toString() }]) {
      await expect(createWedding(user.token, { ...input, ...changes })).rejects.toBeInstanceOf(Error);
    }
    const { Wedding, Membership } = weddingModels(await connectDatabase());
    expect(await Wedding.countDocuments({ createdByUserId: user.id })).toBe(0);
    expect(await Membership.countDocuments({ userId: user.id })).toBe(0);
  });
  it("handles repeat and concurrent creation without duplicate wedding, membership or audit", async () => {
    const user = await organizer();
    await Promise.all([createWedding(user.token, input), createWedding(user.token, { ...input, title: "Competing request" })]);
    const initial = await getWeddingContext(user.token);
    await createWedding(user.token, { ...input, title: "Do not overwrite" });
    expect((await getWeddingContext(user.token))?.workspace).toEqual(initial?.workspace);
    const connection = await connectDatabase(); const { Wedding, Membership } = weddingModels(connection);
    expect(await Wedding.countDocuments({ createdByUserId: user.id })).toBe(1);
    expect(await Membership.countDocuments({ userId: user.id, status: "ACTIVE" })).toBe(1);
    expect(await connection.db!.collection("activities").countDocuments({ actorUserId: user.id })).toBe(1);
  });
  it("enforces one active wedding and unique occupied Admin slots directly in the database", async () => {
    const first = await organizer(); const second = await organizer();
    await createWedding(first.token, input);
    const context = await getWeddingContext(first.token);
    const { Membership } = weddingModels(await connectDatabase());
    const record = { weddingId: new Types.ObjectId(context!.workspace!.id), userId: first.id, role: "ADMIN", adminSlot: "BRIDE", status: "ACTIVE", joinedAt: new Date() };
    await expect(Membership.create({ ...record, weddingId: new Types.ObjectId() })).rejects.toMatchObject({ code: 11000 });
    await expect(Membership.create({ ...record, userId: second.id })).rejects.toMatchObject({ code: 11000 });
  });
  it("resolves only current membership scope and rejects client ownership claims and revoked sessions", async () => {
    const first = await organizer(); const second = await organizer();
    expect(await getWeddingContext(second.token)).toMatchObject({ workspace: null });
    await createWedding(first.token, input); await createWedding(second.token, { ...input, title: "Second wedding", adminSlot: "GROOM" });
    const a = await getWeddingContext(first.token); const b = await getWeddingContext(second.token);
    expect(a!.workspace!.id).not.toBe(b!.workspace!.id); expect(b!.workspace!.title).toBe("Second wedding");
    const response = await sessionRoute(new NextRequest(`http://localhost:3000/api/v1/auth/session?weddingId=${a!.workspace!.id}`, { headers: { cookie: `bandhanhq_organizer=${second.token}` } }));
    expect(response.status).toBe(200); expect(response.headers.get("cache-control")).toContain("no-store");
    expect((await response.json()).data.workspace.id).toBe(b!.workspace!.id);
    await expect(createWedding(second.token, { ...input, weddingId: a!.workspace!.id })).rejects.toMatchObject({ fields: expect.any(Object) });
    const { Membership } = weddingModels(await connectDatabase());
    // Simulate an already removed Manager to verify current authorization, without an Admin-removal product API.
    await Membership.updateOne({ userId: second.id }, { $set: { role: "MANAGER", adminSlot: null, status: "REMOVED" } });
    expect(await getWeddingContext(second.token)).toMatchObject({ workspace: null });
    await signOut(first.token); expect(await getWeddingContext(first.token)).toBeNull();
    await expect(createWedding(first.token, input)).rejects.toMatchObject({ code: "SESSION_REQUIRED" });
  });
});
