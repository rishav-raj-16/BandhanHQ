import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieName } from "@/server/identity/config";
import { resolveOrganizer } from "@/server/identity/service";

export const metadata = { title: "Sign Up — BandhanHQ" };

export const runtime = "nodejs";

export default async function SignupPage() {
  const user = await resolveOrganizer((await cookies()).get(sessionCookieName())?.value);
  if (user) redirect("/auth-check");
  return <AuthShell heading="Start your wedding journey." intro="Create your organizer account. Your celebration starts here." headingId="signup-heading"><SignupForm /></AuthShell>;
}
