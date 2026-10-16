"use server";

import { cookies, headers } from "next/headers";
import { sessionCookieName } from "@/server/identity/config";
import { checkMutationOrigin } from "@/server/identity/http";
import { acknowledgeCreationCelebration } from "@/server/wedding/service";

export async function acknowledgeCelebration(weddingId: string): Promise<{ ok: boolean }> {
  try {
    checkMutationOrigin(new Request("http://action.local", { headers: await headers() }));
    await acknowledgeCreationCelebration((await cookies()).get(sessionCookieName())?.value, weddingId);
    return { ok: true };
  } catch { return { ok: false }; }
}
