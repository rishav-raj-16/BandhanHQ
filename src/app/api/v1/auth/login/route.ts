import { hasInvitationHandoff, invitationCookieName } from "@/server/wedding/invitation-handoff";
import { type NextRequest } from "next/server";
import { sessionCookieName, sessionCookieOptions } from "@/server/identity/config";
import { authResponse, checkMutationOrigin, privateResponse, ProtocolError, readAuthBody, trustedNetwork } from "@/server/identity/http";
import { loginInput } from "@/server/identity/password";
import { signIn } from "@/server/identity/service";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  return authResponse(async (requestId) => {
    checkMutationOrigin(request);
    const input = loginInput.safeParse(await readAuthBody(request));
    if (!input.success) throw new ProtocolError("VALIDATION_FAILED", 422, "Enter a valid email address and password.");
    const result = await signIn(input.data.email, input.data.password, trustedNetwork(request));
    const response = privateResponse({ data: { user: result.user, redirectTo: await hasInvitationHandoff(request.cookies.get(invitationCookieName())?.value) ? "/join" : "/auth-check" }, meta: { requestId } });
    response.cookies.set(sessionCookieName(), result.token, sessionCookieOptions(result.expiresAt));
    return response;
  });
}
