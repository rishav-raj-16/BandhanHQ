import { loadEnvConfig } from "@next/env";
import { connectDatabase, disconnectDatabase } from "../src/server/db/connection";
import { getDatabaseConfig } from "../src/server/config";
import { identityIndexPlan } from "../src/server/identity/models";

if (process.argv.includes("--test")) process.env.BANDHANHQ_ENV = "test";
loadEnvConfig(process.cwd(), true);

async function main() {
  try {
    const config = getDatabaseConfig();
    console.info(`Authentication index plan for ${config.environment}: ${config.database}`);
    if (!process.argv.includes("--apply")) {
      console.info(JSON.stringify(identityIndexPlan, null, 2));
      console.info("Read-only plan. Use --apply to add these indexes. Existing indexes/data are never dropped.");
      return;
    }
    const connection = await connectDatabase();
    if (!connection.db) throw new Error("Database unavailable.");
    for (const { collection, key, ...options } of identityIndexPlan) {
      await connection.db.collection(collection).createIndex({ ...key }, options);
      const indexes = await connection.db.collection(collection).listIndexes().toArray();
      if (!indexes.some((index) => index.name === options.name)) throw new Error("Index verification failed.");
      console.info(`Verified ${collection}: ${options.name}`);
    }
  } catch {
    console.error("Index setup failed. Existing data and indexes were preserved. Review configuration, permission, duplicate-data or conflicting-index issues before retrying.");
    process.exitCode = 1;
  } finally { await disconnectDatabase().catch(() => undefined); }
}

void main();
