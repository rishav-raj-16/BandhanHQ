import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { Types } from "mongoose";
import { connectDatabase, disconnectDatabase } from "../../src/server/db/connection";
import { identityModels } from "../../src/server/identity/models";
import { digestToken } from "../../src/server/identity/service";
import { createWedding, getWeddingContext } from "../../src/server/wedding/service";
import { weddingModels } from "../../src/server/wedding/models";
import { removeManager } from "../../src/server/wedding/collaboration";
import { eventModels } from "../../src/server/events/models";
import { listEvents, mutateEvent } from "../../src/server/events/service";
import { emptyEvent } from "../../src/shared/events";

const prefix = `event-${randomUUID()}`;
const input = { ...emptyEvent, name: "Haldi", startLocal: "2027-02-10T10:00" };
let admin: { id: string; token: string; weddingId: string }; let other: typeof admin; let manager: typeof admin;
describe.skipIf(process.env.RUN_DATABASE_TESTS !== "1")("Atlas events: isolated retained fixtures; no email", () => {
  async function actor(weddingId?: string) {
    const id = new Types.ObjectId(), token = randomBytes(32).toString("base64url");
    const { User, Session } = identityModels(await connectDatabase());
    await User.create({ _id: id, name: "Event QA", emailNormalized: `${prefix}-${id}@example.invalid`, passwordHash: "fixture-not-for-login", authVersion: 0 });
    await Session.create({ tokenDigest: digestToken(token), userId: id, authVersion: 0, createdAt: new Date(), expiresAt: new Date(Date.now() + 3600000) });
    if (weddingId) await weddingModels(await connectDatabase()).Membership.create({ weddingId, userId: id, role: "MANAGER", adminSlot: null, status: "ACTIVE", joinedAt: new Date() });
    else await createWedding(token, { title: `${prefix} Wedding`, brideName: "Palak", groomName: "Rishav", weddingDate: "2027-02-10", adminSlot: "BRIDE" });
    return { id: String(id), token, weddingId: (await getWeddingContext(token))!.workspace!.id };
  }
  const create = (by = admin, overrides = {}) => mutateEvent(by.token, { action: "CREATE", operationId: randomUUID(), input: { ...input, ...overrides }, expectedPrimaryEventId: null });
  beforeAll(async () => {
    loadEnvConfig(process.cwd(), true); process.env.BANDHANHQ_ENV = "test";
    expect((await connectDatabase()).name).toBe(process.env.MONGODB_TEST_DATABASE);
    admin = await actor(); other = await actor(); manager = await actor(admin.weddingId);
  }, 60000);
  afterAll(async () => { vi.restoreAllMocks(); await disconnectDatabase(); });
  it("creates an audited event, stores UTC plus zone and keeps status manual", async () => {
    const result = await create(admin, { status: "COMPLETED" });
    const row = (await listEvents(admin.token)).items.find(item => item.id === result.id)!;
    expect(row).toMatchObject({ startAt: "2027-02-10T04:30:00.000Z", timeZone: "Asia/Kolkata", status: "COMPLETED", isPrimary: false });
    expect(await eventModels(await connectDatabase()).Activity.countDocuments({ entityId: result.id, action: "EVENT_CREATED" })).toBe(1);
  });
  it("deduplicates concurrent submissions with one event and one Activity", async () => {
    const operationId = randomUUID(); const command = { action: "CREATE", operationId, input, expectedPrimaryEventId: null };
    const results = await Promise.all([mutateEvent(admin.token, command), mutateEvent(admin.token, command)]);
    expect(results[0].id).toBe(results[1].id);
    expect(await eventModels(await connectDatabase()).Event.countDocuments({ weddingId: admin.weddingId, operationId })).toBe(1);
    expect(await eventModels(await connectDatabase()).Activity.countDocuments({ entityId: results[0].id, action: "EVENT_CREATED" })).toBe(1);
  });
  it("conceals cross-wedding IDs, rejects anonymous writes and validates unknown claims", async () => {
    const result = await create();
    await expect(mutateEvent(other.token, { action: "DELETE", id: result.id, version: 1 })).rejects.toMatchObject({ status: 404 });
    expect((await listEvents(other.token)).items).toEqual([]);
    await expect(mutateEvent(undefined, {})).rejects.toMatchObject({ status: 401 });
    await expect(mutateEvent(admin.token, { action: "CREATE", operationId: randomUUID(), input: { ...input, weddingId: other.weddingId }, expectedPrimaryEventId: null })).rejects.toMatchObject({ status: 422 });
  });
  it("allows Manager CRUD but rejects stale edits", async () => {
    const result = await create(manager);
    const edit = { action: "UPDATE", id: result.id, version: 1, input: { ...input, name: "Manager ceremony" }, expectedPrimaryEventId: null };
    const outcomes = await Promise.allSettled([mutateEvent(manager.token, edit), mutateEvent(admin.token, { ...edit, input: { ...input, name: "Other edit" } })]);
    expect(outcomes.filter(outcome => outcome.status === "fulfilled")).toHaveLength(1);
    expect(outcomes.filter(outcome => outcome.status === "rejected")).toHaveLength(1);
    await mutateEvent(manager.token, { action: "DELETE", id: result.id, version: 2 });
    expect((await listEvents(manager.token)).items.some(row => row.id === result.id)).toBe(false);
    expect(await eventModels(await connectDatabase()).Event.findById(result.id).lean()).toMatchObject({ version: 3, deletedByUserId: new Types.ObjectId(manager.id) });
  });
  it("rolls back event and Primary writes when required audit fails", async () => {
    const { Activity, Event } = eventModels(await connectDatabase()); const operationId = randomUUID();
    const spy = vi.spyOn(Activity, "create").mockRejectedValueOnce(new Error("audit-fault"));
    await expect(mutateEvent(admin.token, { action: "CREATE", operationId, input: { ...input, isPrimary: true }, expectedPrimaryEventId: null })).rejects.toThrow("audit-fault");
    spy.mockRestore();
    expect(await Event.countDocuments({ operationId })).toBe(0);
    expect((await listEvents(admin.token)).primaryEventId).toBeNull();
  });
  it("prevents deletion of Primary and serializes competing primary changes", async () => {
    const first = await create(); const second = await create();
    const designate = (id: string) => mutateEvent(admin.token, { action: "UPDATE", id, version: 1, input: { ...input, isPrimary: true }, expectedPrimaryEventId: null });
    const outcomes = await Promise.allSettled([designate(first.id), designate(second.id)]);
    expect(outcomes.filter(item => item.status === "fulfilled")).toHaveLength(1);
    const list = await listEvents(admin.token); const primary = list.items.find(item => item.id === list.primaryEventId)!;
    await expect(mutateEvent(admin.token, { action: "DELETE", id: primary.id, version: primary.version })).rejects.toMatchObject({ status: 409 });
    await mutateEvent(admin.token, { action: "UPDATE", id: primary.id, version: primary.version, input, expectedPrimaryEventId: primary.id });
    await mutateEvent(admin.token, { action: "DELETE", id: primary.id, version: primary.version + 1 });
    expect((await listEvents(admin.token)).primaryEventId).toBeNull();
  });
  it("never leaves a dangling Primary reference during delete-versus-designate", async () => {
    const result = await create();
    await Promise.allSettled([mutateEvent(admin.token, { action: "DELETE", id: result.id, version: 1 }), mutateEvent(admin.token, { action: "UPDATE", id: result.id, version: 1, input: { ...input, isPrimary: true }, expectedPrimaryEventId: null })]);
    const wedding = await weddingModels(await connectDatabase()).Wedding.findById(admin.weddingId).lean();
    if (wedding!.primaryEventId) expect(await eventModels(await connectDatabase()).Event.exists({ _id: wedding!.primaryEventId, weddingId: admin.weddingId, deletedAt: null })).not.toBeNull();
    // Clear this test's possible primary to keep later cases independent.
    const current = (await listEvents(admin.token)).items.find(item => item.id === result.id);
    if (current?.isPrimary) await mutateEvent(admin.token, { action: "UPDATE", id: result.id, version: current.version, input, expectedPrimaryEventId: result.id });
  });
  it("central stream setup changes only stream settings and allows reusing a URL", async () => {
    const first = await create(manager, { name: "Stream QA", status: "COMPLETED", venueName: "Private venue" });
    const second = await create();
    const input = { liveEnabled: true, youtubeUrl: "https://youtu.be/AaBbCcDdEe1", liveTitle: "Celebrate together" };
    await mutateEvent(manager.token, { action: "STREAM", id: first.id, version: 1, input });
    await mutateEvent(admin.token, { action: "STREAM", id: second.id, version: 1, input });
    const list = await listEvents(admin.token);
    expect(list.items.find(item => item.id === first.id)).toMatchObject({ name: "Stream QA", status: "COMPLETED", venueName: "Private venue", startLocal: "2027-02-10T10:00", liveEnabled: true, youtubeUrl: "https://www.youtube.com/watch?v=AaBbCcDdEe1", version: 2 });
    expect(list.items.find(item => item.id === second.id)?.youtubeUrl).toBe("https://www.youtube.com/watch?v=AaBbCcDdEe1");
    expect(list.primaryEventId).toBeNull();
    expect(await eventModels(await connectDatabase()).Activity.countDocuments({ entityId: first.id, action: "EVENT_STREAM_UPDATED" })).toBe(1);
    await mutateEvent(manager.token, { action: "STREAM", id: first.id, version: 2, input: { liveEnabled: false, youtubeUrl: input.youtubeUrl, liveTitle: input.liveTitle } });
    expect((await listEvents(manager.token)).items.find(item => item.id === first.id)).toMatchObject({ liveEnabled: false, youtubeUrl: "", liveTitle: "", version: 3 });
  });
  it("rejects cross-wedding, invalid and stale stream updates", async () => {
    const first = await create();
    const command = { action: "STREAM", id: first.id, version: 1, input: { liveEnabled: true, youtubeUrl: "https://youtu.be/AaBbCcDdEe1", liveTitle: "" } };
    await expect(mutateEvent(other.token, command)).rejects.toMatchObject({ status: 404 });
    await expect(mutateEvent(undefined, command)).rejects.toMatchObject({ status: 401 });
    await expect(mutateEvent(admin.token, { ...command, input: { ...command.input, youtubeUrl: "https://evil.invalid/live" } })).rejects.toMatchObject({ status: 422 });
    await mutateEvent(admin.token, command);
    await expect(mutateEvent(manager.token, command)).rejects.toMatchObject({ status: 409 });
  });
  it("rolls back central stream settings when required Activity fails", async () => {
    const first = await create();
    const spy = vi.spyOn(eventModels(await connectDatabase()).Activity, "create").mockRejectedValueOnce(new Error("stream-audit-fault"));
    await expect(mutateEvent(admin.token, { action: "STREAM", id: first.id, version: 1, input: { liveEnabled: true, youtubeUrl: "https://youtu.be/AaBbCcDdEe1", liveTitle: "" } })).rejects.toThrow("stream-audit-fault");
    spy.mockRestore();
    expect((await listEvents(admin.token)).items.find(item => item.id === first.id)).toMatchObject({ version: 1, liveEnabled: false, youtubeUrl: "" });
  });
  it("removed Managers immediately lose read and write access", async () => {
    const membership = await weddingModels(await connectDatabase()).Membership.findOne({ userId: manager.id, weddingId: admin.weddingId }).lean();
    await removeManager(admin.token, String(membership!._id));
    await expect(listEvents(manager.token)).rejects.toMatchObject({ status: 403 });
    await expect(create(manager)).rejects.toMatchObject({ status: 403 });
    await expect(mutateEvent(manager.token, { action: "STREAM", id: "a".repeat(24), version: 1, input: { liveEnabled: false } })).rejects.toMatchObject({ status: 403 });
  });
  it("bounds chronological pages and rejects invalid cursors", async () => {
    const { Event } = eventModels(await connectDatabase());
    await Event.insertMany(Array.from({ length: 42 }, (_, index) => ({ weddingId: other.weddingId, name: `Page ${index}`, startAt: new Date("2027-02-10T04:30Z"), startLocal: input.startLocal, timeZone: input.timeZone, status: "UPCOMING", operationId: randomUUID(), createdByUserId: other.id, version: 1 })));
    const first = await listEvents(other.token); expect(first.items).toHaveLength(40); expect(first.nextCursor).not.toBeNull();
    const second = await listEvents(other.token, first.nextCursor!); expect(second.items).toHaveLength(2);
    expect(new Set([...first.items, ...second.items].map(item => item.id)).size).toBe(42);
    await expect(listEvents(other.token, "bad-cursor")).rejects.toMatchObject({ status: 400 });
  });
});
