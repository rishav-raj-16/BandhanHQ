import { hasInvitationHandoff, invitationCookieName } from "@/server/wedding/invitation-handoff";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SessionCheck } from "@/components/auth/session-check";
import { sessionCookieName } from "@/server/identity/config";
import { getWeddingContext } from "@/server/wedding/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata = { title: "Welcome — BandhanHQ", robots: { index: false, follow: false } };

export default async function AuthenticationCheckPage() {
  if (await hasInvitationHandoff((await cookies()).get(invitationCookieName())?.value)) redirect("/join");
  const context = await getWeddingContext((await cookies()).get(sessionCookieName())?.value);
  if (!context) redirect("/signin");
  if (context.workspace) redirect("/dashboard");
  return <SessionCheck name={context.user.name} />;
}
