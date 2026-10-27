"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import type { PartnerState } from "@/shared/organizer-invites";
import type { Workspace } from "@/shared/wedding";
type Reminder = { state: PartnerState; userId?: string; weddingId?: string; name?: string; slot?: string; fingerprint?: string };
export function reminderKey(data: Reminder) { return `bandhanhq:partner:${data.userId}:${data.weddingId}`; }
export function reminderCopy(data: Reminder) {
  switch (data.state) {
    case "INVITE": return `Invite ${data.name} to join as your ${data.slot === "BRIDE" ? "Bride" : "Groom"} Admin and share the planning with you.`;
    case "PENDING": return "Your partner’s invitation is on its way. They can check their inbox or spam folder to join you.";
    case "EXPIRED": return "Your partner’s invitation has expired. Review it and issue a fresh invitation.";
    case "FAILED": return "The invitation email could not be sent. Review the invitation before reissuing.";
    default: return "The email result is unconfirmed. Review the invitation before sending another email.";
  }
}
export function PartnerReminder({ workspace, children }: { workspace: Workspace; children: ReactNode }) {
  const [data, setData] = useState<Reminder | null>(null); const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    if (workspace.role !== "ADMIN") return;
    let active = true; let revision = 0;
    async function load() {
      const version = ++revision; setData(null);
      try {
        const response = await fetch("/api/v1/team/partner", { credentials: "same-origin", cache: "no-store" });
        const result = await response.json(); if (!active || revision !== version) return;
        const next: Reminder = result.data;
        if (!response.ok || !next || next.state === "HIDDEN" || next.weddingId !== workspace.id || !next.userId || !next.fingerprint) return;
        let hidden = false; try { hidden = sessionStorage.getItem(reminderKey(next)) === next.fingerprint; } catch { /* Storage is optional. */ }
        setDismissed(hidden); setData(next);
      } catch { /* Unavailable team state must not offer an invitation action. */ }
    }
    void load(); window.addEventListener("focus", load); window.addEventListener("pageshow", load);
    return () => { active = false; ++revision; window.removeEventListener("focus", load); window.removeEventListener("pageshow", load); };
  }, [workspace.id, workspace.role]);
  if (workspace.role !== "ADMIN" || !data || dismissed) return children;
  function dismiss() { try { sessionStorage.setItem(reminderKey(data!), data!.fingerprint!); } catch { /* Dismiss for this render when storage is disabled. */ } setDismissed(true); }
  return <section className="dashboard-notice" aria-label="Invite your partner"><div><h2>{data.state === "INVITE" ? "Bring your plans together." : "Your partner’s invitation"}</h2><p>{reminderCopy(data)}</p></div><div className="dashboard-reminder-actions"><Link href="/settings/team#partner">{data.state === "INVITE" ? "Invite Your Partner →" : "Review invitation →"}</Link><button type="button" onClick={dismiss} className="text-button">Dismiss reminder</button></div></section>;
}
