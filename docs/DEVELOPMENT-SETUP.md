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

Signup/login/logout, identity/session models, Argon2id, durable throttling, `/signup`, `/login`, and protected `/auth-check` are implemented. Recovery remains a coming-soon workflow. No actual dashboard/onboarding is implemented.

## Try login locally

1. Keep `BANDHANHQ_ENV=development` in `.env.local`. `AUTH_ORIGIN` must match the browser origin, initially `http://localhost:3000`, without a trailing slash.
2. A random `AUTH_RATE_LIMIT_SECRET` was generated locally without printing it. Keep it out of Git. Another checkout needs its own private random value of at least 32 characters. `.env.example` lists configurable 5/50-attempt, 900-second defaults.
3. Run `pnpm auth:create-dev-user` in an interactive terminal. Enter name, email, and hidden password twice. Use 15–128 Unicode code points and avoid common/blocklisted passwords. No default credentials exist; existing users are never overwritten. Non-development use and credential arguments are refused.
4. Run `pnpm dev` and open `http://localhost:3000/login`. Success opens the protected test page without requiring membership; Log Out revokes that session and returns to `/`.
5. Missing accounts/wrong passwords share one error. Throttling requires waiting for the window; server restart does not clear durable counters. All local attempts share a network bucket.

You can now create your own account through `/signup` instead of the development command. Successful signup automatically signs in and opens `/auth-check`; no wedding or role is created. Signup applies the same password policy and uses its own 5-email/20-network attempt limits per 900 seconds. Configuration names are in `.env.example`; defaults work with the existing private auth configuration. `pnpm test:db` includes real signup transactions, duplicate races, rollback and validation tests. `test:auth-http` checks the test-runtime response marker before fixture writes and verifies signup's automatically established session as well as login/logout. All automated writes are confined to the separate test database.

`pnpm test:auth-http` verifies the running Next.js HTTP flow with random credentials held only in memory. Run it with `BANDHANHQ_ENV=test` against a server also explicitly started with `BANDHANHQ_ENV=test`. It cleans up only its own test-user/session/email-counter records. Restore the normal development server afterward. Browser smoke review is separate; no Playwright framework was installed.

Production still needs its separately configured database, controlled indexes, HTTPS trusted origin, ingress review, and Argon2 runtime tuning. A production build does not provision these.
