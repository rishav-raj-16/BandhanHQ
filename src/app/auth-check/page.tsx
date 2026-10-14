import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SessionCheck } from "@/components/auth/session-check";
import { sessionCookieName } from "@/server/identity/config";
import { resolveOrganizer } from "@/server/identity/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata = { title: "Welcome — BandhanHQ", robots: { index: false, follow: false } };

export default async function AuthenticationCheckPage() {
  const user = await resolveOrganizer((await cookies()).get(sessionCookieName())?.value);
  if (!user) redirect("/signin");
  return <SessionCheck name={user.name} />;
}
