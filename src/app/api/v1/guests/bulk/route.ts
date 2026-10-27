import { type NextRequest } from "next/server";
import { sessionCookieName } from "@/server/identity/config";
import { checkMutationOrigin, readJsonBody } from "@/server/identity/http";
import { guestResponse } from "@/server/guests/http";
import { bulkGuests } from "@/server/guests/bulk";
export const runtime = "nodejs"; export const dynamic = "force-dynamic"; export const maxDuration = 300;
export function POST(request: NextRequest) { return guestResponse(async () => { checkMutationOrigin(request); return bulkGuests(request.cookies.get(sessionCookieName())?.value, await readJsonBody(request, 2 * 1024 * 1024)); }); }
