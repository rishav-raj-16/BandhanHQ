# Dashboard redesign — implementation and tester handoff

Implemented 26 October; final documentation checkpoint 27 October 2026, based on dev commit 5b7b162. Owner accepted the Dashboard and explicitly authorized committing/pushing on 27 October. Earlier local-only statements describe implementation before that approval. Deployment completion and hosted smoke verification remain unverified; the checks below were not rerun for this documentation-only acceptance update.

## Built

- Stitch-inspired hierarchy adapted to BandhanHQ plum/gold, existing local fonts, saved wedding identity and shared navigation. Four compact metrics; main/supporting columns; consistent headers, gutters, date tiles, badges and mobile stacking.
- Real Events total/status counts and up to three chronological non-completed events with time/year/zone, venue, manual status and Primary label. If all events are completed, show the three most recent completed celebrations. Soft-deleted events excluded; totals are not the preview length.
- Real Tasks global counts, completion percentage, inset progress and up to four incomplete deadline-sorted rows, with title, assignee, due date, priority/status/overdue. Long text wraps. Empty and fully completed states are distinct.
- Partner invitation actions grouped at the right edge on desktop and stacked on narrow screens. Existing invitation/reminder behavior retained.
- Original celebration keepsake artwork, creator flow and Replay retained. Future RSVP, Vendors, Finance, Guest experience and Activity sections have reserved unavailable layouts, with no fake production counts or actions.
- Private shared GET /api/v1/dashboard; cookie/current ACTIVE membership, trusted wedding scope, bounded module reads, final membership check, partial-failure nulls, sanitized errors/private cache policy. Client abort/stale-result/scope checks, focus/pageshow refresh and explicit retry.
- Authenticated development-only /dashboard/design-preview reuses the actual view with labeled illustrative figures (7 events, 480 invited, 392 confirmed, 34 open tasks) and finance/vendor/activity samples. A dropdown provides populated, empty, completed and unavailable Events/Tasks states. No seeding, overview fetch, provider call or wedding mutation from sample data. Production returns 404 before personalized reads.

## Verification executed

| Check | Result |
|---|---|
| Full local Vitest | 278 passed, 74 database cases intentionally skipped in this command |
| Isolated Atlas suite | All 74 passed across 8 files, including 4 new Dashboard integration cases |
| Repository ESLint | Passed, zero warnings |
| Standalone TypeScript | Passed |
| Final Next.js 16.4.2 production build, including TypeScript | Passed |
| Git whitespace check | Passed |

Local coverage includes initial/final access checks, partial failure, bounded preview, cookie-only route scope, private response, sanitized failures, production preview exclusion, real vs sample states, stale/focus response races and mismatched scope. Integration verifies Admin/Manager reads, empty wedding, full counts vs bounded rows, foreign-wedding isolation, deleted exclusion/completed fallback and anonymous/removed Manager rejection. Only isolated test fixtures were written; no live email, dependency, schema, index, environment or hosted configuration changes.

Browser evidence: actual isolated QA Dashboard displayed 3 events (1 upcoming/1 ongoing/1 completed), two non-completed previews with Primary, 2 open tasks/1 overdue, and unavailable future metrics. Populated sample view showed coherent figures, wrapping long title and all reserved panels. Empty, completed and unavailable sample states were exercised. Completed progress was 100% with approximately 44px inset on both sides at the checked desktop width. Replay opened on the real Dashboard; preview Replay/Back restored the view and focus. Sample responsive checks at requested 768/390/320px showed no horizontal overflow (mobile client/scroll widths 753/753, 375/375 and 305/305 respectively). Viewport override was reset. Browser session later refreshed/closed; stored screenshots remain the evidence.

## Manual tester checklist

Use a disposable QA wedding, not customer records. The isolated local preview used localhost:3001; normal development configuration may use localhost:3000. Localhost ports share browser cookies, so separate profiles help keep environments distinct.

1. Open /dashboard with existing events/tasks. Compare totals with their full module pages, not only displayed preview rows. Confirm both View all links and metric links go to Events/Tasks.
2. Change an event/task in its module, return/focus/refresh Dashboard and verify updated counts, sorting, statuses and progress. Dates use each event's saved time zone; task deadlines use the existing IST rules.
3. In a disposable wedding with no records verify genuine empty states and zero counts. With more than three events/four incomplete tasks verify bounded previews and full totals. Complete all events to verify recent fallback; delete an eligible non-Primary event and verify exclusion. Complete all tasks to verify inset 100% state.
4. Inspect partner reminder as an eligible Admin, including pending state: actions right-aligned on desktop, readable on mobile. Dismiss only the reminder; verify Your Team remains accessible. Occupied/Manager states must not expose Admin invitation actions. Do not send emails merely for layout testing.
5. Replay Celebration, close/Escape/Back and verify Dashboard focus and content return. Regression-check first creator entry and reduced motion if those environments are available.
6. Open /dashboard/design-preview in development. Confirm persistent Sample data banner and section labels. Switch all four dropdown states, verify long-title wrapping and the fully completed progress gutter. Return to actual Dashboard; sample numbers must not appear there. Preview refresh should not change any wedding records.
7. At desktop/tablet/390/320px check metrics, status badges, event dates, task metadata, reminder actions, keepsake and finance values for clipping or horizontal scroll. Check keyboard focus and Replay dialog isolation.
8. Verify signed-out access redirects; removed membership cannot retain authorized content. Automated tests cover Manager/tenant isolation and request races; manually exercise these with separate test accounts if desired.
9. In a production build /dashboard/design-preview must return 404. Simulated read failures must show unavailable rather than false zero and real-page Try again should recover. Failure/production-gate behavior is automated evidence, not a claimed hosted browser pass.

## Evidence and scope limits

- real-desktop.png: actual isolated QA data, unavailable future modules.
- populated-desktop.png: final sample view including dropdown; populated-mobile.png, populated-320.png, populated-tablet.png: responsive shared layout before the added preview-state dropdown.
- empty-preview.png and completed-preview.png: explicit state review.
- No hosted deployment smoke test, exhaustive cross-browser/screen-reader audit, fresh creator signup/acknowledgement or browser-driven Manager-removal race was performed for this redesign. Existing lifecycle automated regressions passed; these are coverage limits, not failures.
- Future guest/RSVP/vendor/finance/activity backends remain unimplemented. Illustrative finance is integer-paise sample data, with no budget cap or transfer behavior. Independent reads are eventually consistent, not a transactional snapshot.

## Implementation map

Server: src/server/dashboard/service.ts, src/server/events/service.ts, src/app/api/v1/dashboard/route.ts, src/shared/dashboard.ts. UI: dashboard-screen/experience, overview.tsx, overview-view.tsx, overview.css, partner-reminder.tsx. Local preview: design-preview.tsx and app/dashboard/design-preview/page.tsx; SessionCheck and protected header configuration updated. Retired standalone tasks/task-summary.tsx. Added six Dashboard test files and registered the integration suite. Updated canonical docs, DESIGN.md, DASHBOARD-DESIGN.md and PROJECT-STATUS.md. Unrelated work/resume and independent Events QA files were preserved.
