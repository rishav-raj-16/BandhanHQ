import { loadEnvConfig } from "@next/env";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { StringDecoder } from "node:string_decoder";
import { z } from "zod";
import { getDatabaseConfig } from "../src/server/config";
import { connectDatabase, disconnectDatabase } from "../src/server/db/connection";
import { identityModels } from "../src/server/identity/models";
import { hashPassword, normalizeEmail, validateNewPassword } from "../src/server/identity/password";

loadEnvConfig(process.cwd(), true);

async function hiddenPassword(label: string): Promise<string> {
  if (!stdin.isTTY || !stdout.isTTY) throw new Error("Use an interactive terminal.");
  stdout.write(label);
  stdin.setRawMode(true); stdin.resume();
  return new Promise((resolve, reject) => {
    let password = "";
    const decoder = new StringDecoder("utf8");
    function clean() { stdin.off("data", onData); stdin.setRawMode(false); stdin.pause(); stdout.write("\n"); }
    function onData(chunk: Buffer) {
      for (const character of decoder.write(chunk)) {
        if (character === "\u0003") { clean(); reject(new Error("Cancelled.")); return; }
        if (character === "\r" || character === "\n") { clean(); resolve(password); return; }
        if (character === "\u007f" || character === "\b") password = [...password].slice(0, -1).join("");
        else password += character;
      }
    }
    stdin.on("data", onData);
  });
}

async function main() {
  try {
    const config = getDatabaseConfig();
    if (config.environment !== "development" || process.argv.length !== 2 || !stdin.isTTY) throw new Error("Development interactive use only.");
    const prompts = createInterface({ input: stdin, output: stdout });
    const name = (await prompts.question("Organizer name: ")).trim();
    const email = normalizeEmail(await prompts.question("Organizer email: "));
    prompts.close();
    if (!name || name.length > 100 || !z.email().max(254).safeParse(email).success) throw new Error("Invalid name or email.");
    const password = await hiddenPassword("Password (hidden; 15–128 characters): ");
    const confirmation = await hiddenPassword("Confirm password (hidden): ");
    if (password !== confirmation) throw new Error("Passwords do not match.");
    validateNewPassword(password);
    const passwordHash = await hashPassword(password);
    const connection = await connectDatabase();
    const indexes = await connection.db!.collection("users").listIndexes().toArray();
    if (!indexes.some((index) => index.name === "user_email_unique" && index.unique)) throw new Error("Apply authentication indexes first.");
    const { User } = identityModels(connection);
    // Insert only: never overwrite another user's password or existing identity.
    await User.create({ name, emailNormalized: email, passwordHash, authVersion: 0 });
    console.info("Development organizer created. No wedding membership or authentication bypass was added.");
  } catch {
    console.error("Organizer creation failed or cancelled. Check credentials/policy, matching passwords, indexes, and whether the email already exists. No password or connection details were printed.");
    process.exitCode = 1;
  } finally { await disconnectDatabase().catch(() => undefined); }
}

void main();
