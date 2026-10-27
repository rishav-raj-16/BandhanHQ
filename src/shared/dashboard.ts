import type { WeddingEvent } from "./events";
import type { TaskStats, TaskView } from "./tasks";
import type { GuestSummary } from "./guests";
export type EventOverview = { total: number; upcoming: number; ongoing: number; completed: number; recent: boolean; items: WeddingEvent[] };
export type DashboardOverviewData = { weddingId: string; events: EventOverview | null; tasks: { stats: TaskStats; items: TaskView[]; today: string } | null; guests?: GuestSummary | null };
export type DashboardSamples = {
  invited: number; confirmed: number; declined: number; pending: number;
  finance: { paid: number; payable: number; committed: number };
  vendors: { name: string; service: string; agreed: number; paid: number }[];
  activity: { name: string; initials: string; description: string; when: string }[];
};
