import { loadEnvConfig } from "@next/env";
import { connectDatabase, disconnectDatabase } from "../src/server/db/connection";
import { getDatabaseConfig } from "../src/server/config";
import { eventIndexPlan } from "../src/server/events/models";

if (process.argv.includes("--test")) process.env.BANDHANHQ_ENV = "test";
loadEnvConfig(process.cwd(), true);
async function main() {
  try {
    const config = getDatabaseConfig();
    console.info(`Event index plan for ${config.environment}: ${config.database}`);
    if (!process.argv.includes("--apply")) { console.info(JSON.stringify(eventIndexPlan, null, 2)); return; }
    const connection = await connectDatabase();
    if (!connection.db) throw new Error("Database unavailable.");
    for (const { collection, key, ...options } of eventIndexPlan) {
      await connection.db.collection(collection).createIndex({ ...key }, options);
      const index = (await connection.db.collection(collection).listIndexes().toArray()).find(item => item.name === options.name);
      if (!index || JSON.stringify(index.key) !== JSON.stringify(key) || Boolean(index.unique) !== ("unique" in options && options.unique)) throw new Error("Index mismatch.");
      console.info(`Verified ${collection}: ${options.name}`);
    }
  } catch {
    console.error("Event index setup unavailable. Existing data/indexes preserved; inspect connectivity and conflicting options. No automatic repair."); process.exitCode = 1;
  } finally { await disconnectDatabase().catch(() => undefined); }
}
void main();
