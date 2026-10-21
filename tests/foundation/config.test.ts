import { describe, expect, it } from "vitest";
import { parseDatabaseConfig } from "../../src/server/config";

const env = {
  BANDHANHQ_ENV: "development",
  MONGODB_URI: "mongodb://localhost:27017/ignored",
  MONGODB_DEV_DATABASE: "bandhanhq_dev",
  MONGODB_TEST_DATABASE: "bandhanhq_test",
};

describe("database environment isolation", () => {
  it("selects the explicit database rather than the URI database", () => {
    expect(parseDatabaseConfig(env).database).toBe("bandhanhq_dev");
    expect(parseDatabaseConfig({ ...env, NODE_ENV: "test", BANDHANHQ_ENV: "test" }).database).toBe("bandhanhq_test");
  });
  it("refuses shared development/test targets", () => {
    expect(() => parseDatabaseConfig({ ...env, MONGODB_TEST_DATABASE: "bandhanhq_dev" })).toThrow("must be different");
  });
  it("refuses implicit test writes to development", () => {
    expect(() => parseDatabaseConfig({ ...env, NODE_ENV: "test" })).toThrow("explicitly select");
  });
  it("refuses using this development setup as production", () => {
    expect(() => parseDatabaseConfig({ ...env, BANDHANHQ_ENV: "production" })).toThrow("not configured for production");
    expect(() => parseDatabaseConfig({ ...env, NODE_ENV: "production" })).toThrow("not configured for production");
  });
  it("rejects missing settings without echoing secrets", () => {
    expect(() => parseDatabaseConfig({ ...env, MONGODB_URI: "secret-invalid-value" })).toThrow("MONGODB_URI");
    expect(() => parseDatabaseConfig({ ...env, MONGODB_URI: "secret-invalid-value" })).not.toThrow("secret-invalid-value");
  });
  it("allows the explicitly approved Vercel demo to use the current development database", () => {
    expect(parseDatabaseConfig({ ...env, NODE_ENV: "production", VERCEL: "1", BANDHANHQ_VERCEL_DEV_DATABASE: "true" })).toMatchObject({ environment: "development", database: "bandhanhq_dev" });
  });
  it.each([
    { VERCEL: "1" },
    { VERCEL: "1", BANDHANHQ_VERCEL_DEV_DATABASE: "false" },
    { BANDHANHQ_VERCEL_DEV_DATABASE: "true" },
    { VERCEL: "1", BANDHANHQ_VERCEL_DEV_DATABASE: "true", BANDHANHQ_ENV: "test" },
    { VERCEL: "1", BANDHANHQ_VERCEL_DEV_DATABASE: "true", BANDHANHQ_ENV: "production" },
  ])("keeps production blocked without the exact Vercel development-demo opt-in: %j", extra => {
    expect(() => parseDatabaseConfig({ ...env, NODE_ENV: "production", ...extra })).toThrow("not configured for production");
  });
  it("does not let the demo flag bypass automated-test or database-isolation guards", () => {
    const demo = { ...env, VERCEL: "1", BANDHANHQ_VERCEL_DEV_DATABASE: "true" };
    expect(() => parseDatabaseConfig({ ...demo, NODE_ENV: "test" })).toThrow("explicitly select");
    expect(() => parseDatabaseConfig({ ...demo, NODE_ENV: "production", MONGODB_TEST_DATABASE: env.MONGODB_DEV_DATABASE })).toThrow("must be different");
  });
});
