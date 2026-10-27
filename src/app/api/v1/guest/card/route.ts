import { type NextRequest } from "next/server";
import { guestCookieName } from "@/server/guests/access";
import { guestResponse } from "@/server/guests/http";
import { downloadCard } from "@/server/guests/storage";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export function GET(request: NextRequest) { return guestResponse(() => downloadCard(request.cookies.get(guestCookieName())?.value, true)); }
