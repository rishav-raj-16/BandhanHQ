# Tasks interaction refinement — 26 October 2026

Owner approved focused Add/Edit, inline expanded details, preserved checklist context, save highlight and dirty-draft protection. All changes remain local. No commit, push or deployment.

## Changed experience

- Add Task/Edit task shows a focused main-content form, retaining the shared sidebar/header. Filters, statistics and checklist are not rendered alongside it.
- Back to tasks, Cancel and Escape return to the checklist. Filters remain intact; the saved entry scroll position and opener focus are restored. After a mutation the previously loaded page range is refreshed rather than discarded to the first 30 rows.
- Clicking task title or Details toggles expansion inside that card. Only one card expands. Existing summary fields are not repeated; description, created/completed dates and Edit/Delete appear beneath a divider.
- Delete confirmation is inside the expanded card; Keep task cancels. Quick completion/reopening stays on the row.
- Successful mutation briefly highlights the affected row when present in the current results. Existing filters can legitimately exclude a saved task. Reduced-motion users get a static highlight.
- Only dirty drafts prompt. Keep editing preserves data; Discard changes leaves the form. Internal navigation/Sign Out are guarded, browser Back returns to the checklist first, and refresh/close use native beforeunload protection. New-tab links do not discard the current draft.
- The dialog uses native modal focus trapping, Escape cancellation and a safe initial Keep editing focus. It unmounts while session verification blocks the protected workspace. No authorization bypass or new persistence flow.

## Files

`src/components/tasks/tasks-content.tsx`, `src/app/tasks/tasks.css`, `src/components/auth/session-check.tsx`, `tests/tasks/focus.test.ts`, DESIGN/PROJECT-STATUS and these reports. No API/model/server changes in this follow-up. No dependencies added.

## Verification

- Full local suite: **257 passed**, 70 database cases intentionally skipped there.
- Repository ESLint: passed, zero warnings.
- Production build including TypeScript: passed on Next.js 16.4.2.
- Previous **70/70 Atlas tests** remain valid backend evidence; no database suite rerun was needed for this client-only refinement.
- Regression tests cover continuous typing, focused form without checklist/filters, dirty Keep/Discard, unchanged cancellation, one inline expansion and retained filter input.
- Browser: isolated test wedding/Events Preview organizer; focused Add/Edit, title typing, dirty Cancel/Keep/Discard, browser Back/Keep, sidebar Events/Keep, unchanged Cancel, inline detail toggling (one expansion), inline Delete/Keep, filtered edit/save, saved-row highlight, retained search and returned focus/scroll. Native browser scroll restoration initially interfered with the saved entry position and was corrected with explicit route scroll management. No task was deleted in this follow-up; one existing QA description was updated.
- Responsive: focused form at 390px, expanded list at 320px; document client/scroll widths 375/375 and 305/305. No horizontal overflow. Temporary viewport overrides reset.
- Browser refresh/close confirmation is registered only for dirty forms; its platform-native dialog was not separately completed in this pass. Physical-device/assistive-technology and more-than-30-row scroll restoration remain manual review cases, not claimed browser passes.

## Screenshots

- [Focused desktop editor](editor-desktop.png)
- [Inline desktop details](details-desktop.png)
- [Focused mobile editor](editor-mobile.png)
- [Inline mobile details](details-mobile.png)

## Tester handoff

1. Apply a search/filter and scroll to a task. Expand Details: description/actions must be inside that card, not above the checklist.
2. Open another task: the first collapses. Toggle again: details collapse. Quick completion remains available on each row.
3. Choose Edit: only the form remains in the main content. Cancel without changes: no warning; original filters, list position and opener focus return.
4. Add a task: focused blank form, no statistics/filters/list below. Type continuously; focus remains in the field.
5. Change a field and Cancel/Back to tasks/Escape: Keep editing preserves data; Discard changes returns to the list. Reverting all changes should remove the warning.
6. While dirty, use sidebar navigation or Sign Out: Keep editing must not navigate or sign out. Discard allows the chosen action. Browser Back should also offer the discard decision and return to the checklist when confirmed.
7. Save a task: return to existing filters/list position, display feedback and briefly highlight the saved row if it matches those filters. No leave warning should appear after successful Save.
8. Load multiple task pages, then edit/cancel/save a later task: confirm the loaded range and return position remain useful. Refreshing after edits should still show authoritative data.
9. Expand Delete: Keep task preserves it. Confirm delete only on disposable QA data; other tasks remain.
10. At 320/390px, inspect forms, expanded card actions, dialog focus, keyboard navigation and overflow. Test refresh/close warning for dirty drafts; unchanged forms must leave without warnings.

Backend security, completion history, Events links and all approved module exclusions are unchanged. Guests is still future work; this change does not implement Guests UI.
