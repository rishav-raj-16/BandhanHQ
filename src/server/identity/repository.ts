import "server-only";
import { connectDatabase } from "../db/connection";
import { identityModels } from "./models";
import { DependencyUnavailableError } from "../errors";
import { type ClientSession } from "mongoose";

function databaseFailure(): never { throw new DependencyUnavailableError(); }

export async function findIdentity(email: string) {
  const { User } = identityModels(await connectDatabase());
  return User.findOne({ emailNormalized: email, deletedAt: null }).select("+passwordHash").lean().catch(databaseFailure);
}

export async function findUser(userId: string) {
  const { User } = identityModels(await connectDatabase());
  return User.findOne({ _id: userId, deletedAt: null }).lean().catch(databaseFailure);
}

export async function insertSession(record: { tokenDigest: string; userId: string; authVersion: number; createdAt: Date; expiresAt: Date }, session?: ClientSession) {
  const { Session } = identityModels(await connectDatabase());
  await Session.create([record], { session }).catch(databaseFailure);
}

export class IdentityConflictError extends Error {}

export async function createIdentity(record: { name: string; emailNormalized: string; passwordHash: string }, session: ClientSession) {
  const { User } = identityModels(await connectDatabase());
  try {
    const [user] = await User.create([{ ...record, authVersion: 0 }], { session });
    return { id: String(user._id), name: user.name, authVersion: 0 };
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === 11000) throw new IdentityConflictError();
    databaseFailure();
  }
}

export async function findLiveSession(digest: string, now: Date) {
  const { Session } = identityModels(await connectDatabase());
  return Session.findOne({ tokenDigest: digest, expiresAt: { $gt: now }, revokedAt: null }).lean().catch(databaseFailure);
}

export async function revokeSession(digest: string, now: Date) {
  const { Session } = identityModels(await connectDatabase());
  await Session.updateOne({ tokenDigest: digest, revokedAt: null }, { $set: { revokedAt: now } }).catch(databaseFailure);
}

export async function incrementBucket(key: string, windowStart: Date, expiresAt: Date): Promise<number> {
  const { Counter } = identityModels(await connectDatabase());
  const query = { key, windowStart };
  const update = { $inc: { count: 1 }, $setOnInsert: { expiresAt } };
  try {
    const result = await Counter.findOneAndUpdate(query, update, { upsert: true, returnDocument: "after" }).lean();
    return result!.count;
  } catch (error) {
    // Concurrent first use may lose the unique-index upsert race. Increment the winner atomically.
    if (!(error instanceof Error) || !("code" in error) || error.code !== 11000) databaseFailure();
    const result = await Counter.findOneAndUpdate(query, { $inc: { count: 1 } }, { returnDocument: "after" }).lean().catch(databaseFailure);
    if (!result) databaseFailure();
    return result.count;
  }
}
