import { expect, it } from "vitest";
import { developmentOrigins } from "../../src/server/development-origins";

const env = { NODE_ENV: "development", BANDHANHQ_ENV: "development" };
it("accepts only explicit exact development origins and stays disabled elsewhere", () => {
  expect(developmentOrigins(env)).toEqual([]);
  expect(developmentOrigins({ ...env, AUTH_DEV_ORIGINS: " http://192.168.1.25:3000, http://127.0.0.1:3000 " })).toEqual(["http://192.168.1.25:3000", "http://127.0.0.1:3000"]);
  expect(developmentOrigins({ ...env, NODE_ENV: "production", AUTH_DEV_ORIGINS: "invalid" })).toEqual([]);
  expect(developmentOrigins({ ...env, BANDHANHQ_ENV: "test", AUTH_DEV_ORIGINS: "http://192.168.1.25:3000" })).toEqual([]);
});
it.each(["*", "http://*.example.com", "http://localhost:3000/path", "http://localhost:3000/", "http://user:pass@localhost:3000", "file:///tmp", "http://localhost:3000,"])("rejects invalid development origin %s", value => {
  expect(() => developmentOrigins({ ...env, AUTH_DEV_ORIGINS: value })).toThrow();
});
