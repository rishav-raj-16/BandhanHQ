import { type NextRequest } from "next/server";
import { guestResponse } from "@/server/guests/http";
import { guestCookieName, guestInvitation } from "@/server/guests/access";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export function GET(request: NextRequest) { return guestResponse(() => guestInvitation(request.cookies.get(guestCookieName())?.value)); }
