import { NextRequest } from "next/server";
import { sessionCookieName } from "@/server/identity/config";
import { checkMutationOrigin } from "@/server/identity/http";
import { removeManager } from "@/server/wedding/collaboration";
import { collaborationResponse } from "@/server/wedding/collaboration-http";
export const runtime = "nodejs";
export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return collaborationResponse(async () => {
    checkMutationOrigin(request);
    await removeManager(request.cookies.get(sessionCookieName())?.value, (await context.params).id);
    return { message: "Manager removed. Their account and historical records are preserved." };
  });
}
