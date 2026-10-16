import { redirect } from "next/navigation";

// The real keepsake Replay control replaces the temporary development review UI.
export default function RetiredCelebrationPreview() {
  redirect("/dashboard");
}
