import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const service = vi.hoisted(() => ({ list: vi.fn(), mutate: vi.fn() }));
vi.mock("../../src/server/events/service", async original => ({ ...await original<typeof import("../../src/server/events/service")>(), listEvents: service.list, mutateEvent: service.mutate }));
import { GET, POST } from "../../src/app/api/v1/events/route";
import { EventError } from "../../src/server/events/service";
import { emptyEvent, eventInput } from "../../src/shared/events";
import { MAX_EVENT_BODY_BYTES } from "../../src/server/events/http";
import { readAuthBody } from "../../src/server/identity/http";
beforeEach(() => { vi.clearAllMocks(); process.env.AUTH_ORIGIN = "http://localhost:3000"; process.env.AUTH_RATE_LIMIT_SECRET = "a".repeat(40); });
describe("event HTTP boundary", () => {
  function request(body: string | ReadableStream<Uint8Array>, length?: number) {
    return new NextRequest("http://localhost:3000/api/v1/events", { method: "POST", headers: { host: "localhost:3000", origin: "http://localhost:3000", "content-type": "application/json", ...(length === undefined ? {} : { "content-length": String(length) }) }, body, ...(typeof body === "string" ? {} : { duplex: "half" }) });
  }
  it.each(["CREATE", "UPDATE"])("accepts schema-valid Hindi %s payloads above the auth limit", async action => {
    const input = eventInput.parse({ ...emptyEvent, name: "म".repeat(160), description: "ह".repeat(3000), address: "प".repeat(500), startLocal: "2027-02-10T10:00" });
    const command = { action, input, expectedPrimaryEventId: null, ...(action === "CREATE" ? { operationId: "00000000-0000-4000-8000-000000000001" } : { id: "a".repeat(24), version: 1 }) };
    const body = JSON.stringify(command); expect(Buffer.byteLength(body)).toBeGreaterThan(10240);
    service.mutate.mockResolvedValue({ id: "a".repeat(24) });
    expect((await POST(request(body, Buffer.byteLength(body)))).status).toBe(200);
    expect(service.mutate).toHaveBeenCalledWith(undefined, command);
  });
  it("accommodates maximum-length strings with six-byte JSON escaping", async () => {
    const input = eventInput.parse({ ...emptyEvent, name: "\u0000".repeat(160), venueName: "\u0000".repeat(160), city: "\u0000".repeat(160), state: "\u0000".repeat(160), country: "\u0000".repeat(160), liveTitle: "\u0000".repeat(160), description: "\u0000".repeat(3000), address: "\u0000".repeat(500), postalCode: "\u0000".repeat(32), youtubeUrl: "\u0000".repeat(500), startLocal: "2027-02-10T10:00", endLocal: "2027-02-11T10:00" });
    const body = JSON.stringify({ action: "UPDATE", input, expectedPrimaryEventId: "b".repeat(24), id: "a".repeat(24), version: 1 });
    expect(Buffer.byteLength(body)).toBeGreaterThan(25000); expect(Buffer.byteLength(body)).toBeLessThan(MAX_EVENT_BODY_BYTES);
    service.mutate.mockResolvedValue({ id: "a".repeat(24) });
    expect((await POST(request(body))).status).toBe(200);
  });
  it("rejects excessive declared length before the service and keeps the auth cap unchanged", async () => {
    expect((await POST(request("{}", MAX_EVENT_BODY_BYTES + 1))).status).toBe(413);
    expect(service.mutate).not.toHaveBeenCalled();
    await expect(readAuthBody(request(JSON.stringify({ description: "ह".repeat(4000) })))).rejects.toMatchObject({ status: 413 });
  });
  it("bounds streamed bytes without trusting Content-Length and accepts the exact limit", async () => {
    const body = "{}" + " ".repeat(MAX_EVENT_BODY_BYTES - 2);
    service.mutate.mockResolvedValue({}); expect((await POST(request(body))).status).toBe(200);
    service.mutate.mockClear();
    const bytes = new TextEncoder().encode(body + " "); const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(bytes.slice(0, 32000)); controller.enqueue(bytes.slice(32000)); }, cancel });
    expect((await POST(request(stream, 2))).status).toBe(413); expect(cancel).toHaveBeenCalledOnce(); expect(service.mutate).not.toHaveBeenCalled();
  });
  it("rejects foreign origins before mutation service execution", async () => {
    const response = await POST(new NextRequest("http://localhost:3000/api/v1/events", { method: "POST", headers: { origin: "https://foreign.invalid", host: "localhost:3000", "content-type": "application/json" }, body: "{}" }));
    expect(response.status).toBe(403); expect(service.mutate).not.toHaveBeenCalled();
  });
  it("uses the session cookie and keeps successful reads private", async () => {
    service.list.mockResolvedValue({ items: [], primaryEventId: null, nextCursor: null });
    const response = await GET(new NextRequest("http://localhost:3000/api/v1/events", { headers: { cookie: "bandhanhq_organizer=verified-cookie" } }));
    expect(service.list).toHaveBeenCalledWith("verified-cookie", undefined); expect(response.status).toBe(200); expect(response.headers.get("cache-control")).toContain("no-store");
  });
  it("maps tenant concealment and stale-write conflicts without leaking database errors", async () => {
    service.list.mockRejectedValue(new EventError("RESOURCE_NOT_FOUND", 404, "Event unavailable."));
    expect((await GET(new NextRequest("http://localhost:3000/api/v1/events"))).status).toBe(404);
    service.mutate.mockRejectedValue(new EventError("CONFLICT", 409, "Reload before saving."));
    const response = await POST(new NextRequest("http://localhost:3000/api/v1/events", { method: "POST", headers: { host: "localhost:3000", origin: "http://localhost:3000", "content-type": "application/json" }, body: "{}" }));
    expect(response.status).toBe(409); expect((await response.json()).error.code).toBe("CONFLICT");
  });
});
