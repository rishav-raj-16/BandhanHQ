import { redirect } from "next/navigation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export default function WorkspacePage() {
  // The canonical destination independently validates session and ACTIVE membership.
  redirect("/dashboard");
}
