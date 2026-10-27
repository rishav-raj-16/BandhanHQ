import { randomBytes } from "node:crypto";
import { Webhook } from "svix";
import { expect, it } from "vitest";
import { verifyGuestWebhook } from "../../src/server/guests/webhook";
const secret = `whsec_${randomBytes(32).toString("base64")}`;
it("verifies exact signed bytes and rejects forgery and stale replay", () => {
  const body = '{"type":"email.delivered"}', now = new Date(), id = "msg_test";
  const signature = new Webhook(secret).sign(id, now, body), headers = { "svix-id": id, "svix-timestamp": String(Math.floor(+now / 1000)), "svix-signature": signature };
  expect(verifyGuestWebhook(body, headers, secret)).toEqual({ type: "email.delivered" });
  expect(() => verifyGuestWebhook(body + " ", headers, secret)).toThrow();
  expect(() => verifyGuestWebhook(body, { ...headers, "svix-id": "forged" }, secret)).toThrow();
  const old = new Date(Date.now() - 600000); expect(() => verifyGuestWebhook(body, { ...headers, "svix-timestamp": String(Math.floor(+old / 1000)), "svix-signature": new Webhook(secret).sign(id, old, body) }, secret)).toThrow();
});
it("fails closed when callback configuration is absent", () => expect(() => verifyGuestWebhook("{}", {}, "")).toThrow("not configured"));
