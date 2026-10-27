import "server-only";
import { resolveOrganizer, AuthError } from "../identity/service";
import { findActiveMembership } from "../wedding/repository";
import { getEventOverview } from "../events/service";
import { listTasks } from "../tasks/service";
import type { DashboardOverviewData } from "@/shared/dashboard";
import { guestSummary } from "../guests/service";
export class DashboardError extends Error { constructor(public code: string, public status: number, message: string) { super(message); } }
export async function getDashboardOverview(token: string | undefined): Promise<DashboardOverviewData> {
  const user = await resolveOrganizer(token); if (!user) throw new AuthError("SESSION_REQUIRED", 401, "Please sign in.");
  const member = await findActiveMembership(user.id); if (!member) throw new DashboardError("ROLE_FORBIDDEN", 403, "An active wedding membership is required.");
  // A failed module must not turn unavailable metrics into invented zeroes.
  const [events, tasks, guests] = await Promise.allSettled([getEventOverview(token), listTasks(token, { incomplete: "1", sort: "due" }), guestSummary(member.scope.weddingId)]);
  const current = await findActiveMembership(user.id); if (!current || current.scope.weddingId !== member.scope.weddingId) throw new DashboardError("ROLE_FORBIDDEN", 403, "Your wedding access has changed.");
  return { weddingId: member.scope.weddingId, events: events.status === "fulfilled" ? events.value : null,
    tasks: tasks.status === "fulfilled" ? { stats: tasks.value.stats, items: tasks.value.items.slice(0, 4), today: tasks.value.today } : null, guests: guests.status === "fulfilled" ? guests.value : null };
}
