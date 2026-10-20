import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const mocks = vi.hoisted(() => ({ context: vi.fn() }));
vi.mock("../../src/server/wedding/service", () => ({ getTeamContext: mocks.context }));
import { GET } from "../../src/app/api/v1/team/route";
beforeEach(() => { mocks.context.mockReset(); });
it("rejects an anonymous roster request and never accepts a client wedding as scope", async () => {
  mocks.context.mockResolvedValue(null);
  const result = await GET(new NextRequest("http://localhost/api/v1/team?weddingId=other-wedding"));
  expect(result.status).toBe(401); expect(mocks.context).toHaveBeenCalledWith(undefined);
  expect(result.headers.get("cache-control")).toContain("no-store");
});
it.each(["ADMIN", "MANAGER"])("serves the current %s roster privately with no mutation", async role => {
  const data = { user: { id: "user", name: "Palak" }, workspace: { id: "trusted-wedding", role }, team: { members: [], hasMoreManagers: false } };
  mocks.context.mockResolvedValue(data);
  const result = await GET(new NextRequest("http://localhost/api/v1/team?weddingId=untrusted", { headers: { cookie: "bandhanhq_organizer=session-token" } }));
  expect(result.status).toBe(200); expect((await result.json()).data).toEqual(data);
  expect(mocks.context).toHaveBeenCalledWith("session-token");
  expect(result.headers.get("cache-control")).toContain("private, no-store");
});
it("does not expose dependency diagnostics or return a fabricated empty team on failure", async () => {
  mocks.context.mockRejectedValue(Error("private driver diagnostics"));
  const result = await GET(new NextRequest("http://localhost/api/v1/team"));
  expect(result.status).toBe(500); expect(await result.text()).not.toContain("private driver");
});
