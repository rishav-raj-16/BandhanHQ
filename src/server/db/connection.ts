import "server-only";
import mongoose, { type Connection } from "mongoose";
import { getDatabaseConfig } from "../config";
import { DependencyUnavailableError } from "../errors";

type CachedConnection = { uri: string; database: string; promise: Promise<Connection> };
const runtime = globalThis as typeof globalThis & { bandhanhqMongo?: CachedConnection };

export async function connectDatabase(): Promise<Connection> {
  const config = getDatabaseConfig();
  const cached = runtime.bandhanhqMongo;
  if (cached && (cached.uri !== config.uri || cached.database !== config.database)) {
    throw new Error("Database target changed during this process. Restart before switching environments.");
  }
  if (!cached) {
    const connection = mongoose.createConnection(config.uri, {
      dbName: config.database,
      autoIndex: false,
      autoCreate: false,
      bufferCommands: false,
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 10_000,
    });
    const entry: CachedConnection = {
      uri: config.uri,
      database: config.database,
      promise: connection.asPromise().catch(async () => {
        if (runtime.bandhanhqMongo === entry) delete runtime.bandhanhqMongo;
        await connection.close().catch(() => undefined);
        // Never propagate the driver error, which can contain connection details.
        throw new DependencyUnavailableError();
      }),
    };
    runtime.bandhanhqMongo = entry;
  }
  return runtime.bandhanhqMongo!.promise;
}

// Used by maintenance commands/tests, not per request.
export async function disconnectDatabase(): Promise<void> {
  const entry = runtime.bandhanhqMongo;
  if (!entry) return;
  const connection = await entry.promise;
  await connection.close();
  if (runtime.bandhanhqMongo === entry) delete runtime.bandhanhqMongo;
}
