"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { emptyTask, taskInput, taskStatusLabels, taskOverdue, type TaskInput, type TaskPage, type TaskView } from "@/shared/tasks";
import { formatWeddingDate, type Workspace } from "@/shared/wedding";
import type { EventList, WeddingEvent } from "@/shared/events";

const initialFilters = { search: "", status: "", priority: "", assignee: "", event: "", mine: "", overdue: "", sort: "due" };
type Draft = { operationId: string; id?: string; version?: number; input: TaskInput; initial: TaskInput };
class TaskRequestError extends Error {}
async function responseData<T>(response: Response): Promise<T> {
  const body = await response.json(); if (!response.ok) { if (response.status === 401 || response.status === 403) window.location.replace(response.status === 401 ? "/signin" : "/auth-check"); throw new TaskRequestError(body.error?.message ?? "Something went wrong. Please try again."); }
  return body.data;
}
export function TasksContent({ workspace, verified = true }: { workspace: Workspace; verified?: boolean }) {
  const [filters, setFilters] = useState(initialFilters); const [applied, setApplied] = useState(initialFilters);
  const [data, setData] = useState<TaskPage | null>(null); const [events, setEvents] = useState<WeddingEvent[]>([]); const [eventCursor, setEventCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null); const [selected, setSelected] = useState<TaskView | null>(null); const [deleting, setDeleting] = useState(false);
  const [highlight, setHighlight] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [discarding, setDiscarding] = useState(false); const pendingLeave = useRef<(() => void) | null>(null); const discardDialog = useRef<HTMLDialogElement>(null);
  const returnPosition = useRef({ top: 0, target: "tasks-add" }); const restore = useRef(false);
  const leaving = useRef(false); const dirtyState = useRef(false);
  const lock = useRef(false); const eventLock = useRef(false); const alive = useRef(true); const revision = useRef(0); const panel = useRef<HTMLElement>(null); const addButton = useRef<HTMLButtonElement>(null);
  const identity = draft ? `edit:${draft.operationId}` : "";
  const dirty = !!draft && JSON.stringify(draft.input) !== JSON.stringify(draft.initial);
  useEffect(() => { dirtyState.current = dirty; }, [dirty]);
  useEffect(() => { const event = new URLSearchParams(window.location.search).get("event"); if (event && /^[a-f0-9]{24}$/.test(event)) queueMicrotask(() => { setFilters(previous => ({ ...previous, event })); setApplied(previous => ({ ...previous, event })); }); }, []);
  useEffect(() => { if (identity) { panel.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: "instant" }); } else if (restore.current) { restore.current = false; document.getElementById(returnPosition.current.target)?.focus({ preventScroll: true }); window.scrollTo({ top: returnPosition.current.top, behavior: "instant" }); } }, [identity]);
  useEffect(() => { const previous = window.history.scrollRestoration; window.history.scrollRestoration = "manual"; return () => { window.history.scrollRestoration = previous; }; }, []);
  useEffect(() => { if (!highlight) return; const timer = setTimeout(() => setHighlight(""), 3500); return () => clearTimeout(timer); }, [highlight]);
  useEffect(() => { if (discarding && verified) discardDialog.current?.showModal(); }, [discarding, verified]);
  useEffect(() => {
    if (!identity) return;
    const unload = (event: BeforeUnloadEvent) => { if (!leaving.current) { event.preventDefault(); event.returnValue = ""; } };
    const navigate = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") as HTMLAnchorElement | null : null;
      const signOut = event.target instanceof Element && event.target.closest(".dashboard-signout");
      if (!signOut && (!link || link.target === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.origin === window.location.origin && link.pathname === window.location.pathname && link.search === window.location.search && link.hash)) return;
      if (leaving.current) return;
      if (dirty) {
        event.preventDefault(); event.stopPropagation();
        pendingLeave.current = () => { leaving.current = true; if (signOut instanceof HTMLElement) signOut.click(); else if (link) window.location.assign(link.href); };
        setDiscarding(true);
      } else { leaving.current = true; window.removeEventListener("beforeunload", unload); }
    };
    if (dirty) window.addEventListener("beforeunload", unload); document.addEventListener("click", navigate, true);
    return () => { window.removeEventListener("beforeunload", unload); document.removeEventListener("click", navigate, true); };
  }, [dirty, identity]);
  useEffect(() => {
    if (!identity) return;
    leaving.current = false;
    // One same-URL history entry makes browser Back return to the checklist first.
    window.history.pushState({ ...window.history.state, bandhanTaskEditor: identity }, "", window.location.href);
    const back = () => {
      if (window.history.state?.bandhanTaskEditor === identity || leaving.current) return;
      if (dirtyState.current) { window.history.forward(); pendingLeave.current = () => { restore.current = true; setDraft(null); setDeleting(false); setError(""); }; setDiscarding(true); return; }
      restore.current = true; setDraft(null); setDeleting(false); setError("");
    };
    window.addEventListener("popstate", back);
    return () => { window.removeEventListener("popstate", back); if (!leaving.current && window.history.state?.bandhanTaskEditor === identity) window.history.back(); };
  }, [identity]);
  const load = useCallback(async (cursor = "", keep = 30) => {
    const current = ++revision.current; setLoading(true); setError("");
    try {
      let page: TaskPage; const items: TaskView[] = []; let next = cursor;
      do { page = await responseData<TaskPage>(await fetch(`/api/v1/tasks?${new URLSearchParams({ ...applied, cursor: next })}`, { cache: "no-store", credentials: "same-origin" })); items.push(...page.items); next = page.nextCursor ?? ""; } while (next && items.length < keep && alive.current && current === revision.current);
      page = { ...page, items };
      if (alive.current && current === revision.current) setData(previous => cursor && previous ? { ...page, items: [...previous.items, ...page.items.filter(row => !previous.items.some(old => old.id === row.id))] } : page);
    } catch (failure) { if (alive.current && current === revision.current) setError(failure instanceof Error ? failure.message : "Unable to load tasks."); }
    finally { if (alive.current && current === revision.current) setLoading(false); }
  }, [applied]);
  const loadEvents = useCallback(async (cursor = "") => {
    if (eventLock.current) return; eventLock.current = true;
    try { const page = await responseData<EventList>(await fetch(`/api/v1/events${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, { cache: "no-store" })); if (alive.current) { setEvents(previous => cursor ? [...previous, ...page.items.filter(row => !previous.some(old => old.id === row.id))] : page.items); setEventCursor(page.nextCursor); } }
    catch (failure) { if (alive.current) setError(failure instanceof Error ? failure.message : "Unable to load events."); } finally { eventLock.current = false; }
  }, []);
  useEffect(() => { const requests = revision; alive.current = true; queueMicrotask(() => { if (alive.current) { void load(); void loadEvents(); } }); return () => { alive.current = false; ++requests.current; }; }, [load, loadEvents]);
  function close(force = false) { if (!force && dirty) { pendingLeave.current = () => close(true); setDiscarding(true); return; } restore.current = !!draft; setDraft(null); setDeleting(false); setError(""); }
  function create() { returnPosition.current = { top: window.scrollY, target: "tasks-add" }; setSelected(null); setDeleting(false); setNotice(""); const input = { ...emptyTask, eventId: applied.event && applied.event !== "none" ? applied.event : null }; setDraft({ operationId: crypto.randomUUID(), input, initial: { ...input } }); }
  function edit(task: TaskView) { returnPosition.current = { top: window.scrollY, target: `task-details-${task.id}` }; const input = { title: task.title, description: task.description, status: task.status, priority: task.priority, dueDate: task.dueDate, assignedToUserId: task.assignedToUserId, eventId: task.eventId }; setDraft({ id: task.id, version: task.version, operationId: crypto.randomUUID(), input, initial: { ...input } }); }
  function toggle(task: TaskView) { setSelected(previous => previous?.id === task.id ? null : task); setDeleting(false); }
  async function mutate(command: unknown, message: string) {
    if (lock.current) return; lock.current = true; setBusy(true); setError(""); setNotice(""); ++revision.current;
    try { const result = await responseData<{ id: string; replayed?: boolean }>(await fetch("/api/v1/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(command) })); if (alive.current) { close(true); setSelected(null); setHighlight(result.id); setNotice(result.replayed ? "This task was already saved. Review its details before making further changes." : message); await load("", data?.items.length ?? 30); } }
    catch (failure) { if (alive.current) setError(failure instanceof TaskRequestError ? failure.message : "We couldn’t confirm the change. Refresh before trying again."); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  function save(event: FormEvent) {
    event.preventDefault(); if (!draft) return; const parsed = taskInput.safeParse(draft.input); if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    void mutate(draft.id ? { action: "UPDATE", id: draft.id, version: draft.version, input: parsed.data } : { action: "CREATE", operationId: draft.operationId, input: parsed.data }, draft.id ? "Task updated." : "Task added to your plan.");
  }
  function input<K extends keyof TaskInput>(key: K, value: TaskInput[K]) { setDraft(previous => previous ? { ...previous, input: { ...previous.input, [key]: value } } : previous); }
  const stats = data?.stats; const progress = stats?.total ? Math.round(stats.completed / stats.total * 100) : 0;
  const apply = (event: FormEvent) => { event.preventDefault(); setApplied({ ...filters }); setSelected(null); };
  const activeFilters = [applied.search, applied.status, applied.priority, applied.assignee, applied.event, applied.overdue].filter(Boolean).length;
  const sortChanged = applied.sort !== initialFilters.sort;
  function clearFilters() { const cleared = { ...initialFilters, mine: applied.mine }; setFilters(cleared); setApplied(cleared); setSelected(null); }
  if (draft) return <div className="tasks-workspace tasks-focused"><nav aria-label="Breadcrumb"><button type="button" className="text-button" disabled={busy} onClick={() => close()}>← Back to tasks</button></nav><header className="tasks-heading"><div><p className="dashboard-eyebrow">ONE DETAIL AT A TIME</p><h1>{draft.id ? "Edit task" : "Add a task"}</h1><p>{workspace.title}</p></div></header>{error && <p className="tasks-feedback" role="alert">{error}</p>}<section className="tasks-editor dashboard-card" ref={panel} tabIndex={-1} aria-label={draft.id ? "Edit task" : "Add a task"} onKeyDown={event => { if(event.key === "Escape" && !busy) close(); }}><form onSubmit={save}><fieldset disabled={busy}><div className="tasks-fields">
        <label className="tasks-wide">Task title *<input autoComplete="off" required maxLength={160} value={draft.input.title} onChange={event => input("title", event.target.value)} /></label>
        <label className="tasks-wide">Description<textarea maxLength={3000} rows={4} value={draft.input.description} onChange={event => input("description", event.target.value)} /></label>
        <label>Status<select value={draft.input.status} onChange={event => input("status", event.target.value as TaskInput["status"])}>{Object.entries(taskStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Priority<select value={draft.input.priority} onChange={event => input("priority", event.target.value as TaskInput["priority"])}>{["LOW", "MEDIUM", "HIGH"].map(value => <option key={value} value={value}>{value.toLowerCase()}</option>)}</select></label>
        <label>Due date<input type="date" value={draft.input.dueDate} onChange={event => input("dueDate", event.target.value)} /><small>Optional · due by the end of this day in India (IST).</small></label>
        <label>Assign to<select value={draft.input.assignedToUserId ?? ""} onChange={event => input("assignedToUserId", event.target.value || null)}><option value="">Unassigned</option>{data?.members.map(member => <option key={member.id} value={member.id}>{member.name} · {member.role}</option>)}{draft.input.assignedToUserId && !data?.members.some(member => member.id === draft.input.assignedToUserId) && <option value={draft.input.assignedToUserId}>Previous assignee · needs reassignment</option>}</select></label>
        <label>Related event<select value={draft.input.eventId ?? ""} onChange={event => input("eventId", event.target.value || null)}><option value="">Wedding overall</option>{events.map(event => <option key={event.id} value={event.id}>{event.name}</option>)}{draft.input.eventId && !events.some(event => event.id === draft.input.eventId) && <option value={draft.input.eventId}>Previous event · unavailable or not loaded</option>}</select>{eventCursor && <button type="button" className="text-button" onClick={() => void loadEvents(eventCursor)}>Load more events</button>}</label>
      </div></fieldset><div className="tasks-actions"><button className="button button-primary" disabled={busy}>{busy ? "Saving…" : "Save task"}</button><button type="button" className="button team-secondary" disabled={busy} onClick={() => close()}>Cancel</button></div></form></section>{discarding && verified && <dialog className="tasks-discard-dialog" ref={discardDialog} aria-labelledby="task-discard-title" onCancel={event => { event.preventDefault(); setDiscarding(false); pendingLeave.current = null; }}><h2 id="task-discard-title">Leave without saving?</h2><p>Your task has unsaved changes.</p><div className="tasks-actions"><button autoFocus type="button" className="button team-secondary" onClick={() => { setDiscarding(false); pendingLeave.current = null; }}>Keep editing</button><button type="button" className="button button-primary" onClick={() => { const action = pendingLeave.current; pendingLeave.current = null; setDiscarding(false); action?.(); }}>Discard changes</button></div></dialog>}</div>;
  return <div className="tasks-workspace">
    <nav aria-label="Breadcrumb"><Link href="/dashboard">Dashboard</Link><span> / Tasks</span></nav>
    <header className="tasks-heading"><div><p className="dashboard-eyebrow">ONE SHARED PLAN, EVERY LITTLE DETAIL</p><h1>A little closer to<br /><em>your beautiful day.</em></h1><p>Give the details a home, and your people a part in the plan.</p></div><button id="tasks-add" ref={addButton} type="button" className="button button-primary" onClick={create} disabled={busy || !data}>+ Add Task</button></header>
    <p className="tasks-caption">{workspace.title} · Shared by your planning team</p>
    {stats && <section className="tasks-summary" aria-label="Wedding task progress"><div><strong>{stats.total}</strong><span>Total tasks</span></div><div><strong>{stats.completed}</strong><span>Completed</span></div><div><strong>{stats.todo + stats.inProgress}</strong><span>Still to do</span></div><div><strong>{stats.overdue}</strong><span>Overdue</span></div><div className="tasks-progress"><span>{stats.total ? `${progress}% complete` : "Your plan starts here"}</span><progress max={100} value={progress} aria-label="Wedding task completion" /></div></section>}
    <div className="tasks-toolbar"><div className="tasks-tabs"><button type="button" aria-pressed={!filters.mine} onClick={() => { setFilters(previous => ({ ...previous, mine: "" })); setApplied(previous => ({ ...previous, mine: "" })); }}>All Tasks</button><button type="button" aria-pressed={!!filters.mine} onClick={() => { setFilters(previous => ({ ...previous, mine: "1" })); setApplied(previous => ({ ...previous, mine: "1" })); }}>My Tasks</button></div><button type="button" className="button team-secondary tasks-filter-toggle" aria-expanded={filtersOpen} aria-controls="tasks-filter-panel" onClick={() => setFiltersOpen(value => !value)}>Search & filters <span aria-hidden="true">{filtersOpen ? "−" : "+"}</span></button></div>
    {(activeFilters > 0 || sortChanged) && <div className="tasks-active-filters"><span role="status">{activeFilters > 0 ? `${activeFilters} ${activeFilters === 1 ? "filter" : "filters"} applied` : ""}{activeFilters > 0 && sortChanged ? " · " : ""}{sortChanged ? "Custom sort" : ""}</span><button type="button" className="text-button" onClick={clearFilters}>Clear filters</button></div>}
    <form id="tasks-filter-panel" className="tasks-filters" hidden={!filtersOpen} onSubmit={apply}>
      <label className="tasks-search">Search tasks<input value={filters.search} maxLength={160} onChange={event => setFilters({ ...filters, search: event.target.value })} placeholder="Find a detail in your plan…" /></label>
      <label>Status<select value={filters.status} onChange={event => setFilters({ ...filters, status: event.target.value })}><option value="">Any status</option>{Object.entries(taskStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Priority<select value={filters.priority} onChange={event => setFilters({ ...filters, priority: event.target.value })}><option value="">Any priority</option>{["HIGH", "MEDIUM", "LOW"].map(value => <option key={value} value={value}>{value.toLowerCase()}</option>)}</select></label>
      <label>Assignee<select value={filters.assignee} onChange={event => setFilters({ ...filters, assignee: event.target.value })}><option value="">Anyone</option><option value="unassigned">Unassigned</option>{data?.members.map(member => <option key={member.id} value={member.id}>{member.name} · {member.role}</option>)}{data?.items.filter((task, index, rows) => task.assignedToUserId && !task.assigneeActive && rows.findIndex(other => other.assignedToUserId === task.assignedToUserId) === index).map(task => <option key={task.assignedToUserId} value={task.assignedToUserId!}>{task.assigneeName} · Removed</option>)}</select></label>
      <label>Event<select value={filters.event} onChange={event => setFilters({ ...filters, event: event.target.value })}><option value="">All events</option><option value="none">Wedding overall</option>{events.map(event => <option key={event.id} value={event.id}>{event.name}</option>)}{filters.event && filters.event !== "none" && !events.some(event => event.id === filters.event) && <option value={filters.event}>Selected event</option>}</select></label>
      <label>Sort by<select value={filters.sort} onChange={event => setFilters({ ...filters, sort: event.target.value })}><option value="due">Due date · soonest first</option><option value="priority">Priority · high first</option><option value="created">Newest first</option><option value="updated">Recently updated</option></select></label>
      <label>Deadline<select value={filters.overdue} onChange={event => setFilters({ ...filters, overdue: event.target.value })}><option value="">Any deadline</option><option value="1">Overdue only</option></select></label>
      <div className="tasks-actions"><button className="button button-primary" disabled={busy}>Apply filters</button><button type="button" className="button team-secondary" onClick={clearFilters}>Reset filters</button></div>
      {eventCursor && <button type="button" className="text-button" onClick={() => void loadEvents(eventCursor)}>Load more event choices</button>}
    </form>
    {error && <div className="tasks-feedback" role="alert"><p>{error}</p><button type="button" className="text-button" disabled={busy} onClick={() => void load()}>Refresh tasks</button></div>}
    {notice && <p className="tasks-feedback" role="status">{notice}</p>}
    <section aria-label="Planning checklist" className="tasks-list"><div className="tasks-heading"><h2>Your planning checklist</h2><button type="button" className="text-button" disabled={busy || loading} onClick={() => void load()}>Refresh</button></div>
      {loading && <p role="status">Gathering your tasks…</p>}
      {!loading && data && !data.items.length && <div className="dashboard-card tasks-empty"><span aria-hidden="true">✧</span><h3>{data.stats.total ? "No tasks match these filters." : "Big celebrations begin with little steps."}</h3><p>{data.stats.total ? "Try another search or reset your filters." : "Add your first task and bring your shared plan to life."}</p>{!data.stats.total && <button className="button button-primary" onClick={create}>Add your first task</button>}</div>}
      {data?.items.map(task => <article key={task.id} className={`dashboard-card task-row${highlight === task.id ? " task-highlight" : ""}${task.status === "COMPLETED" ? " task-complete" : ""}`}><button className="task-check" type="button" disabled={busy || loading} aria-label={`${task.status === "COMPLETED" ? "Reopen" : "Complete"} ${task.title}`} aria-pressed={task.status === "COMPLETED"} onClick={() => void mutate({ action: "STATUS", id: task.id, version: task.version, status: task.status === "COMPLETED" ? "TODO" : "COMPLETED" }, task.status === "COMPLETED" ? "Task reopened." : "One more detail, beautifully done.")}>{task.status === "COMPLETED" ? "✓" : "○"}</button><div className="task-row-body"><h3><button type="button" onClick={() => toggle(task)} aria-expanded={selected?.id === task.id} aria-controls={selected?.id === task.id ? `task-expanded-${task.id}` : undefined}>{task.title}</button></h3><div className="task-tags"><span>{taskStatusLabels[task.status]}</span><span>{task.priority.toLowerCase()} priority</span>{taskOverdue(task, data.today) && <strong className="task-overdue">Overdue</strong>}</div><p>{task.dueDate ? `Due ${formatWeddingDate(task.dueDate)}` : "No deadline"} · {task.assigneeName ?? "Unassigned"}{task.assignedToUserId && !task.assigneeActive ? " · Needs reassignment" : ""}</p><p>{task.eventId ? `${task.eventName ?? "Event unavailable"}${task.eventAvailable ? "" : " · Deleted event"}` : "Wedding overall"}</p></div><button type="button" className="text-button" id={`task-details-${task.id}`} onClick={() => toggle(task)} aria-expanded={selected?.id === task.id} aria-controls={selected?.id === task.id ? `task-expanded-${task.id}` : undefined}>{selected?.id === task.id ? "Hide details ↑" : "Details →"}</button>{selected?.id === task.id && <div className="task-expanded" id={`task-expanded-${task.id}`}><p className="tasks-description">{task.description || "No extra details yet."}</p><p className="tasks-caption">Created {new Date(task.createdAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}{task.completedAt ? ` · Completed ${new Date(task.completedAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}` : ""}</p>{deleting ? <div className="tasks-feedback" role="group" aria-label="Confirm task deletion"><p>Delete “{task.title}”? It will leave your checklist. Its history will be retained.</p><div className="tasks-actions"><button className="button button-primary" disabled={busy} onClick={() => void mutate({ action: "DELETE", id: task.id, version: task.version }, "Task deleted.")}>Confirm delete</button><button className="button team-secondary" disabled={busy} onClick={() => setDeleting(false)}>Keep task</button></div></div> : <div className="tasks-actions"><button className="button button-primary" disabled={busy} onClick={() => edit(task)}>Edit task</button><button className="button team-secondary" disabled={busy} onClick={() => setDeleting(true)}>Delete task</button></div>}</div>}</article>)}
      {data?.nextCursor && <button type="button" className="button team-secondary" disabled={busy || loading} onClick={() => void load(data.nextCursor!)}>Load more tasks</button>}
    </section><p className="tasks-caption">Deadlines follow India Standard Time. Your checklist sends no emails or reminders.</p>
  </div>;
}
