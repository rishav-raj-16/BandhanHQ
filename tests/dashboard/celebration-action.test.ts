import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ acknowledge: vi.fn(), cookie: vi.fn(), headers: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.cookie }), headers: mocks.headers }));
vi.mock("../../src/server/wedding/service", () => ({ acknowledgeCreationCelebration: mocks.acknowledge }));
import { acknowledgeCelebration } from "../../src/app/dashboard/actions";
beforeEach(() => {
  vi.clearAllMocks(); vi.stubEnv("AUTH_ORIGIN", "http://localhost:3000");
  vi.stubEnv("AUTH_RATE_LIMIT_SECRET", "test-only-not-a-production-secret-value");
  mocks.cookie.mockReturnValue({ value: "server-session" });
  mocks.headers.mockResolvedValue(new Headers({ origin: "http://localhost:3000", host: "localhost:3000" }));
  mocks.acknowledge.mockResolvedValue(undefined);
});
afterEach(() => vi.unstubAllEnvs());
it("uses the server cookie and reports acknowledgement only after persistence", async () => {
  expect(await acknowledgeCelebration("wedding-id")).toEqual({ ok: true });
  expect(mocks.acknowledge).toHaveBeenCalledWith("server-session", "wedding-id");
});
it("rejects a foreign origin without invoking the service", async () => {
  mocks.headers.mockResolvedValue(new Headers({ origin: "https://attacker.invalid", host: "localhost:3000" }));
  expect(await acknowledgeCelebration("wedding-id")).toEqual({ ok: false });
  expect(mocks.acknowledge).not.toHaveBeenCalled();
});
it("returns safe failure without falsely acknowledging a failed write", async () => {
  mocks.acknowledge.mockRejectedValue(new Error("private database detail"));
  expect(await acknowledgeCelebration("wedding-id")).toEqual({ ok: false });
});
