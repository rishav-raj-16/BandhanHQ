import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ aggregate: vi.fn(), find: vi.fn(), lean: vi.fn() }));
vi.mock("../../src/server/db/connection", () => ({ connectDatabase: async () => ({}) }));
vi.mock("../../src/server/wedding/models", () => ({ weddingModels: () => ({ Membership: { findOne: mocks.find, aggregate: mocks.aggregate } }) }));
import { findActiveMembership, readActiveTeam } from "../../src/server/wedding/repository";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.find.mockReturnValue({ session: () => ({ lean: mocks.lean }) });
  mocks.lean.mockResolvedValue({ weddingId: "a".repeat(24), role: "ADMIN", adminSlot: "BRIDE" });
  mocks.aggregate.mockResolvedValue([]);
});
it("derives scope from ACTIVE membership, restricts all roster reads to that wedding and projects only names", async () => {
  const membership = await findActiveMembership("verified-user");
  await readActiveTeam(membership!.scope);
  expect(mocks.find).toHaveBeenCalledWith({ userId: "verified-user", status: "ACTIVE" });
  const pipeline = mocks.aggregate.mock.calls[0][0];
  expect(String(pipeline[0].$match.weddingId)).toBe("a".repeat(24));
  expect(pipeline[0].$match.status).toBe("ACTIVE");
  expect(pipeline[2]).toEqual({ $limit: 53 });
  expect(pipeline[3].$lookup.pipeline[1]).toEqual({ $project: { _id: 0, name: 1 } });
  expect(pipeline[4].$project).toEqual({ _id: 1, userId: 1, role: 1, adminSlot: 1, name: { $arrayElemAt: ["$identity.name", 0] } });
});
it("does not resolve a removed membership to a tenant scope", async () => {
  mocks.lean.mockResolvedValue(null);
  expect(await findActiveMembership("removed-user")).toBeNull();
  expect(mocks.aggregate).not.toHaveBeenCalled();
});
