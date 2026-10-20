import { loadEnvConfig } from "@next/env";
import { randomBytes, randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { getDatabaseConfig } from "../src/server/config";
import { connectDatabase, disconnectDatabase } from "../src/server/db/connection";
import { signUp } from "../src/server/identity/service";
import { createWedding, getWeddingContext } from "../src/server/wedding/service";
import { weddingModels } from "../src/server/wedding/models";

process.env.BANDHANHQ_ENV = "test";
loadEnvConfig(process.cwd(), true);
async function main() {
  if (getDatabaseConfig().environment !== "test") throw new Error("Test database required.");
  const run = randomUUID();
  const accounts: Record<string, { email: string; password: string; userId: string; weddingId: string }> = {};
  for (const kind of ["bride", "groom", "manager"] as const) {
    const email = `phase2a-browser-${run}-${kind}@example.invalid`;
    const password = randomBytes(24).toString("base64url");
    const result = await signUp({ name: `Phase 2A Test ${kind}`, email, password, confirmPassword: password }, `phase2a-fixture-${run}`);
    let weddingId = accounts.bride?.weddingId ?? "";
    if (kind !== "manager") {
      await createWedding(result.token, { adminSlot: kind === "bride" ? "BRIDE" : "GROOM", brideName: "Palak", groomName: "Rishav", title: `BandhanHQ Development Test — ${kind === "bride" ? "Bride" : "Groom"} workspace`, weddingDate: "2027-02-10" });
      weddingId = (await getWeddingContext(result.token))!.workspace!.id;
    } else {
      // Explicit test fixture only. No invitation acceptance/product membership path is exercised.
      await weddingModels(await connectDatabase()).Membership.create({ weddingId, userId: result.user.id, role: "MANAGER", adminSlot: null, status: "ACTIVE", joinedAt: new Date() });
    }
    accounts[kind] = { email, password, userId: result.user.id, weddingId };
  }
  // Ignored private file; no credentials/tokens appear in reports or command output.
  await writeFile(".env.phase2a-qa", JSON.stringify({ origin: "http://127.0.0.1:3001", accounts }), { flag: "wx" });
  console.info("Created isolated retained invitation QA accounts and two test weddings. Credentials saved privately; no email sent.");
}
void main().catch(() => { console.error("QA provisioning failed; retained partial fixtures preserved. No credentials printed."); process.exitCode = 1; }).finally(() => disconnectDatabase());
