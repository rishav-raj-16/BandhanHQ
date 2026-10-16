import { loadEnvConfig } from "@next/env";
import { connectDatabase, disconnectDatabase } from "../src/server/db/connection";
import { getDatabaseConfig } from "../src/server/config";
import { weddingIndexPlan } from "../src/server/wedding/models";
import { creationActivityIndexPlan } from "../src/server/activity/creation";

if (process.argv.includes("--test")) process.env.BANDHANHQ_ENV = "test";
loadEnvConfig(process.cwd(), true);

async function main() {
  try {
    const config = getDatabaseConfig();
    const plan = [...weddingIndexPlan, ...creationActivityIndexPlan];
    console.info(`Wedding index plan for ${config.environment}: ${config.database}`);
    if (!process.argv.includes("--apply")) { console.info(JSON.stringify(plan, null, 2)); return; }
    const connection = await connectDatabase();
    if (!connection.db) throw new Error("Database unavailable.");
    for (const { collection, key, ...options } of plan) {
      await connection.db.collection(collection).createIndex({ ...key }, options);
      const indexes = await connection.db.collection(collection).listIndexes().toArray();
      const index = indexes.find(item => item.name === options.name);
      if (!index || JSON.stringify(index.key) !== JSON.stringify(key)
        || Boolean(index.unique) !== ("unique" in options && options.unique)
        || JSON.stringify(index.partialFilterExpression) !== JSON.stringify("partialFilterExpression" in options ? options.partialFilterExpression : undefined)) throw new Error("Index verification failed.");
      console.info(`Verified ${collection}: ${options.name}`);
    }
  } catch (error) {
    const code = error instanceof Error && "code" in error ? String(error.code) : "unavailable";
    console.error(`Wedding index setup failed (code ${code}). Existing data/indexes preserved; check connectivity, duplicate data or conflicting index options. No automatic repair attempted.`);
    process.exitCode = 1;
  } finally { await disconnectDatabase().catch(() => undefined); }
}
void main();
