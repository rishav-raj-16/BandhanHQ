import { hasInvitationHandoff, invitationCookieName } from "@/server/wedding/invitation-handoff";
import { type NextRequest } from "next/server";
import { sessionCookieName, sessionCookieOptions } from "@/server/identity/config";
import { authResponse, checkMutationOrigin, privateResponse, readAuthBody, trustedNetwork } from "@/server/identity/http";
import { signUp } from "@/server/identity/service";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  return authResponse(async (requestId) => {
    checkMutationOrigin(request);
    const result = await signUp(await readAuthBody(request), trustedNetwork(request));
    // Only set a cookie after both User and Session have committed successfully.
    const response = privateResponse({ data: { user: result.user, redirectTo: await hasInvitationHandoff(request.cookies.get(invitationCookieName())?.value) ? "/join" : "/auth-check" }, meta: { requestId } }, 201);
    response.cookies.set(sessionCookieName(), result.token, sessionCookieOptions(result.expiresAt));
    return response;
  });
}
