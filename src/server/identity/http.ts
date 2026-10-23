import "server-only";
import { randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { DependencyUnavailableError } from "../errors";
import { getAuthConfig, MAX_AUTH_BODY_BYTES } from "./config";
import { AuthError } from "./service";

export class ProtocolError extends Error {
  constructor(readonly code: string, readonly status: number, message: string) { super(message); }
}

export function checkMutationOrigin(request: Request) {
  const { allowedOrigins } = getAuthConfig();
  const matched = allowedOrigins.find(origin => origin === request.headers.get("origin"));
  if (!matched || request.headers.get("host") !== new URL(matched).host) {
    throw new ProtocolError("ORIGIN_REJECTED", 403, "This request is not allowed.");
  }
}

export function trustedNetwork(request: Request) {
  // Local development has no trusted proxy/IP API: ignore caller-supplied forwarding headers.
  if (process.env.VERCEL !== "1") {
    if (process.env.NODE_ENV === "production") throw new ProtocolError("DEPENDENCY_UNAVAILABLE", 503, "Trusted network information is unavailable.");
    return "local-development";
  }
  // Vercel overwrites this header at its edge. Never enable this trust on arbitrary deployments.
  const value = request.headers.get("x-forwarded-for")?.trim();
  if (!value || !isIP(value)) throw new ProtocolError("DEPENDENCY_UNAVAILABLE", 503, "Trusted network information is unavailable.");
  return value.toLowerCase();
}

export async function readJsonBody(request: Request, maxBytes: number): Promise<unknown> {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? "")) {
    throw new ProtocolError("UNSUPPORTED_MEDIA_TYPE", 415, "Use a JSON request body.");
  }
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > maxBytes)) {
    throw new ProtocolError("PAYLOAD_TOO_LARGE", 413, "Request body is too large.");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new ProtocolError("INVALID_REQUEST", 400, "A JSON request body is required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new ProtocolError("PAYLOAD_TOO_LARGE", 413, "Request body is too large.");
      }
      chunks.push(value);
    }
    try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks))); }
    catch { throw new ProtocolError("INVALID_REQUEST", 400, "The request body is not valid JSON."); }
  } finally { reader.releaseLock(); }
}

export function readAuthBody(request: Request): Promise<unknown> {
  return readJsonBody(request, MAX_AUTH_BODY_BYTES);
}

export function privateResponse(data: unknown, status = 200) {
  const response = NextResponse.json(data, { status });
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Referrer-Policy", "no-referrer");
  // Lets the HTTP test harness refuse a development/production target before fixture writes.
  if (process.env.BANDHANHQ_ENV === "test") response.headers.set("X-BandhanHQ-Test-Runtime", "1");
  return response;
}

export async function authResponse(action: (requestId: string) => Promise<NextResponse>) {
  const requestId = randomUUID();
  try { return await action(requestId); }
  catch (error) {
    const known = error instanceof ProtocolError || error instanceof AuthError;
    const response = privateResponse({ error: {
      code: known ? error.code : error instanceof DependencyUnavailableError ? error.code : "INTERNAL_ERROR",
      message: known ? error.message : "The service is temporarily unavailable. Please try again later.",
    }, meta: { requestId } }, known ? error.status : error instanceof DependencyUnavailableError ? 503 : 500);
    if (error instanceof AuthError && error.retryAfter) response.headers.set("Retry-After", String(error.retryAfter));
    return response;
  }
}
