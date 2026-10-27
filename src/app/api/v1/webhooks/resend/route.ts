import { type NextRequest } from "next/server";
import { guestResponse } from "@/server/guests/http";
import { processGuestWebhook } from "@/server/guests/webhook";
import { ProtocolError } from "@/server/identity/http";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export function POST(request: NextRequest) { return guestResponse(async () => {
  const reader = request.body?.getReader(); if (!reader) throw new ProtocolError("INVALID_REQUEST", 400, "Missing callback.");
  const chunks: Uint8Array[] = []; let size = 0;
  try { while (true) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > 64 * 1024) { await reader.cancel(); throw new ProtocolError("PAYLOAD_TOO_LARGE", 413, "Callback too large."); } chunks.push(value); } } finally { reader.releaseLock(); }
  const payload = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
  return processGuestWebhook(payload, Object.fromEntries(["svix-id", "svix-timestamp", "svix-signature"].map(key => [key, request.headers.get(key) ?? ""])));
}); }
