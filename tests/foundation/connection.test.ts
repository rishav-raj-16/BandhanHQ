import { afterEach, describe, expect, it, vi } from "vitest";

const fixtures = vi.hoisted(() => ({ createConnection: vi.fn(), getConfig: vi.fn() }));
vi.mock("mongoose", () => ({ default: { createConnection: fixtures.createConnection } }));
vi.mock("../../src/server/config", () => ({ getDatabaseConfig: fixtures.getConfig }));
import { connectDatabase, disconnectDatabase } from "../../src/server/db/connection";

afterEach(async () => {
  await disconnectDatabase().catch(() => undefined);
  vi.resetAllMocks();
});

describe("MongoDB connection lifecycle", () => {
  it("shares concurrent requests and disables automatic schema/index changes", async () => {
    fixtures.getConfig.mockReturnValue({ uri: "mongodb://localhost", database: "bandhanhq_test" });
    const close = vi.fn().mockResolvedValue(undefined);
    const connection = { close };
    fixtures.createConnection.mockReturnValue({ asPromise: () => Promise.resolve(connection), close });
    const [first, second] = await Promise.all([connectDatabase(), connectDatabase()]);
    expect(first).toBe(second);
    expect(fixtures.createConnection).toHaveBeenCalledTimes(1);
    expect(fixtures.createConnection).toHaveBeenCalledWith("mongodb://localhost", expect.objectContaining({
      dbName: "bandhanhq_test", autoIndex: false, autoCreate: false, bufferCommands: false,
    }));
    fixtures.getConfig.mockReturnValue({ uri: "mongodb://localhost", database: "bandhanhq_dev" });
    await expect(connectDatabase()).rejects.toThrow("Database target changed");
  });
  it("sanitizes driver failures and permits retry after a failed connection", async () => {
    fixtures.getConfig.mockReturnValue({ uri: "mongodb://localhost", database: "bandhanhq_test" });
    const close = vi.fn().mockResolvedValue(undefined);
    fixtures.createConnection.mockReturnValueOnce({ asPromise: () => Promise.reject(new Error("private-driver-details")), close });
    await expect(connectDatabase()).rejects.toThrow("temporarily unavailable");
    expect(close).toHaveBeenCalledOnce();
    const connection = { close };
    fixtures.createConnection.mockReturnValue({ asPromise: () => Promise.resolve(connection), close });
    await expect(connectDatabase()).resolves.toBe(connection);
    expect(fixtures.createConnection).toHaveBeenCalledTimes(2);
  });
});
