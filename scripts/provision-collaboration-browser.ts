import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { loadEnvConfig } from "@next/env";
import { getDatabaseConfig } from "../src/server/config";
import { disconnectDatabase } from "../src/server/db/connection";
import { assertAdmin, mutateInvitation } from "../src/server/wedding/invitation-repository";
process.env.BANDHANHQ_ENV = "test"; loadEnvConfig(process.cwd(), true);
async function main() {
  if (getDatabaseConfig().environment !== "test") throw new Error();
  const qa = JSON.parse(await readFile(".env.phase2a-qa", "utf8"));
  const fixture = JSON.parse(await readFile(".env.collaboration-browser", "utf8"));
  const digest = process.argv.includes("--reinvite") ? fixture.replacementDigest : fixture.digest;
  if (!/^[a-f0-9]{64}$/.test(digest) || !fixture.email.endsWith("@example.invalid")) throw new Error();
  const admin = await assertAdmin(qa.accounts.bride.userId);
  await mutateInvitation({ scope: admin.scope, userId: qa.accounts.bride.userId, operationId: randomUUID(), now: new Date(), action: "ISSUE", kind: "MANAGER", email: fixture.email, id: new Types.ObjectId(), digest });
  console.info("Retained isolated browser invitation fixture created with a digest only and simulated email intent. No provider email sent; raw token remains in browser test memory only.");
}
void main().catch(() => { console.error("Browser fixture provisioning failed; existing data preserved and diagnostics withheld."); process.exitCode = 1; }).finally(() => disconnectDatabase());
