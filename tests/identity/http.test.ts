import { afterEach, describe, expect, it, vi } from "vitest";
import { authResponse, checkMutationOrigin, readAuthBody, trustedNetwork } from "../../src/server/identity/http";
import { sessionCookieOptions, SESSION_SECONDS } from "../../src/server/identity/config";
import { NextResponse } from "next/server";

afterEach(() => vi.unstubAllEnvs());
function setup() {
  vi.stubEnv("AUTH_ORIGIN", "http://localhost:3000");
  vi.stubEnv("AUTH_RATE_LIMIT_SECRET", "test-only-not-used-as-a-real-secret-value");
}

describe("authentication transport boundaries", () => {
  it("rejects cross-origin and missing-origin requests", () => {
    setup();
    const request = (origin?: string) => new Request("http://localhost:3000/api", { headers: { host: "localhost:3000", ...(origin ? { origin } : {}) } });
    expect(() => checkMutationOrigin(request())).toThrow();
    expect(() => checkMutationOrigin(request("https://attacker.example"))).toThrow();
    expect(() => checkMutationOrigin(request("http://localhost:3000"))).not.toThrow();
  });
  it("ignores spoofed forwarding headers outside the trusted Vercel deployment", () => {
    vi.stubEnv("VERCEL", "");
    expect(trustedNetwork(new Request("http://localhost", { headers: { "x-forwarded-for": "attacker-controlled" } }))).toBe("local-development");
    vi.stubEnv("VERCEL", "1");
    expect(() => trustedNetwork(new Request("http://localhost", { headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" } }))).toThrow();
  });
  it("allows an explicitly configured development origin only with its matching host", () => {
    setup();
    vi.stubEnv("NODE_ENV", "development"); vi.stubEnv("BANDHANHQ_ENV", "development");
    vi.stubEnv("AUTH_DEV_ORIGINS", "http://192.168.1.25:3000");
    const request = (origin: string, host: string) => new Request("http://localhost/api", { headers: { origin, host } });
    expect(() => checkMutationOrigin(request("http://192.168.1.25:3000", "192.168.1.25:3000"))).not.toThrow();
    expect(() => checkMutationOrigin(request("http://localhost:3000", "localhost:3000"))).not.toThrow();
    for (const [origin, host] of [["http://192.168.1.25:3000", "localhost:3000"], ["http://192.168.1.26:3000", "192.168.1.26:3000"], ["http://192.168.1.25:3001", "192.168.1.25:3001"]]) {
      expect(() => checkMutationOrigin(request(origin, host))).toThrow();
    }
    vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("AUTH_ORIGIN", "https://bandhan.example");
    expect(() => checkMutationOrigin(request("http://192.168.1.25:3000", "192.168.1.25:3000"))).toThrow();
    expect(() => checkMutationOrigin(request("https://bandhan.example", "bandhan.example"))).not.toThrow();
  });
  it("bounds streamed bodies even without a content-length", async () => {
    const request = new Request("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ value: "x".repeat(11000) }) });
    await expect(readAuthBody(request)).rejects.toMatchObject({ status: 413 });
    await expect(readAuthBody(new Request("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: "{" }))).rejects.toMatchObject({ status: 400 });
  });
  it.each([0x80, 0x81])("rejects malformed UTF-8 password byte %i without repairing it", async (byte) => {
    const body = Buffer.concat([Buffer.from('{"password":"valid-password'), Buffer.from([byte]), Buffer.from('"}')]);
    const request = new Request("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body });
    await expect(readAuthBody(request)).rejects.toMatchObject({ code: "INVALID_REQUEST", status: 400 });
  });
  it("preserves valid Unicode passwords across streamed byte boundaries", async () => {
    const password = "शादी 🎉 e\u0301 �";
    const bytes = new TextEncoder().encode(JSON.stringify({ password }));
    const body = new ReadableStream<Uint8Array>({ start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    } });
    const request = new Request("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body, duplex: "half" } as RequestInit);
    await expect(readAuthBody(request)).resolves.toEqual({ password });
  });
  it("sanitizes unexpected errors and disables caching", async () => {
    const response = await authResponse(async () => { throw new Error("private-mongodb-secret"); });
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("private-mongodb-secret");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
  it("sets host-scoped HttpOnly cookies with fixed expiry", () => {
    expect(SESSION_SECONDS).toBe(604800);
    vi.stubEnv("NODE_ENV", "production");
    const options = sessionCookieOptions(new Date(1234));
    expect(options).toEqual({ httpOnly: true, secure: true, sameSite: "lax", path: "/", expires: new Date(1234) });
    const response = NextResponse.json({}); response.cookies.set("test", "value", options);
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
  });
});
