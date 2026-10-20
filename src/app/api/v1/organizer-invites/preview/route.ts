import { authResponse, checkMutationOrigin, privateResponse, readAuthBody } from "@/server/identity/http";
import { organizerInvitationPreview } from "@/server/wedding/invitations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  return authResponse(async requestId => {
    checkMutationOrigin(request);
    const body = await readAuthBody(request);
    const token = body && typeof body === "object" && "token" in body ? body.token : undefined;
    return privateResponse({ data: { valid: await organizerInvitationPreview(token) }, meta: { requestId } });
  });
}
