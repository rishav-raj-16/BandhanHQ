"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/landing/icon";
import { emptyEvent, eventDateLabel, eventInput, eventStatuses, eventStatusLabel, eventTimeLabel, type EventInput, type EventList, type WeddingEvent } from "@/shared/events";
import type { Workspace } from "@/shared/wedding";

type Draft = { input: EventInput; id?: string; version?: number; operationId: string; expectedPrimaryEventId: string | null };
export function EventsContent({ workspace }: { workspace: Workspace }) {
  const [list, setList] = useState<EventList | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [selected, setSelected] = useState<WeddingEvent | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(""); const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true);
  const [fields, setFields] = useState<Record<string, string>>({});
  const lock = useRef(false); const revision = useRef(0); const alive = useRef(true);
  const panel = useRef<HTMLDivElement>(null);
  const load = useCallback(async (cursor?: string) => {
    const request = ++revision.current;
    await Promise.resolve();
    if (!alive.current || request !== revision.current) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/v1/events${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, { cache: "no-store" });
      const body = await response.json();
      if (!alive.current || request !== revision.current) return;
      if (response.status === 401) { window.location.replace("/signin"); return; }
      if (response.status === 403) { setList(null); setDraft(null); setSelected(null); window.location.replace("/auth-check"); return; }
      if (!response.ok) throw new Error(body.error?.message ?? "Unable to load events.");
      setList(previous => ({ ...body.data, items: cursor && previous ? [...previous.items, ...body.data.items] : body.data.items }));
      setError("");
    } catch (cause) { if (alive.current && request === revision.current) setError(cause instanceof Error ? cause.message : "Unable to load events. Please retry."); }
    finally { if (alive.current && request === revision.current) setLoading(false); }
  }, []);
  useEffect(() => {
    alive.current = true;
    let cancelled = false;
    // Schedule the initial network subscription after mount; discard Strict Mode cleanup work.
    queueMicrotask(() => { if (!cancelled) void load(); });
    const refresh = () => { if (!lock.current) void load(); };
    window.addEventListener("focus", refresh);
    return () => { cancelled = true; alive.current = false; window.removeEventListener("focus", refresh); };
  }, [load]);
  // Focus only when opening a panel, never when typing changes the draft object.
  const panelIdentity = draft ? `edit:${draft.operationId}` : selected ? `detail:${selected.id}` : null;
  useEffect(() => { if (panelIdentity) panel.current?.focus(); }, [panelIdentity]);
  const close = () => { if (lock.current) return; setDraft(null); setSelected(null); setDeleting(false); setFields({}); setError(""); };
  function edit(event?: WeddingEvent) {
    if (lock.current) return;
    const input = event ? Object.fromEntries(Object.keys(emptyEvent).map(key => [key, event[key as keyof EventInput]])) as EventInput : { ...emptyEvent };
    // A refreshed list is authoritative for designation, even if the details panel is older.
    if (event) input.isPrimary = list?.primaryEventId === event.id;
    setDraft({ input, id: event?.id, version: event?.version, operationId: crypto.randomUUID(), expectedPrimaryEventId: list?.primaryEventId ?? null });
    setSelected(null); setDeleting(false); setFields({}); setError(""); setMessage("");
  }
  async function submit(action: "CREATE" | "UPDATE" | "DELETE") {
    if (lock.current) return;
    if (action !== "DELETE") {
      const parsed = eventInput.safeParse(draft?.input);
      if (!parsed.success) { setFields(Object.fromEntries(parsed.error.issues.map(issue => [String(issue.path[0]), issue.message]))); setError("Please check the highlighted details."); return; }
    }
    lock.current = true; setBusy(true); setError(""); setFields({});
    try {
      const command = action === "DELETE" ? { action, id: selected!.id, version: selected!.version } : action === "CREATE" ? { action, input: draft!.input, operationId: draft!.operationId, expectedPrimaryEventId: draft!.expectedPrimaryEventId } : { action, input: draft!.input, id: draft!.id, version: draft!.version, expectedPrimaryEventId: draft!.expectedPrimaryEventId };
      const response = await fetch("/api/v1/events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(command) });
      const body = await response.json();
      if (!alive.current) return;
      if (response.status === 401) { window.location.replace("/signin"); return; }
      if (response.status === 403) { window.location.replace("/auth-check"); return; }
      if (!response.ok) throw new Error(body.error?.message ?? "Unable to save this event.");
      setDraft(null); setSelected(null); setDeleting(false);
      setMessage(action === "DELETE" ? "Event deleted. Its history is retained." : action === "CREATE" ? "Your event is ready. No emails were sent." : "Event updated. No emails were sent.");
      await load();
    } catch (cause) { if (alive.current) setError(cause instanceof Error ? cause.message : "The outcome is uncertain. Reload events before submitting again."); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  const change = <K extends keyof EventInput>(key: K, value: EventInput[K]) => setDraft(previous => previous && ({ ...previous, input: { ...previous.input, [key]: value } }));
  const textField = (key: keyof EventInput, label: string, type = "text", required = false, maxLength = 160) => <label className={key === "address" ? "event-field event-full" : "event-field"}>{label}{required && " *"}<input name={key} type={type} required={required} maxLength={maxLength} value={String(draft!.input[key])} onChange={event => change(key, event.target.value as never)} aria-invalid={!!fields[key]} aria-describedby={fields[key] ? `event-${key}-error` : undefined} />{fields[key] && <small className="event-field-error" id={`event-${key}-error`}>{fields[key]}</small>}</label>;
  const livePrimary = selected ? list?.primaryEventId === selected.id : false;
  return <div className="events-page">
    <nav className="event-breadcrumb" aria-label="Breadcrumb"><Link href="/dashboard">Dashboard</Link><span>/</span><span aria-current="page">Events</span></nav>
    <header className="events-heading"><div><p className="dashboard-eyebrow">The moments that make your wedding</p><h1>Every celebration,<br /><em>beautifully together.</em></h1><p>From the first ceremony to the final dance. Give every moment a place.</p></div><button className="event-primary-button" onClick={() => edit()} disabled={busy || !list}>+ Create Event</button></header>
    <div className="events-context"><span><Icon name="calendar" size={18} />{workspace.title}</span><p>Plan together · Admins and Managers can manage events</p></div>
    {message && <p className="event-success" role="status">{message}</p>}
    {error && <div className="event-error" role="alert"><p>{error}</p><button type="button" onClick={() => { close(); void load(); }} disabled={busy}>Reload events</button></div>}
    {draft ? <section className="event-editor" ref={panel} tabIndex={-1} aria-labelledby="event-form-title">
      <div className="event-panel-heading"><div><p className="dashboard-eyebrow">A moment worth planning</p><h2 id="event-form-title">{draft.id ? "Edit Event" : "Create Event"}</h2></div><button type="button" className="event-secondary-button" onClick={close} disabled={busy}>Cancel</button></div>
      <form onSubmit={(event: FormEvent) => { event.preventDefault(); void submit(draft.id ? "UPDATE" : "CREATE"); }}>
        <fieldset disabled={busy}><legend>01 · The celebration</legend><div className="event-form-grid">{textField("name", "Event name", "text", true)}<label className="event-field">Status<select value={draft.input.status} onChange={e => change("status", e.target.value as EventInput["status"])}>{eventStatuses.map(status => <option key={status} value={status}>{eventStatusLabel[status]}</option>)}</select><small>You control this status; it does not change automatically.</small></label></div><div className="event-name-suggestions" aria-label="Event name suggestions">{["Roka", "Mehendi", "Haldi", "Sangeet", "Wedding", "Reception"].map(name => <button type="button" key={name} onClick={() => change("name", name)}>{name}</button>)}</div>
        <label className="event-field">Description<textarea rows={3} maxLength={3000} value={draft.input.description} onChange={e => change("description", e.target.value)} /><small>For invited guests. Add arrival instructions or a little about the celebration.</small></label></fieldset>
        <fieldset disabled={busy}><legend>02 · Date &amp; time</legend><div className="event-form-grid">{textField("startLocal", "Starts", "datetime-local", true)}{textField("endLocal", "Ends (optional)", "datetime-local")}<label className="event-field event-full">Time zone *<input list="event-timezones" required value={draft.input.timeZone} onChange={e => change("timeZone", e.target.value)} aria-invalid={!!fields.timeZone} /><datalist id="event-timezones">{["Asia/Kolkata", "Asia/Dubai", "Europe/London", "America/New_York", "America/Los_Angeles", "Asia/Singapore", "Australia/Sydney", "UTC"].map(zone => <option key={zone} value={zone} />)}</datalist><small>{fields.timeZone ?? "Dates and times use this event’s time zone, wherever you view them. Use an IANA name such as Asia/Kolkata."}</small></label></div><p className="event-note">Past events and overlapping celebrations are welcome. For overnight events, choose the next day as the end date.</p></fieldset>
        <fieldset disabled={busy}><legend>03 · The venue <span>Optional · add details when you’re ready</span></legend><div className="event-form-grid">{textField("venueName", "Venue name")}{textField("address", "Street address", "text", false, 500)}{textField("city", "City")}{textField("state", "State / region")}{textField("postalCode", "Postal code", "text", false, 32)}{textField("country", "Country")}</div><p className="event-note"><Icon name="lock" size={14} />Venue and address are reserved for invited guests.</p></fieldset>
        <fieldset disabled={busy}><legend>04 · Primary Wedding Event</legend>
        <label className="event-check"><input type="checkbox" checked={draft.input.isPrimary} onChange={e => change("isPrimary", e.target.checked)} /><span>Make this the Primary Wedding Event<small>Only one event can be primary. Valid wedding guests who are not invited may see its name, date, time and enabled livestream. Its venue stays private; RSVP is only for invited parties.</small></span></label>{draft.input.isPrimary && draft.expectedPrimaryEventId && draft.expectedPrimaryEventId !== draft.id && <p className="event-note">Saving will replace the current Primary Event designation.</p>}</fieldset>
        <p className="event-note">Manage YouTube links separately in <Link href="/live-streams">Live Streams →</Link></p>
        <footer className="event-form-footer"><p>* Required · You can add the remaining details later.</p><button className="event-primary-button" type="submit" disabled={busy}>{busy ? "Saving…" : draft.id ? "Save Changes" : "Create Event"}</button></footer>
      </form>
    </section> : selected ? <section className="event-detail" ref={panel} tabIndex={-1} aria-labelledby="event-detail-title"><div className="event-panel-heading"><span className={`event-status event-status-${selected.status.toLowerCase()}`}>{eventStatusLabel[selected.status]}</span><button className="event-secondary-button" onClick={close} disabled={busy}>Back to events</button></div>{livePrimary && <p className="event-primary-label">✧ Primary Wedding Event</p>}<h2 id="event-detail-title">{selected.name}</h2><p className="event-detail-date">{eventDateLabel(selected)} · {eventTimeLabel(selected.startAt, selected.timeZone)}</p>{selected.endAt && <p>Until {eventDateLabel({ startAt: selected.endAt, timeZone: selected.timeZone })} · {eventTimeLabel(selected.endAt, selected.timeZone)}</p>}<p className="event-zone">{selected.timeZone}</p><div className="event-detail-block"><h3>The venue</h3><p>{selected.venueName || "Venue to be decided"}</p><p>{[selected.address, selected.city, selected.state, selected.postalCode, selected.country].filter(Boolean).join(", ")}</p></div>{selected.description && <div className="event-detail-block"><h3>About the celebration</h3><p className="event-description">{selected.description}</p></div>}{selected.liveEnabled && <div className="event-detail-block"><h3>{selected.liveTitle || "YouTube Live"}</h3><a href={selected.youtubeUrl} target="_blank" rel="noopener noreferrer">Open livestream ↗</a></div>}<div className="event-detail-block event-future"><Icon name="people" size={20} /><p>Guest assignments and RSVP will connect here when the Guest system is ready.</p></div><div className="event-detail-actions"><Link className="event-secondary-button" href={`/tasks?event=${selected.id}`}>View tasks</Link><button className="event-primary-button" onClick={() => edit(selected)} disabled={busy}>Edit Event</button><button className="event-danger-button" onClick={() => setDeleting(true)} disabled={busy || livePrimary}>Delete Event</button></div>{livePrimary && <p className="event-note">Edit this event to clear its Primary designation, or choose another Primary Event before deleting.</p>}{deleting && <div className="event-delete-confirm" role="group" aria-label="Confirm event deletion"><h3>Delete “{selected.name}”?</h3><p>It will leave your event list. Its history will be retained.</p><button className="event-danger-button" onClick={() => void submit("DELETE")} disabled={busy}>{busy ? "Deleting…" : "Yes, delete this event"}</button><button className="event-secondary-button" onClick={() => setDeleting(false)} disabled={busy}>Keep Event</button></div>}</section> : <>
      <div className="events-list-heading"><h2>Your celebrations</h2><span>In date order · Each event’s local time</span></div>
      {loading && !list && <p role="status">Loading your celebrations…</p>}
      {list && !list.items.length && <section className="events-empty"><span className="events-empty-ornament" aria-hidden="true">✧</span><Icon name="calendar" size={38} /><p className="dashboard-eyebrow">Every wedding begins with a moment</p><h2>Let’s plan your first celebration.</h2><p>A sunlit Haldi, a night of Sangeet, your wedding ceremony.<br />Start with a name and a time. The details can follow.</p><button className="event-primary-button" onClick={() => edit()}>+ Create Your First Event</button></section>}
      <div className="events-grid">{list?.items.map((event, index) => <article className="event-card" key={event.id}><div className="event-card-top"><span className="event-number">{String(index + 1).padStart(2, "0")}<span> / celebration</span></span><span className={`event-status event-status-${event.status.toLowerCase()}`}>{eventStatusLabel[event.status]}</span></div>{event.id === list.primaryEventId && <p className="event-primary-label">✧ Primary Wedding Event</p>}<h3><button onClick={() => { setSelected(event); setError(""); setMessage(""); }}>{event.name}</button></h3><div className="event-card-info"><p><Icon name="calendar" size={17} />{eventDateLabel(event)}</p><p><Icon name="clock" size={17} />{eventTimeLabel(event.startAt, event.timeZone)}</p><p><span aria-hidden="true">◇</span>{event.venueName || "Venue to be decided"}</p></div><footer><span>{event.liveEnabled ? "YouTube Live available" : event.timeZone}</span><button onClick={() => { setSelected(event); setError(""); setMessage(""); }}>View details <span aria-hidden="true">↗</span></button></footer></article>)}</div>
      {list?.nextCursor && <button className="event-secondary-button event-load-more" disabled={loading} onClick={() => void load(list.nextCursor!)}>{loading ? "Loading…" : "Load more events"}</button>}
      <p className="event-bottom-note"><Icon name="lock" size={15} />Your private planning space. Saving an event never sends invitations automatically.</p>
    </>}
  </div>;
}
