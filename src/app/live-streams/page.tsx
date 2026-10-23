import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SessionCheck } from "@/components/auth/session-check";
import { sessionCookieName } from "@/server/identity/config";
import { getWeddingContext } from "@/server/wedding/service";
import "@/app/dashboard.css";
import "@/app/events/events.css";
import "./streams.css";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata = { title: "Live Streams — BandhanHQ", robots: { index: false, follow: false } };
export default async function LiveStreamsPage() {
  const context = await getWeddingContext((await cookies()).get(sessionCookieName())?.value);
  if (!context) redirect("/signin");
  if (!context.workspace) redirect("/auth-check");
  return <SessionCheck name={context.user.name} screen="live-streams" />;
}
