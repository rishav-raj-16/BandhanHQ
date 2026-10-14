import { type NextRequest } from "next/server";
import { sessionCookieName, sessionCookieOptions } from "@/server/identity/config";
import { authResponse, checkMutationOrigin, privateResponse } from "@/server/identity/http";
import { signOut } from "@/server/identity/service";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  return authResponse(async (requestId) => {
    checkMutationOrigin(request);
    await signOut(request.cookies.get(sessionCookieName())?.value);
    const response = privateResponse({ data: { redirectTo: "/" }, meta: { requestId } });
    response.cookies.set(sessionCookieName(), "", { ...sessionCookieOptions(new Date(0)), maxAge: 0 });
    return response;
  });
}
