"use client";

import { useEffect, useRef, useState } from "react";
import { notifyLogout, subscribeToLogout } from "./session-notifications";
import { WelcomeScreen } from "./welcome-screen";
import { WeddingSetup, WeddingShell } from "@/components/wedding/wedding-screen";
import { DashboardExperience } from "@/components/dashboard/dashboard-experience";
import type { WeddingResult, Workspace } from "@/shared/wedding";

export function SessionCheck({ name = "Organizer", screen = "welcome", submitWedding }: { name?: string; screen?: "welcome" | "setup" | "dashboard"; submitWedding?: (input: unknown) => Promise<WeddingResult> } = {}) {
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [currentName, setCurrentName] = useState(name);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [currentUserId, setCurrentUserId] = useState("");
  const signingOut = useRef(false);
  useEffect(() => {
    let active = true;
    let revision = 0;
    async function revalidate(background = false) {
      if (signingOut.current) return;
      const currentRevision = ++revision;
      // Hide protected confirmation immediately on BFCache/history restoration.
      if (!background) setChecked(false);
      function fail() { setChecked(false); setError("Unable to verify your session. Please retry."); }
      try {
        const response = await fetch("/api/v1/auth/session", { cache: "no-store", credentials: "same-origin" });
        if (!active || currentRevision !== revision || signingOut.current) return;
        if (response.status === 401) { setChecked(false); window.location.replace("/signin"); return; }
        if (!response.ok) { fail(); return; }
        const payload = await response.json();
        if (!active || currentRevision !== revision || signingOut.current) return;
        if (typeof payload?.data?.user?.name !== "string" || !payload.data.user.name.trim() || typeof payload.data.user.id !== "string" || !payload.data.user.id) {
          fail(); return;
        }
        const savedWorkspace = payload.data.workspace ?? null;
        if (savedWorkspace && screen !== "dashboard") { window.location.replace("/dashboard"); return; }
        if (!savedWorkspace && screen === "dashboard") { window.location.replace("/auth-check"); return; }
        setWorkspace(savedWorkspace);
        setCurrentUserId(payload.data.user.id ?? "");
        setCurrentName(payload.data.user.name);
        setError(""); setChecked(true);
      } catch { if (active && currentRevision === revision && !signingOut.current) fail(); }
    }
    function hide() { ++revision; setChecked(false); }
    function restore() { void revalidate(); }
    function focus() { void revalidate(true); }
    const unsubscribe = subscribeToLogout(() => { void revalidate(); });
    void revalidate();
    window.addEventListener("pageshow", restore);
    window.addEventListener("pagehide", hide);
    window.addEventListener("focus", focus);
    return () => { active = false; unsubscribe(); window.removeEventListener("pageshow", restore); window.removeEventListener("pagehide", hide); window.removeEventListener("focus", focus); };
  }, [screen]);
  async function logout() {
    if (signingOut.current) return;
    signingOut.current = true;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/v1/auth/logout", { method: "POST", credentials: "same-origin" });
      if (!response.ok) { signingOut.current = false; setError("Unable to sign out. Please try again."); setBusy(false); return; }
      setChecked(false); notifyLogout(); window.location.replace("/");
    } catch { signingOut.current = false; setError("Unable to sign out. Please try again."); setBusy(false); }
  }
  return <>
    {!checked && <div className={currentUserId ? "session-recheck" : "auth-test-page"}><p role="status">Verifying your session…</p></div>}
    {/* Native modal dialogs must unmount when verification blocks the page;
        hiding an ancestor does not dismiss their top-layer backdrop. Keep the
        setup form mounted separately so session rechecks preserve its draft. */}
    <div style={{ visibility: checked ? "visible" : "hidden" }} inert={!checked} aria-hidden={!checked}>{screen === "welcome" ? (checked || currentUserId) && <WelcomeScreen name={currentName} busy={busy} onSignOut={logout} /> : currentUserId && (screen === "dashboard" ? checked && workspace && <DashboardExperience key={`${currentUserId}:${workspace.id}`} userId={currentUserId} workspace={workspace} name={currentName} busy={busy} onSignOut={logout} /> : <WeddingShell name={currentName} busy={busy} onSignOut={logout}>{screen === "setup" && submitWedding && <WeddingSetup key={currentUserId} name={currentName} submit={submitWedding} />}</WeddingShell>)}</div>
    {error && <p className="auth-error welcome-error" role="alert">{error}</p>}
  </>;
}
