"use server";

import { cookies, headers } from "next/headers";
import { sessionCookieName } from "@/server/identity/config";
import { checkMutationOrigin } from "@/server/identity/http";
import { createWedding, WeddingValidationError } from "@/server/wedding/service";
import type { WeddingResult } from "@/shared/wedding";

export async function submitWedding(input: unknown): Promise<WeddingResult> {
  try {
    // Keep the configured Origin/Host boundary in addition to Next's Action checks.
    checkMutationOrigin(new Request("http://action.local", { headers: await headers() }));
    await createWedding((await cookies()).get(sessionCookieName())?.value, input);
    return { ok: true };
  } catch (error) {
    if (error instanceof WeddingValidationError) return { ok: false, message: error.message, fields: error.fields };
    return { ok: false, message: "We couldn’t create your workspace. Please check your connection and sign-in session, then try again." };
  }
}
