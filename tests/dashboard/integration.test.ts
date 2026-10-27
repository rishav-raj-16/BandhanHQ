import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { Types } from "mongoose";
import { connectDatabase, disconnectDatabase } from "../../src/server/db/connection";
import { identityModels } from "../../src/server/identity/models";
import { digestToken } from "../../src/server/identity/service";
import { createWedding, getWeddingContext } from "../../src/server/wedding/service";
import { weddingModels } from "../../src/server/wedding/models";
import { mutateEvent, listEvents, getEventOverview } from "../../src/server/events/service";
import { mutateTask } from "../../src/server/tasks/service";
import { getDashboardOverview } from "../../src/server/dashboard/service";
import { emptyTask } from "../../src/shared/tasks";
import { emptyEvent } from "../../src/shared/events";
const prefix = `dashboard-${randomUUID()}`; let admin: { id: string; token: string; weddingId: string }; let other: typeof admin; let manager: typeof admin;
describe.skipIf(process.env.RUN_DATABASE_TESTS !== "1")("Atlas Dashboard overview: read-only summaries with isolated fixtures", () => {
  async function actor(weddingId?: string) {
    const id = new Types.ObjectId(), token = randomBytes(32).toString("base64url"); const db = await connectDatabase(); const { User, Session } = identityModels(db);
    await User.create({ _id: id, name: "Dashboard QA", emailNormalized: `${prefix}-${id}@example.invalid`, passwordHash: "fixture-not-for-login", authVersion: 0 });
    await Session.create({ tokenDigest: digestToken(token), userId: id, authVersion: 0, createdAt: new Date(), expiresAt: new Date(Date.now() + 3600000) });
    if (weddingId) await weddingModels(db).Membership.create({ weddingId, userId: id, role: "MANAGER", status: "ACTIVE", joinedAt: new Date() });
    else await createWedding(token, { title: `${prefix} Wedding`, brideName: "Palak", groomName: "Rishav", weddingDate: "2027-02-10", adminSlot: "BRIDE" });
    return { id: String(id), token, weddingId: (await getWeddingContext(token))!.workspace!.id };
  }
  beforeAll(async () => { loadEnvConfig(process.cwd(), true); process.env.BANDHANHQ_ENV = "test"; expect((await connectDatabase()).name).toBe(process.env.MONGODB_TEST_DATABASE); admin = await actor(); other = await actor(); manager = await actor(admin.weddingId); }, 60000);
  afterAll(disconnectDatabase);
  it("returns true empty counts without customer sample data", async () => { const overview = await getDashboardOverview(admin.token); expect(overview.events).toMatchObject({ total: 0, items: [] }); expect(overview.tasks!.stats.total).toBe(0); expect(overview).not.toHaveProperty("samples"); expect(overview).not.toHaveProperty("invited"); });
  it("returns scoped event totals and three chronological previews plus real task progress", async () => {
    for (let index = 0; index < 5; index++) await mutateEvent(admin.token, { action: "CREATE", operationId: randomUUID(), expectedPrimaryEventId: null, input: { ...emptyEvent, name: `Event ${index}`, startLocal: `2027-02-${String(10 + index).padStart(2, "0")}T10:00`, status: index === 4 ? "COMPLETED" : "UPCOMING" } });
    const completed = await mutateTask(admin.token, { action: "CREATE", operationId: randomUUID(), input: { ...emptyTask, title: "Finished", status: "COMPLETED" } });
    for (let index = 0; index < 5; index++) await mutateTask(admin.token, { action: "CREATE", operationId: randomUUID(), input: { ...emptyTask, title: `Task ${index}`, dueDate: "2000-01-01" } });
    const overview = await getDashboardOverview(manager.token); expect(overview.weddingId).toBe(admin.weddingId); expect(overview.events).toMatchObject({ total: 5, upcoming: 4, completed: 1, recent: false }); expect(overview.events!.items.map(row => row.name)).toEqual(["Event 0", "Event 1", "Event 2"]); expect(overview.tasks!.stats).toMatchObject({ total: 6, completed: 1, todo: 5, overdue: 5 }); expect(overview.tasks!.items).toHaveLength(4); expect(overview.tasks!.items.some(task => task.id === completed.id)).toBe(false);
    const foreign = await getDashboardOverview(other.token); expect(foreign.events!.total).toBe(0); expect(foreign.tasks!.stats.total).toBe(0);
  });
  it("excludes deleted events and falls back to recent completed celebrations", async () => { const rows = (await listEvents(admin.token)).items; for (const event of rows) { if (event.status === "COMPLETED") await mutateEvent(admin.token, { action: "DELETE", id: event.id, version: event.version }); }
    // Use only the public strict event input; DTO-only fields never become trusted input.
    for (const event of (await listEvents(admin.token)).items) if (event.status !== "COMPLETED") await mutateEvent(admin.token, { action: "UPDATE", id: event.id, version: event.version, expectedPrimaryEventId: null, input: { ...emptyEvent, name: event.name, startLocal: event.startLocal, timeZone: event.timeZone, status: "COMPLETED" } });
    const overview = await getEventOverview(admin.token); expect(overview.total).toBe(4); expect(overview.recent).toBe(true); expect(overview.items.map(event => event.name)).toEqual(["Event 3", "Event 2", "Event 1"]);
  });
  it("rejects anonymous and removed Managers", async () => { await expect(getDashboardOverview(undefined)).rejects.toMatchObject({ status: 401 }); await weddingModels(await connectDatabase()).Membership.updateOne({ userId: manager.id }, { $set: { status: "REMOVED" } }); await expect(getDashboardOverview(manager.token)).rejects.toMatchObject({ status: 403 }); });
});
