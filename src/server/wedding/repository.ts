import "server-only";
import { type ClientSession, Types } from "mongoose";
import { connectDatabase } from "../db/connection";
import { weddingModels } from "./models";
import type { WeddingInput } from "@/shared/wedding";

const trustedScope: unique symbol = Symbol("trusted wedding scope");
export type WeddingScope = Readonly<{ weddingId: string; [trustedScope]: true }>;

// Bootstrap exception: the service supplies a session-verified user, never request ownership claims.
export async function findActiveMembership(userId: string, session?: ClientSession) {
  const { Membership } = weddingModels(await connectDatabase());
  const membership = await Membership.findOne({ userId, status: "ACTIVE" }).session(session ?? null).lean();
  if (!membership) return null;
  return { role: membership.role as "ADMIN" | "MANAGER", adminSlot: membership.adminSlot as "BRIDE" | "GROOM" | null,
    celebrationVersion: membership.creationCelebrationVersion, celebrationAcknowledgedAt: membership.creationCelebrationAcknowledgedAt,
    scope: { weddingId: String(membership.weddingId), [trustedScope]: true } as WeddingScope };
}

export async function readWedding(scope: WeddingScope, session?: ClientSession) {
  const { Wedding } = weddingModels(await connectDatabase());
  return Wedding.findOne({ _id: scope.weddingId }).session(session ?? null).lean();
}

// Names/roles only: never return user credentials, email or invitation material.
export async function readActiveTeam(scope: WeddingScope) {
  const { Membership } = weddingModels(await connectDatabase());
  return Membership.aggregate<{ _id: Types.ObjectId; userId: Types.ObjectId; role: "ADMIN" | "MANAGER"; adminSlot: "BRIDE" | "GROOM" | null; name?: string }>([
    { $match: { weddingId: new Types.ObjectId(scope.weddingId), status: "ACTIVE" } },
    { $sort: { role: 1, _id: 1 } },
    { $limit: 53 }, // Two Admins plus 50 Managers and one overflow indicator.
    { $lookup: { from: "users", let: { memberId: "$userId" }, pipeline: [
      { $match: { $expr: { $eq: ["$_id", "$$memberId"] }, deletedAt: null } },
      { $project: { _id: 0, name: 1 } },
    ], as: "identity" } },
    { $project: { _id: 1, userId: 1, role: 1, adminSlot: 1, name: { $arrayElemAt: ["$identity.name", 0] } } },
  ]);
}

export async function insertWedding(id: Types.ObjectId, userId: string, input: WeddingInput, date: Date, slug: string, session: ClientSession) {
  const { Wedding } = weddingModels(await connectDatabase());
  await Wedding.create([{ _id: id, title: input.title, brideName: input.brideName, groomName: input.groomName,
    weddingDate: date, slug, primaryLocation: input.city || input.country ? { city: input.city, country: input.country } : undefined,
    currencyCode: "INR", primaryEventId: null, createdByUserId: userId }], { session });
}

export async function insertInitialMembership(weddingId: Types.ObjectId, userId: string, adminSlot: "BRIDE" | "GROOM", session: ClientSession) {
  const { Membership } = weddingModels(await connectDatabase());
  await Membership.create([{ weddingId, userId, role: "ADMIN", adminSlot, status: "ACTIVE", joinedAt: new Date(), creationCelebrationVersion: 1 }], { session });
}

export async function acknowledgeCreationCelebration(scope: WeddingScope, userId: string) {
  const { Membership } = weddingModels(await connectDatabase());
  const filter = { weddingId: scope.weddingId, userId, status: "ACTIVE", role: "ADMIN", creationCelebrationVersion: 1 };
  const result = await Membership.updateOne({ ...filter, creationCelebrationAcknowledgedAt: null }, { $set: { creationCelebrationAcknowledgedAt: new Date() } });
  // Concurrent/repeated acknowledgement preserves the original timestamp.
  return result.matchedCount === 1 || !!await Membership.exists({ ...filter, creationCelebrationAcknowledgedAt: { $type: "date" } });
}
