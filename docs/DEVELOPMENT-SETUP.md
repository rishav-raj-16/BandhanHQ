# Development database setup

This Atlas cluster is authorized only for BandhanHQ development and automated testing. Production will use separately provisioned infrastructure. Do not paste credentials into chat, screenshots, source files, or command-line arguments.

## Atlas configuration

1. In the BandhanHQ Atlas project, open **Database Access** and add a database user using password authentication. Use a unique password kept in your password manager.
2. Grant the `readWrite` role specifically on `bandhanhq_dev` and `bandhanhq_test`. Do not grant access to other databases. Atlas database users are distinct from your Atlas website login.
3. Under **Network Access**, add your current public IP. Update the entry when your IP changes. Do not open access to every IP for this local setup.
4. Open the cluster's **Connect → Drivers** dialog, select Node.js, and copy the provided connection string. Replace its username/password placeholders locally. URI-encode reserved characters in credentials if needed; do not encode the whole URI.
5. `.env.example` is an existing template. Copying it creates `.env.local`; the destination need not exist first. This working copy already has `.env.local` with the user's connection settings. Preserve it. For a fresh checkout, copy `.env.example`, then enter the URI locally. Never overwrite an existing local configuration.
6. Put the complete connection string in `MONGODB_URI` in `.env.local`. Keep `BANDHANHQ_ENV=development`, `MONGODB_DEV_DATABASE=bandhanhq_dev`, and `MONGODB_TEST_DATABASE=bandhanhq_test`.
7. Restart local processes after changing configuration. Run `pnpm db:check`. It performs a ping without inserting data. `pnpm db:indexes` performs a read-only index inventory.

The selected database is explicit and overrides any database in the URI. Empty databases need not be manually populated. A ping does not create collections or verify write permissions. Configuration is validated only when database tooling/server behavior needs it; building the public landing page does not require credentials.

## Test isolation

`pnpm test` runs local foundation/password/transport tests without Atlas. `pnpm test:db` loads local credentials in its launcher and explicitly selects `bandhanhq_test` for persistence/API contracts. Fixtures have unique identities and are cleaned up by scoped record deletion; shared abuse buckets expire through TTL. No database/collection drops are used. Credentials remain local; tests cannot inherit a production target.

## Controlled indexes

Automatic index/collection creation is disabled. Startup never calls `syncIndexes`, drops indexes, or reconciles collections. `db:indexes` is read-only. `db:auth-indexes` prints the reviewed plan; `pnpm db:auth-indexes --apply` adds/verifies development indexes; `pnpm db:auth-indexes --test --apply` targets test. These additive commands were run successfully against the authorized cluster.

The plan includes unique canonical email/session digest, session-user lookup/expiry TTL, and unique abuse key/window with expiry TTL. Conflicting data/indexes stop for review rather than replacement. Production remains separately provisioned and is rejected by the current development configuration.

## Authentication phase status

Signup/login/logout, identity/session models, Argon2id, durable throttling, `/signup`, `/signin` (with `/login` compatibility redirect), and protected `/auth-check` are implemented. Wedding setup at `/create-wedding` creates the wedding and initial Admin membership, then opens the canonical `/dashboard` shell. Existing ACTIVE members bypass setup on return. `/workspace` redirects to `/dashboard`. Recovery, full-screen celebration/replay and the underlying planning modules remain unimplemented.

## Try login locally

1. Keep `BANDHANHQ_ENV=development` in `.env.local`. `AUTH_ORIGIN` must match the browser origin, initially `http://localhost:3000`, without a trailing slash.
2. A random `AUTH_RATE_LIMIT_SECRET` was generated locally without printing it. Keep it out of Git. Another checkout needs its own private random value of at least 32 characters. `.env.example` lists configurable 5/50-attempt, 900-second defaults.
3. Run `pnpm auth:create-dev-user` in an interactive terminal. Enter name, email, and hidden password twice. Use 15–128 Unicode code points and avoid common/blocklisted passwords. No default credentials exist; existing users are never overwritten. Non-development use and credential arguments are refused.
4. Run `pnpm dev` and open `http://localhost:3000/signin`. Success opens Welcome without membership or the existing workspace with ACTIVE membership. Sign Out revokes that session and returns to `/`.
5. Missing accounts/wrong passwords share one error. Throttling requires waiting for the window; server restart does not clear durable counters. All local attempts share a network bucket.

You can now create your own account through `/signup` instead of the development command. Successful signup automatically signs in and opens `/auth-check`; no wedding or role is created. Signup applies the same password policy and uses its own 5-email/20-network attempt limits per 900 seconds. Configuration names are in `.env.example`; defaults work with the existing private auth configuration. `pnpm test:db` includes real signup transactions, duplicate races, rollback and validation tests. `test:auth-http` checks the test-runtime response marker before fixture writes and verifies signup's automatically established session as well as login/logout. All automated writes are confined to the separate test database.

`pnpm test:auth-http` verifies the running Next.js HTTP flow with random credentials held only in memory. Run it with `BANDHANHQ_ENV=test` against a server also explicitly started with `BANDHANHQ_ENV=test`. It cleans up only its own test-user/session/email-counter records. Restore the normal development server afterward. Browser smoke review is separate; no Playwright framework was installed.

Production still needs its separately configured database, controlled indexes, HTTPS trusted origin, ingress review, and Argon2 runtime tuning. A production build does not provision these.

## Wedding setup and isolated browser QA

### Local smartphone preview

Keep `AUTH_ORIGIN=http://localhost:3000`. In ignored `.env.local`, optionally set `AUTH_DEV_ORIGINS` to the laptop's current exact LAN origin (`http://YOUR-LAPTOP-IP:3000`, replacing the placeholder); multiple explicit origins may be comma-separated. Start `pnpm dev --hostname 0.0.0.0 --port 3000` and use that IP-based URL on the phone while both devices share the same trusted Wi-Fi/hotspot. Localhost continues to work on the laptop. Restart after changing the address; update the setting if the laptop's LAN IP changes.

The setting applies only when both `NODE_ENV=development` and `BANDHANHQ_ENV=development`. It configures Next.js development-script access and the authentication allowlist. Mutations must still have an exact allowed Origin and matching Host/port; missing, wildcard, foreign or mismatched origins are rejected. Production and automated-test runtimes ignore the additional origins. Cookies remain host-scoped, so localhost and the LAN address have independent browser sessions. This does not configure public hosting, router forwarding or production origins. Refresh previously opened phone pages after restarting so they load the now-allowed development scripts.

Reference: [Next.js allowedDevOrigins](https://nextjs.org/docs/app/api-reference/config/next-config-js/allowedDevOrigins).

`pnpm db:wedding-indexes` prints the reviewed wedding/membership/activity index plan. `pnpm db:wedding-indexes --apply` adds/verifies development indexes; add `--test` for test. Both were applied on 2026-10-15. Conflicting indexes or duplicate data stop the command; it never drops or repairs records/indexes. Run the reviewed plan before using creation in another development/test environment.

`pnpm test:db` includes wedding transactions, rollback, repeat/race protection, required uniqueness constraints, current membership authorization and scoped session DTO checks, alongside authentication regressions. It serializes test files because older auth tests compare whole-collection counts. All fixture deletion remains scoped to the test run.

For a browser QA server alongside the normal app, set `BANDHANHQ_ENV=test` and `AUTH_ORIGIN=http://localhost:3001` in the launching terminal only, then run `pnpm dev --port 3001`. Test previews use ignored `.next-test/` output so the normal app's `.next/` stays independent. Do not change `.env.local` or use real development/customer accounts for automated QA. Restore/unset terminal overrides when finished. Credentials and database names continue to use the existing validated configuration; no new integration settings are required.

Wedding dates are date-only values, stored at UTC midnight and displayed with UTC formatting. Creation adds Wedding, creator membership with explicit initial celebration eligibility, and a required Activity together; no event, invitation, partner identity or financial records. Initial creator acknowledgement is a separate idempotent membership update, independent of animation. The Dashboard uses real saved wedding details and a permanent keepsake with Replay. Replay never changes acknowledgement. Legacy weddings skip automatic celebration and may replay voluntarily. Planning modules remain unavailable; no fake metrics are added. The old `/dashboard/celebration-preview` redirects to `/dashboard`; use Replay for repeatable visual review.

## Current domain and sender — 2026-10-22

The hosted portfolio demo now uses `https://bandhanhq.online` as `AUTH_ORIGIN` and `BandhanHQ <invitations@bandhanhq.online>` as `RESEND_FROM_EMAIL`. Resend verified the owned domain after its dashboard-provided DKIM TXT and sending CNAME records were published in Hostinger; receiving is disabled. The root A record points at Vercel's supplied `216.198.79.1`; `www` redirects to the root. Retain Hostinger nameservers and the existing database/demo opt-in. Future DNS edits must use the service's current required values rather than copying historical generic records.

Local `.env.local` retains its localhost origin and now uses the verified sender. The existing explicit `INVITE_TEST_RECIPIENTS` allowlist still applies: domain verification lifts the provider's default-sender restriction, not the application's controlled-development recipient check. Add only authorized controlled test addresses; do not disable recipient, role, tenant, throttle or token safeguards. Branded token-free tests to both previously approved mailboxes show provider Delivered; actual inbox receipt remains subject to human confirmation. No inbound mailbox was provisioned. See `outputs/domain-setup-2026-10-22/REPORT.md` for current verification. The dated setup notes below preserve historical states.

## Resend connection setup — 2026-10-16

1. Open `.env.local` and set `RESEND_API_KEY` to your private Resend key. Keep this file untracked; never use a `NEXT_PUBLIC_` prefix.
2. Until you verify a domain, keep `RESEND_FROM_EMAIL="BandhanHQ <onboarding@resend.dev>"`. Resend restricts this test sender to your Resend account email address.
3. Run `pnpm email:check` (or `node --conditions=react-server --import tsx scripts/check-email-config.ts`). This checks local settings only; it does not authenticate with Resend or send an email. Restart the development server after changing settings.
4. For real recipients, add a domain you own in the Resend dashboard, add its required DNS records at your DNS provider, and wait for verification. Then change the sender to an address on that verified domain.
5. For Vercel, configure the same private variables in the intended deployment environment and redeploy. Local `.env.local` does not configure Vercel.

The server-only transport is `src/server/integrations/resend.ts`, using Resend's HTTPS API and native fetch without a new package. It requires a stable idempotency identity, makes one bounded request, redacts upstream errors and reports ambiguous outcomes without retrying. Provider acceptance is not delivery. Feature services must resolve authorization/recipient scope and persist send intent before using it. No public email endpoint, webhook, reset flow or invitation flow was enabled by that historical configuration-only phase. Phase 2A below now records verified invitation request acceptance; real inbox delivery remains unconfirmed.

References: https://resend.com/docs/api-reference/emails/send-email and https://resend.com/docs/knowledge-base/403-error-resend-dev-domain

## Historical Phase 2A controlled invitation preview

Set INVITE_TEST_RECIPIENTS to comma-separated explicitly approved controlled mailboxes in the private local environment; empty means no sends. The only user-authorized live address for this session is recorded in private .env.local, not a default recipient in source. Emails are marked development/test; acceptance was unavailable in that historical checkpoint and is now implemented below. Use the existing AUTH_ORIGIN for preview links. Do not point local links at production.

Defaults: INVITE_ORGANIZER_ATTEMPTS=10, INVITE_RECIPIENT_ATTEMPTS=3, INVITE_WINDOW_SECONDS=3600. These durable limits apply to creation and reissue across all wedding invitations. Mock Resend in automated tests. Reissue sends a new link and invalidates its predecessor; check provider/inbox before reissuing unknown outcomes.

After a minimal successful db:check, inspect pnpm db:invitation-indexes --test, then apply with --test --apply; repeat for development only when ready for local UI verification. The command never deletes/replaces conflicting indexes or data. Tests run through test:db; the new invitation suite retains its new fixtures and mocks delivery. No existing fixture cleanup is authorized. Phase 2A indexes are applied/verified in both development/test, and 32 real database tests passed after the user updated Atlas IP access for the changed internet connection. TLS, credentials and connection strings remain unchanged. Two controlled Gmail invitation/reissue attempts were rejected by Resend HTTP 403 test-sender recipient restrictions. The user subsequently chose to keep BandhanHQ <onboarding@resend.dev> without buying/verifying a domain during development. The approved Gmail recipient differs from the account mailbox identified by Resend. With explicit user authorization, only that account mailbox was added to the private test allowlist, and four controlled Bride/Groom/Manager/reissue requests were accepted. The adapter sends a plain recipient address; display-name-wrapped recipients are rejected by validation. Delivered/bounced Resend-supported, token-free transport simulations were also accepted, without claiming event completion or real inbox receipt. Current human receipt status: not received yet. The existing send-only API key rejects metadata reads with 401 restricted_api_key; no permission change is required for this development checkpoint. A custom domain and branded sender are later production-readiness work. Do not use any other real mailbox without explicit approval. The isolated QA preview uses test database at 127.0.0.1:3001 with a process-only recipient threshold of six; production/development defaults remain three.

## Organizer collaboration testing — 2026-10-20

Acceptance, authentication handoff, Manager removal/reinvitation and the Dashboard partner reminder are implemented. Retain the current Resend sender and private recipient allowlist; no domain purchase or Mailpit is required. The new handoff collection needs the two additive digest/TTL indexes included in db:invitation-indexes; all ten invitation/email/handoff indexes have been verified in development and test.

Use an explicitly isolated test-database preview at http://127.0.0.1:3001. Local tests mock delivery; test:db now runs five suites including collaboration. verify-collaboration-http.ts checks real signup/signin/accept/removal/reinvitation routes using simulated email fixtures and retained isolated data. provision-collaboration-browser.ts accepts only synthetic example.invalid recipients and invitation digests; raw browser fixture tokens stay in test memory. Never use fixture insertion as a production ownership check.

For the permitted mailbox, keep a separate disposable creator/Admin account and a private browser window for the invitee. Latest development Manager email → Create an account with the invited email → return to review → explicitly Accept → existing Manager Dashboard. In the Admin tab remove that Manager with the named confirmation. Verify the recipient can still sign in but has no wedding workspace, and the old link cannot restore access. Issue a new Manager invitation to the same permitted Gmail → Sign in with the existing account → explicitly Accept → same wedding Dashboard, without creator celebration. Never delete/reset a real Admin to recycle identities.

One fresh Manager replacement request was accepted by Resend on 2026-10-20; actual inbox receipt remains unconfirmed. Use the newest email only, check spam/provider before choosing another reissue, and never blindly retry uncertain sends. The permitted mailbox had no account in the isolated database before that send. Exact steps, test coverage, file inventory and screenshots: outputs/collaboration-2026-10-20/REPORT.md. Human receipt is separate from the 210 local and 43 real Atlas tests. Production readiness still requires a verified branded domain/sender and independently confirmed delivery.

## Vercel portfolio demo — 2026-10-21

The owner explicitly requests reusing the current development database unchanged. For this Vercel demo set BANDHANHQ_ENV=development and BANDHANHQ_VERCEL_DEV_DATABASE=true; Vercel supplies VERCEL=1 and the production Node runtime. Keep MONGODB_URI, MONGODB_DEV_DATABASE and MONGODB_TEST_DATABASE private, with development/test names distinct. Set AUTH_ORIGIN to the exact canonical HTTPS demo URL, use a private deployment-specific AUTH_RATE_LIMIT_SECRET, and retain Resend sender/approved-recipient restrictions. No NODE_ENV override, TLS disablement, automatic database reset, recipient expansion or new demo database is needed. Public demo and local work intentionally share development data. Do not use real participant data or treat this as production isolation. Existing Atlas network policy must allow actual Vercel connections before database-backed features can be marked deployed and verified.

**Live demo checkpoint:** https://bandhan-hq.vercel.app is deployed from dev, which Vercel now auto-deploys on push. AUTH_ORIGIN matches that exact HTTPS origin. With separate explicit owner approval, Atlas Network Access now includes 0.0.0.0/0 with no expiry for this demo, resolving observed Vercel connection timeouts. Existing local data/accounts are shared, credentials/TLS remain intact, and no existing data was reset. Real signup/signin, Secure cookies, wedding creation/celebration, Dashboard/Team and logout passed live checks. No invitation email was sent during deployment smoke testing. See outputs/vercel-demo-2026-10-21/REPORT.md for evidence and the retained disposable fixture.
