import { NextRequest } from "next/server";
import { sessionCookieName } from "@/server/identity/config";
import { getPartnerReminder } from "@/server/wedding/partner-reminder";
import { collaborationResponse } from "@/server/wedding/collaboration-http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) { return collaborationResponse(() => getPartnerReminder(request.cookies.get(sessionCookieName())?.value)); }
