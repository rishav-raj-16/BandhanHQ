import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ create: vi.fn(), cookie: vi.fn(), headers: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.cookie }), headers: mocks.headers }));
vi.mock("../../src/server/wedding/service", async importOriginal => {
  const actual = await importOriginal<typeof import("../../src/server/wedding/service")>();
  return { ...actual, createWedding: mocks.create };
});
import { submitWedding } from "../../src/app/create-wedding/actions";
import { WeddingValidationError } from "../../src/server/wedding/service";
beforeEach(() => {
  vi.stubEnv("AUTH_ORIGIN", "http://localhost:3000");
  vi.stubEnv("AUTH_RATE_LIMIT_SECRET", "test-only-not-a-production-secret-value");
  mocks.headers.mockResolvedValue(new Headers({ origin: "http://localhost:3000", host: "localhost:3000" }));
  mocks.cookie.mockReturnValue({ value: "server-cookie" }); mocks.create.mockReset();
});
it("passes the server cookie to the shared creation service before reporting success", async () => {
  mocks.create.mockResolvedValue(undefined);
  expect(await submitWedding({ title: "input" })).toEqual({ ok: true });
  expect(mocks.create).toHaveBeenCalledWith("server-cookie", { title: "input" });
});
it("rejects a foreign or missing origin before creation", async () => {
  for (const headers of [new Headers({ host: "localhost:3000" }), new Headers({ origin: "https://attacker.invalid", host: "localhost:3000" })]) {
    mocks.headers.mockResolvedValue(headers);
    expect(await submitWedding({})).toMatchObject({ ok: false });
  }
  expect(mocks.create).not.toHaveBeenCalled();
});
it("returns safe field errors and never turns persistence failure into success", async () => {
  mocks.create.mockRejectedValueOnce(new WeddingValidationError([{ path: ["weddingDate"], message: "Choose a real calendar date." }]));
  expect(await submitWedding({})).toMatchObject({ ok: false, fields: { weddingDate: "Choose a real calendar date." } });
  mocks.create.mockRejectedValueOnce(new Error("private database details"));
  const result = await submitWedding({}); expect(result.ok).toBe(false);
  expect(JSON.stringify(result)).not.toContain("private database details");
});
