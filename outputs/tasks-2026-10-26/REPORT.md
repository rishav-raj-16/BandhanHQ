# Tasks & Planning — implementation and tester handoff

Date: 26 October 2026 (Asia/Calcutta). Local implementation only. No commit, push or deployment.

**Subsequent approved UX refinement:** form/detail presentation below records the original implementation checkpoint. Current Add/Edit is a focused view and details expand inside the task card. See [UX follow-up and current screenshots](../tasks-ux-2026-10-26/REPORT.md).

## Delivered

The approved Tasks module is implemented at `/tasks` within the existing Dashboard. Create, inspect, edit, soft-delete with cancellation/confirmation, complete, reopen and move between To do/In progress/Completed. Required title; optional description/date/single organizer/event. Low/Medium/High priority. New weddings have no seeded tasks. No categories.

All Tasks/My Tasks, literal case-insensitive title search, status/priority/assignee/event/deadline filters, reset and four sorts (due date, priority, creation, update). Filters intersect; summary counts remain wedding-wide. Lists return 30 rows with explicit Load more. Event choices load 40 at a time through the existing Events API. ACTIVE member choices are bounded to 52 (two Admins + 50 Managers); overflow produces an explicit error rather than silently omitting organizers. No category administration, drag-and-drop or additional UI framework.

Date-only deadlines remain YYYY-MM-DD in the browser, stored at UTC midnight purely as calendar-day values. An incomplete task becomes overdue the day after its due date in Asia/Kolkata. Completed tasks are not overdue. Empty progress is zero without implying unfinished tasks. Global statistics are total/completed/to-do/in-progress/overdue. Dashboard keeps the existing layout and replaces only Tasks' placeholder with actual counts/progress and up to three incomplete tasks ordered by due date. Event details has View tasks, opening an event-filtered checklist.

Removed organizers lose access; their task assignment stays identifiable with a reassignment label. Deleted events leave tasks/history intact, labeled unavailable. Existing unavailable references can be retained while editing other fields or cleared/replaced; new assignments to them are rejected. Completion actor/time are set on transition, preserved during ordinary completed-task edits and cleared on reopen; immutable Activity retains completion/reopen and assignment history.

## Files and technical contracts

- `src/shared/tasks.ts`: strict browser-safe input/command/query schemas, labels, DTOs and IST date helpers.
- `src/server/tasks/models.ts`: tasks model/index plan and narrow model writing to the existing activities collection.
- `src/server/tasks/service.ts`: authorized lists, enrichment, statistics, mutations and transactional audit.
- `src/app/api/v1/tasks/route.ts`: private GET and same-origin POST command adapter; Node runtime.
- `src/app/tasks/{page,error}.tsx`, `tasks.css`: protected page/error boundary and responsive visual styling.
- `src/components/tasks/{tasks-content,task-summary}.tsx`: checklist/editor/details/filter UI and shared Dashboard preview.
- Shared wiring: `session-check.tsx`, `dashboard-screen.tsx`, `events-content.tsx`, `next.config.ts`.
- `scripts/manage-task-indexes.ts`, database-test launcher, Tasks tests and Dashboard regression test.
- Canonical PRD/Architecture/Database/API/LLD/DESIGN and PROJECT-STATUS updated together.

GET `/api/v1/tasks`: search, status, priority, assignee, event, mine, overdue, incomplete, sort, cursor. Returns items, nextCursor, global stats, server today, current user ID and ACTIVE member choices. Server reference enrichment is bounded to page references plus organizer options. No passwords/email credentials or Mongoose documents are returned. Literal regex escaping prevents search metacharacters becoming query syntax. Mutable sort fields can move records between pages during concurrent edits; refresh provides a current view, not a snapshot guarantee.

POST `/api/v1/tasks`: strict discriminated CREATE `{operationId,input}`, UPDATE `{id,version,input}`, STATUS `{id,version,status}`, DELETE `{id,version}`; each includes action. Body cap 64 KiB accommodates maximum Unicode/JSON escaping without changing auth's smaller cap. Returns `{id,replayed}`. Create replay returns the original ID and user-facing review guidance, never duplicates Activity or resurrects a deleted task. Unknown mutation results instruct refresh before retry; the create UUID is retained for a draft. No automatic mutation retries.

Authorization: fresh session and ACTIVE membership; trusted server-derived wedding. Mutation rechecks membership after locking the same Wedding revision used by Manager removal/Event deletion, checks changed reference eligibility and optimistic version, writes task + required Activity in one transaction. Cross-wedding task IDs return 404, inactive membership 403, anonymous 401, stale version 409, invalid command/reference 422; bad query/cursor 400 and oversized body 413. Reads recheck membership before returning. Authentication, Manager permissions and Event mutation logic are not weakened.

Persistence: tasks collection, no embedded wedding task array. completedByUserId/version/operationId plus derived priorityRank/dueSort supplement the documented fields. Soft deletion excludes rows from counts/lists. Small Activity metadata preserves previous/new assignee IDs and completion/reopen statuses; never task descriptions or credentials. Applied/verified additive indexes in **bandhanhq_dev** and **bandhanhq_test**: task_operation_unique, task_due, task_assignee, task_status. Existing data/indexes were preserved; no migration of pre-existing Tasks data was necessary.

## Verification actually executed

| Check | Result |
|---|---|
| Full local suite | 253 passed; database cases intentionally skipped in this run |
| Final isolated Atlas suite | 70/70 passed across 7 files, including 15 Tasks cases |
| Lint | Passed, zero warnings |
| Standalone TypeScript | Passed |
| Final production build | Passed on Next.js 16.4.2; `/tasks` and API dynamic |
| Whitespace/credential-pattern scan | Passed; no credentials found in new Tasks source/test artifacts |
| Browser | Isolated local Admin fixture only; scenarios below |

Tasks Atlas coverage: empty/create/audit, concurrent-create deduplication, Bride/Groom/Manager operations, complete/preserve/reopen metadata, tenant concealment, anonymous/no-membership rejection, forged ownership, foreign/missing/pending-only/removed assignee rejection, foreign/deleted events, stale concurrent status writes, deleted-event retention/clearing, audit rollback, literal/composed filters/My Tasks/overdue, soft-delete/replay, removed Manager denial/reassignment, all four sort cursors without duplicates, incomplete Dashboard preview/global counts, previous-assignment metadata and event-delete/task-association race. Full existing auth, wedding, invitation/collaboration and Events suites also passed. Network email is not used by Tasks.

Browser covered: existing test session loads protected Tasks with real zero state; sequential title typing; description/priority/assignment/Haldi association; optional fields; native date persistence and overdue; complete/reload/reopen; an unassigned In progress Sangeet task; My/All Tasks, no-match search/reset; detail/edit; delete cancellation and confirmed soft deletion of a disposable task; Event View tasks filter; Dashboard real 0 of 2 complete, 2 remaining, 1 overdue with two preview rows; existing creator celebration and partner reminder retained. Mobile editor keeps input focus and Escape closes it, returning focus to Add Task. Layout measured no horizontal overflow at viewport 768 (753 client/scroll), 390 (375/375), 320 (305/305). Mobile card title compression was found and fixed. Temporary viewport overrides were reset.

Browser date-fill note: bulk automation initially changed the native date's visible value without dispatching React's state change; keyboard date adjustment committed it. Saved state, refreshed dates and overdue were then verified. No product date workaround or security bypass was added. First local run also exposed a historical Dashboard test expecting six Coming Soon sections; it now checks the real Tasks summary and remaining placeholders. Final checks above are the corrected runs.

## Evidence and retained fixtures

- [Desktop checklist](desktop.png)
- [Mobile 390px](mobile-390.png)
- [Mobile 320px](mobile-320.png)
- [Tablet 768px](tablet-768.png)
- [Mobile form 320px](form-320.png)
- [Dashboard](dashboard.png)

Browser used the existing Events Preview organizer and “Palak & Rishav’s Wedding · Events QA” in **bandhanhq_test**, with existing Haldi/Sangeet/Wedding Ceremony records. Retained Book Mehendi artist (High, To do, assigned to QA Admin, Haldi, due 25 October 2026) and Finalize the Sangeet playlist (Medium, In progress, unassigned, Sangeet, no deadline). Disposable task — deletion QA is soft-deleted. Start Planning acknowledged that test fixture's pending creator celebration. Credentials remain only in ignored local environment storage and are not in this report. Integration fixtures use unique .invalid identities and are retained. No real wedding records were modified to manufacture results. Development database writes were limited to the approved additive indexes/collection creation.

## Exact manual tester steps

1. Open `/tasks` signed out: expect Sign In. Sign in to a controlled test wedding; verify Tasks navigation and real empty state if it has no tasks.
2. Add a title-only task; refresh and open details. Confirm defaults To do/Medium, unassigned, no deadline, wedding overall.
3. Verify blank/overlong title, invalid dates and invalid API claims are rejected. Type a title continuously; focus/caret must remain in the input.
4. Edit description, priority and status; save and refresh. Confirm persisted values.
5. Assign to a joined Bride/Groom/Manager. Pending invitees and arbitrary email addresses must not be choices. Verify no cross-wedding references can be set through the API.
6. Set today's date: not overdue. Set yesterday: overdue unless completed. Displayed calendar date must not change with browser timezone. Deadlines follow IST.
7. Complete the task using its round control; counts/progress change. Refresh, then reopen. Completion actor/time clear in current task data; Activity history remains.
8. Link to an event. From Events detail use View tasks; only matching tasks appear. New task from that filtered view defaults to the event.
9. Delete a disposable related event after clearing Primary if necessary. Task remains, shows deleted-event context, and can be relinked/cleared. Do not delete real event data for this test.
10. Remove a controlled Manager assigned a task. Their next privileged request must fail; the task remains flagged for reassignment. An Admin can reassign it. Never remove a real organizer for QA.
11. Test All/My Tasks and combinations of search/status/priority/assignee/event/deadline; reset. Statistics stay wedding-wide. A no-match result must not claim there are no wedding tasks.
12. Test all four sorts. With more than 30 fixtures, Load more retrieves the next page. Load more event choices when the wedding exceeds 40 events.
13. Open the same task in two tabs, save in one and then save the stale tab: expect a conflict requiring refresh. Double-click creation: one task only.
14. Delete a disposable task: Keep task preserves it; Confirm delete removes it and updates counts after refresh. Other tasks/events remain.
15. Visit Dashboard: total/completed/remaining/overdue and preview match records. Existing wedding identity, partner reminder and keepsake/Replay stay intact.
16. Repeat ordinary create/edit/complete/delete as Groom Admin and Manager; neither gains invitation/Manager administration privileges.
17. Use keyboard Tab/Shift+Tab/Enter, visible focus, Escape/Close. Inspect 320/390/768px, long titles/descriptions and error/loading feedback.

## Boundaries and review status

No categories, recurring tasks, subtasks/dependencies, multiple assignees, comments, files, AI, drag-and-drop, reminders/email, calendars, finance or Guest features. No live notification/snapshot consistency promise; lists refresh explicitly and Dashboard revalidates on focus. Manager/second-wedding/concurrency coverage is Atlas evidence, not an additional claimed browser journey. Physical-device and assistive-technology testing remain human QA. No implementation blocker remains; feature is ready for local review, not claimed formally accepted. Nothing committed, pushed or deployed. Publication requires explicit owner permission.
