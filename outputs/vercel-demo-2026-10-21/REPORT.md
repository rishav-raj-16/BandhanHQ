# Vercel portfolio demo deployment — 2026-10-21

**Completed and smoke-tested:** https://bandhan-hq.vercel.app. Existing development database reused by explicit owner request.

## Deployment

- Public canonical URL: https://bandhan-hq.vercel.app
- Vercel workspace/project: `bhandan-hq/bandhan-hq`, Hobby, Next.js, repository root.
- Production branch: `dev`; deployed source `7812323`.
- Deployment: `dpl_HgQbLjsJhNKqpuTfMt87HYxniq3V`; Vercel status **Ready**.
- Owner explicitly approved reusing the current development Atlas database, preserving existing data, and storing the existing connection string/Resend key as sensitive Vercel environment variables before publishing.
- Ten variables entered as sensitive and Production-only. Canonical `AUTH_ORIGIN` matches the assigned HTTPS domain. A separate private rate-limit secret was generated. No `NEXT_PUBLIC_` secrets, NODE_ENV override, credential rotation or new demo database.
- `BANDHANHQ_VERCEL_DEV_DATABASE=true` allows only the explicitly approved Vercel/development combination in a production Node runtime. Normal production refusal and automated-test separation remain enforced. Existing Resend sender and recipient restrictions are unchanged.

## Verification

- 217 local tests passed; 43 Atlas tests intentionally skipped in this local command. No new full Atlas integration-suite run is claimed for this config-only change.
- ESLint and production build/typecheck passed.
- Read-only local check under the explicit production-runtime opt-in connected to the existing development database and verified all required auth, membership, invitation and handoff indexes. No indexes or records changed.
- Live landing and `/signin`: HTTP 200.
- Live anonymous `/api/v1/auth/session`: HTTP 401 with private/no-store caching.
- Foreign-origin login: HTTP 403 `ORIGIN_REJECTED`.
- Live database-backed login probe: HTTP 503 `DEPENDENCY_UNAVAILABLE`, sanitized message. Vercel request details show approximately 10.09 seconds of function execution, consistent with the configured database selection timeout. This does **not** verify authenticated product operation.
- Initial Chrome landing page rendered before database access was corrected. After the approved network change, a new disposable User/wedding/Bride Admin membership was created through normal public signup/setup UI and retained for verification. No existing accounts or weddings were reset/deleted; no live invitation email was sent. No inbox-delivery claim.

## Atlas connectivity issue and resolution

The owner signed into Atlas and opened its Network Access page. Read-only inspection found three individual-IP allowlist rules and no general access rule for Vercel's dynamic outbound traffic. This is consistent with the deployed connection timeout; it must be confirmed by a successful connection after an approved network remedy, rather than assuming deployment Ready implies database access.

The owner explicitly approved **“Allow for the demo, with no expiry”** after reviewing the proposed `0.0.0.0/0` rule and its project-wide scope. That rule was saved and observed **Active**, with the temporary toggle off. It permits connection attempts from any IPv4 address to this Atlas project, not exclusively Vercel; database credentials and TLS remain required. Existing individual-IP rules were preserved, and no credential/TLS changes were made.

A minimal database-backed request then returned the expected HTTP 401 `AUTH_INVALID_CREDENTIALS`, replacing the previous connection-timeout HTTP 503. Subsequent real signup, wedding transaction, authenticated reads and logout succeeded, confirming the network remedy resolved the observed deployment blocker. Narrow static outbound IP allowlisting remains a later production-hardening option.

References: [Vercel outbound-IP behavior](https://vercel.com/kb/guide/how-to-allowlist-deployment-ip-address), [Atlas access lists](https://www.mongodb.com/docs/atlas/security/ip-access-list/).

## Evidence

- [Prepared deployment](ready-for-deployment.jpg)
- [Deployment completed](vercel-deployed.jpg)
- [Production Ready and canonical domain](production-ready.jpg)
- [Live landing](live-landing.jpg)
- [Unsaved access-rule proposal](atlas-access-proposal.jpg)
- [Approved rule Active](atlas-demo-rule-active.jpg)
- [Live signup Welcome](live-signup-welcome.jpg)
- [Live creation celebration](live-creation-celebration.jpg)
- [Live Dashboard](live-dashboard.jpg)
- [Live Your Team](live-your-team.jpg)

## Final live verification and retained fixture

- Chrome: signup → signed-in Welcome → normal wedding setup → creator celebration → Start Planning → correct Dashboard with partner reminder → Your Team → refresh persistence → sign out to public landing. The date field used Chrome’s displayed day/month/year entry; an initial automation fill was rejected, then valid calendar entry succeeded without changing validation.
- HTTPS HTTP: real account signin 200; host-prefixed Secure/HttpOnly/SameSite=Lax cookie; authorized session 200; correct ADMIN/BRIDE workspace; scoped Team 200 with one creator member; private/no-store Dashboard 200; logout 200 and post-logout session 401. Foreign Origin remained rejected with 403.
- Test identity: Vercel Demo Check; safe User ID: 6ad866883de4cebe01869308; wedding: BandhanHQ — Vercel Demo Check; safe Wedding ID: 6ad8673bd77ecfe97a24d44e. One new creator membership retained; existing data preserved. Password/session/connection details remain private in ignored local files, not this report.
- Existing development accounts can sign in using their normal credentials because the demo intentionally shares that database. Browser sessions remain host-scoped. Current email allowlist/default Resend sender remain unchanged; no live send or delivered-email verification was performed in this deployment smoke test.
- Vercel production branch is dev. Future pushes to dev automatically deploy; ten sensitive variables are Production-only. Other branch previews are not configured to access shared database credentials. No paid plan/domain purchase or AWS setup was introduced.
- Browser control briefly timed out during navigation/screenshots; fresh state and independent HTTP evidence confirmed the successful outcomes. No transaction was blindly resubmitted after an uncertain creation result.

Local private environment files and all credentials are excluded from version control and this report. This is an owner-approved portfolio demo, not a declaration of real customer-production readiness. Separate production data/credentials/network policy and verified branded email remain future work.
