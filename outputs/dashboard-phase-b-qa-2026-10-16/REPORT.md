# Dashboard Phase B — creator celebration integration

## Subsequent user-requested design-review refinement

**Initial focus refinement:** the modal now takes initial programmatic focus instead of Start Planning, so refresh does not automatically highlight that button. Interactive focus-visible styling is unchanged. Browser verification after full reload: active element DIALOG, Start Planning not focused, outline none; four Tab presses reached Start Planning with a solid visible outline. Preview was refreshed again for handoff. Lint/typecheck passed; no backend or animation changes, no broad test rerun. Evidence: `button-initial-focus-fixed.png`.

**Compact sizing follow-up:** only modal-scoped CSS changed: card max 680px, height-aware artwork max 460px, 26–32px heading, compact message/date/spacing and 16px Start Planning text with a 44px minimum touch target. Desktop browser checks at 1536×730 and 1280×720 confirmed the card is fully visible above the footer at normal zoom. Phone check at 390×844 found 375px dialog scroll width (no horizontal overflow) and a 44.8px CTA. Vertical scrolling remains available for short/mobile/long-name layouts. Artwork paths, motion, saved state, original standalone/prototype sizes and keepsake are unchanged. Lint/typecheck/build passed; no behavior/database tests rerun for this CSS-only refinement. Screenshots: `compact-celebration-desktop.png`, `compact-celebration-mobile.png`. Viewport override reset after testing.

**Follow-up reopening fix:** closing previously left the Dashboard rendered at the preview URL, which could preserve a misleading closed state during development navigation. The preview mode is now derived directly from the guarded route prop instead of dismissible local state. Close/Escape/Start Planning use Next client navigation to canonical `/dashboard`; returning to the preview URL always opens review. No acknowledgement/storage/record mutation is performed. Browser verified Close, browser Back, and two consecutive full reloads ending with an open modal and one CTA. Evidence: `preview-reopen-fixed.png`. Final lint/typecheck/117 local tests/build passed; database suite not rerun for this client-only navigation correction.

The modal now has **one** fixed bottom Start Planning button. The embedded card CTA is optionally omitted; artwork/SVG/animation timing is unchanged. The footer stays available while scrolling, with bottom content padding so it can be inspected without being covered.

Open `http://localhost:3000/dashboard/celebration-preview` after signing in with any existing ACTIVE wedding membership. This development-only route opens the real current wedding's celebration regardless of eligibility/acknowledgement. Restart remounts the sequence; Close, Escape and Start Planning dismiss only this review. Reopening/refreshing the URL starts review again. It calls no acknowledgement and does not reset membership or pending-save state. Production access is notFound before user data access. This helper is distinct from the eventual product Replay and shared-element transition.

New file: `src/app/dashboard/celebration-preview/page.tsx` and `tests/dashboard/preview-page.test.ts`. Updated modal wrapper/CSS, SessionCheck preview prop, exact private headers in `next.config.ts`, optional `showStartPlanning` presentation prop, focused tests and current docs/status. No backend service/repository/model/index/environment/dependency changes.

Verification: lint, typecheck, 117 local tests and build passed; 23 real database tests skipped for this refinement. Browser verified existing-account access, Restart, Close, refresh-to-reopen, one CTA, and footer visibility/no horizontal overflow at desktop and 390px. Evidence: `repeatable-preview-bottom.png`, `repeatable-preview-mobile.png`. Anonymous HTTP access returns 307 to Sign In with no-store. Preview was left open for user inspection. Original Phase B report below describes the earlier two-CTA version; its screenshots remain historical evidence.

2026-10-16. Local `dev`, no commit/merge/push/deploy. Phase A accepted; Phase B only.

## Behavior

- New wedding creation explicitly enrolls its initial creator membership with `creationCelebrationVersion: 1`. No default/backfill, so legacy weddings are not enrolled by an absent acknowledgement timestamp.
- The existing session-derived workspace DTO adds `creationCelebrationPending`. The server checks current ACTIVE Admin membership, enrollment, creator identity and acknowledgement. No client-supplied role/user/wedding claim grants access.
- The existing approved animation/card mounts in a full-screen native modal within `/dashboard`, using committed names and the date-only saved date. No extra route or onboarding form. Background content is inert/hidden; Start Planning is focused immediately and available in a sticky toolbar throughout playback. Existing card CTA also works.
- Start Planning immediately reveals Dashboard and saves acknowledgement separately from creation. Initial Escape is treated as Skip/acknowledge. Repeated/concurrent requests preserve the first acknowledgement timestamp. Focus returns to Dashboard content.
- A presentation error boundary retains the toolbar CTA if artwork rendering fails. A failed/interrupted acknowledgement does not block Dashboard. An optional user/wedding-scoped local pending hint avoids repeat interruption on that browser/origin; explicit Retry saving completes persistence. This hint grants no authority. Cross-device acknowledgement is server-backed after successful save. If browser storage is unavailable and the save fails, current-tab entry works but reload can show the initial experience again until retry succeeds.
- Static keepsake stays in its approved location; Replay remains disabled. Shared-element shrink/expand and voluntary replay are not implemented. The approved animation source is reused unchanged, including Pause and reduced-motion CSS.

## Files in this phase

Created:

- `src/app/dashboard/actions.ts`: same-origin acknowledgement Server Action.
- `src/components/dashboard/dashboard-experience.tsx`: modal integration, safe immediate entry, scoped pending-save recovery, artwork failure fallback.
- `src/components/dashboard/dashboard-experience.css`: full-viewport modal, sticky CTA, recovery notice.
- `tests/dashboard/celebration-action.test.ts`: cookie/Origin/persistence failure adapter checks.
- `tests/dashboard/celebration-experience.test.ts`: eligibility rendering, immediate entry before save, failed-save refresh recovery and stale-DTO success regression.
- This report and `creator-celebration.png`, `mobile-celebration.png`, `acknowledged-dashboard.png`.

Modified:

- `src/server/wedding/models.ts`: two optional membership fields, without legacy defaults.
- `src/server/wedding/repository.ts`: enrollment on initial insertion; membership metadata; conditional idempotent acknowledgement.
- `src/server/wedding/service.ts`: creator-only derived eligibility and current-member acknowledgement authorization.
- `src/shared/wedding.ts`: presentation-only pending flag on Workspace.
- `src/components/auth/session-check.tsx`: render DashboardExperience under the existing session guard, keyed by organizer/wedding.
- `tests/wedding/integration.test.ts`: real persistence/legacy/concurrency/authorization cases.
- `tests/identity/session-check.test.ts`: mock the nested experience so session lifecycle tests stay focused on that boundary.
- `docs/01-PRD.md`, `docs/03-DATABASE-DESIGN.md`, `docs/04-API-DESIGN.md`, `docs/05-LOW-LEVEL-DESIGN.md`, `docs/CELEBRATION.md`, `docs/PROJECT-STATUS.md`: current decisions, boundaries and execution progress.

No dependencies, indexes, new collections or environment settings were added in Phase B. No changes to the celebration component source, fonts, original prototype/worktree, Dashboard layout or onboarding form. Checkout contains earlier pending work; this list describes this phase rather than the entire Git diff.

## Verification results

Used installed pnpm tooling with `--config.verify-deps-before-run=false`; no install.

| Command/check | Result |
| --- | --- |
| `pnpm lint` | Passed |
| `pnpm typecheck` | Passed |
| `pnpm test` | 111 passed; 23 database tests intentionally skipped in this command |
| `pnpm test:db` | All 23 real Atlas tests passed in the separate automated-test database |
| `pnpm build` | Passed compile, TypeScript and route generation |
| Original celebration source hash comparison | Unchanged |

Real database tests include transactions/rollback, repeated/concurrent creation, date validation, current membership/wedding isolation, legacy creator no-read-writes/no-enrollment, partner/Manager/removed-member/session denial, cross-device acknowledgement and first-timestamp preservation under concurrent/repeated acknowledgement.

Early lint and test runs exposed effect-state lint violations and a missing nested-component mock for Node-only session tests. Those were fixed; final checks passed. No lint suppression or new browser testing framework was added.

## Browser QA

Isolated test server: port 3001, process-only `BANDHANHQ_ENV=test` and `AUTH_ORIGIN=http://localhost:3001`, separate ignored build output. Reused the retained disposable Phase A QA organizer (previously without ACTIVE membership) to create one test wedding through the actual creation service. No development wedding was modified or enrolled.

- Sign-in entered `/dashboard` and opened the approved celebration with Palak/Rishav, 24 December 2026, matching persisted data.
- Modal was native `dialog:modal`; background was inert and absent from the accessibility view. Initial focus was Start Planning and its toolbar CTA was inside the viewport.
- Refresh before acknowledgement reopened the experience. At 390 × 844, dialog scroll width was 375px with no horizontal overflow; CTA remained visible.
- Start Planning revealed Dashboard immediately, restored focus to main content and saved acknowledgement. Refresh showed Dashboard without modal or pending-save warning.
- Logout returned to the public landing page. Fresh sign-in returned directly to Dashboard without replaying the acknowledged celebration. Final QA session signed out; tab closed and viewport reset.
- The temporary test server was stopped. Main port 3000 preview was restarted with its existing local/LAN configuration so the updated Mongoose schema is loaded cleanly. Refresh old development tabs to discard intermediate Fast Refresh state from editing.

No physical-device, exhaustive screen-reader/cross-browser or reduced-motion OS audit was performed in this phase. Reduced-motion/Pause source is preserved and covered by existing component checks; simulated rendering failure/save-failure paths are automated tests, not claims of a forced browser outage. No shared-element motion is claimed.

The reused QA organizer and its newly created test wedding remain in the test database. Previously required scoped cleanup permission is still pending; no cleanup command was attempted in this phase. Ordinary automated integration suites manage only their own disposable fixtures.

## Manual review

1. Open the normal localhost or current LAN preview and refresh old tabs.
2. Create a new test organizer and wedding. Successful creation opens `/dashboard` with the celebration. Existing development weddings intentionally skip it.
3. Refresh before selecting Start Planning; expect the celebration again.
4. Select Start Planning immediately or during animation; Dashboard should be usable without waiting. Refresh and sign out/in again; expect Dashboard directly after successful save.
5. Check mobile scrolling, visible sticky CTA, Pause control and reduced-motion preference. Report any physical-device issue separately.
6. Replay is intentionally disabled. Review this phase before approving the shared-element transition and later replay work.
