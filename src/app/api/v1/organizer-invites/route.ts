import { type NextRequest } from "next/server";
import { sessionCookieName } from "@/server/identity/config";
import { authResponse, checkMutationOrigin, privateResponse, ProtocolError, readAuthBody } from "@/server/identity/http";
import { InvitationError, listOrganizerInvitations, manageOrganizerInvitation } from "@/server/wedding/invitations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function adapter(action: () => Promise<unknown>) {
  return authResponse(async requestId => {
    try { return privateResponse({ data: await action(), meta: { requestId } }); }
    catch (error) {
      if (error instanceof InvitationError) throw new ProtocolError(error.code, error.status, error.message);
      throw error;
    }
  });
}
export async function GET(request: NextRequest) {
  return adapter(() => listOrganizerInvitations(request.cookies.get(sessionCookieName())?.value, request.nextUrl.searchParams.get("cursor") ?? undefined));
}
export async function POST(request: NextRequest) {
  return adapter(async () => {
    checkMutationOrigin(request);
    return manageOrganizerInvitation(request.cookies.get(sessionCookieName())?.value, await readAuthBody(request), "ISSUE");
  });
}
export async function PATCH(request: NextRequest) {
  return adapter(async () => {
    checkMutationOrigin(request);
    return manageOrganizerInvitation(request.cookies.get(sessionCookieName())?.value, await readAuthBody(request), "MANAGE");
  });
}
