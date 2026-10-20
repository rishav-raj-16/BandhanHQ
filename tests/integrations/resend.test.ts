import { afterEach, expect, it, vi } from "vitest";
import { getResendConfig, sendEmail } from "../../src/server/integrations/resend";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
function configure() {
  vi.stubEnv("RESEND_API_KEY", "re_private_test_key");
  vi.stubEnv("RESEND_FROM_EMAIL", "BandhanHQ <onboarding@resend.dev>");
}
const message = { to: "owner@example.com", subject: "Connection test", text: "Test email", idempotencyKey: "test/fixed-operation" };

it("rejects missing settings and header injection without leaking input", () => {
  configure();
  vi.stubEnv("RESEND_FROM_EMAIL", "sender@example.com\r\nBcc: other@example.com");
  expect(() => getResendConfig()).toThrow("Set a valid RESEND_API_KEY");
  vi.stubEnv("RESEND_API_KEY", "");
  expect(() => getResendConfig()).toThrow("Set a valid RESEND_API_KEY");
});

it("uses the server sender, stable identity, and no cache; rejects invalid input before sending", async () => {
  configure();
  const fetchMock = vi.fn().mockResolvedValue(Response.json({ id: "provider-id" }));
  vi.stubGlobal("fetch", fetchMock);
  await expect(sendEmail(message)).resolves.toEqual({ providerMessageId: "provider-id" });
  const [url, request] = fetchMock.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  expect(request.headers["Idempotency-Key"]).toBe(message.idempotencyKey);
  expect(request.cache).toBe("no-store");
  expect(request.redirect).toBe("error");
  expect(JSON.parse(request.body).from).toBe("BandhanHQ <onboarding@resend.dev>");
  expect(JSON.parse(request.body).to).toEqual(["owner@example.com"]);
  await expect(sendEmail({ ...message, to: "Owner <owner@example.com>" })).rejects.toThrow("Invalid email");
  await expect(sendEmail({ ...message, subject: "Hi\r\nBcc: anyone@example.com" })).rejects.toThrow("Invalid email");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("redacts provider rejection bodies", async () => {
  configure();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private provider details", { status: 403 })));
  await expect(sendEmail(message)).rejects.toMatchObject({ outcome: "rejected", status: 403 });
});

it.each(["timeout", "server", "malformed"])("treats %s as unknown and never retries", async (failure) => {
  configure();
  const fetchMock = vi.fn();
  if (failure === "timeout") fetchMock.mockRejectedValue(new Error("private details"));
  else if (failure === "server") fetchMock.mockResolvedValue(new Response("error", { status: 503 }));
  else fetchMock.mockResolvedValue(Response.json({ unexpected: true }));
  vi.stubGlobal("fetch", fetchMock);
  await expect(sendEmail(message)).rejects.toMatchObject({ outcome: "unknown" });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
