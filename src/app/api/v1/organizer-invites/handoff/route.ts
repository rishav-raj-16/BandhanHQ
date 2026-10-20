import { NextRequest } from "next/server";
import { z } from "zod";
import { authResponse, checkMutationOrigin, privateResponse, ProtocolError, readAuthBody, trustedNetwork } from "@/server/identity/http";
import { establishInvitationHandoff, invitationCookieName, invitationCookieOptions } from "@/server/wedding/invitation-handoff";
import { throttleCollaboration } from "@/server/wedding/collaboration";
import { InvitationError } from "@/server/wedding/invitation-repository";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  return authResponse(async requestId => {
    checkMutationOrigin(request);
    await throttleCollaboration("bootstrap", trustedNetwork(request), 30);
    const input = z.object({ token: z.string().max(128) }).strict().safeParse(await readAuthBody(request));
    if (!input.success) throw new ProtocolError("INVALID_REQUEST", 400, "Use the latest invitation link.");
    try {
      const handoff = await establishInvitationHandoff(input.data.token);
      const response = privateResponse({ data: { redirectTo: "/join" }, meta: { requestId } });
      response.cookies.set(invitationCookieName(), handoff.token, invitationCookieOptions(handoff.expires));
      return response;
    } catch (error) {
      if (error instanceof InvitationError) throw new ProtocolError(error.code, error.status, error.message);
      throw error;
    }
  });
}
