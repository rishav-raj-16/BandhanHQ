import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SessionCheck } from "@/components/auth/session-check";
import { sessionCookieName } from "@/server/identity/config";
import { getWeddingContext } from "@/server/wedding/service";
import { submitWedding } from "./actions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata = { title: "Create Your Wedding — BandhanHQ", robots: { index: false, follow: false } };

export default async function CreateWeddingPage() {
  const context = await getWeddingContext((await cookies()).get(sessionCookieName())?.value);
  if (!context) redirect("/signin");
  if (context.workspace) redirect("/dashboard");
  return <SessionCheck name={context.user.name} screen="setup" submitWedding={submitWedding} />;
}
