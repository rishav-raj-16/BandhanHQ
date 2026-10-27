import { type NextRequest } from "next/server";
import { sessionCookieName } from "@/server/identity/config";
import { checkMutationOrigin, readJsonBody } from "@/server/identity/http";
import { guestResponse } from "@/server/guests/http";
import { listGuests, mutateGuest } from "@/server/guests/service";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export function GET(request: NextRequest) { return guestResponse(() => listGuests(request.cookies.get(sessionCookieName())?.value, Object.fromEntries(request.nextUrl.searchParams))); }
export function POST(request: NextRequest) { return guestResponse(async () => { checkMutationOrigin(request); return mutateGuest(request.cookies.get(sessionCookieName())?.value, await readJsonBody(request, 64 * 1024)); }); }
