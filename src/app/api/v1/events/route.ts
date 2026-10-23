import { type NextRequest } from "next/server";
import { sessionCookieName } from "@/server/identity/config";
import { authResponse, checkMutationOrigin, privateResponse, ProtocolError } from "@/server/identity/http";
import { readEventBody } from "@/server/events/http";
import { EventError, listEvents, mutateEvent } from "@/server/events/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function adapter(action: () => Promise<unknown>) {
  return authResponse(async requestId => {
    try { return privateResponse({ data: await action(), meta: { requestId } }); }
    catch (error) { if (error instanceof EventError) throw new ProtocolError(error.code, error.status, error.message); throw error; }
  });
}
export async function GET(request: NextRequest) {
  return adapter(() => listEvents(request.cookies.get(sessionCookieName())?.value, request.nextUrl.searchParams.get("cursor") ?? undefined));
}
export async function POST(request: NextRequest) {
  return adapter(async () => { checkMutationOrigin(request); return mutateEvent(request.cookies.get(sessionCookieName())?.value, await readEventBody(request)); });
}
