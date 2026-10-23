import { loadEnvConfig } from "@next/env";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { getDatabaseConfig } from "../../src/server/config";
import { disconnectDatabase } from "../../src/server/db/connection";
import { signIn, signOut, signUp } from "../../src/server/identity/service";
import { createWedding, getWeddingContext } from "../../src/server/wedding/service";
import { mutateEvent } from "../../src/server/events/service";
import { emptyEvent } from "../../src/shared/events";

async function main() {
  loadEnvConfig(process.cwd(), true);
  process.env.BANDHANHQ_ENV = "test";
  process.env.AUTH_ORIGIN = "http://localhost:3001";
  if (getDatabaseConfig().environment !== "test") throw new Error("Test database required.");
  if (process.argv.includes("--seed-events")) {
    const fixture = JSON.parse(await readFile(".env.events-preview", "utf8"));
    const account = await signIn(fixture.email, fixture.password, "events-preview");
    for (const [index, details] of [
      { name: "Haldi", startLocal: "2027-02-09T10:00", venueName: "The Marigold Courtyard", status: "COMPLETED" },
      { name: "Sangeet", startLocal: "2027-02-09T19:00", endLocal: "2027-02-10T00:30", venueName: "The Garden Pavilion", status: "ONGOING" },
      { name: "Wedding Ceremony", startLocal: "2027-02-10T11:00", venueName: "The Palace Gardens", status: "UPCOMING", isPrimary: true },
    ].entries()) await mutateEvent(account.token, { action: "CREATE", operationId: `00000000-0000-4000-8000-00000000000${index + 1}`, expectedPrimaryEventId: null, input: { ...emptyEvent, city: "Jaipur", description: "Isolated development/test preview celebration.", ...details } });
    await signOut(account.token); console.log("Retained three isolated event fixtures for visual review. No email sent."); return;
  }
  const fixture = { name: "Events Preview", email: `events-preview-${randomUUID()}@example.invalid`, password: randomBytes(24).toString("base64url") };
  const account = await signUp({ ...fixture, confirmPassword: fixture.password }, "events-preview");
  await createWedding(account.token, { adminSlot: "BRIDE", brideName: "Palak", groomName: "Rishav", title: "Palak & Rishav’s Wedding · Events QA", weddingDate: "2027-02-10", city: "Jaipur", country: "India" });
  const context = await getWeddingContext(account.token);
  await writeFile(".env.events-preview", JSON.stringify({ ...fixture, userId: account.user.id, weddingId: context!.workspace!.id }));
  await signOut(account.token);
  console.log("Prepared isolated Events browser fixture; credentials stored only in ignored .env.events-preview. No email sent.");
}
main().catch(() => { console.error("Preview fixture setup failed; private details omitted."); process.exitCode = 1; }).finally(() => disconnectDatabase());
