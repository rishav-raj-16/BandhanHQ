import { type NextRequest } from "next/server";
import { sessionCookieName } from "@/server/identity/config";
import { authResponse, privateResponse } from "@/server/identity/http";
import { AuthError, resolveOrganizer } from "@/server/identity/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  return authResponse(async (requestId) => {
    const user = await resolveOrganizer(request.cookies.get(sessionCookieName())?.value);
    if (!user) throw new AuthError("SESSION_REQUIRED", 401, "Please sign in to continue.");
    return privateResponse({ data: { user }, meta: { requestId } });
  });
}
