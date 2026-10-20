import "server-only";
import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { resolveOrganizer, AuthError } from "../identity/service";
import { connectDatabase } from "../db/connection";
import { DependencyUnavailableError } from "../errors";
import { recordWeddingCreation } from "../activity/creation";
import { calendarDate, weddingInput, type Workspace, type WeddingField } from "@/shared/wedding";
import * as repository from "./repository";

export class WeddingValidationError extends Error {
  readonly fields: Partial<Record<WeddingField, string>> = {};
  constructor(issues: { path: PropertyKey[]; message: string }[]) {
    super("Please check the highlighted details.");
    for (const issue of issues) if (issue.path[0]) this.fields[issue.path[0] as WeddingField] ??= issue.message;
  }
}

async function workspaceFor(userId: string): Promise<Workspace | null> {
  const membership = await repository.findActiveMembership(userId);
  if (!membership) return null;
  const wedding = await repository.readWedding(membership.scope);
  if (!wedding) throw new DependencyUnavailableError(); // Do not pretend an orphaned membership is onboarding eligibility.
  return { id: String(wedding._id), title: wedding.title, brideName: wedding.brideName, groomName: wedding.groomName,
    weddingDate: wedding.weddingDate.toISOString().slice(0, 10), city: wedding.primaryLocation?.city ?? "",
    country: wedding.primaryLocation?.country ?? "", role: membership.role, adminSlot: membership.adminSlot,
    creationCelebrationPending: String(wedding.createdByUserId) === userId && membership.role === "ADMIN" && membership.celebrationVersion === 1 && !membership.celebrationAcknowledgedAt };
}

export async function acknowledgeCreationCelebration(token: string | undefined, expectedWeddingId: unknown) {
  const user = await resolveOrganizer(token);
  if (!user) throw new AuthError("SESSION_REQUIRED", 401, "Please sign in to continue.");
  if (typeof expectedWeddingId !== "string" || !/^[a-f0-9]{24}$/.test(expectedWeddingId)) throw new Error("Celebration is not available.");
  const membership = await repository.findActiveMembership(user.id);
  if (!membership || membership.scope.weddingId !== expectedWeddingId || membership.role !== "ADMIN" || membership.celebrationVersion !== 1) throw new Error("Celebration is not available.");
  const wedding = await repository.readWedding(membership.scope);
  if (!wedding || String(wedding.createdByUserId) !== user.id) throw new Error("Celebration is not available.");
  if (!await repository.acknowledgeCreationCelebration(membership.scope, user.id)) throw new Error("Celebration is not available.");
}

export async function getWeddingContext(token: string | undefined) {
  const user = await resolveOrganizer(token);
  if (!user) return null;
  try { return { user, workspace: await workspaceFor(user.id) }; }
  catch { throw new DependencyUnavailableError(); }
}

export async function getTeamContext(token: string | undefined) {
  const user = await resolveOrganizer(token);
  if (!user) return null;
  const membership = await repository.findActiveMembership(user.id);
  if (!membership) return { user, workspace: null, team: null };
  const workspace = await workspaceFor(user.id);
  if (!workspace || workspace.id !== membership.scope.weddingId) throw new DependencyUnavailableError();
  const rows = await repository.readActiveTeam(membership.scope);
  let managers = 0;
  return { user, workspace, team: {
    members: rows.filter(row => row.role === "ADMIN" || ++managers <= 50).map(row => ({
      id: String(row._id), name: row.name ?? null, role: row.role, adminSlot: row.adminSlot, isYou: String(row.userId) === user.id,
    })), hasMoreManagers: managers > 50,
  } };
}

export async function createWedding(token: string | undefined, input: unknown) {
  const user = await resolveOrganizer(token);
  if (!user) throw new AuthError("SESSION_REQUIRED", 401, "Please sign in to continue.");
  const parsed = weddingInput.safeParse(input);
  if (!parsed.success) throw new WeddingValidationError(parsed.error.issues);
  const connection = await connectDatabase();
  const session = await connection.startSession();
  try {
    await session.withTransaction(async () => {
      // The partial unique index remains the final guard for competing transactions.
      if (await repository.findActiveMembership(user.id, session)) return;
      const id = new Types.ObjectId();
      const stem = parsed.data.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "wedding";
      await repository.insertWedding(id, user.id, parsed.data, calendarDate(parsed.data.weddingDate)!, `${stem}-${randomUUID()}`, session);
      await repository.insertInitialMembership(id, user.id, parsed.data.adminSlot, session);
      await recordWeddingCreation(id, user.id, session);
    });
  } catch (error) {
    // A competing submission may have committed the user's one allowed membership.
    if (!(error instanceof Error && "code" in error && error.code === 11000)) throw new DependencyUnavailableError();
    try { if (!await workspaceFor(user.id)) throw new DependencyUnavailableError(); }
    catch { throw new DependencyUnavailableError(); }
  } finally { await session.endSession(); }
}
