import { type NextRequest, NextResponse } from "next/server";
import { bootstrapGuest, guestCookieName, guestCookieOptions } from "@/server/guests/access";
import { trustedNetwork } from "@/server/identity/http";
import { GuestError } from "@/server/guests/service";
import { getAuthConfig } from "@/server/identity/config";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export async function GET(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow", "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'" };
  try { const session = await bootstrapGuest((await context.params).token, trustedNetwork(request)); const response = NextResponse.redirect(new URL("/invitation", getAuthConfig().origin), { status: 303, headers }); response.cookies.set(guestCookieName(), session.token, guestCookieOptions(session.expires)); return response; }
  catch (e) { return new NextResponse("This invitation is unavailable. Please ask your hosts for a current link.", { status: e instanceof GuestError ? e.status : 503, headers }); }
}
