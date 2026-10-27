"use client";
import { useEffect, useState, type ReactNode } from "react";
import type { DashboardOverviewData, DashboardSamples } from "@/shared/dashboard";
import type { Workspace } from "@/shared/wedding";
import { PartnerReminder } from "./partner-reminder";
import { DashboardOverviewView } from "./overview-view";
export function DashboardOverview({ workspace, previewData, samples, children }: { workspace: Workspace; previewData?: DashboardOverviewData; samples?: DashboardSamples; children?: ReactNode }) {
  const [data, setData] = useState<DashboardOverviewData | null>(null); const [loading, setLoading] = useState(!previewData); const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (previewData) return;
    const controller = new AbortController(); let request = 0;
    async function load() {
      const sequence = ++request;
      try {
        const response = await fetch("/api/v1/dashboard", { credentials: "same-origin", cache: "no-store", signal: controller.signal });
        if (controller.signal.aborted || sequence !== request) return;
        if (response.status === 401 || response.status === 403) { setData(null); window.location.replace(response.status === 401 ? "/signin" : "/auth-check"); return; }
        if (!response.ok) throw Error(); const result = await response.json();
        if (!controller.signal.aborted && sequence === request) { if (result.data?.weddingId !== workspace.id) throw Error(); setData(result.data); }
      } catch { if (!controller.signal.aborted && sequence === request) setData(null); }
      finally { if (!controller.signal.aborted && sequence === request) setLoading(false); }
    }
    void load(); window.addEventListener("focus", load); window.addEventListener("pageshow", load);
    return () => { ++request; controller.abort(); window.removeEventListener("focus", load); window.removeEventListener("pageshow", load); };
  }, [workspace.id, previewData, revision]);
  const reminder = previewData ? <section className="dashboard-notice overview-preview-reminder" aria-label="Sample partner invitation"><div><h2>Your plans, together.</h2><p>Palak & Rishav are sharing the planning. This is a sample invitation reminder.</p></div><span className="overview-status">Sample reminder</span></section> : <PartnerReminder workspace={workspace}>{null}</PartnerReminder>;
  return <DashboardOverviewView data={previewData ?? (data?.weddingId === workspace.id ? data : null)} loading={loading && !previewData} onRetry={previewData ? undefined : () => { setLoading(true); setRevision(value => value + 1); }} reminder={reminder} samples={samples}>{children}</DashboardOverviewView>;
}
