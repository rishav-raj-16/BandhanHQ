import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ membership: vi.fn() }));
vi.mock("../../src/server/wedding/repository", () => ({ findActiveMembership: mocks.membership }));
import { assertAdmin } from "../../src/server/wedding/invitation-repository";
import type { WeddingScope } from "../../src/server/wedding/repository";
beforeEach(() => vi.resetAllMocks());
it.each(["BRIDE", "GROOM"])("authorizes the current ACTIVE %s Admin context", async adminSlot => {
  mocks.membership.mockResolvedValue({ role: "ADMIN", adminSlot, scope: { weddingId: "trusted" } });
  expect((await assertAdmin("verified-user")).adminSlot).toBe(adminSlot); expect(mocks.membership).toHaveBeenCalledWith("verified-user", undefined);
});
it.each([null, { role: "MANAGER", scope: { weddingId: "trusted" } }])("rejects absent/removed membership or Manager role", async membership => {
  mocks.membership.mockResolvedValue(membership); await expect(assertAdmin("user")).rejects.toMatchObject({ status: 403 });
});
it("rechecks expected wedding scope inside mutation transactions", async () => {
  mocks.membership.mockResolvedValue({ role: "ADMIN", adminSlot: "BRIDE", scope: { weddingId: "new-wedding" } });
  await expect(assertAdmin("user", { weddingId: "old-wedding" } as WeddingScope)).rejects.toMatchObject({ code: "MEMBERSHIP_REQUIRED" });
});
