import { loadEnvConfig } from "@next/env";
import { getResendConfig } from "../src/server/integrations/resend";

loadEnvConfig(process.cwd(), true);
try {
  getResendConfig();
  console.info("Resend settings are present and well formed. No provider request or email was sent; key validity and domain verification are not checked.");
} catch {
  console.error("Resend settings are incomplete. Set RESEND_API_KEY and RESEND_FROM_EMAIL in .env.local. Values are intentionally omitted.");
  process.exitCode = 1;
}
