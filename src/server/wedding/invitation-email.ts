import "server-only";

const escape = (text: string) => text.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
export function invitationEmail(input: { inviter: string; title: string; position: string; link: string; expiresAt: Date }) {
  const expiry = input.expiresAt.toISOString().replace("T", " ").replace(".000Z", " UTC");
  const subject = `[BandhanHQ Development Test] Your wedding invitation`;
  const greeting = `${input.inviter} has invited you to ${input.title} as ${input.position}.`;
  const note = "Share the joy of planning and help bring the wedding together. Review your invitation, sign up or sign in using the invited email, then explicitly accept to join the wedding. Creating an account alone does not join the team.";
  return { subject,
    text: `BandhanHQ\nWhere every wedding comes together.\n\n${greeting}\n\n${note}\n\nView your invitation: ${input.link}\n\nExpires ${expiry}. Keep this personal invitation link private. If you weren’t expecting this email, you can ignore it.`,
    html: `<!doctype html><html><body style="margin:0;background:#faf6f0;color:#3b1830;font-family:Georgia,serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:32px 16px"><table role="presentation" width="100%" style="max-width:560px;background:#fff;border:1px solid #e9d9bb;border-radius:20px"><tr><td style="padding:36px 28px"><p style="letter-spacing:3px;color:#927039;font-size:12px">BANDHANHQ · DEVELOPMENT TEST</p><h1 style="font-size:30px;line-height:1.2">A place in the planning.<\/h1><p style="font-size:18px;line-height:1.6">${escape(greeting)}</p><p style="font:15px/1.7 Arial,sans-serif;color:#63545d">${escape(note)}</p><p style="margin:30px 0"><a href="${escape(input.link)}" style="display:inline-block;padding:15px 24px;background:#571d3c;color:#fff;text-decoration:none;border-radius:8px;font:16px Arial,sans-serif">Review invitation</a></p><p style="font:13px/1.7 Arial,sans-serif;color:#63545d">Expires ${escape(expiry)}.<br>Keep this personal invitation link private. If you weren’t expecting this invitation, you can ignore it.</p><p style="border-top:1px solid #e9d9bb;padding-top:20px;color:#927039">Where every wedding comes together.</p></td></tr></table></td></tr></table></body></html>` };
}
