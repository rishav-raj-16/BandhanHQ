"use client";
import { useEffect, useRef, useState } from "react";
import type { InvitationView } from "@/shared/organizer-invites";

export function InviteForm({ kind, position, onChange }: { kind: "PARTNER" | "MANAGER"; position: string; onChange: () => void }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const locked = useRef(false);
  const operation = useRef<string | null>(null);
  return <form className="team-invite-field" onSubmit={async event => {
    event.preventDefault(); if (locked.current) return;
    locked.current = true; setBusy(true); setMessage(""); setFailed(false);
    operation.current ??= crypto.randomUUID();
    try {
      const response = await fetch("/api/v1/organizer-invites", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", cache: "no-store", body: JSON.stringify({ kind, email, operationId: operation.current }) });
      const body = await response.json();
      if (!response.ok) { setFailed(true); setMessage(body.error?.message ?? "Unable to issue invitation."); }
      else { setMessage(body.data.message); setEmail(""); operation.current = null; onChange(); }
    } catch { setFailed(true); setMessage("We couldn’t confirm your invitation. Check the invitation list before trying again."); onChange(); }
    finally { locked.current = false; setBusy(false); }
  }}>
    <label htmlFor={`invite-${kind}`}>{position} email address</label>
    <input id={`invite-${kind}`} type="email" required maxLength={254} value={email} disabled={busy} onChange={event => { setEmail(event.target.value); operation.current = null; }} placeholder="name@example.com" aria-describedby={`invite-${kind}-feedback`} />
    <button className="button button-primary" disabled={busy}>{busy ? "Sending invitation…" : `Invite ${position}`}</button>
    <p className={`team-invite-feedback${message ? " has-message" : ""}`} id={`invite-${kind}-feedback`} role={failed ? "alert" : "status"}>{message || "We’ll email them a personal invitation to join your wedding workspace."}</p>
  </form>;
}

export function InvitationList({ revision }: { revision: number }) {
  const [rows, setRows] = useState<InvitationView[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [page, setPage] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const locked = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) { setRows([]); setCursor(null); setMessage("Loading invitations…"); } });
    void fetch(`/api/v1/organizer-invites${page ? `?cursor=${page}` : ""}`, { cache: "no-store", credentials: "same-origin", signal: controller.signal })
      .then(async response => { const body = await response.json(); if (!response.ok) throw new Error(body.error?.message ?? "Unable to load invitations."); if (!controller.signal.aborted) { setRows(body.data.invitations); setCursor(body.data.nextCursor); setMessage(""); } })
      .catch(error => { if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "Unable to load invitations."); });
    return () => controller.abort();
  }, [revision, reload, page]);
  async function manage(id: string, action: "REVOKE" | "REISSUE") {
    if (locked.current) return;
    if (action === "REISSUE" && !window.confirm("Send a new invitation? The previous link will stop working. If the last email’s status is unclear, ask the recipient to check their inbox and spam first.")) return;
    locked.current = true; setBusy(true);
    try {
      const response = await fetch("/api/v1/organizer-invites", { method: "PATCH", headers: { "Content-Type": "application/json" }, cache: "no-store", credentials: "same-origin", body: JSON.stringify({ id, action, operationId: crypto.randomUUID() }) });
      const body = await response.json();
      setNotice(response.ok ? body.data.message : body.error?.message ?? "Unable to update invitation.");
      if (response.ok) { setPage(null); setReload(value => value + 1); }
    } catch { setNotice("The result is unknown. Refresh to check the invitation before retrying."); }
    finally { locked.current = false; setBusy(false); }
  }
  const date = (value: string) => new Date(value).toLocaleString("en-IN");
  return <><p role="status">{notice}</p><p role="status">{message}</p><button type="button" className="button team-secondary" disabled={busy} onClick={() => setReload(value => value + 1)}>Refresh invitations</button>
    {!message && !rows.length && <p>No invitations on this page.</p>}
    <ul className="team-invitation-list">{rows.map(invite => <li key={invite.id}>
      <h3>{invite.email}</h3><p>{invite.role === "ADMIN" ? `${invite.adminSlot === "BRIDE" ? "Bride" : "Groom"} Admin` : "Manager"} · {{ PENDING: "Awaiting acceptance", EXPIRED: "Expired", REVOKED: "Revoked", ACCEPTED: "Joined" }[invite.status]}</p>
      <p>Issued {date(invite.issuedAt)}<br />Expires {date(invite.expiresAt)}</p>
      <p>Email: {invite.sendStatus === "ACCEPTED" ? "On its way · Check inbox or spam" : invite.sendStatus === "REQUESTED" ? "Sending status not yet confirmed" : invite.sendStatus === "UNKNOWN" ? "Unable to confirm sending · Check with the recipient before sending again" : "Couldn’t send · Try again later"}</p>
      {invite.status !== "ACCEPTED" && !invite.replacementId && <div className="team-invitation-actions">
        {invite.status !== "REVOKED" && <button type="button" className="button team-secondary" disabled={busy} onClick={() => void manage(invite.id, "REVOKE")}>Revoke</button>}
        <button type="button" className="button team-secondary" disabled={busy} onClick={() => void manage(invite.id, "REISSUE")}>Reissue replacement</button>
      </div>}{invite.replacementId && <p>Replaced · Previous link invalidated</p>}
    </li>)}</ul><div className="team-invitation-actions">{page && <button className="button team-secondary" disabled={busy} onClick={() => setPage(null)}>Newest invitations</button>}{cursor && <button className="button team-secondary" disabled={busy} onClick={() => setPage(cursor)}>Older invitations</button>}</div>
  </>;
}
