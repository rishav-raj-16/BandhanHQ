import { NextRequest } from "next/server";
import { sessionCookieName } from "@/server/identity/config";
import { invitationCookieName } from "@/server/wedding/invitation-handoff";
import { reviewInvitation } from "@/server/wedding/collaboration";
import { collaborationResponse } from "@/server/wedding/collaboration-http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  return collaborationResponse(() => reviewInvitation(request.cookies.get(invitationCookieName())?.value, request.cookies.get(sessionCookieName())?.value));
}
