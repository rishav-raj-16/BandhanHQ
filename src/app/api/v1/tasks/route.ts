import { type NextRequest } from "next/server";
import { sessionCookieName } from "@/server/identity/config";
import { authResponse, checkMutationOrigin, privateResponse, ProtocolError, readJsonBody } from "@/server/identity/http";
import { TaskError, listTasks, mutateTask } from "@/server/tasks/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function adapter(action: () => Promise<unknown>) {
  return authResponse(async requestId => {
    try { return privateResponse({ data: await action(), meta: { requestId } }); }
    catch (error) { if (error instanceof TaskError) throw new ProtocolError(error.code, error.status, error.message); throw error; }
  });
}
export async function GET(request: NextRequest) { return adapter(() => listTasks(request.cookies.get(sessionCookieName())?.value, Object.fromEntries(request.nextUrl.searchParams))); }
export async function POST(request: NextRequest) { return adapter(async () => { checkMutationOrigin(request); return mutateTask(request.cookies.get(sessionCookieName())?.value, await readJsonBody(request, 64 * 1024)); }); }
