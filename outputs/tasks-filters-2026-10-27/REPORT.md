# Tasks search disclosure — 27 October 2026

Implemented the approved collapsed Search & filters panel, retaining All/My Tasks and Add Task. Applied-filter feedback and Clear filters remain visible outside the panel; non-default sorting is indicated separately. Draft/applied values persist through toggling and existing editor transitions. Clear/Reset retains the selected All/My Tasks view. Existing event-link filters remain active and counted. No backend, permission, schema or persistence changes.

Verification: full local suite 280 passed, 74 database tests skipped; production build including TypeScript and focused ESLint passed. Browser on existing isolated QA wedding verified initial collapsed checklist, expand, search Mehendi/apply, collapse with one matching row and 1 filter applied, reopen with query retained, clear and restored rows. Mobile 390px collapsed/expanded client and scroll widths both 375px; override reset. No records or emails changed. Prior Atlas results remain historical; not rerun for presentation-only changes. No hosted or exhaustive cross-browser check. Owner subsequently confirmed the update works and authorized committing/pushing on 27 October; hosted deployment verification remains separate.

Tester checklist:

1. Open Tasks: filters hidden, checklist and All/My Tasks/Add Task available.
2. Expand Search & filters, type a search and choose filters, Apply; verify filtered results and accurate applied count.
3. Collapse/reopen: results and draft values retained; hidden controls must not receive Tab focus. Active feedback/Clear remain available.
4. Clear filters from collapsed state: defaults restored, All/My Tasks selection retained. Non-default sorting alone shows Custom sort and can be cleared.
5. Open Tasks from an event: active event criteria counted while collapsed; Clear removes it.
6. Add/edit/cancel/save: existing focused editor and filter retention still work. Check mobile width and keyboard disclosure operation.

Evidence: collapsed-desktop.png, filtered-collapsed.png, collapsed-mobile.png, expanded-mobile.png. Source: tasks-content.tsx and tasks.css; focus.test.ts adds disclosure/preservation/applied-clear regression cases. Documentation updated; no new dependency.
