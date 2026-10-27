import { type NextRequest } from "next/server";
import { z } from "zod";
import { sessionCookieName } from "@/server/identity/config";
import { checkMutationOrigin, readJsonBody, ProtocolError } from "@/server/identity/http";
import { guestResponse } from "@/server/guests/http";
import { completeCardUpload, downloadCard, grantCardUpload, removeCard } from "@/server/guests/storage";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export function GET(request: NextRequest) { return guestResponse(() => downloadCard(request.cookies.get(sessionCookieName())?.value, false)); }
export function POST(request: NextRequest) { return guestResponse(async () => { checkMutationOrigin(request); const body = await readJsonBody(request, 4096); const command = z.discriminatedUnion("action", [z.object({ action: z.literal("GRANT"), input: z.unknown() }).strict(), z.object({ action: z.literal("COMPLETE"), uploadId: z.string() }).strict(), z.object({ action: z.literal("REMOVE"), revision: z.string() }).strict()]).safeParse(body); if (!command.success) throw new ProtocolError("INVALID_REQUEST", 400, "Invalid card request."); const token = request.cookies.get(sessionCookieName())?.value, c = command.data; return c.action === "GRANT" ? grantCardUpload(token, c.input) : c.action === "COMPLETE" ? completeCardUpload(token, c.uploadId) : removeCard(token, c.revision); }); }
