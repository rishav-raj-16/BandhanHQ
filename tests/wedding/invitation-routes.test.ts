import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const mocks = vi.hoisted(() => ({ list: vi.fn(), manage: vi.fn(), preview: vi.fn() }));
vi.mock("../../src/server/wedding/invitations", async original => ({ ...await original<typeof import("../../src/server/wedding/invitations")>(), listOrganizerInvitations: mocks.list, manageOrganizerInvitation: mocks.manage, organizerInvitationPreview: mocks.preview }));
import { GET, POST, PATCH } from "../../src/app/api/v1/organizer-invites/route";
import { POST as preview } from "../../src/app/api/v1/organizer-invites/preview/route";
import { InvitationError } from "../../src/server/wedding/invitations";

beforeEach(() => {
  vi.clearAllMocks(); process.env.AUTH_ORIGIN = "http://localhost:3000"; process.env.AUTH_RATE_LIMIT_SECRET = "a".repeat(32);
  mocks.list.mockResolvedValue({ invitations: [], nextCursor: null }); mocks.manage.mockResolvedValue({ message: "Invitation created." }); mocks.preview.mockResolvedValue(false);
});
function request(method = "POST", body: unknown = {}, origin = "http://localhost:3000") {
  return new NextRequest("http://localhost:3000/api/v1/organizer-invites?weddingId=untrusted", { method, headers: { origin, host: "localhost:3000", "content-type": "application/json", cookie: "bandhanhq_organizer=trusted-session" }, ...(method === "GET" ? {} : { body: JSON.stringify(body) }) });
}
it("passes only the server cookie/cursor to private invitation listing", async () => {
  const result = await GET(request("GET")); expect(result.status).toBe(200); expect(result.headers.get("cache-control")).toContain("private, no-store"); expect(mocks.list).toHaveBeenCalledWith("trusted-session", undefined);
});
it.each([POST, PATCH])("rejects foreign mutation origins before the service", async action => {
  expect((await action(request(action === POST ? "POST" : "PATCH", {}, "https://foreign.invalid"))).status).toBe(403); expect(mocks.manage).not.toHaveBeenCalled();
});
it.each([POST, PATCH])("keeps safe role/tenant denial errors", async action => {
  mocks.manage.mockRejectedValue(new InvitationError("ROLE_FORBIDDEN", 403, "Only Admins can manage invitations."));
  const result = await action(request(action === POST ? "POST" : "PATCH")); expect(result.status).toBe(403); expect((await result.json()).error.code).toBe("ROLE_FORBIDDEN");
});
it("does not expose provider/driver errors", async () => {
  mocks.manage.mockRejectedValue(Error("private raw token or provider diagnostics")); const result = await POST(request()); expect(result.status).toBe(500); expect(await result.text()).not.toContain("raw token");
});
it("passes strict commands through shared business service", async () => {
  const value = { kind: "MANAGER", email: "test@example.invalid", operationId: "operation" };
  await POST(request("POST", value)); expect(mocks.manage).toHaveBeenCalledWith("trusted-session", value, "ISSUE");
});
it("preview returns generic validity with no private details", async () => {
  const result = await preview(request("POST", { token: "test-token" })); expect(await result.json()).toMatchObject({ data: { valid: false } }); expect(mocks.preview).toHaveBeenCalledWith("test-token"); expect(result.headers.get("referrer-policy")).toBe("no-referrer");
});
