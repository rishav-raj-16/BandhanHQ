# BandhanHQ Project Status

Last updated: 2026-10-15

## Purpose and maintenance

This document records development progress, completed milestones, verification, and work explicitly paused or postponed. It is not a product backlog or a replacement for the canonical design documents (`01-PRD.md` through `05-LOW-LEVEL-DESIGN.md`). Visual guidance lives in `DESIGN.md`.

Update this document alongside meaningful implementation changes or important changes in work status. Distinguish approved designs, implemented work, and verified behavior. Record only checks actually performed; do not treat a UI preview as a completed backend feature.

The milestone entries below summarize work completed before this document was created. Their recording date is not necessarily their original implementation date.

## Current state

- The approved Next.js scaffold and public landing page are implemented.
- Standardized visible authentication labels to Sign In / Sign Out. `/signin` is the canonical sign-in page; `/login` redirects there for compatibility. Updated navigation, protected-page redirects and HTTP verification expectations; auth API paths remain unchanged. Lint, typecheck, 36 local tests and production build passed; Atlas integration tests were not rerun for this naming change.
- Manual QA D01 is fixed: logout notifies other same-browser protected tabs to hide stale confirmation and revalidate with the server. The user confirmed the corrected behavior works on 2026-10-14.
- Sign-in and signup pages validate organizer sessions server-side and redirect authenticated users to `/auth-check`; the landing page remains public.
- The landing page follows the selected Stitch design, with responsive layouts and illustrative wedding data.
- Landing-page previews and coming-soon interactions do not implement organizer or guest product workflows.
- The server-only database foundation and organizer login/logout flow are implemented and verified against the development-only Atlas cluster and separate automated-test database.
- `/signup` creates an organizer and signs in automatically; `/signin` handles existing accounts (`/login` redirects there). `/auth-check` now shows the approved Luxury Edition welcome UI with the actual organizer name and existing Sign Out/session protection. Create Your Wedding is a coming-soon preview; wedding creation, membership routing and dashboard/onboarding are not implemented. Recovery remains postponed.
- The repository is on `dev`, tracking `origin/dev`. Deployment status is not established by local build verification.

## Completed milestones

### Luxury Edition protected welcome screen — 2026-10-15

- Replaced the temporary authentication confirmation display with the selected Stitch Luxury Edition design: warm canvas, plum/gold heading, framed SVG ring/arch artwork, signed-in header, supporting feature highlights and invitation guidance. Artwork is local code, with diamond tops on both rings; no additional package or remote asset dependency.
- Reused session verification, server-derived organizer name, Sign Out and cross-tab logout protections at the existing `/auth-check` destination. Create Your Wedding opens the existing coming-soon dialog and writes no wedding/membership data.
- Lint, typecheck, 36 local regression tests and production build passed. Manual browser visual review and 12 Atlas integration tests were not rerun for this change.

### 1. Initial project scaffold

Recorded: 2026-10-12. Commit: `7b15e8c`.

- Established Next.js App Router, TypeScript, Tailwind CSS, and ESLint in the existing repository using pnpm and the `src/` source root.
- Added application layout, initial development placeholder, project configuration, lockfile, `.gitignore`, and `.env.example`.
- Preserved repository documentation and standardized the canonical document paths. Low-Level Design is available in `05-LOW-LEVEL-DESIGN.md`.
- Established scripts for development, production build/start, lint, and TypeScript checking.
- Scaffold verification completed with lint, TypeScript checking, and a production build.

### 2. Public landing page

Recorded: 2026-10-12. Commit: `5c18688`.

- Replaced the scaffold placeholder with the approved Stitch-based BandhanHQ landing page.
- Added the hero/workspace preview, feature overview, how-it-works section, team roles, guest invitation preview, financial preview, sample gallery, final call to action, and footer.
- Added local branding/photo assets, local fonts and their licenses, reusable landing icons, mobile navigation, gallery preview filters, and coming-soon dialogs.
- Refined the team preview into individually highlighted rounded rows and the celebration card into an inset plum header, shaded event-specific RSVP panel, numbered event rows, and compact action tiles.
- Kept sample data and preview controls separate from real product behavior. No authentication, RSVP persistence, uploads, invitation downloads, payment recording, or other backend workflows were added.
- Verification completed: lint, TypeScript checking, production build, and desktop/mobile browser review. Narrow layouts were checked for horizontal overflow; preview controls, navigation, and gallery filters were exercised.

### 3. Organizer authentication foundation and login/logout — 2026-10-13

- User approved a dedicated development Atlas cluster, separate `bandhanhq_dev` and `bandhanhq_test` databases, and separately provisioned production infrastructure later.
- Added lazy validated server configuration, a shared connection/promise with safe failure messages, disabled automatic index/collection creation, read-only database ping/index inventory commands, and focused Node/Vitest foundation tests.
- Added `.env.example` configuration and `DEVELOPMENT-SETUP.md` with Atlas permissions, network access, local secret handling, and controlled index precautions.
- Added Mongoose, Zod, `server-only`, matching `@next/env`, Vitest, and tsx. Node requirement is now 22.12 or newer for the installed test tooling; local runtime is Node 24.
- Implemented the simplified login brand panel, organizer identity/session models, Argon2id verification, offline creation-password blocklist, durable email/network throttling, safe HTTP adapters, and protected confirmation/logout page. Landing-page login links open `/login`.
- Added interactive hidden-password development account creation and controlled additive index setup. Applied/verified the six required indexes in both development and test databases. No existing databases, collections, indexes, or user records were dropped/recreated.
- Sessions contain only token digests, expire after seven days without renewal, support multiple devices, and validate current user credential version. Normal logout revokes the current session and clears its cookie; no active wedding membership is required for the test page.
- `.env.local` contains the user's private connection settings. After refreshing Atlas IP access, development ping succeeded on 2026-10-13. Subsequent controlled index setup and isolated test writes verified database access; the earlier TLS issue is resolved. No database/collection was dropped.
- Verification: lint, TypeScript checking, 15 local tests and 6 real Atlas persistence/API tests passed. Full running-server HTTP verification passed for login cookies, protected redirects/access, uniform errors, CSRF rejection, logout, post-logout rejection and separate-device sessions. Test fixtures were removed by scoped deletion, never database/collection drops.
- Desktop/mobile browser review checked layout, password visibility, recovery placeholder, actual invalid-login feedback, and anonymous protected-page redirect, including 320/390px overflow checks. The user subsequently confirmed successful sign-in to the protected confirmation page and smooth logout using the development test organizer in their own browser. This confirms that manual flow; it does not establish manual verification of every session/security edge case covered by automated tests.
- The development account command was verified interactively. At the user's explicit request, a test organizer was subsequently created in `bandhanhq_dev` using hidden password input and shared Argon2id hashing. No password is recorded in source/documentation, no production/default account exists, and no wedding membership or bypass was added.
- Local Argon2id hash-plus-verify measurements were 27–36 ms over five runs; production runtime tuning remains required. The offline blocklist is finite and not an exhaustive breach lookup. Reset/session invalidation support exists via user credential version, but the reset workflow is not implemented.
- Production build passed during implementation; the current configuration still rejects production database use pending separately provisioned infrastructure. Local `.env.local` auth settings were added without exposing credentials and remain ignored by Git.

### 4. Organizer signup — 2026-10-14

- User approved a signup page matching the completed login layout, with automatic real sign-in and temporary `/auth-check` redirect. Signup creates no Wedding, Membership, role or email-verification workflow.
- Added name/email/password/confirmation fields, independent visibility toggles, Unicode password guidance, validation feedback, Create Account and Sign in links. Login and signup share the existing brand/ring/logo/form shell; landing-page Start Your Wedding links now open `/signup`.
- Added the signup Route Handler and shared identity service flow. User and initial session commit in one service-owned transaction; a failed session insert rolls back account creation and returns no cookie. Canonical-email uniqueness prevents concurrent duplicates and preserves existing credentials.
- Reused normalization, 15–128-code-point creation policy, offline blocklist, Argon2id, token/cookie handling, fixed seven-day expiry, protected page and logout. Confirmation is never persisted. Signup has separate durable email/network throttle keys with configurable 5/20 attempt defaults per existing 900-second window.
- Verification passed: lint, TypeScript, production build, 18 local tests and 12 real Atlas tests. Signup-specific checks cover automatic session establishment, no role/wedding writes, canonical duplicates/races, transaction rollback/no cookie, validation/blocklist, CSRF and separate throttling.
- Running-server HTTP verification passed for signup/automatic sign-in and the existing login/logout flow. Browser verification passed for mismatched confirmation feedback, real signup → protected confirmation → logout, visibility controls and 320/390px overflow checks. Random browser/HTTP fixtures were confined to `bandhanhq_test` and removed by scoped deletion; no database or collection was dropped.
- No packages, new indexes, onboarding or dashboard were added for signup. The normal development server was restored to `bandhanhq_dev` after testing.

### 5. Authentication refinements, review and manual QA — 2026-10-14

- Changed auth JSON decoding to reject malformed UTF-8 with `INVALID_REQUEST` (400), rather than silently replacing bytes before password validation. Existing password Unicode checks remain in place; this implements the documented baseline without changing product behavior.
- Added regression coverage for distinct invalid password bytes and exact preservation of valid Unicode passwords across streamed byte boundaries.
- Verification: 14 focused transport/password/signup tests and lint for the changed TypeScript files passed. Repository-wide TypeScript checking reported existing database-script/Mongoose and test-assertion typing errors; no diagnostics target the new decoder or regression tests. No database writes or external services were needed.
- Added server-side redirects from `/login` and `/signup` for valid sessions, preserving the public landing page. Navigation tests cover valid, absent/invalid sessions and dependency failures. The implementation chat reported 29 local tests, lint, TypeScript and production build passing for this change.
- Independent manual QA in the in-app browser recorded 40 passing scenarios, D01 as the sole failure, and 6 blocked/unverified cases before the D01 fix. Covered registration, validation, canonical duplicates preserving existing credentials, wrong-password rejection, password visibility/whitespace, automatic sign-in, re-login, refresh and same-browser tab persistence, signed-in redirects, logout, and protected access after logout. Evidence and reproduction details are in [the QA report](../outputs/auth-qa-2026-10-14/REPORT.md).
- D01 is closed: successful logout broadcasts a credential-free notification; other protected tabs hide success immediately and revalidate. Older responses cannot restore stale success UI; focus/history checks remain. The implementation chat reported 35 local tests, lint, TypeScript and production build passing. The user confirmed the fix works on 2026-10-14; the manual tester's earlier failure remains historical evidence, not the current defect state.
- Code Review & QA completed repeated independent read-only reviews of staged, unstaged and untracked changes. The malformed UTF-8 finding was fixed; subsequent reviews found no actionable issues, including in session redirects and cross-tab logout. Reviewer TypeScript checks could not confirm a clean result because local transitive dependency types were unresolved; this differs from the successful implementation-chat checks and is retained as a verification limitation.
- The 12 Atlas integration tests passed during signup implementation but were not rerun for the redirect or D01 fixes. The latest manual pass did not verify exact 320px rendering (actual viewport was 458px), separate browser/profile isolation, seven-day expiry/full browser restart, forced outage/throttle thresholds, complete keyboard/accessibility coverage, or persisted signup at exact password length/Unicode boundaries. These remain coverage limits, not confirmed defects or newly approved work.
- Consolidated implementation, manual-testing and code-review evidence on 2026-10-14. The user confirmed current flows work and authorized committing/pushing the current changes. Production deployment remains unverified.
- Fresh pre-push verification on 2026-10-14: all 35 local tests and repository lint passed; 12 database integration tests were skipped. TypeScript passed with installed dependency access outside the filesystem sandbox, resolving the earlier reviewer verification limitation. No new browser, Atlas or production-build run was performed during consolidation; previously reported build results remain attributed to the implementation chat.

### 6. Welcome-screen identity correction — 2026-10-15

- Fixed the review finding where a restored protected page could show the previous organizer's name after switching accounts. Successful session revalidation now reads the current server-returned name before displaying the welcome screen; missing identity keeps the screen hidden.
- Preserved revalidation race protection through asynchronous JSON parsing, so an older identity response cannot replace a newer account's display.
- Added regression coverage for history restoration after account switching, late identity responses, and missing identity. All 39 local tests, lint for the changed components/tests, and repository TypeScript checking passed; 12 database integration tests were skipped. The user confirmed completion of local manual verification on 2026-10-15.
- This corrects display behavior using the existing session contract; canonical product, database and API requirements remain unchanged. The user accepted the current changes and authorized committing/pushing to `origin/dev`; database integration tests were not rerun because persistence and server-side authentication behavior are unchanged.

## In progress

No feature implementation is currently recorded as in progress. The user has accepted the current authentication flows; D01 and the UTF-8 review finding are resolved.

## Explicitly paused or postponed work

- Password recovery: explicitly postponed again by the user on 2026-10-14 after initial recovery planning. The user approved a 30-minute single-use reset link and return to Sign In after reset, with existing sessions and other reset credentials invalidated. No recovery implementation or email setup was performed; Resend setup is still required. Its login-page control remains coming soon. Resume only when the user requests it.

Add an entry here only when work we are actively doing is explicitly paused, blocked, or reprioritized. Include the item, reason, date, and what would allow it to resume. Do not copy all unimplemented features or Deferred decisions from the design documents into this section.

## Next approved step

Authentication work is accepted for publication to `origin/dev`. Await a new scope decision before password recovery, dashboard, onboarding or other features.

## Status history

- 2026-10-12: Created this progress record with the scaffold and landing-page milestones. Agreed that pending entries represent explicitly paused or postponed work, rather than the remaining V1 scope.
- 2026-10-13: Began the approved authentication foundation using development-only Atlas infrastructure; production remains separately provisioned.
- 2026-10-13: Implemented and verified organizer login/logout and the temporary protected test page; recorded concrete technical baselines in the LLD/Database Design and usage in the development setup guide.
- 2026-10-13: Refined login ring motif with inverted triangular tops and made login-header home links target `/#top`. Browser verification confirmed return to scroll position 0 after navigating from the gallery. Investigated user-reported development hydration overlay: screenshot shows injected `data-temp-mail-org`/inline-style attributes absent from our source and clean in-app browser. User's extension-enabled browser needs rechecking with the relevant temporary-email/autofill extension disabled for localhost; no hydration-warning suppression was added.
- 2026-10-14: Completed approved signup with automatic session establishment and shared login styling; password recovery remains explicitly postponed.
- 2026-10-14: Investigated a reported intermittent extra password-reveal eye. Auth source defines only Show/Hide; added scoped suppression for Edge's native `::-ms-reveal` control across signup/login. Extension-injected controls cannot be identified from the report alone; password-manager autofill is preserved.
- 2026-10-14: Consolidated all three project chats, closed D01 with user confirmation, recorded the UTF-8 fix and subsequent clean reviews, and preserved verification limits. User authorized committing and pushing the current code and status update to `origin/dev`.
