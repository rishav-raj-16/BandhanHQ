import { loadEnvConfig } from "@next/env";
import { getDatabaseConfig } from "../src/server/config";
import { connectDatabase, disconnectDatabase } from "../src/server/db/connection";

loadEnvConfig(process.cwd(), true);

async function main() {
  try {
    const config = getDatabaseConfig();
    const connection = await connectDatabase();
    if (!connection.db) throw new Error("Database unavailable.");
    console.info(`Read-only index inventory (${config.environment}: ${config.database}).`);
    const collections = await connection.db.listCollections({}, { nameOnly: true }).toArray();
    for (const collection of collections) {
      const indexes = await connection.db.collection(collection.name).listIndexes().toArray();
      console.info(JSON.stringify({
        collection: collection.name,
        indexes: indexes.map(({ name, key, unique, expireAfterSeconds }) => ({ name, key, unique, expireAfterSeconds })),
      }));
    }
    console.info("No indexes or collections were created, changed, or dropped.");
  } catch {
    console.error("Index inspection failed. Check local configuration, Atlas permissions, and network access. Connection details are intentionally omitted.");
    process.exitCode = 1;
  } finally {
    await disconnectDatabase().catch(() => undefined);
  }
}

void main();
