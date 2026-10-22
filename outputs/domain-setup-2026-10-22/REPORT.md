# BandhanHQ custom-domain setup — 2026-10-22

## Result

`https://bandhanhq.online` is live on the existing Vercel project. Both apex and www have valid HTTPS configuration; www and the old `bandhan-hq.vercel.app` address redirect to apex with 307. Old-address `/settings/team` path preservation was separately checked over HTTPS. Resend domain `a8e81b0c-3e0d-4355-a611-b0f8c08dc932` is Verified with sending enabled and receiving disabled. Sender: `BandhanHQ <invitations@bandhanhq.online>`.

Production redeployment: `https://vercel.com/bhandan-hq/bandhan-hq/94rSC77qf6wxWSuH4aeifUEPQvJU` (Ready; 57-second build; unchanged source `37cc18e`). Hosted AUTH_ORIGIN and sender updated. Existing secrets, Atlas database, demo opt-in and controlled recipient restriction preserved. No new API key or permissions, account, wedding, membership or invitation.

## DNS and authority

Hostinger nameservers retained. Replaced parking A record with Vercel's exact `@ → 216.198.79.1`, TTL 300. Existing `www → bandhanhq.online` CNAME retained. Added Resend-issued public DKIM TXT at `resend._domainkey`, CNAME `rsend → rsend-apne1.forge.rmta.net`, CNAME `send → send.forge.rmta.net` (TTL 3600) and TXT `_dmarc → v=DMARC1; p=none;` (TTL 3600). No root MX or inbox setup. Hostinger rejected the old A record TTL 50 on edit; changed to valid 300. No DNS reset, nameserver migration or hosting purchase.

Owner explicitly requested Vercel/Resend setup and separately confirmed publishing email DNS authority before those records were saved. Sending verification is an approved change from the earlier default-sender-only development decision. Canonical product/security requirements are unchanged.

Public DNS queries outside the sandbox resolved the apex A, complete DKIM TXT, rsend CNAME and DMARC TXT as configured. Vercel independently reports valid website configuration; Resend reports verified sending records.

## Live verification

The `verify.ts` evidence harness loads private local settings without logging credentials. Default mode uses the previously retained disposable `.env.vercel-smoke` account; it creates no account/wedding. Run with `node --conditions=react-server --import tsx outputs/domain-setup-2026-10-22/verify.ts`.

PASS: HTTPS landing 200; www 307 to apex; existing-account database-backed login 200; __Host organizer cookie with Secure, HttpOnly and SameSite=Lax; session, Dashboard and Team 200 with no-store; foreign-origin logout 403; same-origin logout 200; ended session 401. This verifies hosted origin configuration and persistence access, not every collaboration workflow. Vercel's fresh build completed successfully. Full local/Atlas feature suites were not rerun because application source and persistence rules did not change.

## Branded transport and delivery evidence

Two plain-address, token-free emails, clearly marked development/test, sent only to the two previously approved controlled Gmail mailboxes. No invitation token, account access or membership mutation. `--send` uses fixed per-recipient idempotency identities and must not be treated as an automatic retry tool.

- Non-account-owner approved mailbox: provider accepted, message `01a1627a-bde1-7bc9-8aae-06308dc5783b`; dashboard Delivered.
- Resend-account approved mailbox: provider accepted, message `01a1627a-bfb3-7955-b0d4-4f2a623f0ded`; dashboard Delivered.

Both original sandbox requests returned sanitized unknown outcomes. Before a deliberate outside-sandbox attempt, inspected the provider's recent-message dashboard: neither appeared. Reused the exact same idempotency keys and bodies to avoid duplicate sends. Outside-sandbox calls succeeded. No blind automatic retry. A harness top-level-await/CJS transform error was corrected before any request occurred.

Provider Delivered means provider delivery evidence, not human inbox receipt; user confirmation is still pending. Prior invitation messages also appeared as Delivered in the dashboard; this does not retrospectively claim a human received or exercised them. The application allowlist remains, and other test addresses require explicit authorization. Existing invitation security and development labels remain unchanged.

## Evidence

- `resend-required-records.png`: requested public DNS records before publishing.
- `resend-verified.png`: verified domain.
- `branded-send-status.png`: provider delivery states for the two branded tests.
- `vercel-domains.png`: website domain/redirect configuration.
- `live-domain.png`: live custom-domain landing.

No application source changes, dependency changes, database migration or production-isolation upgrade. Ignored `.env.local` sender and `.env.vercel-demo` settings snapshot updated without exposing API keys; local origin stays localhost. Git whitespace checks passed. The optional local evidence-harness ESLint command did not complete promptly, so no lint pass is claimed; the harness itself executed successfully for the stated HTTP/send checks. The owner subsequently authorized committing/pushing this documentation and evidence checkpoint on 2026-10-22; publication is verified separately against GitHub.
