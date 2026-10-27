import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/landing/icon";
import { eventTimeLabel, eventStatusLabel } from "@/shared/events";
import { formatWeddingDate } from "@/shared/wedding";
import { taskOverdue, taskStatusLabels } from "@/shared/tasks";
import type { DashboardOverviewData, DashboardSamples } from "@/shared/dashboard";

function PanelHeading({ id, title, subtitle, icon, href, preview }: { id: string; title: string; subtitle: string; icon: IconName; href?: string; preview?: boolean }) {
  return <header className="overview-panel-heading"><div className="overview-panel-title"><span className="overview-icon"><Icon name={icon} size={20} /></span><div><h2 id={id}>{title}</h2><p>{subtitle}</p></div></div>{href && !preview ? <Link href={href} className="overview-module-link">View all <span aria-hidden="true">↗</span></Link> : <span className="overview-status">{preview ? "Sample" : "Coming soon"}</span>}</header>;
}
function Metric({ title, value, detail, icon, href, tone = "" }: { title: string; value: string | number; detail: string; icon: IconName; href?: string; tone?: string }) {
  const content = <><div className="overview-metric-top"><span>{title}</span><span className={`overview-metric-icon ${tone}`}><Icon name={icon} size={18} /></span></div><strong>{value}</strong><p>{detail}{href && <span aria-hidden="true"> ↗</span>}</p></>;
  return href ? <Link href={href} className="overview-metric">{content}</Link> : <div className="overview-metric">{content}</div>;
}
function Unavailable({ title, children }: { title: string; children: ReactNode }) { return <div className="overview-future-body"><span className="overview-future-mark" aria-hidden="true">✧</span><div><h3>{title}</h3><p>{children}</p></div></div>; }
const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value / 100);
export function DashboardOverviewView({ data, loading, onRetry, reminder, children, samples }: { data: DashboardOverviewData | null; loading?: boolean; onRetry?: () => void; reminder?: ReactNode; children?: ReactNode; samples?: DashboardSamples }) {
  const events = data?.events, tasks = data?.tasks; const preview = !!samples;
  const progress = tasks?.stats.total ? Math.round(tasks.stats.completed / tasks.stats.total * 100) : 0;
  const failed = !!data && (!events || !tasks);
  return <div className="dashboard-overview" aria-busy={loading}>
    <div className="overview-section-label"><span>YOUR WEDDING AT A GLANCE</span><span>{preview ? "Populated design preview" : "A little clarity for your day"}</span></div>
    <section className="overview-metrics" aria-label="Wedding overview">
      <Metric title="Wedding events" value={events?.total ?? "—"} detail={events ? `${events.upcoming} upcoming · ${events.ongoing} ongoing` : loading ? "Loading celebrations…" : "Temporarily unavailable"} icon="calendar" href={preview ? undefined : "/events"} />
      <Metric title="Guests invited" value={samples?.invited ?? "—"} detail={preview ? "Across both families · Sample" : "Guest list · Coming soon"} icon="people" tone="gold" />
      <Metric title="Confirmed RSVPs" value={samples?.confirmed ?? "—"} detail={preview ? "Responses received · Sample" : "RSVP tracking · Coming soon"} icon="check" tone="green" />
      <Metric title="Open tasks" value={tasks ? tasks.stats.todo + tasks.stats.inProgress : "—"} detail={tasks ? `${tasks.stats.overdue} overdue · ${tasks.stats.completed} completed` : loading ? "Loading your checklist…" : "Temporarily unavailable"} icon="tasks" href={preview ? undefined : "/tasks"} />
    </section>
    {reminder}
    {(failed || !data && !loading) && <div className="overview-load-error" role="status"><span>Some wedding updates couldn’t be loaded. Your saved information is unchanged.</span>{onRetry && <button className="text-button" type="button" onClick={onRetry}>Try again</button>}</div>}
    <div className="overview-columns"><div className="overview-main">
      <section className="dashboard-card overview-panel overview-events" aria-labelledby="overview-events-title"><PanelHeading id="overview-events-title" title={events?.recent ? "Recent celebrations" : "Your celebrations"} subtitle={events ? `${events.total} ${events.total === 1 ? "event" : "events"} in your wedding story` : "Every function, brought together"} icon="calendar" href="/events" preview={preview} />
        {!events ? <div className="overview-state" role="status">{loading ? "Gathering your celebrations…" : "Events are temporarily unavailable."}</div> : !events.total ? <div className="overview-empty"><Icon name="calendar" size={30} /><h3>Make space for your first celebration.</h3><p>Your ceremonies, dates and venues will come together here.</p><Link href="/events">Plan an event ↗</Link></div> : <div className="overview-event-list">{events.items.map(event => {
          const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: event.timeZone }).formatToParts(new Date(event.startAt));
          return <article className={`overview-event${event.isPrimary ? " overview-event-primary" : ""}`} key={event.id}><div className="overview-date-tile"><span>{date.find(part => part.type === "month")?.value}</span><strong>{date.find(part => part.type === "day")?.value}</strong></div><div className="overview-event-copy"><h3>{event.name}</h3><p><Icon name="clock" size={13} />{eventTimeLabel(event.startAt, event.timeZone)}<span>· {date.find(part => part.type === "year")?.value} · {event.timeZone}</span></p><p className="overview-venue"><Icon name="calendar" size={13} />{event.venueName || "Venue to be decided"}</p>{event.isPrimary && <span className="overview-primary-label">✧ Primary Wedding Event</span>}</div><span className={`overview-badge status-${event.status.toLowerCase()}`}>{eventStatusLabel[event.status]}</span></article>;
        })}</div>}
        {events && events.total > 3 && <div className="overview-panel-footer">{preview ? <span>Showing 3 of {events.total} sample events</span> : <Link href="/events">Explore all {events.total} events →</Link>}</div>}
      </section>
      <section className="dashboard-card overview-panel overview-tasks" aria-labelledby="overview-tasks-title"><PanelHeading id="overview-tasks-title" title="Tasks & Planning" subtitle="Small steps. A beautiful celebration." icon="tasks" href="/tasks" preview={preview} />
        {!tasks ? <div className="overview-state" role="status">{loading ? "Gathering your checklist…" : "Tasks are temporarily unavailable."}</div> : <>
          <div className="overview-task-progress"><div><span><strong>{tasks.stats.completed}</strong> of {tasks.stats.total} complete</span><strong>{progress}%</strong></div><progress max={100} value={progress} aria-label="Wedding task completion" /><div className="overview-progress-caption"><span>{tasks.stats.todo + tasks.stats.inProgress} open tasks</span><span className={tasks.stats.overdue ? "overview-overdue" : ""}>{tasks.stats.overdue} overdue</span></div></div>
          {!tasks.stats.total ? <div className="overview-empty overview-empty-small"><h3>Great plans start with one little detail.</h3><p>Add your first task and share the planning.</p><Link href="/tasks">Create a task ↗</Link></div> : !tasks.items.length ? <div className="overview-complete"><Icon name="check" size={22} /><div><h3>Every detail, beautifully done.</h3><p>Your checklist is complete. Enjoy this moment together.</p></div></div> : <ul className="overview-task-list">{tasks.items.map(task => <li key={task.id}><span className="overview-task-check" aria-hidden="true"><Icon name="tasks" size={18} /></span><div className="overview-task-copy"><h3>{task.title}</h3><p>{task.assigneeName ?? "Unassigned"}{task.assignedToUserId && !task.assigneeActive ? " · Needs reassignment" : ""}<span> · {task.dueDate ? `Due ${formatWeddingDate(task.dueDate)}` : "No deadline"}</span></p></div><div className="overview-task-badges"><span className={`overview-badge priority-${task.priority.toLowerCase()}`}>{task.priority.toLowerCase()} priority</span><span className={`overview-badge ${taskOverdue(task, tasks.today) ? "is-overdue" : ""}`}>{taskOverdue(task, tasks.today) ? "Overdue" : taskStatusLabels[task.status]}</span></div></li>)}</ul>}
          {!!tasks.items.length && <div className="overview-panel-footer">{preview ? <span>A sample of your shared planning checklist</span> : <Link href="/tasks">Continue with your checklist →</Link>}</div>}
        </>}
      </section>
      <section className="dashboard-card overview-panel overview-finance" aria-labelledby="overview-finance-title"><PanelHeading id="overview-finance-title" title="Financial overview" subtitle="Commitments and recorded payments" icon="wallet" preview={preview} />
        <div className="overview-finance-grid">{[["Recorded payments", samples?.finance.paid], ["Still payable", samples?.finance.payable], ["Total commitments", samples?.finance.committed]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{typeof value === "number" ? money(value) : "—"}</strong><small>{preview ? "Illustrative amount" : "Not available yet"}</small></div>)}</div>
        {!preview && <p className="overview-future-note">Vendor commitments and expenses will connect here when financial tracking is ready.</p>}<p className="overview-finance-note"><Icon name="lock" size={14} />BandhanHQ records payments. It does not transfer money.</p>
      </section>
    </div><div className="overview-support">
      {children}
      <section className="dashboard-card overview-panel overview-rsvp" aria-labelledby="overview-rsvp-title"><PanelHeading id="overview-rsvp-title" title="Guest RSVP" subtitle="A warm welcome for your people" icon="people" preview={preview} />
        {samples ? <div className="overview-rsvp-body"><p>{samples.invited} guests invited · Sample</p><div className="overview-rsvp-bar" role="img" aria-label={`${samples.confirmed} confirmed, ${samples.declined} declined, ${samples.pending} pending`}><span style={{ width: `${samples.confirmed / samples.invited * 100}%` }} /><span style={{ width: `${samples.declined / samples.invited * 100}%` }} /><span style={{ width: `${samples.pending / samples.invited * 100}%` }} /></div><div className="overview-rsvp-counts"><div><strong>{samples.confirmed}</strong><span>Confirmed</span></div><div><strong>{samples.declined}</strong><span>Declined</span></div><div><strong>{samples.pending}</strong><span>Pending</span></div></div><p className="overview-sample-note">Sample responses for layout review only.</p></div> : <Unavailable title="Your guest story starts here.">Invitation and event RSVP summaries will appear once Guest management is available.</Unavailable>}
      </section>
      <section className="dashboard-card overview-panel overview-vendors" aria-labelledby="overview-vendors-title"><PanelHeading id="overview-vendors-title" title="Vendors" subtitle="The people behind the celebration" icon="shop" preview={preview} />
        {samples ? <ul className="overview-vendor-list">{samples.vendors.map(vendor => <li key={vendor.name}><div><h3>{vendor.name}</h3><p>{vendor.service}</p></div><div><strong>{money(vendor.agreed)}</strong><span>Paid {money(vendor.paid)}</span></div></li>)}</ul> : <Unavailable title="Good people. Thoughtful plans.">Your vendors and their commitments will have a place here.</Unavailable>}
      </section>
      <section className="overview-guest-note"><span className="overview-icon"><Icon name="photo" size={21} /></span><h2>A celebration worth sharing.</h2><p>A personal invitation, every memory, and a little place for every guest. Your Guest Portal is coming soon.</p><span>Guest experience · {preview ? "Sample layout" : "Coming soon"}</span></section>
      <section className="dashboard-card overview-panel overview-activity" aria-labelledby="overview-activity-title"><PanelHeading id="overview-activity-title" title="Recent activity" subtitle="Recent wedding activity" icon="clock" preview={preview} />
        {samples ? <ul className="overview-activity-list">{samples.activity.map((item, index) => <li key={`${item.name}-${index}`}><span>{item.initials}</span><div><p><strong>{item.name}</strong> {item.description}</p><small>{item.when} · Sample</small></div></li>)}</ul> : <Unavailable title="Every little step, remembered.">An activity feed will bring your team’s updates together here.</Unavailable>}
      </section>
    </div></div>
  </div>;
}
