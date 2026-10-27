# BandhanHQ V1 — Guests + Invitations + RSVP implementation report

Date: 2026-10-27. Owner accepted the completed module/refinements and authorized commit/push to dev. Final pre-push verification: 313 local tests, repository lint, TypeScript and production build passed. Latest guest Atlas suite: 26 passed with mocked transport; prior full regression suite: 99 passed. No additional live email, AWS provisioning, billing changes or webhook setup performed. Earlier checkpoint evidence below is historical where superseded by follow-ups.

## Implemented features

1. Individual/family GuestParty CRUD, primary contact, optional email/phone/relationship, Bride/Groom/Common side, private organizer notes, default headcount and per-event overrides. Versioned edits, soft deletion, literal search, filters, 30-row pagination and truthful wedding-wide statistics.
2. Validated CSV import (100 rows/256 KiB), idempotent creation, exact-party duplicate prevention without banning shared emails; additive bounded bulk event assignment (25 parties), selected reissue/email (10 parties), per-recipient outcomes and no import-triggered email.
3. Explicit create/copy/send/reissue/revoke actions. New raw links available only immediately; digests only in persistence. Non-expiring V1 invitation credentials, generation-based revocation of all prior links and sessions, preserved RSVP/audit history, no recoverable token store.
4. Separate seven-day database-backed guest sessions, secure HttpOnly cookie, bootstrap→clean URL, account-free premium invitation page. Own invited event projection and safe restricted Primary Event information; no guest organizer account/access, no private notes/contact leakage.
5. Embedded per-event Pending/Attending/Not Attending, bounded integer attendee counts, optional message, confirmation/update UX, current-membership organizer corrections and event attendance reports. Concurrency conflicts are explicit; no count truncation, no deletion of responded assignments without a deliberate reset. Identical response retries are safe.
6. Existing Resend transport/sender, plain recipients, durable intents, provider acceptance versus failure/unknown versus delivery telemetry. Durable application deduplication beyond 24 hours, one claim per credential generation, no blind automatic retries, signed tagged callback reconciliation, timestamp-aware/idempotent callback processing, actual visit-driven Viewed state. Owner-approved sending to any valid recipient, with automated tests mocked and normal send abuse limits.
7. Optional single overall JPG/PNG/PDF card ≤10 MiB: scoped direct presigned S3 upload, server completion checks size/MIME/signature/version, concurrent-replacement protection, old card retained on failure, replacement/removal/download UI, current immutable-version attachment reads. Unconfigured storage is honest and never blocks digital invitations or RSVP.
8. Real Dashboard party/list headcount/response metrics and per-event attendance; working Guest/Invitation links; existing Events, Tasks, partner reminder and creator celebration retained. No fake product guest/RSVP records or redesign of unrelated modules.
9. Authorization, cross-wedding concealment, ACTIVE Manager revalidation, same-origin mutation protection, bounded request bodies including escaped Unicode, private responses, guest throttling, durable audit, additive index tooling, automated tests and tester/setup documentation.

## Verification

- Local suite: **306 passed**, 99 database tests intentionally skipped in the local-only run (44 passing files, nine skipped). The database tests are executed separately.
- Repository ESLint and TypeScript passed. The final production build passed after all runtime changes, including the last Dashboard label correction; its four focused Dashboard view tests passed.
- Atlas: earlier complete run **97/97 passed** before two additional concurrency cases; the added guest suite subsequently **25/25 passed**. A later complete 99-case run had **98 pass and one five-second Dashboard timing timeout**, not an assertion mismatch. The runner now uses a bounded 15-second timeout for remote Atlas cases; the final complete rerun passed **99/99**, nine test files, in 154.13 seconds. No unresolved test failures.
- An earlier guest list aggregation defect found by Atlas tests (`$ROOT` instead of `$$ROOT`) was fixed and the previously failing test passed. A Svix 2.9 verification return-value compatibility issue was found by a real signature test and fixed by verifying raw bytes before parsing JSON. Neither remains an unresolved defect.
- S3 checks used the official SDK integration with mocked presigner/HEAD/object responses; they cover organizer authorization, foreign reservation denial, size mismatch, missing versioning, file signature rejection, successful metadata commit, old-card retention, download authorization and optimistic removal. **No real S3 IAM/CORS/storage test was executed.**
- Email tests mock network outcomes; Svix signatures are generated/verified cryptographically and callback persistence uses Atlas. **No fresh live email was sent; no inbox-delivery claim. No hosted callback was configured or exercised.** Existing branded domain verification had been checked read-only earlier on 2026-10-27.
- New indexes were applied/verified additively in both existing development and isolated test databases. No database, collection, index or pre-existing record was dropped. Test fixtures are retained only in the isolated test database; they use QA labels and invalid test domains. Existing unrelated untracked work was preserved.

### Browser checks executed

- Existing authenticated isolated QA wedding, normal desktop viewport: create email-less QA family, four people, two assigned events with one allowance of two; edit form accepts continuous text input and saves without sending.
- Issue/link preview: protected guest bootstrap redirects to `/invitation`, with no signup or raw credential in the content URL. Correct party/couple/invited events shown. Primary Event has basic information/YouTube link, no private venue or RSVP; other events remain hidden.
- Actual Atlas-backed RSVP: two attending at Haldi, independent decline at Sangeet; confirmation and update controls persist. Organizer correction from two to one updates reports and Dashboard; private notes remain organizer-only.
- Revoke: existing guest session becomes unavailable with the safe “ask hosts for a current invitation” experience. Historical responses remain visible to organizers.
- Organizer reports show one party/four people, event-specific attendance and independent decline. S3 upload control honestly disabled while unconfigured. Existing Dashboard Events/Tasks/Replay remain present, and real guest metrics work.
- Responsive measurements: guest invitation at 390px override measured client/scroll 375/375; organizer invitation page at 390px 375/375 and 320px 305/305. No horizontal overflow in sampled states. Full accessibility/cross-browser manual coverage is not claimed.

## Evidence

![Digital invitation](invitation-desktop.png)

![Organizer invitation reports](invitations-desktop.png)

Guest Management evidence: `guests-desktop.png`. Other evidence: `invitation-mobile.png`, `invitations-mobile.png`, `organizer-rsvp-desktop.png`, `revoked-invitation.png`, `dashboard-guests-desktop.png`. These show only isolated QA records and clean guest URLs, not invitation credentials.

## Routes, models and files

- New organizer pages `/guests`, `/invitations`; guest content `/invitation`; protected bootstrap `/i/[token]`.
- New APIs `/api/v1/guests` (GET list/POST strict commands), `/api/v1/guests/bulk`, `/api/v1/guests/card`, `/api/v1/guest/invitation`, `/api/v1/guest/rsvp`, `/api/v1/guest/card`, `/api/v1/webhooks/resend`.
- New collections/models: GuestParty (`guest_parties`), GuestSession (`guest_sessions`), GuestEmailLog (`guest_email_logs`), GuestEmailEvent (`guest_email_events`), WeddingCardUpload (`wedding_card_uploads`), GuestRateLimit (`guest_rate_limits`). Shared `activities` gains guest audit records. Existing Wedding gains optional weddingCard metadata. No separate RSVP/Family/guest-account model.
- New implementation: `src/shared/guests.ts`; `src/server/guests/{models,service,access,bulk,http,storage,webhook}.ts`; `src/components/guests/{guests-content,invitation}.tsx`; guest pages/styles and route handlers listed above; `scripts/manage-guest-indexes.ts`; `tests/guests/{rules,webhook,http,integration}.test.ts`.
- Modified integration: `src/components/auth/session-check.tsx`, Dashboard shell/overview view, Dashboard service/shared type, Wedding model, Resend adapter (optional non-sensitive correlation tags), Next private page headers. Existing authentication, Events, Tasks and organizer invitation business logic are preserved.
- Dependencies: official `@aws-sdk/client-s3`, `@aws-sdk/s3-presigned-post`, `@aws-sdk/s3-request-presigner`, `svix`; package manifest/lock updated using pinned pnpm 10.34.6. Database runner includes guest tests and a bounded remote timeout.
- Documentation/config templates: all five canonical docs record approved gate resolutions, PROJECT-STATUS records this checkpoint, `.env.example` contains placeholders only; `docs/GUESTS-IMPLEMENTATION.md` defines decisions/contracts and `docs/GUESTS-SETUP.md` provides secure AWS/Resend setup. No local secret file was committed or exposed.

## External setup and known limitations

- Follow [GUESTS-SETUP.md](../../docs/GUESTS-SETUP.md) for exact private bucket/IAM/CORS/versioning/environment setup and signed Resend webhook configuration. No AWS billable resources were created. Card delivery is **awaiting external setup**, not live verified.
- Guest email has no application recipient/environment gate. Existing sender/domain is reused; obsolete test-mode settings are ignored. Automated tests mock transport. This work did not change Vercel settings or explicitly deploy.
- An uploaded overall card is visible to all valid guests; keep event-restricted addresses off it. PDFs download as attachments. Issued signed downloads may outlive revocation/removal by up to 60 seconds. Old/replaced/orphan S3 versions are not permanently deleted by the app; retention cleanup requires a reviewed plan.
- A new link can only be copied immediately. Lost responses or later re-delivery need explicit reissue, intentionally invalidating older links/sessions. No scheduled email retries/background reminders; unknown sends need provider reconciliation/signed callback replay before deliberate recovery.
- Parties have headcounts, not individual attendee-name records. Event allowances are bounded, RSVP is party/event-specific, reports are not unique-person totals across celebrations. Invitation response lifecycle records historical activity rather than proving all events have replies.
- No gallery/guest photo upload, designer/generated PDF, WhatsApp/SMS, general announcements or new organizer membership workflow. Other canonical Deferred decisions remain Deferred.
- No fresh exhaustive browser regression of every existing flow; existing suites cover Events/Tasks/auth/organizer invitations and sampled browser Dashboard integration remains intact. Full manual plan: [MANUAL-QA.md](MANUAL-QA.md).

## Final verification record

Final verification: **306 local tests passed; 99/99 Atlas integration tests passed; repository lint, TypeScript and final production build passed.** The 99 database tests skipped by the local-only command all ran successfully in the separate isolated Atlas suite. The final Dashboard-only presentation follow-up passed its four focused view tests, lint and the final build. No application code changed after that build; subsequent changes are verification documentation only. No unresolved test failures.

The existing authentication, organizer invitations, Events, Tasks and Dashboard regression suites passed. Browser verification and external-service limits are itemized above; no real cloud/inbox checks are implied. Full path inventory: [FILES.md](FILES.md). No commit/push/deploy was performed.


## Invitation feedback follow-up — 2026-10-27

Read-only inspection of the reported development party found zero assigned events, no credential and no send log/provider ID; invitation issuance was rejected before Resend. Local guest email is also in default test mode without an allowlist. No actual recipient was emailed or configuration changed. Customer status cards and inline progress/results/errors now explain both cases beside party actions. Main actions and pause/remove controls are separated.

12 focused UI/status/transport tests and all 26 guest Atlas integration tests passed, using mocked email. Browser reproduced no-event preflight guidance, then assigned an event only to a test fixture and verified explicit test-mode refusal without contacting Resend. Customer-facing status is no longer a raw enum log. Screenshot evidence: invitation-missing-events-guidance.png, invitation-customer-feedback-desktop.png and invitation-customer-feedback-mobile.png; mobile client/scroll 375/375. Existing 99-test full regression evidence predates the additional no-event case.

Final follow-up checks: focused lint and final production build/TypeScript passed after the action grouping and feedback changes. No runtime code changed afterward. No commit, push, deployment, configuration change or live send.


### Stale warning correction

Transient invitation feedback is cleared on Edit party and successful save; old page messages are cleared when opening edit. Regression verifies a no-event warning does not return after edit/cancel. Three focused UI tests, TypeScript and lint pass; persistence and email behavior unchanged. No commit/push/deploy.


## Guest recipient restriction removal — owner approved 2026-10-27

Removed the guest recipient/environment gate entirely; explicit authorized sends can reach Resend for any valid email. Old GUEST_EMAIL_MODE/GUEST_TEST_RECIPIENTS values are ignored; templates/current setup instructions updated. Earlier test-mode refusal screenshots and text are historical. No private/cloud configuration changed. Normal security/entitlement, abuse limits, idempotency and uncertain-send handling remain. Automated integration tests use mocked fetch by default and verify multiple arbitrary valid recipients reach the mocked provider. 37 local guest/transport tests, all 26 guest Atlas cases, lint, TypeScript and production build passed. No actual email/inbox test or commit/push/deploy.
