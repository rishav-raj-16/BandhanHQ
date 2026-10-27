"use client";

import { Component, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject, type KeyboardEvent } from "react";
import { acknowledgeCelebration } from "@/app/dashboard/actions";
import { CelebrationCard } from "@/components/celebration/celebration-card";
import { DashboardScreen } from "./dashboard-screen";
import { ArtworkFlight, artworkBox, type ArtworkFlightPlan } from "./artwork-flight";
import type { DashboardOverviewData, DashboardSamples } from "@/shared/dashboard";
import type { Workspace } from "@/shared/wedding";
import "./dashboard-experience.css";

const subscribeReady = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function keepCelebrationFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== "Tab") return;
  const modal = event.currentTarget;
  const controls = [...modal.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input:not(:disabled), [tabindex='0']")].filter(element => !element.closest("[inert]") && element.getClientRects().length > 0);
  const first = controls[0], last = controls[controls.length - 1];
  const active = document.activeElement;
  if (!first) { event.preventDefault(); modal.focus({ preventScroll: true }); return; }
  if (active === modal || !modal.contains(active) || (event.shiftKey ? active === first : active === last)) {
    event.preventDefault(); (event.shiftKey ? last : first).focus({ preventScroll: true });
  }
}

class ArtworkBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <p role="status">Your wedding workspace is ready. Select the button below to continue.</p> : this.props.children; }
}

function CreationCelebration({ workspace, replay, flight, fullArtwork, keepsakeArtwork, onContinue, onFlightComplete }: {
  workspace: Workspace; replay: boolean; flight: ArtworkFlightPlan | null;
  fullArtwork: RefObject<HTMLDivElement | null>; keepsakeArtwork: RefObject<HTMLDivElement | null>;
  onContinue: () => void; onFlightComplete: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (element && !element.open) element.showModal();
    element?.focus({ preventScroll: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { element?.close(); document.body.style.overflow = overflow; previous?.focus({ preventScroll: true }); };
  }, []);
  const opening = flight?.direction === "open";
  return <dialog ref={dialog} tabIndex={-1} className={`dashboard-celebration-dialog${flight ? ` dashboard-celebration-${flight.direction}` : ""}`} aria-label={replay ? "Replay your beautiful beginning" : "Your beautiful beginning"} onKeyDown={keepCelebrationFocus} onCancel={event => { event.preventDefault(); onContinue(); }}>
    {replay && <div className="dashboard-celebration-replay"><span>Your beautiful beginning</span><button type="button" onClick={onContinue} disabled={flight?.direction === "close"}>Close <span aria-hidden="true">×</span></button></div>}
    <div className="dashboard-celebration-stage" inert={!!flight} aria-hidden={!!flight}><ArtworkBoundary><CelebrationCard key={opening ? "arriving" : "playing"} coupleNames={[workspace.brideName, workspace.groomName]} weddingDate={workspace.weddingDate} onStartPlanning={onContinue} showStartPlanning={false} animateArtwork={!opening} artworkRef={fullArtwork} /></ArtworkBoundary></div>
    <div className="dashboard-celebration-controls"><button type="button" className="celebration-start" onClick={onContinue} disabled={flight?.direction === "close"}>{replay ? "Back to Dashboard" : "Start Planning"} <span aria-hidden="true">→</span></button></div>
    {flight && <ArtworkFlight plan={flight} destination={flight.direction === "open" ? fullArtwork : keepsakeArtwork} onComplete={onFlightComplete} />}
  </dialog>;
}

export function DashboardExperience({ userId, workspace, ...props }: { userId: string; workspace: Workspace; name: string; busy: boolean; onSignOut: () => void; previewData?: DashboardOverviewData; samples?: DashboardSamples; previewControls?: ReactNode }) {
  const ready = useSyncExternalStore(subscribeReady, clientReady, serverReady);
  const [entered, setEntered] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [replay, setReplay] = useState(false);
  const [flight, setFlight] = useState<ArtworkFlightPlan | null>(null);
  const savingRef = useRef(false);
  const moving = useRef(false);
  const returnFocus = useRef<"main" | "keepsake" | null>(null);
  const content = useRef<HTMLDivElement>(null);
  const fullArtwork = useRef<HTMLDivElement>(null);
  const keepsakeArtwork = useRef<HTMLDivElement>(null);
  const replayButton = useRef<HTMLButtonElement>(null);
  const key = `bandhanhq:celebration-pending:${userId}:${workspace.id}`;
  const localPending = useSyncExternalStore(useCallback(listener => {
    window.addEventListener("storage", listener);
    return () => window.removeEventListener("storage", listener);
  }, []), useCallback(() => {
    try { return localStorage.getItem(key) === "pending"; } catch { return false; }
  }, [key]), serverReady);
  const persist = useCallback(async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      const result = await acknowledgeCelebration(workspace.id);
      if (!result.ok) throw new Error("Acknowledgement unavailable");
      setEntered(true); setSaveError(false);
      try { localStorage.removeItem(key); } catch { /* Optional retry hint only. */ }
    } catch { setSaveError(true); }
    finally { savingRef.current = false; setSaving(false); }
  }, [key, workspace.id]);
  useEffect(() => {
    if (!workspace.creationCelebrationPending) {
      try { localStorage.removeItem(key); } catch { /* Optional local retry hint only. */ }
    }
  }, [key, workspace.creationCelebrationPending]);
  const completeFlight = useCallback(() => {
    moving.current = false;
    if (flight?.direction === "close") setReplay(false);
    setFlight(null);
  }, [flight?.direction]);
  function continuePlanning() {
    if (moving.current && flight?.direction === "close") return;
    if (!replay) {
      // Persist independently of motion and never wait for the network to admit entry.
      try { localStorage.setItem(key, "pending"); } catch { /* Current-tab entry still works. */ }
      setEntered(true); setSaving(true); setSaveError(false); void persist();
    }
    returnFocus.current = replay ? "keepsake" : "main";
    moving.current = true;
    setFlight({ direction: "close", from: artworkBox(fullArtwork.current) });
  }
  function openReplay() {
    if (moving.current || props.busy) return;
    moving.current = true;
    setFlight({ direction: "open", from: artworkBox(keepsakeArtwork.current) });
    setReplay(true);
  }
  const open = ready && (replay || !!flight || (!!workspace.creationCelebrationPending && !entered && !localPending));
  useEffect(() => {
    if (ready && !open && returnFocus.current) {
      const target = returnFocus.current === "keepsake" ? replayButton.current : content.current?.querySelector<HTMLElement>("#dashboard-content");
      target?.focus({ preventScroll: true }); returnFocus.current = null;
    }
  }, [ready, open]);
  const visibleDashboard = ready && (!open || !!flight);
  return <>
    {!ready && <p className="dashboard-celebration-check" role="status">Preparing your wedding workspace…</p>}
    <div ref={content} className={flight?.direction === "close" ? "dashboard-celebration-reveal" : undefined} inert={!ready || open} aria-hidden={!ready || open} style={{ visibility: visibleDashboard ? "visible" : "hidden" }}>
      <DashboardScreen workspace={workspace} {...props} onReplay={openReplay} keepsakeArtRef={keepsakeArtwork} replayButtonRef={replayButton} artworkMoving={!!flight} />
      {saving && <p className="dashboard-ack-status" role="status">Saving your welcome preference…</p>}
      {(saveError || (localPending && !entered && !saving)) && <div className="dashboard-ack-status" role="status">Your Dashboard is ready. Your welcome preference has not been saved yet. <button type="button" disabled={saving} onClick={() => { setSaving(true); setSaveError(false); void persist(); }}>Retry saving</button></div>}
    </div>
    {open && <CreationCelebration workspace={workspace} replay={replay} flight={flight} fullArtwork={fullArtwork} keepsakeArtwork={keepsakeArtwork} onContinue={continuePlanning} onFlightComplete={completeFlight} />}
  </>;
}
