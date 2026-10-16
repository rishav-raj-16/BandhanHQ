import { type NextRequest } from "next/server";
import { sessionCookieName } from "@/server/identity/config";
import { authResponse, privateResponse } from "@/server/identity/http";
import { AuthError } from "@/server/identity/service";
import { getWeddingContext } from "@/server/wedding/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  return authResponse(async (requestId) => {
    const context = await getWeddingContext(request.cookies.get(sessionCookieName())?.value);
    if (!context) throw new AuthError("SESSION_REQUIRED", 401, "Please sign in to continue.");
    return privateResponse({ data: context, meta: { requestId } });
  });
}
