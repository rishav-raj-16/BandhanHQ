import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const mocks = vi.hoisted(() => ({ accept: vi.fn(), remove: vi.fn(), review: vi.fn(), bootstrap: vi.fn(), throttle: vi.fn(), reminder: vi.fn() }));
vi.mock("../../src/server/wedding/collaboration", () => ({ acceptInvitation: mocks.accept, removeManager: mocks.remove, reviewInvitation: mocks.review, throttleCollaboration: mocks.throttle }));
vi.mock("../../src/server/wedding/invitation-handoff", async original => ({ ...await original<typeof import("../../src/server/wedding/invitation-handoff")>(), establishInvitationHandoff: mocks.bootstrap }));
vi.mock("../../src/server/wedding/partner-reminder", () => ({ getPartnerReminder: mocks.reminder }));
import { POST as accept } from "../../src/app/api/v1/organizer-invites/accept/route";
import { POST as handoff } from "../../src/app/api/v1/organizer-invites/handoff/route";
import { GET as review } from "../../src/app/api/v1/organizer-invites/review/route";
import { DELETE as remove } from "../../src/app/api/v1/team/managers/[id]/route";
import { GET as reminder } from "../../src/app/api/v1/team/partner/route";
import { InvitationError } from "../../src/server/wedding/invitation-repository";
beforeEach(() => { vi.clearAllMocks(); process.env.AUTH_ORIGIN = "http://localhost:3000"; process.env.AUTH_RATE_LIMIT_SECRET = "a".repeat(32); mocks.accept.mockResolvedValue(undefined); mocks.remove.mockResolvedValue(undefined); mocks.review.mockResolvedValue({ state: "READY" }); mocks.reminder.mockResolvedValue({ state: "HIDDEN" }); mocks.bootstrap.mockResolvedValue({ token: "private-handoff", expires: new Date(Date.now() + 1800000) }); });
function request(method = "POST", body: unknown = {}, origin = "http://localhost:3000") {
  return new NextRequest("http://localhost:3000/api/v1/organizer-invites/accept?redirect=https://foreign.invalid&weddingId=untrusted", { method, headers: { origin, host: "localhost:3000", "content-type": "application/json", cookie: "bandhanhq_organizer=session; bandhanhq_invitation=handoff" }, ...(method === "GET" || method === "DELETE" ? {} : { body: JSON.stringify(body) }) });
}
it("accepts only cookie credentials, uses a fixed destination and clears handoff on success", async () => {
  const response = await accept(request()); expect(response.status).toBe(200); expect(mocks.accept).toHaveBeenCalledWith("session", "handoff"); expect((await response.json()).data.redirectTo).toBe("/dashboard"); expect(response.cookies.get("bandhanhq_invitation")!.value).toBe(""); expect(response.headers.get("cache-control")).toContain("private, no-store");
});
it.each(["https://foreign.invalid", "null", ""]) ("rejects untrusted acceptance origins", async origin => { expect((await accept(request("POST", {}, origin))).status).toBe(403); expect(mocks.accept).not.toHaveBeenCalled(); });
it("rejects client role, tenant, recipient and redirect claims", async () => { expect((await accept(request("POST", { role: "ADMIN", weddingId: "other", redirectTo: "https://foreign.invalid" }))).status).toBe(400); expect(mocks.accept).not.toHaveBeenCalled(); });
it("keeps handoff after safe rejection and never leaks internal errors", async () => {
  mocks.accept.mockRejectedValueOnce(new InvitationError("CONFLICT", 409, "Only one active wedding.")); const rejected = await accept(request()); expect(rejected.status).toBe(409); expect(rejected.headers.get("set-cookie")).toBeNull();
  mocks.accept.mockRejectedValueOnce(Error("raw-token password database credentials")); const failed = await accept(request()); expect(failed.status).toBe(500); expect(await failed.text()).not.toContain("raw-token");
});
it("bootstrap sets a private HttpOnly SameSite cookie without returning credentials", async () => {
  const response = await handoff(request("POST", { token: "invitation-token" })); expect(response.status).toBe(200); expect(mocks.bootstrap).toHaveBeenCalledWith("invitation-token"); expect(response.headers.get("set-cookie")).toContain("HttpOnly"); expect(response.headers.get("set-cookie")).toContain("SameSite=lax"); expect(await response.text()).not.toContain("private-handoff");
});
it("bootstrap rejects CSRF and extra fields before validating a credential", async () => {
  expect((await handoff(request("POST", { token: "x" }, "https://foreign.invalid"))).status).toBe(403);
  expect((await handoff(request("POST", { token: "x", next: "https://foreign.invalid" }))).status).toBe(400); expect(mocks.bootstrap).not.toHaveBeenCalled();
});
it("review and reminder are private authorized reads with server credentials", async () => {
  for (const route of [review, reminder]) { const response = await route(request("GET")); expect(response.status).toBe(200); expect(response.headers.get("cache-control")).toContain("no-store"); expect(response.headers.get("referrer-policy")).toBe("no-referrer"); }
  expect(mocks.review).toHaveBeenCalledWith("handoff", "session"); expect(mocks.reminder).toHaveBeenCalledWith("session");
});
it("removal rejects CSRF, passes scoped identity to service, and preserves authorization errors", async () => {
  const context = { params: Promise.resolve({ id: "membership" }) };
  expect((await remove(request("DELETE", {}, "https://foreign.invalid"), context)).status).toBe(403); expect(mocks.remove).not.toHaveBeenCalled();
  await remove(request("DELETE"), context); expect(mocks.remove).toHaveBeenCalledWith("session", "membership");
  mocks.remove.mockRejectedValue(new InvitationError("RESOURCE_NOT_FOUND", 404, "Manager unavailable.")); expect((await remove(request("DELETE"), context)).status).toBe(404);
});
