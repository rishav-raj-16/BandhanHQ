"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { TaskPage } from "@/shared/tasks";
import { formatWeddingDate } from "@/shared/wedding";
export function TaskSummary() {
  const [data, setData] = useState<TaskPage | null>(null); const [error, setError] = useState(false); const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let revision = 0;
    async function load() { const request = ++revision; try { const response = await fetch("/api/v1/tasks?sort=due&incomplete=1", { cache: "no-store", signal: controller.signal }); if (!response.ok) throw Error(); const body = await response.json(); if (!controller.signal.aborted && request === revision) { setData(body.data); setError(false); } } catch { if (!controller.signal.aborted && request === revision) { setData(null); setError(true); } } }
    void load(); window.addEventListener("focus", load); return () => { controller.abort(); window.removeEventListener("focus", load); };
  }, [revision]);
  return <section className="dashboard-card dashboard-section" aria-labelledby="tasks-heading"><header className="dashboard-card-heading"><div><h2 id="tasks-heading">Tasks & Planning</h2><p>The little details, coming together</p></div><Link href="/tasks">Open Tasks →</Link></header>{error ? <p role="status">Tasks couldn’t be loaded. <button className="text-button" onClick={() => setRevision(value => value + 1)}>Try again</button></p> : !data ? <p role="status">Loading your plan…</p> : <><p>{data.stats.completed} of {data.stats.total} complete · {data.stats.todo + data.stats.inProgress} remaining · {data.stats.overdue} overdue</p><progress max={100} value={data.stats.total ? Math.round(data.stats.completed / data.stats.total * 100) : 0} aria-label="Wedding task completion" />{!data.stats.total ? <div className="dashboard-empty"><h3>Your shared plan starts here.</h3><p>Add a task and give every detail a place.</p><Link href="/tasks">Create your first task →</Link></div> : <ul>{data.items.slice(0, 3).map(task => <li key={task.id}><Link href="/tasks">{task.title}</Link> · {task.dueDate ? formatWeddingDate(task.dueDate) : "No deadline"} · {task.status === "COMPLETED" ? "Completed" : `${task.priority.toLowerCase()} priority`}</li>)}</ul>}</>}</section>;
}
