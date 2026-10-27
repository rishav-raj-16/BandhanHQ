import type { PartyView } from "./guests";
export function guestInvitationStatus(party: Pick<PartyView, "accessState" | "emailStatus" | "deliveryStatus" | "invitationState" | "eventInvitations" | "email">) {
  if (party.accessState === "REVOKED") return { tone: "muted", title: "Invitation paused", detail: "Previously shared links no longer work. Create a replacement when you’re ready to invite this party again." };
  if (!party.eventInvitations.length) return { tone: "warning", title: "Choose celebrations first", detail: "Edit this party and select the events they’re invited to before creating or emailing an invitation." };
  if (["BOUNCED", "FAILED", "COMPLAINED"].includes(party.deliveryStatus)) return { tone: "warning", title: "Email needs attention", detail: "The email could not be delivered, or the recipient reported a problem. Check the email address before sending a replacement." };
  if (party.emailStatus === "FAILED") return { tone: "warning", title: "Email not sent", detail: "The last email attempt was unsuccessful. Check the email address and sending settings. You can also share a private invitation link." };
  if (["UNKNOWN", "INTENT"].includes(party.emailStatus)) return { tone: "warning", title: "Sending not yet confirmed", detail: "We couldn’t confirm whether the email was sent. Check its status before creating a replacement, to avoid sending twice." };
  if (party.invitationState === "RSVP_RECEIVED") return { tone: "success", title: "RSVP received", detail: "This party has a recorded response. Review attendance for each celebration below." };
  if (party.invitationState === "VIEWED") return { tone: "success", title: "Invitation opened", detail: "This party’s invitation has been viewed. Their responses will appear below when saved." };
  if (party.deliveryStatus === "DELIVERED") return { tone: "success", title: "Email delivered", detail: "The recipient’s email service accepted the invitation. They may need to check Spam as well as their inbox." };
  if (party.emailStatus === "ACCEPTED") return { tone: "info", title: "Invitation on its way", detail: "The email service has accepted your invitation for sending. Delivery hasn’t been confirmed yet." };
  if (party.accessState === "ACTIVE") return { tone: "info", title: "Private invitation ready", detail: "A private link has been created. Creating a link alone does not email it to the guest." };
  return { tone: "muted", title: "Ready to invite", detail: party.email ? "Email an invitation, or create a private link to share yourself. No invitation has been sent yet." : "Create a private link to share with this party, or add an email address to send it by email." };
}
