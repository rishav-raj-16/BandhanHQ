import { spawn } from "node:child_process";
import { loadEnvConfig } from "@next/env";

// Next intentionally ignores .env.local in NODE_ENV=test. Load local credentials
// in the launcher, then pass an explicitly isolated test target to the worker.
loadEnvConfig(process.cwd(), true);

const child = spawn(process.execPath, ["--conditions=react-server", "node_modules/vitest/vitest.mjs", "run", "--no-file-parallelism", "--testTimeout", "15000", "tests/identity/integration.test.ts", "tests/identity/signup.integration.test.ts", "tests/wedding/integration.test.ts", "tests/wedding/invitations.integration.test.ts", "tests/wedding/collaboration.integration.test.ts", "tests/events/integration.test.ts", "tests/tasks/integration.test.ts", "tests/dashboard/integration.test.ts", "tests/guests/integration.test.ts"], {
  stdio: "inherit",
  env: { ...process.env, NODE_ENV: "test", BANDHANHQ_ENV: "test", RUN_DATABASE_TESTS: "1" },
});
child.on("error", () => { console.error("Could not start database tests."); process.exitCode = 1; });
child.on("exit", (code) => { process.exitCode = code ?? 1; });
