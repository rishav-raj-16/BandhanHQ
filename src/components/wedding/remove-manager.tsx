"use client";
import { useRef, useState } from "react";
export function RemoveManager({ id, name }: { id: string; name: string }) {
  const [confirming, setConfirming] = useState(false); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); const locked = useRef(false);
  async function remove() {
    if (locked.current) return; locked.current = true; setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/v1/team/managers/${id}`, { method: "DELETE", credentials: "same-origin" });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error?.message ?? "Unable to remove this Manager."); return; }
      window.dispatchEvent(new Event("bandhanhq:team-changed"));
    } catch { setMessage("Result unconfirmed. Refresh the roster before trying again."); }
    finally { locked.current = false; setBusy(false); }
  }
  return <div className="team-removal">{confirming ? <><p>Remove {name}? Wedding access ends immediately. Their account and past activity remain.</p><button type="button" disabled={busy} onClick={() => void remove()}>{busy ? "Removing…" : "Confirm removal"}</button><button type="button" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button></> : <button className="team-remove" type="button" onClick={() => setConfirming(true)}>Remove Manager</button>}{message && <p role="alert">{message}</p>}</div>;
}
