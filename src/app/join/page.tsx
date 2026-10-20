import { InvitationPreview } from "./preview";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your invitation — BandhanHQ", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function JoinPage() { return <InvitationPreview />; }
