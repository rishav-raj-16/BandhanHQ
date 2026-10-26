import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Types } from "mongoose";
const mocks = vi.hoisted(() => ({ user: vi.fn(), admin: vi.fn(), mutate: vi.fn(), record: vi.fn(), list: vi.fn(), target: vi.fn(), bucket: vi.fn(), send: vi.fn(), config: vi.fn(), preview: vi.fn() }));
vi.mock("../../src/server/identity/service", async original => ({ ...await original<typeof import("../../src/server/identity/service")>(), resolveOrganizer: mocks.user }));
vi.mock("../../src/server/identity/repository", () => ({ incrementBucket: mocks.bucket }));
vi.mock("../../src/server/wedding/invitation-repository", async original => ({ ...await original<typeof import("../../src/server/wedding/invitation-repository")>(), assertAdmin: mocks.admin, mutateInvitation: mocks.mutate, recordSend: mocks.record, listInvitations: mocks.list, readTarget: mocks.target, previewValidity: mocks.preview }));
vi.mock("../../src/server/integrations/resend", async original => ({ ...await original<typeof import("../../src/server/integrations/resend")>(), sendEmail: mocks.send, getResendConfig: mocks.config }));
import { listOrganizerInvitations, manageOrganizerInvitation, organizerInvitationPreview, InvitationError } from "../../src/server/wedding/invitations";
import { digestToken } from "../../src/server/identity/service";
import { ResendSendError } from "../../src/server/integrations/resend";
import { invitationEmail } from "../../src/server/wedding/invitation-email";
const id = new Types.ObjectId();
const input = { kind: "PARTNER", email: "  Test@Example.com ", operationId: "ff312a7b-9cec-4bb2-8803-923114865721" };
const now = new Date("2026-10-19T10:00:00Z");
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("AUTH_ORIGIN", "http://localhost:3000"); vi.stubEnv("AUTH_RATE_LIMIT_SECRET", "a".repeat(32)); vi.stubEnv("BANDHANHQ_ENV", "test"); vi.stubEnv("INVITE_TEST_RECIPIENTS", "test@example.com");
  mocks.user.mockResolvedValue({ id: "actor", name: "Palak" }); mocks.admin.mockResolvedValue({ role: "ADMIN", adminSlot: "BRIDE", scope: { weddingId: "trusted" } });
  mocks.bucket.mockResolvedValue(1); mocks.send.mockResolvedValue({ providerMessageId: "provider-id" });
  mocks.mutate.mockResolvedValue({ send: true, weddingTitle: "Palak & Rishav", invite: { _id: id, role: "ADMIN", adminSlot: "GROOM", emailNormalized: "test@example.com", expiresAt: new Date(now.getTime() + 7 * 86400000) } });
});
afterEach(() => vi.unstubAllEnvs());
it("normalizes email, derives trusted context, persists a digest and sends once after commit", async () => {
  const result = await manageOrganizerInvitation("session", input, "ISSUE", now);
  const command = mocks.mutate.mock.calls[0][0];
  expect(command).toMatchObject({ email: "test@example.com", kind: "PARTNER", userId: "actor", scope: { weddingId: "trusted" }, now });
  expect(command.digest).toMatch(/^[a-f0-9]{64}$/);
  const message = mocks.send.mock.calls[0][0];
  const token = /\/join#([\w-]{43})/.exec(message.text)![1];
  expect(command.digest).toBe(digestToken(token)); expect(JSON.stringify(command)).not.toContain(token);
  expect(mocks.mutate.mock.invocationCallOrder[0]).toBeLessThan(mocks.send.mock.invocationCallOrder[0]);
  expect(mocks.record).toHaveBeenCalledWith({ weddingId: "trusted" }, String(id), "ACCEPTED", "provider-id", undefined);
  expect(message.subject).toContain("Development Test"); expect(message.text).toContain("Groom Admin");
  expect(message.text).toContain("2026-10-26"); expect(result.message).not.toContain(token); expect(result.message).toContain("on its way"); expect(result.message).not.toContain("delivered");
});
it.each(["PARTNER", "MANAGER"])("supports the authorized %s invitation type", async kind => {
  await manageOrganizerInvitation("session", { ...input, kind }, "ISSUE"); expect(mocks.mutate.mock.calls[0][0].kind).toBe(kind);
});
it.each([undefined, "removed", "manager"])("rejects %s identity/capability before sending or mutation", async kind => {
  if (!kind) mocks.user.mockResolvedValue(null);
  else mocks.admin.mockRejectedValue(new InvitationError(kind === "manager" ? "ROLE_FORBIDDEN" : "MEMBERSHIP_REQUIRED", 403, "Denied"));
  await expect(manageOrganizerInvitation(kind, input, "ISSUE")).rejects.toThrow(); expect(mocks.mutate).not.toHaveBeenCalled(); expect(mocks.send).not.toHaveBeenCalled();
});
it.each([{ ...input, email: "bad" }, { ...input, role: "ADMIN" }, { ...input, weddingId: "other" }, { ...input, adminSlot: "BRIDE" }])("rejects invalid/untrusted input", async value => {
  await expect(manageOrganizerInvitation("session", value, "ISSUE")).rejects.toThrow(); expect(mocks.mutate).not.toHaveBeenCalled();
});
it.each(["", "test@example.com"])("allows valid recipients independent of obsolete test allowlist (%s)", async legacyList => {
  vi.stubEnv("INVITE_TEST_RECIPIENTS", legacyList);
  const email = "friend@gmail.com";
  mocks.mutate.mockResolvedValue({ send: true, weddingTitle: "Palak & Rishav", invite: { _id: id, role: "MANAGER", emailNormalized: email, expiresAt: now } });
  await manageOrganizerInvitation("session", { ...input, kind: "MANAGER", email: " Friend@Gmail.com " }, "ISSUE");
  expect(mocks.mutate.mock.calls[0][0].email).toBe(email);
  expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({ to: email }));
});
it("reissues invitations to valid recipients outside the obsolete test allowlist", async () => {
  mocks.target.mockResolvedValue({ emailNormalized: "friend@gmail.com" });
  mocks.mutate.mockResolvedValue({ send: true, weddingTitle: "Palak & Rishav", invite: { _id: id, role: "MANAGER", emailNormalized: "friend@gmail.com", expiresAt: now } });
  await manageOrganizerInvitation("session", { id: String(id), action: "REISSUE", operationId: input.operationId }, "MANAGE");
  expect(mocks.mutate).toHaveBeenCalled(); expect(mocks.send).toHaveBeenCalledTimes(1);
  expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({ to: "friend@gmail.com" }));
});
it("fails closed on counters/configuration", async () => {
  mocks.bucket.mockRejectedValue(Error("outage")); await expect(manageOrganizerInvitation("session", input, "ISSUE")).rejects.toThrow(); expect(mocks.mutate).not.toHaveBeenCalled();
});
it("does not create a send intent when provider configuration is missing", async () => {
  mocks.config.mockImplementation(() => { throw Error("missing configuration"); });
  await expect(manageOrganizerInvitation("session", input, "ISSUE")).rejects.toThrow();
  expect(mocks.mutate).not.toHaveBeenCalled(); expect(mocks.send).not.toHaveBeenCalled();
});
it.each([4, 11])("enforces conservative durable invitation limits (%s)", async count => {
  mocks.bucket.mockResolvedValue(count); await expect(manageOrganizerInvitation("session", input, "ISSUE")).rejects.toMatchObject({ code: "RATE_LIMITED", status: 429 });
  expect(mocks.mutate).not.toHaveBeenCalled(); expect(mocks.bucket.mock.calls[0][0]).not.toContain("actor");
});
it.each(["rejected", "unknown"] as const)("records %s email outcome without retrying or claiming delivery", async outcome => {
  mocks.send.mockRejectedValue(new ResendSendError(outcome));
  const result = await manageOrganizerInvitation("session", input, "ISSUE");
  expect(mocks.record.mock.calls[0][2]).toBe(outcome === "rejected" ? "FAILED" : "UNKNOWN"); expect(mocks.send).toHaveBeenCalledTimes(1); expect(result.message).not.toContain("delivered");
});
it("never sends after rollback or idempotent replay", async () => {
  mocks.mutate.mockRejectedValueOnce(Error("rollback")); await expect(manageOrganizerInvitation("session", input, "ISSUE")).rejects.toThrow();
  mocks.mutate.mockResolvedValueOnce({ send: false }); await manageOrganizerInvitation("session", input, "ISSUE"); expect(mocks.send).not.toHaveBeenCalled();
});
it("preserves unknown outcome when the result cannot be persisted", async () => {
  mocks.record.mockRejectedValue(Error("db outage")); expect((await manageOrganizerInvitation("session", input, "ISSUE")).message).toContain("unknown"); expect(mocks.send).toHaveBeenCalledTimes(1);
});
it("denies cross-wedding target operations", async () => {
  mocks.target.mockResolvedValue(null); await expect(manageOrganizerInvitation("session", { id: String(id), action: "REISSUE", operationId: input.operationId }, "MANAGE")).rejects.toMatchObject({ code: "RESOURCE_NOT_FOUND" }); expect(mocks.mutate).not.toHaveBeenCalled();
});
it("revokes without sending or requiring email configuration", async () => {
  mocks.target.mockResolvedValue({ emailNormalized: "other@example.com" }); mocks.mutate.mockResolvedValue({ send: false });
  await manageOrganizerInvitation("session", { id: String(id), action: "REVOKE", operationId: input.operationId }, "MANAGE"); expect(mocks.config).not.toHaveBeenCalled(); expect(mocks.bucket).not.toHaveBeenCalled(); expect(mocks.send).not.toHaveBeenCalled();
});
it("whitelists list DTOs and derives expiry independently from persisted status", async () => {
  mocks.list.mockResolvedValue({ rows: [{ _id: id, emailNormalized: "test@example.com", role: "ADMIN", adminSlot: "GROOM", status: "PENDING", issuedAt: now, expiresAt: new Date(0), tokenDigest: "private", providerMessageId: "private", sendStatus: "UNKNOWN" }], nextCursor: null });
  const result = await listOrganizerInvitations("session"); expect(result.invitations[0].status).toBe("EXPIRED"); expect(JSON.stringify(result)).not.toContain("private"); expect(mocks.admin).toHaveBeenCalledTimes(2);
});
it("returns generic preview validity only and never consumes tokens", async () => {
  expect(await organizerInvitationPreview("bad")).toBe(false); mocks.preview.mockResolvedValue(true);
  expect(await organizerInvitationPreview("a".repeat(43))).toBe(true); expect(mocks.preview.mock.calls[0][0]).toBe(digestToken("a".repeat(43))); expect(mocks.mutate).not.toHaveBeenCalled();
});
it("escapes dynamic HTML and describes explicit acceptance after authentication", () => {
  const email = invitationEmail({ inviter: "<script>bad</script>", title: "Palak & Rishav", position: "Bride Admin", link: "http://localhost:3000/join#safe", expiresAt: now });
  expect(email.html).not.toContain("<script>"); expect(email.html).toContain("&lt;script&gt;"); expect(email.text).toContain("explicitly accept");
});
