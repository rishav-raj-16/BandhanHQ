import { InvitationExperience } from "@/components/guests/invitation";
import "@/app/guests/guests.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "You’re invited — BandhanHQ", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
export default function InvitationPage() { return <InvitationExperience />; }
