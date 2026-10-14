import { LoginForm } from "@/components/auth/login-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "@/server/identity/config";
import { resolveOrganizer } from "@/server/identity/service";

export const metadata = { title: "Sign In — BandhanHQ" };

export const runtime = "nodejs";

export default async function LoginPage() {
  const user = await resolveOrganizer((await cookies()).get(sessionCookieName())?.value);
  if (user) redirect("/auth-check");
  return <AuthShell heading="Welcome back" intro="Sign in to continue to your wedding workspace." headingId="login-heading"><LoginForm /></AuthShell>;
}
