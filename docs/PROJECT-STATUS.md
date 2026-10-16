# BandhanHQ Project Status

Last updated: 2026-10-16

## Purpose and maintenance

This document records development progress, completed milestones, verification, and work explicitly paused or postponed. It is not a product backlog or a replacement for the canonical design documents (`01-PRD.md` through `05-LOW-LEVEL-DESIGN.md`). Visual guidance lives in `DESIGN.md`.

Update this document alongside meaningful implementation changes or important changes in work status. Distinguish approved designs, implemented work, and verified behavior. Record only checks actually performed; do not treat a UI preview as a completed backend feature.

The milestone entries below summarize work completed before this document was created. Their recording date is not necessarily their original implementation date.

## Current state

- The approved Next.js scaffold and public landing page are implemented.
- The approved celebration is integrated on local `dev`: creator-only first visit, server acknowledgement, SVG handoff into the permanent keepsake and voluntary Replay with Close/Escape. Legacy weddings skip automatic celebration and may replay. The experimental worktree remains separate. See [celebration integration notes](CELEBRATION.md).
- Authentication UI uses Sign In / Sign Out; `/signin` is canonical and `/login` remains a compatibility redirect. Auth API paths are unchanged.
- Manual QA D01 is fixed: logout notifies other same-browser protected tabs to hide stale confirmation and revalidate with the server. The user confirmed the corrected behavior works on 2026-10-14.
- Sign-in and signup pages validate organizer sessions server-side and redirect authenticated users to `/auth-check`; the landing page remains public.
- The landing page follows the selected Stitch design, with responsive layouts and illustrative wedding data.
- Landing-page previews and coming-soon interactions do not implement organizer or guest product workflows.
- The server-only database foundation and organizer login/logout flow are implemented and verified against the development-only Atlas cluster and separate automated-test database.
- `/signup` creates an organizer and signs in automatically; `/signin` handles existing accounts (`/login` redirects there). `/auth-check` shows the approved Luxury Edition Welcome for users without ACTIVE membership. Successful wedding creation and returning ACTIVE members open `/dashboard`; `/workspace` is a compatibility redirect. The Dashboard shell uses persisted wedding identity and honest unavailable module states. The user accepted the celebration experience and confirmed both closing-transition fixes on 2026-10-16; further manual testing is starting before their planned push. Planning modules and password recovery remain unimplemented.
- The accepted sign-in/welcome-screen changes are committed and pushed on `dev` at `8e27c26` (matching the local `origin/dev` tracking ref, verified 2026-10-15). Production deployment remains unverified.

## Completed milestones

### P2 review fix — modal lifetime follows session verification — 2026-10-16

- When session verification blocks the page, `SessionCheck` now unmounts the Dashboard experience rather than only hiding its ancestor. Existing cleanup closes the initial/replay native modal, cancels any active SVG flight and restores scrolling, allowing verification/error feedback to remain accessible. Recovery mounts only after successful verification; interruption does not acknowledge or dismiss the creator experience persistently.
- Kept onboarding setup forms mounted with stable keys so failed/background/history verification does not discard drafts. Existing server authorization, race checks, acknowledgement and replay behavior are unchanged.
- Added regressions for blocked/recovered Dashboard mounting, stable setup-form identity and initial/replay cleanup releasing native modality/scroll lock without acknowledgement or local-storage writes. All 127 local tests, lint, typecheck and production build passed; 23 database tests were skipped because this change touches no database/server behavior. No new fault-injected browser test or physical-device test is claimed. No commit/push/deploy.

### Dashboard and celebration review accepted — 2026-10-16

- Today's work completed the protected Dashboard shell, creator first-visit celebration with server acknowledgement, permanent replayable keepsake, and SVG transition between full-screen artwork and the keepsake. The detailed Phase A/B/C entries below retain implementation and verification evidence; no separate Phase D is needed for this experience.
- Refined the celebration to one immediately available primary action, compact card/button sizing, container-first focus, accessible replay Close/Escape and keyboard focus containment. Preserved approved artwork/animation, legacy-wedding eligibility rules, current-membership authorization and Dashboard access when acknowledgement fails.
- Corrected two closing-transition defects: the temporary SVG flashing at full size during animation cancellation, and the keepsake/layout shifting when the scrollbar was restored. The user subsequently confirmed everything works as expected. Latest local suite: 123 passing tests; earlier combined integration checks also passed 23 Atlas tests, HTTP authentication regressions and a production build. The SVG teardown fix passed build; the final scrollbar-only refinement passed lint/typecheck and desktop/mobile browser geometry checks. These are separate verification runs, not a new full regression run for this documentation update.
- User is beginning further manual testing and plans to push the code themselves. Record any resulting findings separately; this acceptance does not claim that the new manual test pass is complete. No commit, push, merge or deployment was performed by the implementation agent.

### Celebration closing flash correction — 2026-10-16

- Follow-up landing jitter: reserved the root scrollbar gutter only while the Dashboard is present. Modal body-scroll locking had widened the layout by 15px; unlocking shifted the keepsake after its flight was measured. Browser checks now show identical keepsake position/size during and after closing at desktop 1440×900 and mobile 390×844, with no mobile horizontal overflow. Artwork and focus behavior are unchanged. Lint/typecheck passed for this CSS correction; earlier 123-test results cover the SVG teardown correction.
- Fixed a transition teardown race: cancelling the temporary SVG's filled animation could restore its original full-size rectangle before React unmounted it. Completion and cleanup now hide the temporary artwork before cancellation; the approved artwork, timing and acknowledgement behavior are unchanged.
- Added a regression asserting the SVG is already hidden when animation cancellation and completion execute. Lint, typecheck and 123 local tests passed (23 database tests skipped in the local suite). Live browser replay → Back to Dashboard completed with no remaining flight/modal and focus restored to Replay. This check does not claim frame-by-frame video capture or a physical-phone retest.

### Combined Phase C — finished celebration integration — 2026-10-16

- Added a 650ms central-SVG handoff between modal artwork and the visible keepsake, with Dashboard reveal, fresh replay sequences, visible Close/Back to Dashboard, Escape and repeatable Replay. No text/card/confetti shrink, animation library, API/schema/index/environment changes or fabricated Dashboard data. Original SVG paths/confetti/motion styles remain untouched; Card only exposes an artwork measurement ref.
- Kept creation and first-visit acknowledgement independent of presentation. Replay never changes acknowledgement/pending-save state. Reduced motion, offscreen/invalid geometry and unsupported animation bypass movement; cancellation/failure/resize/scroll/backgrounding or a 1000ms guard complete safely. Mobile offscreen targets do not force scrolling.
- Native modality plus an explicit forward/reverse Tab loop contain keyboard focus; hidden transition controls/background remain inert. Opening focuses the container without highlighting the CTA; closing replay returns focus to Replay without scrolling. Initial Start Planning focuses Dashboard main content. Cross-tab logout unmounts an open replay and releases scroll lock.
- Replaced temporary review UI/props with actual Replay. Its old URL now redirects to `/dashboard`; user bookmarks do not become a broken review page. The independent experimental worktree is untouched.
- Verification: lint/typecheck, 122 local tests, 23 real Atlas tests, real HTTP auth regressions and production build passed. Browser covered opening/closing SVG handoff, repeated replay, Close/Escape, forward/reverse focus wrap, focus return, desktop/mobile layout, pending refresh, offscreen fallback at scroll 0, deliberately failed acknowledgement → Dashboard/retry → reload without interruption → successful retry, subsequent sign-in and cross-tab logout while replay was open. Reduced-motion/cancellation/API-failure safety is automated; no physical-device or exhaustive screen-reader/browser audit is claimed. Evidence/file inventory: `outputs/dashboard-celebration-final-qa-2026-10-16/REPORT.md`.
- One new disposable browser QA organizer/wedding was created in the separate test database and retained for reproduction; no development wedding was modified. Existing retained fixtures/cleanup permission remain unchanged. The isolated test server was stopped; the main local/LAN preview remains running. No commit, merge, push or deployment.

### Phase B visual-review helper and single CTA — 2026-10-16

- Initial focus refinement: the modal container receives focus on opening instead of Start Planning, avoiding its automatic gold outline after refresh. Interactive `:focus-visible` styling remains intact. Actual browser checks confirmed no initial button outline and a visible ring after tabbing to Start Planning. Lint/typecheck passed; no backend changes or broad test rerun. Evidence: `outputs/dashboard-phase-b-qa-2026-10-16/button-initial-focus-fixed.png`.

- User-approved compact sizing: scoped modal CSS caps the card at 680px, reduces heading/supporting/date/artwork dimensions and sizes the single Start Planning button at 16px with a 44px minimum target. SVG paths and animation timing, keepsake, authorization and persistence are unchanged. Browser confirmed the entire card above the footer at 1536×730 and 1280×720; 390px phone viewport has no horizontal overflow and a 44.8px button. Normal viewport was restored. Lint, typecheck and build passed; behavior/database suites were not rerun for this styling-only change. Evidence: `outputs/dashboard-phase-b-qa-2026-10-16/compact-celebration-desktop.png` and `compact-celebration-mobile.png`.

- Follow-up preview correction: reproduced the Dashboard being shown under the preview URL after in-place dismissal; a full reload did reopen the modal. Removed the dismissible review state so the preview URL always shows the celebration. Close/Escape/Start Planning now navigate to canonical `/dashboard`; returning to the preview URL reopens it. Added a regression assertion that the preview cannot become a closed Dashboard while waiting for navigation. No acknowledgement or wedding data changes.
- Follow-up verification passed: lint, typecheck, 117 local tests and build. Browser checked Close → `/dashboard`, Back → open review, and two consecutive full reloads → open modal with exactly one Start Planning button. Evidence: `outputs/dashboard-phase-b-qa-2026-10-16/preview-reopen-fixed.png`. The review is left open for the user; 23 Atlas tests were not rerun for this navigation-only correction.

- User requested repeatable visual inspection after first-visit dismissal and removal of duplicated Start Planning controls. The modal now has one persistent bottom CTA; the original card optionally omits its own CTA. Artwork/animation paths and timing were not changed.
- Added protected `/dashboard/celebration-preview` for development-only review with saved wedding data, Restart animation and Close controls. Refresh/reopen permits repeated inspection even for existing weddings; preview callbacks do not acknowledge or reset creator state. Normal first-visit acknowledgement remains unchanged. The route is unavailable outside Node development mode, including production. This is not the product keepsake Replay or shared-element phase.
- Lint, typecheck, production build and 117 local tests passed. The 23 Atlas integration tests were skipped in this client/route-only refinement; no service/repository/schema/index changes. Tests cover preview production exclusion, session/current-membership protection, no acknowledgement/storage mutation from preview, and omission of the embedded CTA.
- Browser verified review using an existing wedding, Restart, Close, refresh-to-reopen, one Start Planning button, and persistent footer visibility while inspecting the bottom. Desktop and 390px checks passed without horizontal overflow. The review page is left open on the main port 3000 preview; port 3001 was the temporary automated-test server and is not the user's normal application. Evidence: `outputs/dashboard-phase-b-qa-2026-10-16/repeatable-preview-bottom.png` and `repeatable-preview-mobile.png`.

### Phase B — creator celebration integration — 2026-10-16

- Reused the approved full-screen card/animation inside `/dashboard` with committed couple/date data. New initial creator memberships explicitly receive version 1 eligibility; no schema default, backfill, new collection/index or existing-wedding enrollment. Current ACTIVE membership and creator checks protect both reads and the acknowledgement Server Action.
- Start Planning is available throughout playback in a sticky modal toolbar and the existing card. It reveals Dashboard immediately and persists acknowledgement separately from creation. Repeated/concurrent calls preserve the first timestamp. Native dialog semantics, inert background, focus placement/restoration, initial Escape-as-Skip, presentation failure fallback and the existing Pause/reduced-motion styles are retained. No shrink/expand transition or replay yet.
- Failed/interrupted acknowledgement does not block Dashboard. An optional user/wedding-scoped local pending hint avoids repeating the initial modal on that browser/origin; an explicit Retry saving control completes server persistence. It is not authorization. With storage unavailable and a failed save, reload may show the initial experience until retry succeeds; cross-device consistency requires successful server acknowledgement.
- Verification: lint, typecheck, 111 local tests, 23 real Atlas tests and production build passed. Tests cover legacy/no-read-write behavior, partner/Manager/removed/session/wedding isolation, concurrent/idempotent acknowledgement, rollback and immediate-entry/save-failure recovery. Browser checked eligible entry, refresh before/after acknowledgement, return sign-in, logout, modal focus/background isolation, visible CTA and 390px overflow. No physical smartphone/reduced-motion device audit was performed in this phase. Evidence and file inventory: `outputs/dashboard-phase-b-qa-2026-10-16/REPORT.md`.
- The existing disposable Phase A QA organizer was reused to create one new test wedding through the real service and acknowledge it. Development weddings were not changed or enrolled. Retained QA fixtures remain pending previously required cleanup permission; no new cleanup attempt. Original celebration source hashes match. No dependency install, commit/push/merge/deploy or experimental-worktree changes.

### Mobile review accepted and cosmetic pass postponed — 2026-10-16

- User confirmed real smartphone sign-in and functional site access after the origin repair. Minor mobile alignment refinements are explicitly postponed to a consolidated page-by-page review after the main flows stabilize. Functional/accessibility blockers should still be addressed when identified; this is not a claim of exhaustive mobile QA.

### Local smartphone sign-in repair — 2026-10-16

- Replaced the temporary single-LAN-origin process setup with explicit development-only additional origins, preserving canonical localhost and exact Origin/Host/port checks. Configured Next.js development-script access from the same list, fixing blocked LAN hydration. Saved only the current LAN origin in ignored `.env.local`; no account/password/wedding changes or production security changes.
- Verified the supplied existing development test account with real sign-in/session/sign-out HTTP requests through localhost and LAN; foreign Origin still returned 403. Browser at the LAN URL signed in, loaded its saved Dashboard and signed out successfully. No new account was created. Evidence: `outputs/dashboard-phase-a-qa-2026-10-16/network-signin-verified.png`.
- Lint, typecheck, production build and 105 local tests passed; 20 Atlas integration tests were skipped in this run. The physical smartphone remains for user verification; server/browser tests do not prove the phone's firewall/network/cache state. Development server remains on port 3000 with LAN access. No commit/push/deploy.

### Phase A — protected Dashboard shell — 2026-10-16

- Implemented the reviewed Stitch layout with desktop sidebar, signed-in header, persisted wedding identity/date/location/current membership role, responsive mobile navigation and clean unavailable module cards. No fabricated statistics, feature APIs, schema/index changes, dependencies or celebration persistence were introduced.
- Made `/dashboard` canonical, retained `/workspace` as a redirect, and updated successful creation and existing-member navigation. Reused the current session/membership service, fail-closed errors, private/no-store responses, background revalidation and cross-tab logout protection. Existing Welcome and Create Wedding designs are preserved.
- Added the approved static SVG keepsake above Guest RSVP on desktop and after Events/Tasks on mobile. Replay is visibly disabled. Hash comparison confirmed celebration components/tests/font/license/notes and Welcome artwork unchanged; the existing wedding form changed only its successful navigation destination.
- Verification passed: lint, typecheck, 90 local tests, 20 separate real Atlas integration tests, running-server auth HTTP regression and Dashboard HTTP authorization/isolation checks, and production build. Browser verified actual creation, refresh, compatibility redirect, return sign-in, mobile keyboard menu/skip link, logout and peer-tab logout. Desktop 1440px and mobile 390/320px checks found no horizontal overflow; static artwork had no active CSS animation. Evidence and detailed limits: `outputs/dashboard-phase-a-qa-2026-10-16/REPORT.md`.
- Temporary test preview on port 3001 was stopped; main development server was left running. Automatic approval review rejected scoped deletion of the two Dashboard QA accounts and their associated test-only records pending explicit permission. These fixtures remain in the separate automated-test database; no deletion ran. The private temporary credential file also remains outside the repository. No production/development records were deleted, and no commit/push/merge/deploy occurred.

### Screen 2 UI and focus refinements — 2026-10-16

- Reviewed the independent manual report: 30 pass, zero confirmed failures, four coverage limits. Preserved its retained manual-testing wedding and evidence unchanged.
- Centered Bride/Groom artwork using SVG rather than font glyph baselines. Summary monogram now derives Unicode-aware couple initials, with a neutral empty fallback. Try another name cycles three bounded couple-based titles and preserves manual text until explicitly clicked.
- Fixed screenshot/focus scroll jump: focus revalidation previously removed the form from layout, collapsing page height. Ordinary focus checks now run in the background; history restoration/logout remain blocking and rejected/unavailable sessions hide content. Blocking checks retain layout height with invisible/inert content. Existing race protection and server authorization remain intact.
- Verification: lint, TypeScript, production build and all 83 local tests passed; 20 Atlas integration tests were skipped and not rerun for these client/pure-helper changes. Browser checked centered artwork, three-title cycling, manual-title preservation and couple initials. At the lower form, scroll position remained 802.4px before/after screenshot and focus return, with draft values retained. Evidence: `outputs/screen2-refinements-2026-10-16/updated-form.png`. This did not reproduce the user's exact external screenshot-tool shortcut; it verified the related screenshot/focus path.
- No wedding creation or changes to retained manual QA data during this pass. Temporary test organizer/session fixtures were isolated from development data. Celebration code/worktree remained untouched; nothing committed or pushed.

### Screen 2 wedding setup and temporary workspace — implemented 2026-10-15, recap 2026-10-16

- Implemented the reviewed Stitch form with explicit Bride/Groom selection, required couple names/editable suggested title/calendar date, optional city/country, live summary, accessible errors and responsive layouts. Corrected unsupported template/invitation/security promises. Main date accepts past/today/future, validates leap days and is stored at UTC midnight with explicit UTC date-only display; no Primary Event is created.
- Added the wedding service/private repository/models, trusted membership-derived wedding scope, Server Action and protected workspace. Wedding, one ACTIVE creator Admin membership and required privacy-safe creation Activity commit together. Repeated/concurrent submissions resolve the existing workspace without overwriting it; database uniqueness protects active user membership and occupied Admin slots. No partner identity/invite, events, finance or celebration state is created.
- Applied and verified four wedding/membership and two Activity indexes in both authorized development and test databases using an additive maintenance command. No existing database, collection, index or user record was dropped to make indexes succeed. New browser QA records were confined to the test database and cleaned up by their exact recorded identities.
- Preserved signup/login/session expiry, cross-tab logout/history protection and Welcome styling. Session revalidation now returns current persisted workspace context and retains setup drafts while hidden. Browser testing exposed an initiating-tab logout broadcast race; the guard and regression test prevent its landing-page navigation from being replaced by Sign In.
- Final checks passed: lint, TypeScript, production build, 79 local tests and 20 real Atlas integration tests. The standard local run skips the 20 integration tests; they passed separately through `test:db`. Running-server HTTP signup/login/logout/CSRF/device-session regressions passed against the isolated test preview.
- Browser verification covered empty-form error focus, role selection, Unicode names, suggested/custom title behavior, live summary, actual creation and saved workspace, refresh, repeat direct onboarding access, return sign-in, logout to public home and a second organizer without membership. Form overflow checks passed at 1440, 390 and 320px; workspace also passed at 320px. Screenshots are in `outputs/screen2-qa-2026-10-15/`. This is not an exhaustive cross-browser/accessibility audit.
- No packages installed, commits, merges, pushes or deployments. Hash comparison confirmed celebration components/tests/fonts/documentation and prior welcome QA assets unchanged. The celebration worktree was not modified. The animation remains inactive in the main application.

### Approved celebration component transfer — 2026-10-15

- User accepted the static artwork and repeated animation in the experimental browser preview, then authorized transferring reusable code to `dev`.
- Transferred the dynamic card, layered SVG, organic viewport confetti, reduced-motion styles and locally hosted Bree Serif font/license. Removed experimental route, sample data, banners, preview notice and Replay/comparison controls from the transferred code; retained an accessible Pause/Play animation control for ongoing motion.
- Start Planning requires a real application callback. The component owns no routing, authentication, persistence or first-time-display decision. It remains unmounted until the onboarding integration phase.
- Transfer regression checks: lint, TypeScript, 43 local tests and production build passed; 12 Atlas integration tests skipped because backend behavior is unchanged. The build confirms no experimental preview route was transferred. Main-checkout pre-existing status edits and untracked welcome QA evidence were preserved. No commit/push or worktree cleanup was performed.

### Luxury Edition protected welcome screen — 2026-10-15

Published on `dev`: `8e27c26` — `Refine sign-in and welcome screens with current session identity`.

- Replaced the temporary authentication confirmation display with the selected Stitch Luxury Edition design: warm canvas, plum/gold heading, framed SVG ring/arch artwork, signed-in header, supporting feature highlights and invitation guidance. Artwork is local code, with diamond tops on both rings; no additional package or remote asset dependency.
- Reused session verification, server-derived organizer name, Sign Out and cross-tab logout protections at the existing `/auth-check` destination. Create Your Wedding opens the existing coming-soon dialog and writes no wedding/membership data.
- Completed user-approved visual refinements: rounded inset gold frame, finial/lotus/lattice details, entrance assembly and mouse-hover tilt/highlight with reduced-motion support. Balanced desktop spacing and reduced heading/artwork scale after review at 100% zoom; the user accepted screen one. These are welcome UI refinements, not wedding onboarding.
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

The independent Dashboard/celebration manual report is available at `outputs/dashboard-manual-qa-2026-10-16/REPORT.md`: 34 Pass, zero confirmed Fail, and four blocked/coverage limits (manual reduced motion, acknowledgement failure, exact 320px and exhaustive cross-browser/frame verification). Its sampled transitions and tested authentication/onboarding/replay flows passed. The subsequent P2 session-verification modal-lifetime correction is covered by automated regressions and remains available for targeted manual retesting. No additional feature implementation is in progress.

## Explicitly paused or postponed work

- Password recovery: explicitly postponed again by the user on 2026-10-14 after initial recovery planning. The user approved a 30-minute single-use reset link and return to Sign In after reset, with existing sessions and other reset credentials invalidated. No recovery implementation was performed. Resend transport/configuration preparation was added separately on 2026-10-16; live credentials and delivery verification remain pending. Its login-page control remains coming soon. Resume only when the user requests it.

Add an entry here only when work we are actively doing is explicitly paused, blocked, or reprioritized. Include the item, reason, date, and what would allow it to resume. Do not copy all unimplemented features or Deferred decisions from the design documents into this section.

## Next approved step

The user authorized finalizing documentation and committing/pushing the current work to `dev` on 2026-10-16. This records authorization, not proof of a completed push; Git history/remote verification establishes publication. The combined celebration milestone is accepted; no separate Phase D implementation is scheduled. Review any further manual-testing findings, including a targeted session-verification interruption check, then agree on the first real Dashboard planning module before coding it. Password recovery and the consolidated mobile cosmetic pass remain postponed. Retained disposable browser QA fixtures remain in the test database; the earlier scoped cleanup permission is still pending.

## Status history

- 2026-10-15: Recorded publication of the approved protected welcome screen and sign-in refinements at `8e27c26`; preserved the distinction between working authentication and the coming-soon wedding-creation action. Screen two is not implemented.

- 2026-10-12: Created this progress record with the scaffold and landing-page milestones. Agreed that pending entries represent explicitly paused or postponed work, rather than the remaining V1 scope.
- 2026-10-13: Began the approved authentication foundation using development-only Atlas infrastructure; production remains separately provisioned.
- 2026-10-13: Implemented and verified organizer login/logout and the temporary protected test page; recorded concrete technical baselines in the LLD/Database Design and usage in the development setup guide.
- 2026-10-13: Refined login ring motif with inverted triangular tops and made login-header home links target `/#top`. Browser verification confirmed return to scroll position 0 after navigating from the gallery. Investigated user-reported development hydration overlay: screenshot shows injected `data-temp-mail-org`/inline-style attributes absent from our source and clean in-app browser. User's extension-enabled browser needs rechecking with the relevant temporary-email/autofill extension disabled for localhost; no hydration-warning suppression was added.
- 2026-10-14: Completed approved signup with automatic session establishment and shared login styling; password recovery remains explicitly postponed.
- 2026-10-14: Investigated a reported intermittent extra password-reveal eye. Auth source defines only Show/Hide; added scoped suppression for Edge's native `::-ms-reveal` control across signup/login. Extension-injected controls cannot be identified from the report alone; password-manager autofill is preserved.
- 2026-10-14: Consolidated all three project chats, closed D01 with user confirmation, recorded the UTF-8 fix and subsequent clean reviews, and preserved verification limits. User authorized committing and pushing the current code and status update to `origin/dev`.

### Resend configuration foundation — 2026-10-16

- Added a server-only Resend HTTPS adapter, private environment placeholders and `email:check` local validation command, with no new dependencies. Existing `.env.local` settings were preserved; the API-key field is blank and the test sender is configured.
- The user has created an API key but has not verified a sending domain. Live connection and delivery remain unverified pending local key entry and a deliberate test. No email sent, deployment, webhook, invitation or password-recovery implementation.
- Verification: six focused mocked adapter tests and repository TypeScript passed. Tests cover configuration/header validation, server-controlled sender, stable idempotency, private transport and uncertain outcomes without retries. Provider/domain validity is not established by mocked tests.
- Password recovery remains explicitly postponed; Resend configuration preparation has now begun separately.
