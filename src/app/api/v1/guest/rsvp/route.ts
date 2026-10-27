import { type NextRequest } from "next/server";
import { checkMutationOrigin, readJsonBody, trustedNetwork } from "@/server/identity/http";
import { guestResponse } from "@/server/guests/http";
import { guestCookieName, guestRsvp, guestThrottle } from "@/server/guests/access";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export function PUT(request: NextRequest) { return guestResponse(async () => { checkMutationOrigin(request); await guestThrottle(trustedNetwork(request), "rsvp", 120); return guestRsvp(request.cookies.get(guestCookieName())?.value, await readJsonBody(request, 16 * 1024)); }); }
