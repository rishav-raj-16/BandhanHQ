"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { subscribeToLogout } from "@/components/auth/session-notifications";
import { Icon } from "./icon";

type LandingSession = "checking" | "anonymous" | "setup" | "dashboard";
const SessionContext = createContext<LandingSession>("checking");

// Presentation only. Destination pages still authorize their own session and
// current membership; no session or wedding details are stored in the browser.
export function LandingSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<LandingSession>("checking");
  useEffect(() => {
    let active = true;
    let revision = 0;
    let controller: AbortController | undefined;
    async function recheck() {
      const current = ++revision;
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch("/api/v1/auth/session", { cache: "no-store", credentials: "same-origin", signal: controller.signal });
        if (!active || current !== revision) return;
        if (response.status === 401) { setSession("anonymous"); return; }
        if (!response.ok) throw new Error("Session unavailable");
        const payload = await response.json();
        if (!active || current !== revision) return;
        if (typeof payload?.data?.user?.id !== "string" || !payload.data.user.id) throw new Error("Invalid session");
        if (payload.data.workspace === null) setSession("setup");
        else if (typeof payload.data.workspace?.id === "string" && payload.data.workspace.id) setSession("dashboard");
        else throw new Error("Invalid workspace");
      } catch {
        // An outage is not evidence that the visitor is signed out or needs a wedding.
        if (active && current === revision) setSession("checking");
      }
    }
    function refresh() { void recheck(); }
    function invalidate() { setSession("checking"); refresh(); }
    const unsubscribe = subscribeToLogout(invalidate);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", invalidate);
    refresh();
    return () => {
      active = false; ++revision; controller?.abort(); unsubscribe();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", invalidate);
    };
  }, []);
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function LandingAccountLink({ className, arrow = true, onClick }: { className: string; arrow?: boolean; onClick?: () => void }) {
  const session = useContext(SessionContext);
  const href = session === "anonymous" ? "/signup" : session === "dashboard" ? "/dashboard" : "/auth-check";
  const label = session === "anonymous" ? "Start Your Wedding" : session === "dashboard" ? "Open Dashboard" : session === "setup" ? "Continue Setup" : "Continue";
  return <Link href={href} className={className} onClick={onClick}>{label}{arrow && <Icon name="arrow" size={18} />}</Link>;
}

export function LandingSignInLink({ className, onClick }: { className: string; onClick?: () => void }) {
  const session = useContext(SessionContext);
  return session === "anonymous" ? <Link href="/signin" className={className} onClick={onClick}>Sign In</Link> : null;
}
