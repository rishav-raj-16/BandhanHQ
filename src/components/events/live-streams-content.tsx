"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/landing/icon";
import { eventDateLabel, liveStreamInput, type EventList, type LiveStreamInput, type WeddingEvent } from "@/shared/events";
import type { Workspace } from "@/shared/wedding";

type StreamDraft = { event: WeddingEvent; input: LiveStreamInput };
export function LiveStreamsContent({ workspace }: { workspace: Workspace }) {
  const [list, setList] = useState<EventList | null>(null);
  const [draft, setDraft] = useState<StreamDraft | null>(null);
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true);
  const [error, setError] = useState(""); const [message, setMessage] = useState("");
  const lock = useRef(false), alive = useRef(true), revision = useRef(0);
  const load = useCallback(async (cursor?: string) => {
    const current = ++revision.current;
    await Promise.resolve();
    if (!alive.current) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/v1/events${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, { cache: "no-store" });
      const body = await response.json();
      if (!alive.current || current !== revision.current) return;
      if (response.status === 401 || response.status === 403) { setList(null); setDraft(null); window.location.replace(response.status === 401 ? "/signin" : "/auth-check"); return; }
      if (!response.ok) throw new Error(body.error?.message ?? "Unable to load streams.");
      setList(previous => ({ ...body.data, items: cursor && previous ? [...previous.items, ...body.data.items] : body.data.items })); setError("");
    } catch (cause) { if (alive.current && current === revision.current) setError(cause instanceof Error ? cause.message : "Unable to load streams."); }
    finally { if (alive.current && current === revision.current) setLoading(false); }
  }, []);
  useEffect(() => {
    alive.current = true; let cancelled = false;
    queueMicrotask(() => { if (!cancelled) void load(); });
    const refresh = () => { if (!lock.current) void load(); };
    window.addEventListener("focus", refresh);
    return () => { cancelled = true; alive.current = false; window.removeEventListener("focus", refresh); };
  }, [load]);
  function choose(id: string) {
    if (lock.current) return;
    const event = list?.items.find(item => item.id === id);
    setDraft(event ? { event, input: { liveEnabled: event.liveEnabled, youtubeUrl: event.youtubeUrl, liveTitle: event.liveTitle } } : null);
    setError(""); setMessage("");
  }
  async function save() {
    if (!draft || lock.current) return;
    const parsed = liveStreamInput.safeParse(draft.input);
    if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    lock.current = true; setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/v1/events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "STREAM", id: draft.event.id, version: draft.event.version, input: parsed.data }) });
      const body = await response.json();
      if (!alive.current) return;
      if (response.status === 401 || response.status === 403) { window.location.replace(response.status === 401 ? "/signin" : "/auth-check"); return; }
      if (!response.ok) throw new Error(body.error?.message ?? "Unable to save this stream.");
      setDraft(null); setMessage(parsed.data.liveEnabled ? "Livestream link saved. This does not start a YouTube broadcast or send emails." : "Livestream disabled and its saved link removed.");
      await load();
    } catch (cause) { if (alive.current) setError(cause instanceof Error ? cause.message : "The save outcome is uncertain. Reload before submitting again."); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  const change = <K extends keyof LiveStreamInput>(key: K, value: LiveStreamInput[K]) => setDraft(previous => previous && ({ ...previous, input: { ...previous.input, [key]: value } }));
  const enabled = list?.items.filter(item => item.liveEnabled) ?? [];
  return <div className="events-page streams-page">
    <nav className="event-breadcrumb" aria-label="Breadcrumb"><Link href="/dashboard">Dashboard</Link><span>/</span><span aria-current="page">Live Streams</span></nav>
    <header className="events-heading"><div><p className="dashboard-eyebrow">Together, from wherever they are</p><h1>One place to manage<br /><em>your live moments.</em></h1><p>Connect the celebrations you want to share. Keep every YouTube link together here.</p></div><span className="streams-heading-icon" aria-hidden="true"><Icon name="video" size={36} /></span></header>
    <div className="events-context"><span><Icon name="video" size={18} />{workspace.title}</span><p>Optional livestreams · Admins and Managers</p></div>
    {message && <p role="status" className="event-success">{message}</p>}
    {error && <div role="alert" className="event-error"><p>{error}</p><button disabled={busy} onClick={() => { setDraft(null); void load(); }}>Reload streams</button></div>}
    {loading && !list && <p role="status" className="event-note">Loading your celebrations…</p>}
    {list && !list.items.length ? <section className="events-empty"><Icon name="video" size={38} /><h2>A celebration to share.</h2><p>Create an event first, then add a livestream here for the moments you want to share.</p><Link href="/events" className="event-primary-button">Go to Events →</Link></section> : list && <div className="streams-layout">
      <section className="event-editor streams-editor" aria-labelledby="stream-setup-heading"><p className="dashboard-eyebrow">Your broadcast, thoughtfully connected</p><h2 id="stream-setup-heading">Set up a livestream</h2><p className="streams-intro">Choose a celebration, then add its YouTube link. You can reuse the same link for another event.</p>
        <form onSubmit={event => { event.preventDefault(); void save(); }}><fieldset disabled={busy}><legend className="streams-sr-only">Livestream settings</legend><label className="event-field">Event<select value={draft?.event.id ?? ""} onChange={event => choose(event.target.value)} required><option value="">Choose an event</option>{list.items.map(event => <option key={event.id} value={event.id}>{event.name} · {eventDateLabel(event)}</option>)}</select></label>
          {list.nextCursor && <button className="event-secondary-button streams-load" type="button" disabled={loading} onClick={() => void load(list.nextCursor!)}>{loading ? "Loading…" : "Load more events"}</button>}
          {draft && <><p className="event-note">{eventDateLabel(draft.event)} · {draft.event.timeZone}</p><label className="event-check streams-toggle"><input type="checkbox" checked={draft.input.liveEnabled} onChange={event => change("liveEnabled", event.target.checked)} /><span>Enable a livestream for this event<small>Only events you choose need a livestream.</small></span></label>
            {draft.input.liveEnabled && <div className="streams-inputs"><label className="event-field">YouTube Live URL *<input type="url" required maxLength={500} value={draft.input.youtubeUrl} onChange={event => change("youtubeUrl", event.target.value)} placeholder="https://www.youtube.com/watch?v=…" /><small>Use a YouTube watch, live or youtu.be video link.</small></label><label className="event-field">Livestream title (optional)<input maxLength={160} value={draft.input.liveTitle} onChange={event => change("liveTitle", event.target.value)} /></label></div>}
            <div className="event-form-footer"><button type="submit" className="event-primary-button" disabled={busy}>{busy ? "Saving…" : "Save Livestream"}</button><button type="button" className="event-secondary-button" disabled={busy} onClick={() => choose("")}>Cancel</button></div></>}
        </fieldset></form>
      </section>
      <aside className="streams-help"><span className="event-primary-label">✧ A little closer, even from afar</span><h2>A link for the moments that matter.</h2><p>Manage links here and broadcast through YouTube. Saving a link does not start or schedule a broadcast.</p><div><Icon name="lock" size={19} /><p>Guest access follows the associated event. Invited guests may view its stream; an enabled Primary Event stream may also appear to other valid wedding guests. Private venue details stay hidden.</p></div><p>Reusing a YouTube link does not make the external video private. YouTube controls access to the video itself.</p><p className="event-note">The guest portal’s Watch Live entry point will be connected when the Guest system is ready.</p></aside>
    </div>}
    {list && list.items.length > 0 && <section className="streams-configured" aria-labelledby="stream-list-heading"><div className="events-list-heading"><h2 id="stream-list-heading">Your configured streams</h2><span>For the loaded events</span></div>{enabled.length ? <div className="events-grid">{enabled.map(event => <article className="event-card stream-card" key={event.id}><span className="event-status">Link configured</span><h3>{event.name}</h3><p>{event.liveTitle || "YouTube Live"}</p><p className="event-zone">{eventDateLabel(event)} · {event.timeZone}</p><footer><a href={event.youtubeUrl} target="_blank" rel="noopener noreferrer">Open YouTube ↗</a><button disabled={busy} onClick={() => choose(event.id)}>Manage stream</button></footer></article>)}</div> : <p className="streams-empty-note">No livestream links configured for these events yet. Choose an event above to get started.</p>}{list.nextCursor && <p className="event-note">More events are available. Use “Load more events” above to see their streams.</p>}</section>}
  </div>;
}
