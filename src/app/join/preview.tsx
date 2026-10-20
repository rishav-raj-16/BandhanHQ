"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { notifyLogout } from "@/components/auth/session-notifications";
import type { InvitationReview } from "@/shared/organizer-invites";
import "./review.css";

export function InvitationPreview() {
  const [review, setReview] = useState<InvitationReview | null>(null);
  const [message, setMessage] = useState("Checking your invitation…");
  const [busy, setBusy] = useState(false);
  const boot = useRef<Promise<Response> | null>(null);
  const locked = useRef(false);
  useEffect(() => {
    let active = true; let revision = 0;
    const raw = window.location.hash.slice(1);
    window.history.replaceState(null, "", "/join");
    if (raw && !boot.current) boot.current = fetch("/api/v1/organizer-invites/handoff", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: raw }), credentials: "same-origin", cache: "no-store" });
    async function load() {
      const version = ++revision;
      setReview(null); setMessage("Checking your invitation…");
      try {
        if (boot.current && !(await boot.current).ok) throw new Error();
        const response = await fetch("/api/v1/organizer-invites/review", { credentials: "same-origin", cache: "no-store" });
        const result = await response.json();
        if (!active || version !== revision) return;
        if (!response.ok) { setMessage(result.error?.message ?? "This invitation is unavailable. Reopen the email or ask your Admin for a fresh invitation."); return; }
        setReview(result.data); setMessage("");
      } catch { if (active && version === revision) setMessage("We couldn’t check this invitation. Reopen the original email to try again."); }
    }
    void load(); window.addEventListener("focus", load); window.addEventListener("pageshow", load);
    return () => { active = false; ++revision; window.removeEventListener("focus", load); window.removeEventListener("pageshow", load); };
  }, []);
  async function act(switchAccount = false) {
    if (locked.current) return; locked.current = true; setBusy(true); setMessage("");
    try {
      const response = await fetch(switchAccount ? "/api/v1/auth/logout" : "/api/v1/organizer-invites/accept", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" });
      if (!response.ok) { const result = await response.json(); setMessage(result.error?.message ?? "Unable to continue. Refresh to check the latest invitation status."); return; }
      if (switchAccount) notifyLogout();
      window.location.replace(switchAccount ? "/signin" : "/dashboard");
    } catch { setMessage("The result is unconfirmed. Refresh to check your invitation before trying again."); }
    finally { locked.current = false; setBusy(false); }
  }
  return <main className="invitation-page"><Link href="/" className="invitation-brand">BandhanHQ</Link><section className="invitation-card"><p className="invitation-eyebrow">Your wedding · Your people</p><h1>A place in the planning.</h1>{review ? <>
    <p>{review.inviter} invited you to share the planning for <strong>{review.title}</strong>.</p><p className="invitation-couple">{review.brideName} &amp; {review.groomName}</p>
    <dl><div><dt>Your position</dt><dd>{review.role === "MANAGER" ? "Manager" : review.adminSlot === "BRIDE" ? "Bride Admin" : "Groom Admin"}</dd></div><div><dt>Invited email</dt><dd>{review.email}</dd></div><div><dt>Invitation expires</dt><dd>{new Date(review.expiresAt).toLocaleString()}</dd></div></dl>
    {review.state === "SIGN_IN" && <><p>Sign up or sign in using the invited email. You’ll return here to explicitly accept. Creating an account does not join the wedding.</p><div className="invitation-actions"><Link href="/signup">Create an account</Link><Link href="/signin">Sign in</Link></div></>}
    {review.state === "WRONG_ACCOUNT" && <><p>This invitation belongs to a different email account. Switch accounts to continue; your current wedding membership will not change.</p><button disabled={busy} onClick={() => void act(true)}>Switch account</button></>}
    {review.state === "OTHER_WEDDING" && <p>You already belong to another wedding. An organizer can have only one ACTIVE wedding membership. Your current access has not changed.</p>}
    {review.state === "OCCUPIED" && <p>This Admin position has already joined. Ask your Admin to review the invitation.</p>}
    {(review.state === "ACCEPTED" || review.state === "ALREADY_MEMBER") && <><p>You have already joined this wedding.</p><div className="invitation-actions"><Link href="/dashboard">Open Dashboard</Link></div></>}
    {review.state === "READY" && <><p>Accept to join this existing wedding. Your account and wedding role remain separate.</p><button disabled={busy} onClick={() => void act()}>{busy ? "Joining…" : "Accept invitation"}</button></>}
  </> : <p>Opening an invitation never creates an account or joins a wedding.</p>}{message && <p role="status" className="invitation-message">{message}</p>}<p className="invitation-footnote">Private invitation · Only the invited account can accept.</p></section></main>;
}
