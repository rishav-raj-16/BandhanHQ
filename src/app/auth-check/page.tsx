import Image from "next/image";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SessionCheck } from "@/components/auth/session-check";
import { sessionCookieName } from "@/server/identity/config";
import { resolveOrganizer } from "@/server/identity/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata = { title: "Authentication Check — BandhanHQ", robots: { index: false, follow: false } };

export default async function AuthenticationCheckPage() {
  const user = await resolveOrganizer((await cookies()).get(sessionCookieName())?.value);
  if (!user) redirect("/login");
  return <main className="auth-test-page"><Image src="/landing/bandhanhq-logo.png" alt="BandhanHQ" width={705} height={195} priority /><SessionCheck /></main>;
}
