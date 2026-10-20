# BandhanHQ Phase 2A — implementation and verification

Date: 2026-10-19. **Phase 2A is implemented and verified within the approved development constraints, ready for user review. Four live invitation requests were accepted by Resend. Human inbox receipt remains unconfirmed; the user reported not receiving them yet. No custom domain is required for this development checkpoint.**

## Resume verification — 2026-10-20

Recovered the completed work after the usage-limit interruption. Fresh checks: 193 local tests passed, TypeScript passed, lint passed and whitespace checks passed. The 32 Atlas tests and production build are the previously verified results, not new runs today. No application source changed and no additional email was sent. The user’s last human receipt report remains “Not received yet.” Phase 2A is ready for development review, with receipt/link-client coverage explicitly unconfirmed. No Phase 2B, commit, push or deployment.

## Current outcome

Atlas is working after the user added the new internet connection's IP. The minimal development ping succeeded. All eight additive invitation/email indexes were applied and verified in bandhanhq_test and bandhanhq_dev. No indexes were dropped/replaced, no data repair was attempted and no existing test records were deleted.

193 local tests and all 32 real database integration tests pass. Lint, TypeScript and the final production build pass. Real HTTP authentication and invitation-authorization regressions pass. Controlled browser checks confirm real forms, persistence, truthful send-failure status, replacement history, revocation, Manager read-only access and existing Dashboard celebration/replay behavior.

The user superseded the earlier custom-domain plan with explicit authorization to retain BandhanHQ <onboarding@resend.dev>, compare the approved Gmail address with the provider-identified account mailbox, and send controlled invitations to that permitted account. The original gs0506823@gmail.com does not match the account mailbox identified by Resend: rishabhraj291@gmail.com. A controlled plain-address check returned HTTP 403 validation_error. Exact sanitized message: ‘You can only send testing emails to your own email address (<email>). To send emails to other recipients, please verify a domain at resend.com/domains, and change the `from` address to an email using this domain.’ The actual payload recipient was already plain, without a display-name wrapper. No sender, API key, domain or DNS change was needed.

Only the provider-identified account mailbox was added to the private explicit allowlist under the new authorization. Through the actual Team UI, Resend accepted four invitations to it: Bride Admin, a replacement Bride link, Groom Admin and Manager. UI and persisted EmailLog status remain provider ACCEPTED, not DELIVERED. The original Bride link was revoked by reissue, and the Groom link was explicitly revoked to test lifecycle behavior; the latest Bride replacement and Manager invitations remain pending/valid. All four requests used the existing default sender. The user answered ‘Not received yet’, so actual inbox receipt and received-email client/link walkthrough are not claimed.

Read-only provider metadata lookup returned HTTP 401 restricted_api_key: ‘This API key is restricted to only send emails’. No read permission, API key or security policy was changed. Resend-supported delivered+bandhanhq-phase2a@resend.dev and bounced+bandhanhq-phase2a@resend.dev generic, token-free provider simulation requests were also accepted. Their simulated events and human inbox delivery are not inferred from request acceptance. Evidence: live-provider-status.json and provider-simulation.json.

## Implementation summary

The existing Your Team UI now supports partner and Manager email forms, validation, inline errors, loading, synchronous double-submit locks, retained input/submission identity after recoverable failures and truthful send feedback. Admin-only Pending Invitations displays actual recipient, role/slot, issue/expiry, lifecycle, email outcome and revoke/reissue actions, with refresh and 20-row cursor pagination. Managers retain only the approved names/roles roster and do not request invitation details. Manager removal remains visibly unavailable.

Partner role/slot comes from the current authenticated Admin and opposite position, verified against ACTIVE membership occupancy. Saved Bride/Groom names do not count as joined organizers. Manager role is assigned by the server. Sending never creates a recipient User or Membership and never changes an existing Admin membership.

## Schema and index changes

organizer_invites implements weddingId, emailNormalized, role, conditional adminSlot, unique tokenDigest, PENDING/ACCEPTED/REVOKED/EXPIRED, expiresAt, inviter, reserved acceptance fields and timestamps. Additive fields: issuedAt, operationId, optional supersedesId and nullable replacementId. No TTL deletion is configured for invites; expiry is enforced from authoritative time/status on reads.

email_logs records ORGANIZER_INVITE send intent, inviteId, normalized recipient, actor, stable idempotency key, REQUESTED/ACCEPTED/FAILED/UNKNOWN, optional provider ID and normalized errorCode. Bodies, raw tokens and credential-bearing links are not persisted. UNKNOWN is an approved documented extension; REQUESTED after interruption is unconfirmed, never delivered.

Activities commit atomically with required invitation state and send intent. Actions: ORGANIZER_INVITED, ORGANIZER_INVITE_REVOKED and ORGANIZER_INVITE_REISSUED, containing wedding/entity/actor identifiers, action, outcome and time only. Wedding gains optional organizerInvitationRevision to serialize lifecycle/slot decisions, without default/backfill. Future Phase 2B acceptance must acquire this same lock and retain membership uniqueness constraints.

Verified indexes: unique digest; partial unique PENDING wedding+recipient; partial unique PENDING Admin wedding+slot; unique wedding+operationId; partial unique predecessor supersedesId; wedding+descending ID list; partial unique organizer-invite email log per invitation; partial unique string providerMessageId. db:invitation-indexes is explicit and additive; application startup does not create/synchronize indexes.

## Service, API and authorization

The wedding domain owns invitation service, repository, model, configuration and templates. Thin GET/POST/PATCH /api/v1/organizer-invites handlers share services. POST accepts strict kind/email/operationId; PATCH accepts action/id/operationId. Client wedding, inviter, role and slot claims are rejected. Identity/current ACTIVE Admin scope comes from the protected organizer cookie and current membership. Mutations recheck inside the serialized transaction. List reads recheck scope before returning a whitelisted DTO. Targets outside the wedding return 404. Managers and removed memberships cannot list/manage invites.

Existing exact Origin/Host checks, bounded UTF-8 JSON parsing, safe errors, private/no-store responses and durable HMAC counters are reused. No dependency, separate backend or external authentication library was added.

## Tokens, expiry, revoke and reissue

Generate 32 random bytes in request memory and persist SHA-256 only. Tokens never enter the organizer-facing DTO, Activity, logs or persisted email body. Expiry is exactly seven days from issuance and independent of TTL. Expired PENDING rows are materialized as EXPIRED when mutations need to release pending uniqueness.

Revoke is scoped/idempotent, invalidates the invitation and writes Activity once, without removing membership. Reissue atomically revokes/links the predecessor and creates a fresh digest/expiry, Activity and send intent. Only one successor is allowed per predecessor. Conflicting concurrent reissues return conflict. Same-operation retries do not issue another email. Accepted invites cannot change; expired/revoked invites may be reissued when recipient/slot constraints allow. History is retained.

Send only after transaction commit, never in retryable transaction callbacks. Stable provider identity is organizer-invite/<new invite ID>. Definite rejection leaves a valid pending invitation with FAILED email state. Ambiguity remains UNKNOWN without automatic retry. A crash before final outcome may leave REQUESTED; the UI calls it unconfirmed. Reissue is an explicit new link, invalidating its predecessor even if the replacement send fails. The UI warns to reconcile unknown outcomes first.

## Resend templates and link behavior

The working existing adapter is reused; its only transport extension is optional validated HTML alongside text. Sender configuration, 15-second timeout, stable provider identity, no-store, redirect rejection and no blind retry are preserved.

Responsive HTML/plain-text templates identify BandhanHQ DEVELOPMENT TEST, inviting organizer, wedding, Bride/Groom Admin or Manager role, UTC expiry, secure link and unfinished acceptance. Dynamic HTML is escaped. Links use existing trusted AUTH_ORIGIN, never request Host. The explicitly authorized real test mailboxes remain in private INVITE_TEST_RECIPIENTS; no unrestricted recipient policy was introduced. Blank allowlist disables sends; only development/test infrastructure is allowed in this preview.

Emails use /join#credential. The fragment avoids HTTP URL/referrer exposure. The client removes it before a same-origin POST /api/v1/organizer-invites/preview, which checks digest/status/expiry and returns generic validity only. No private details, token consumption, signup/signin handoff, membership activation or external analytics/resources are added. Reloading the clean URL requires reopening the original email. /join without a token and with a synthetic invalid token were verified in the browser; the fragment was removed to clean /join, a generic unavailable message appeared and no acceptance control was present. Valid/revoked/expired real-token validity is covered by the Atlas suite. A received-email client/link walkthrough remains unconfirmed.

## Limits and isolated QA

Defaults: 10 creation/reissue attempts per organizer, 3 per normalized recipient, per 3600-second fixed window. Environment settings INVITE_ORGANIZER_ATTEMPTS, INVITE_RECIPIENT_ATTEMPTS and INVITE_WINDOW_SECONDS are bounded/configurable. Invitation-specific HMAC namespaces reuse auth_abuse_counters. Counter errors fail closed. Authorized valid-shaped attempts count, including conflicts/replays; revoke/list do not send or consume those quotas. Fixed-window boundaries permit bursts.

The isolated local preview uses 127.0.0.1:3001, test database and host-separated cookies, preserving the user's localhost development session. Its process-only recipient threshold is six for controlled QA; default configuration remains three. Three new QA organizers and two weddings were provisioned in the test database. A Manager membership was explicitly seeded as test setup, not through invitation acceptance. Fixtures/history remain retained. Credentials are in ignored .env.phase2a-qa, absent from reports and source. scripts/provision-invitation-qa.ts is test-only and sends no email.

## Verification results

- Local: 193 tests passed. New cases cover authorization, strict validation, normalization, recipient restriction, digest storage boundary, safe DTOs, private transport/origin checks, throttles, post-commit send, failure/unknown outcomes, rollback-no-send, idempotent replay, HTML escaping, double clicks, loading and draft recovery.
- Database: all 32 cases across four suites passed. Nine invitation cases cover indexes, both opposite slots, seven-day expiry, digest-only storage, duplicates/concurrent new Manager issuance, no activation, transactional audit rollback, concurrent reissue/old-token invalidation, revocation, expiry, occupied slots, removed/Manager/anonymous and cross-wedding denial. All automated email is now persistently module-mocked.
- Real HTTP authentication: signup/automatic session, uniform failures, protected routes, CSRF, logout/post-logout denial and independent devices passed using the existing isolated harness.
- Real HTTP invitation authorization: Manager list/create/revoke/reissue 403, anonymous create 401 and cross-wedding target 404 passed, without email attempts.
- Lint and TypeScript pass; the current 193 local tests pass, including an added assertion that the adapter emits a plain recipient and rejects display-name-wrapped recipients. The final production build and 32 database tests passed with the unchanged application source earlier in this session. No deployment occurred.
- Browser: Bride sign-in → creator celebration → Start Planning/Dashboard → Replay → Back; Bride invites Groom with real persistence/definite failure; replacement through the shared service; UI revoke and history; Groom sees Bride form in separate wedding; Manager sees only roster; sign-out works. Actual UI sending for Bride/Groom/Manager and replacement reissue now shows provider acceptance. The reissue click tool reported an input timeout, but a fresh state read verified exactly one replacement and revoked predecessor; no duplicate retry was attempted.
- Responsive initial Team checks: 1440px, 390px and 320px, with no horizontal overflow. Viewport overrides were reset. Existing preview/evidence images remain available.

Screenshots: team-desktop.jpg, team-mobile.jpg, invitation-preview.jpg, team-revoked-live.jpg, manager-readonly-live.jpg, groom-invite-bride-live.jpg, team-email-accepted.jpg, manager-invitation-accepted.jpg and invitation-unavailable-clean.jpg. These show actual application data/state, not fabricated invitation records.

## Test incidents and limits

The first database run exposed a test isolation mistake: restoring beforeAll spies allowed THREE automated requests to synthetic example.invalid recipients to reach Resend. This violated the intended mocked-only boundary. Read-only email-log verification confirmed all three FAILED/PROVIDER_REJECTED, without provider acceptance. Persistent vi.mock transport now prevents automated provider calls, and the complete corrected suite passed. A separate assertion relying on retained mock call history was corrected using a test-process-only token variable; no raw token was persisted.

One early browser sign-in was submitted before hydration, falling back to native GET with a disposable QA password. Its URL was cleared and only the new Bride fixture password/authVersion rotated, invalidating its sessions. No real user credentials were used or changed. Subsequent sign-ins first verified interactive controls. Existing sign-in source remains unchanged as requested; no-JavaScript form hardening is a separate follow-up finding.

The earlier Atlas TLS alert 80 blocker is resolved after the IP update. TLS verification, network security, API keys and connection strings were not weakened/changed. Four provider-accepted invitation requests and accepted browser reissue are verified. Human inbox receipt, email-client appearance and received-email link behavior remain unverified; the user reported not receiving the emails yet. Provider metadata reads are unavailable with the existing send-only key. No human delivery claim, delivery webhook, automatic reconciliation or broader key permission was added.

## File inventory

New: scripts/provision-invitation-qa.ts; src/shared/organizer-invites.ts; src/server/wedding/invitation-models.ts, invitation-repository.ts, invitation-config.ts, invitation-email.ts, invitations.ts; src/app/api/v1/organizer-invites/route.ts and preview/route.ts; src/app/join/page.tsx and preview.tsx; src/components/wedding/team-invitations.tsx; scripts/manage-invitation-indexes.ts; tests/wedding/invitations.test.ts, invitations.integration.test.ts, invitation-routes.test.ts, invitation-ui.test.ts, invitation-authorization.test.ts; this report and three screenshots.

Modified for Phase 2A: tests/integrations/resend.test.ts (plain-recipient regression assertion); existing uncommitted src/components/wedding/team-screen.tsx, src/app/settings/team/team.css and tests/wedding/team.test.ts; src/server/wedding/models.ts (optional lock field); src/server/integrations/resend.ts (optional HTML); package.json (index command); scripts/run-database-tests.ts (new isolated suite); .env.example; private ignored .env.local (controlled recipient allowlist only); docs/01-PRD.md, 03-DATABASE-DESIGN.md, 04-API-DESIGN.md, 05-LOW-LEVEL-DESIGN.md, DEVELOPMENT-SETUP.md and PROJECT-STATUS.md.



## Preserved scope and next steps

Pre-existing unrelated edits were preserved. Phase 2A did not alter Sign In/Sign Up/Welcome/Create Wedding, wedding creation transaction, Dashboard shell, celebration artwork/motion/acknowledgement/transition/replay, or guest workflow placeholders. Existing regressions and the sampled live Dashboard/auth flows pass. No commit, merge, push or deployment.

The current user decision is to finish development with the default testing sender, restricted account-mailbox sends, mocked automated delivery and provider-supported simulations. That work is complete and ready for Phase 2A review; no custom-domain purchase or verification is a prerequisite. Human inbox receipt remains an explicit coverage limit and is not a reason to blindly resend. The isolated local QA server remains available for informational-link review. A branded verified domain/sender is a later production-readiness task. No Phase 2B or Dashboard reminder work is authorized.

Phase 2B remains unauthorized: recipient signup/signin handoff, email-matched invitation acceptance, membership activation, acceptance auditing and concurrency/security/browser tests. Manager membership removal and the Dashboard partner reminder remain separate work. No queues, background reminder jobs or webhook delivery claims were added.

Provider references: [Resend supported simulation addresses](https://resend.com/docs/dashboard/emails/send-test-emails), [provider error semantics](https://resend.com/docs/api-reference/errors), [sent-message metadata endpoint](https://resend.com/docs/api-reference/emails/retrieve-email). The request acceptance/rejection and restricted-key observations above come from actual sanitized responses, not inferred inbox behavior.

## Final Phase 2A review verification — 2026-10-20

Read-only review reconfirmed seven-day authoritative expiry, 32-byte random tokens stored only as SHA-256 digests, current ACTIVE Admin authorization, strict trusted wedding scoping, duplicate/idempotency constraints and serialized concurrency. The nine invitation database cases cover hashing/expiry, both Admin slots, Manager/anonymous/removed/cross-wedding denial, duplicate/concurrent submission, transactional rollback, reissue invalidation and revoke lifecycle. Reissue explicitly asserts that the old token no longer validates; revoked tokens are also rejected by the shared PENDING-and-unexpired validity predicate. Invitation operations insert no recipient User or ACTIVE Membership; explicit QA fixture provisioning is separate.

Provider ACCEPTED remains distinct from DELIVERED/human receipt. Definite rejections and unknown outcomes preserve invitation state, emit safe feedback and do not trigger blind automatic retries. The preview strips the URL fragment, returns generic validity only and offers no signup/signin/acceptance or membership activation. Browser checks covered missing/invalid tokens and clean URLs; valid/revoked token checks run against Atlas. Actual inbox receipt and a received-email link walkthrough remain unconfirmed.

Since the preceding database/build verification, only a plain-recipient regression assertion, documentation and the explicitly authorized private recipient allowlist changed; application source did not. To meet the final review request conservatively, both checks were rerun: all 32 database tests passed across four suites, and the production build passed. The latest local suite remains 193 passed, with TypeScript/lint passed. No code modification, live email resend, Phase 2B implementation, commit, push or deployment occurred during this review.
