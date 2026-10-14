import { loadEnvConfig } from "@next/env";
import { getDatabaseConfig } from "../src/server/config";
import { connectDatabase, disconnectDatabase } from "../src/server/db/connection";

loadEnvConfig(process.cwd(), true);

async function main() {
try {
  const config = getDatabaseConfig();
  const connection = await connectDatabase();
  if (!connection.db) throw new Error("Database unavailable.");
  await connection.db.command({ ping: 1 });
  console.info(`Database ping succeeded (${config.environment}: ${config.database}). No data was changed.`);
} catch {
  console.error("Database check failed. Check local environment configuration, Atlas permissions, and network access. Connection details are intentionally omitted.");
  process.exitCode = 1;
} finally {
  await disconnectDatabase().catch(() => undefined);
}
}

void main();
