"use client";

import { useEffect, useRef, useState } from "react";
import { notifyLogout, subscribeToLogout } from "./session-notifications";
import { WelcomeScreen } from "./welcome-screen";
import { WeddingSetup, WeddingShell } from "@/components/wedding/wedding-screen";
import { DashboardDesignPreview } from "@/components/dashboard/design-preview";
import { DashboardExperience } from "@/components/dashboard/dashboard-experience";
import { DashboardScreen } from "@/components/dashboard/dashboard-screen";
import { TeamContent } from "@/components/wedding/team-screen";
import { GuestsContent } from "@/components/guests/guests-content";
import { TasksContent } from "@/components/tasks/tasks-content";
import { EventsContent } from "@/components/events/events-content";
import { LiveStreamsContent } from "@/components/events/live-streams-content";
import type { TeamRoster, WeddingResult, Workspace } from "@/shared/wedding";

export function SessionCheck({ name = "Organizer", screen = "welcome", submitWedding }: { name?: string; screen?: "welcome" | "setup" | "dashboard" | "team" | "events" | "live-streams" | "tasks" | "guests" | "invitations" | "dashboard-preview"; submitWedding?: (input: unknown) => Promise<WeddingResult> } = {}) {
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [currentName, setCurrentName] = useState(name);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [currentUserId, setCurrentUserId] = useState("");
  const [team, setTeam] = useState<TeamRoster | null>(null);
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
        const response = await fetch(screen === "team" ? "/api/v1/team" : "/api/v1/auth/session", { cache: "no-store", credentials: "same-origin" });
        if (!active || currentRevision !== revision || signingOut.current) return;
        if (response.status === 401) { setChecked(false); window.location.replace("/signin"); return; }
        if (!response.ok) { fail(); return; }
        const payload = await response.json();
        if (!active || currentRevision !== revision || signingOut.current) return;
        if (typeof payload?.data?.user?.name !== "string" || !payload.data.user.name.trim() || typeof payload.data.user.id !== "string" || !payload.data.user.id) {
          fail(); return;
        }
        const savedWorkspace = payload.data.workspace ?? null;
        const workspaceScreen = screen === "dashboard-preview" || screen === "dashboard" || screen === "team" || screen === "events" || screen === "live-streams" || screen === "tasks" || screen === "guests" || screen === "invitations";
        if (savedWorkspace && !workspaceScreen) { window.location.replace("/dashboard"); return; }
        if (!savedWorkspace && workspaceScreen) { setChecked(false); window.location.replace("/auth-check"); return; }
        if (screen === "team") {
          if (!Array.isArray(payload.data.team?.members) || typeof payload.data.team.hasMoreManagers !== "boolean") { fail(); return; }
          setTeam(payload.data.team);
        }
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
    window.addEventListener("bandhanhq:team-changed", restore);
    return () => { active = false; unsubscribe(); window.removeEventListener("pageshow", restore); window.removeEventListener("pagehide", hide); window.removeEventListener("focus", focus); window.removeEventListener("bandhanhq:team-changed", restore); };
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
    <div style={{ visibility: checked ? "visible" : "hidden" }} inert={!checked} aria-hidden={!checked}>{screen === "welcome" ? (checked || currentUserId) && <WelcomeScreen name={currentName} busy={busy} onSignOut={logout} /> : currentUserId && (screen === "dashboard-preview" ? checked && workspace && <DashboardDesignPreview name={currentName} busy={busy} onSignOut={logout} /> : screen === "dashboard" ? checked && workspace && <DashboardExperience key={`${currentUserId}:${workspace.id}`} userId={currentUserId} workspace={workspace} name={currentName} busy={busy} onSignOut={logout} /> : screen === "events" || screen === "live-streams" || screen === "tasks" || screen === "guests" || screen === "invitations" ? workspace && <DashboardScreen key={`${currentUserId}:${workspace.id}`} workspace={workspace} name={currentName} busy={busy} onSignOut={logout} currentPage={screen}>{screen === "guests" || screen === "invitations" ? <GuestsContent invitations={screen === "invitations"} verified={checked} /> : screen === "tasks" ? <TasksContent workspace={workspace} verified={checked} /> : screen === "events" ? <EventsContent workspace={workspace} /> : <LiveStreamsContent workspace={workspace} />}</DashboardScreen> : screen === "team" ? checked && workspace && team && <DashboardScreen key={`${currentUserId}:${workspace.id}`} workspace={workspace} name={currentName} busy={busy} onSignOut={logout} currentPage="team"><TeamContent workspace={workspace} team={team} /></DashboardScreen> : <WeddingShell name={currentName} busy={busy} onSignOut={logout}>{screen === "setup" && submitWedding && <WeddingSetup key={currentUserId} name={currentName} submit={submitWedding} />}</WeddingShell>)}</div>
    {error && <p className="auth-error welcome-error" role="alert">{error}</p>}
  </>;
}
