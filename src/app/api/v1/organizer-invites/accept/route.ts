import { NextRequest } from "next/server";
import { z } from "zod";
import { sessionCookieName } from "@/server/identity/config";
import { checkMutationOrigin, readAuthBody, ProtocolError } from "@/server/identity/http";
import { invitationCookieName, invitationCookieOptions } from "@/server/wedding/invitation-handoff";
import { acceptInvitation } from "@/server/wedding/collaboration";
import { collaborationResponse } from "@/server/wedding/collaboration-http";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  const response = await collaborationResponse(async () => {
    checkMutationOrigin(request);
    if (!z.object({}).strict().safeParse(await readAuthBody(request)).success) throw new ProtocolError("INVALID_REQUEST", 400, "Invalid acceptance request.");
    await acceptInvitation(request.cookies.get(sessionCookieName())?.value, request.cookies.get(invitationCookieName())?.value);
    return { redirectTo: "/dashboard" };
  });
  if (response.ok) response.cookies.set(invitationCookieName(), "", invitationCookieOptions(new Date(0)));
  return response;
}
