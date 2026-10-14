"use client";

import { useEffect, useState } from "react";
import { notifyLogout, subscribeToLogout } from "./session-notifications";

export function SessionCheck() {
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    let revision = 0;
    async function revalidate() {
      const currentRevision = ++revision;
      // Hide protected confirmation immediately on BFCache/history restoration.
      setChecked(false);
      try {
        const response = await fetch("/api/v1/auth/session", { cache: "no-store", credentials: "same-origin" });
        if (!active || currentRevision !== revision) return;
        if (response.status === 401) { window.location.replace("/login"); return; }
        if (!response.ok) { setError("Unable to verify your session. Please retry."); return; }
        setError(""); setChecked(true);
      } catch { if (active && currentRevision === revision) setError("Unable to verify your session. Please retry."); }
    }
    function hide() { ++revision; setChecked(false); }
    const unsubscribe = subscribeToLogout(() => { void revalidate(); });
    void revalidate();
    window.addEventListener("pageshow", revalidate);
    window.addEventListener("pagehide", hide);
    window.addEventListener("focus", revalidate);
    return () => { active = false; unsubscribe(); window.removeEventListener("pageshow", revalidate); window.removeEventListener("pagehide", hide); window.removeEventListener("focus", revalidate); };
  }, []);
  async function logout() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/v1/auth/logout", { method: "POST", credentials: "same-origin" });
      if (!response.ok) { setError("Unable to log out. Please try again."); setBusy(false); return; }
      setChecked(false); notifyLogout(); window.location.replace("/");
    } catch { setError("Unable to log out. Please try again."); setBusy(false); }
  }
  return <div className="auth-check-content">
    {checked ? <><p className="eyebrow">BandhanHQ</p><h1>Authentication successful.</h1><p>You are securely signed in to your organizer account.</p><button className="button button-primary" onClick={logout} disabled={busy}>{busy ? "Logging out…" : "Log Out"}</button><small>Your wedding workspace is coming soon.</small></> : <p role="status">Verifying your session…</p>}
    {error && <p className="auth-error" role="alert">{error}</p>}
  </div>;
}
