"use client";

import { useEffect, useState } from "react";
import { notifyLogout, subscribeToLogout } from "./session-notifications";
import { WelcomeScreen } from "./welcome-screen";

export function SessionCheck({ name = "Organizer" }: { name?: string } = {}) {
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [currentName, setCurrentName] = useState(name);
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
        if (response.status === 401) { window.location.replace("/signin"); return; }
        if (!response.ok) { setError("Unable to verify your session. Please retry."); return; }
        const payload = await response.json();
        if (!active || currentRevision !== revision) return;
        if (typeof payload?.data?.user?.name !== "string" || !payload.data.user.name.trim()) {
          setError("Unable to verify your session. Please retry."); return;
        }
        setCurrentName(payload.data.user.name);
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
      if (!response.ok) { setError("Unable to sign out. Please try again."); setBusy(false); return; }
      setChecked(false); notifyLogout(); window.location.replace("/");
    } catch { setError("Unable to sign out. Please try again."); setBusy(false); }
  }
  return <>
    {checked ? <WelcomeScreen name={currentName} busy={busy} onSignOut={logout} /> : <main className="auth-test-page"><p role="status">Verifying your session…</p></main>}
    {error && <p className="auth-error welcome-error" role="alert">{error}</p>}
  </>;
}
