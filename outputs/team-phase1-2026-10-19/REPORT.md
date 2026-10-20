# Your Team — Phase 1 completion, 19 October 2026

## Implemented scope

Canonical `/settings/team` reuses the existing Dashboard frame with a Your Workspace → Your Team link and correct active navigation in desktop/mobile menus. Its server page requires an organizer session and current ACTIVE wedding membership; anonymous visitors go to Sign In, users without membership go to Welcome, and dependency failures fail closed. The client revalidates current identity/membership/roster on focus, history restoration and logout notifications using the existing guarded-session lifecycle.

Bride/Groom panels distinguish the wedding's saved couple names from joined organizer identities. Actual ACTIVE memberships determine Joined/Not joined; missing user display names are explicitly unavailable. Admins see a disabled partner-email input/invite button when a position is unoccupied, disabled Manager invitation/removal controls where applicable, and an unavailable Pending Invitations introduction. Managers see a read-only roster with no management controls or invitation/email/delivery details. No pending/expired invitation statuses or sample team records are invented.

`GET /api/v1/team` is a private/no-store read, not an invitation API. The wedding service derives trusted scope from current membership, then the repository matches that wedding and ACTIVE status and joins only public display names. Service DTOs whitelist member id, name, role, Admin slot and current-viewer flag. Client wedding-id query parameters do not affect scope. No credentials, email addresses or invitation material are returned. The initial view is bounded to two Admins and 50 Managers with an overflow notice; further roster-page navigation is not implemented.

## File inventory for this phase

Created:

- `src/app/settings/team/page.tsx`
- `src/app/settings/team/error.tsx`
- `src/app/settings/team/team.css`
- `src/app/api/v1/team/route.ts`
- `src/components/wedding/team-screen.tsx`
- `tests/wedding/team.test.ts`
- `tests/wedding/team-repository.test.ts`
- `tests/wedding/team-route.test.ts`
- This report and the screenshots in this folder.

Modified:

- `src/components/dashboard/dashboard-screen.tsx`: canonical navigation, current-page state and optional Team content; default Dashboard content preserved.
- `src/app/dashboard.css`: functional inactive navigation-link styling.
- `src/components/auth/session-check.tsx`: Team screen/private roster verification; same stale-response/logout protection.
- `src/server/wedding/service.ts`, `src/server/wedding/repository.ts`: authorized read-only team projection.
- `src/shared/wedding.ts`: roster DTO types.
- `next.config.ts`: existing private page headers also cover `/settings/team`.
- `tests/identity/session-check.test.ts`: Team verification and missing-roster/removal cases; hook harness accounts for the new state.
- `docs/01-PRD.md`, `docs/04-API-DESIGN.md`, `docs/05-LOW-LEVEL-DESIGN.md`, `docs/DESIGN.md`, `docs/PROJECT-STATUS.md`: approved Phase 1 behavior and execution status. Database Design remains unchanged because there is no new persistence model.

Earlier uncommitted landing-session and Docker-removal changes were preserved and are not part of this phase's file inventory.

## Verification

- `pnpm --config.verify-deps-before-run=false test`: **155 passed**, 23 database-write tests skipped.
- `pnpm --config.verify-deps-before-run=false lint`: passed, zero warnings.
- `pnpm --config.verify-deps-before-run=false typecheck`: passed.
- `pnpm --config.verify-deps-before-run=false build`: passed, including dynamic Team page and Team read endpoint. A test-hook-only correction followed the last successful production build; subsequent full tests/lint/typecheck passed.
- `git diff --check`: passed; only Windows line-ending advisory warnings were emitted.

Tests cover Admin/Manager scoped context, anonymous and no/removed membership guards, changing scope, bounded projection, exclusion of credential/email fields, failure without fabricated empty data, private API responses, ignoring client-selected wedding ids, disabled Admin controls, Manager-only read presentation, canonical navigation/active states and existing auth/Dashboard/celebration regressions. Persistence-query tests inspect mocked aggregation filters/projections; they are not a real multi-tenant database integration run.

Initial verification found a JSX expression in a `.ts` test, then an unintended function return from a test setup hook. Both test issues were corrected; no known failing final checks remain.

## Browser/HTTP checks

Used the existing signed-in development Admin and its already-persisted wedding. No new organizer, wedding, invitation or membership fixture was created.

- The page loaded actual couple names, wedding title, creator organizer display name and Bride Admin membership from MongoDB.
- The opposite Groom position showed Not joined with invitation status explicitly unavailable.
- Manager empty state came from the real roster; Admin invitation controls were disabled and labelled Coming soon.
- Measured viewport widths **1440, 768, 390 and 320px**: no horizontal overflow, readable stacked cards, correct active Team link and disabled controls. Temporary viewport overrides were reset.
- Expanded mobile Wedding menu, navigated Team → Dashboard → Your Team successfully.
- Keyboard Tab reached Skip to team content with a visible solid focus outline.
- Anonymous read-only HTTP page access redirected; Team API returned **401** with private/no-store caching even with an untrusted weddingId query.

Screenshots:

- `team-1440.png`: desktop full page.
- `team-768.png`: tablet full page.
- `team-390.png`: mobile full page.
- `team-320.png`: narrow mobile full page.
- `team-keyboard-focus.png`: visible keyboard focus.

## Limits and next review

Live Manager and removed/no-membership account walkthroughs were not performed: role/denial behavior is covered by automated tests and no memberships were created or modified to manufacture those scenarios. Real cross-tenant database isolation was not separately exercised; the actual Admin read and mocked trusted-scope query tests provide the stated coverage. No physical-phone or exhaustive screen-reader audit is claimed. The 50-Manager overflow view needs pagination before it can browse a larger roster.

Invitation statuses, sending, revocation/reissue, acceptance, Manager removal and the Dashboard partner reminder remain unavailable. No new schema fields, collections, indexes, environment variables or dependencies. No Resend send or other database write occurred. Existing celebration artwork, animation, transition and acknowledgement component sources were untouched; only shared frame/navigation presentation was extended.

## How to review

Use the existing local development server at `http://localhost:3000/settings/team`, or Dashboard → Wedding menu/sidebar → Your Workspace → Your Team. Sign in with an existing ACTIVE member. Verify saved names versus joined identity, disabled management UI, mobile navigation and return to Dashboard. Invitation controls should not send or change anything.

Phase 1 stops here for user review. No Phase 2/3/4 work, commit, push, merge or deployment.
