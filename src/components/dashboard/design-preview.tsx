"use client";
import { useState } from "react";
import { DashboardExperience } from "./dashboard-experience";
import { emptyEvent } from "@/shared/events";
import { emptyTask } from "@/shared/tasks";
import type { DashboardOverviewData, DashboardSamples } from "@/shared/dashboard";
import type { Workspace } from "@/shared/wedding";
const workspace: Workspace = { id: "design-preview", title: "Palak & Rishav’s Wedding", brideName: "Palak", groomName: "Rishav", weddingDate: "2027-02-14", city: "Udaipur, Rajasthan", country: "India", role: "ADMIN", adminSlot: "BRIDE", creationCelebrationPending: false };
const dates = ["2027-02-12T10:30:00.000Z", "2027-02-13T14:00:00.000Z", "2027-02-14T04:30:00.000Z"];
const previewData: DashboardOverviewData = { weddingId: workspace.id, events: { total: 7, upcoming: 5, ongoing: 1, completed: 1, recent: false, items: ["Mehendi Ceremony", "Sangeet Night", "Wedding Ceremony"].map((name, index) => ({ ...emptyEvent, id: `sample-event-${index}`, name, startAt: dates[index], endAt: null, timeZone: "Asia/Kolkata", startLocal: "2027-02-12T16:00", version: 1, venueName: ["The Lake Palace Garden", "Grand Ballroom, The Palace", "The Royal Courtyard"][index], isPrimary: index === 2, status: index === 0 ? "ONGOING" : "UPCOMING" })) }, tasks: { today: "2027-02-10", stats: { total: 43, completed: 9, todo: 26, inProgress: 8, overdue: 3 }, items: ["Confirm the final floral arrangements", "Review the photographer’s shot list, family portraits and final ceremony timeline", "Finalize the Sangeet playlist", "Choose the wedding invitation wording"].map((title, index) => ({ ...emptyTask, id: `sample-task-${index}`, title, status: index === 0 ? "IN_PROGRESS" : "TODO", priority: index < 2 ? "HIGH" : "MEDIUM", dueDate: ["2027-02-09", "2027-02-11", "2027-02-12", ""][index], assignedToUserId: `sample-member-${index}`, assigneeName: ["Priya", "Palak", "Rishav", "Uncle Rajesh"][index], assigneeActive: true, eventName: null, eventAvailable: false, version: 1, createdAt: "2027-01-01T10:00:00Z", updatedAt: "2027-01-01T10:00:00Z", createdByUserId: "sample-member", completedAt: null, completedByUserId: null })) } };
const samples: DashboardSamples = { invited: 480, confirmed: 392, declined: 34, pending: 54,
  finance: { paid: 428000000, payable: 172000000, committed: 600000000 },
  vendors: [{ name: "The Palace Hotel", service: "Venue & hospitality", agreed: 280000000, paid: 200000000 }, { name: "ShutterStories", service: "Photography & film", agreed: 75000000, paid: 40000000 }, { name: "Royal Decorators", service: "Floral styling", agreed: 110000000, paid: 65000000 }],
  activity: [{ name: "Priya", initials: "P", description: "completed the catering checklist.", when: "A little earlier" }, { name: "Rishav", initials: "R", description: "updated the Sangeet venue.", when: "Today" }, { name: "Palak", initials: "P", description: "recorded a vendor payment.", when: "Yesterday" }],
};
export function DashboardDesignPreview({ name, busy, onSignOut }: { name: string; busy: boolean; onSignOut: () => void }) {
  const [state, setState] = useState("populated");
  const data = state === "empty" ? { ...previewData, events: { total: 0, upcoming: 0, ongoing: 0, completed: 0, recent: false, items: [] }, tasks: { ...previewData.tasks!, stats: { total: 0, completed: 0, todo: 0, inProgress: 0, overdue: 0 }, items: [] } } : state === "completed" ? { ...previewData, tasks: { ...previewData.tasks!, stats: { total: 43, completed: 43, todo: 0, inProgress: 0, overdue: 0 }, items: [] } } : state === "unavailable" ? { ...previewData, events: null, tasks: null } : previewData;
  const controls = <label className="dashboard-preview-controls">Preview Events & Tasks<select value={state} onChange={event => setState(event.target.value)}><option value="populated">Populated</option><option value="empty">Empty</option><option value="completed">All tasks completed</option><option value="unavailable">Loading unavailable</option></select></label>;
  return <DashboardExperience userId="design-preview" workspace={workspace} name={name} busy={busy} onSignOut={onSignOut} previewData={data} samples={samples} previewControls={controls} />;
}
