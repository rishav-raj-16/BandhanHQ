import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import { SessionCheck } from "@/components/auth/session-check";
import { getWeddingContext } from "@/server/wedding/service";
import { sessionCookieName } from "@/server/identity/config";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard Design Preview — BandhanHQ", robots: { index: false, follow: false } };
export default async function DashboardDesignPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const context = await getWeddingContext((await cookies()).get(sessionCookieName())?.value);
  if (!context) redirect("/signin"); if (!context.workspace) redirect("/auth-check");
  return <SessionCheck name={context.user.name} screen="dashboard-preview" />;
}
