# Events implementation — 2026-10-23

## Implemented scope

`/events` reuses the existing authorized Dashboard header/sidebar and adds chronological event cards, empty state, create/edit/details panels, manual status, optional venue/description/end time, editable named time zone defaulting to Asia/Kolkata, YouTube links and optional Primary Wedding Event. Events navigation and Dashboard link are functional. No guest counts or sample events are embedded in application UI. The screenshots show real, explicitly isolated QA records.

Name suggestions support arbitrary custom names. Dates may be past, overlap or cross midnight; the optional end must follow the start. Local dates/times are converted to UTC in the selected zone and preserved alongside it. DST gaps and repeated local times are rejected rather than silently moved. Named time zones are validated by the runtime. Supported HTTPS watch/live/embed/youtu.be video links normalize to a YouTube watch URL; no URL fetch or iframe is needed. Disabling a stream clears its saved URL/title.

Cover uploads remain postponed until the private media foundation; Guest assignment/RSVP will connect when Guests is implemented. No maps/dress-code/category/internal-notes fields, public guest routes, emails, new dependencies, schema migration or deployment were added. Existing invitation acceptance, celebration/Replay and finance behavior are preserved.

## Authorization, concurrency and persistence

- Server derives scope from the live organizer session and ACTIVE membership. Admins and Managers share operational Events permissions. No client weddingId/role is accepted. Cross-wedding IDs produce unavailable/404 semantics.
- All mutations acquire the existing Wedding `organizerInvitationRevision` write guard shared with Manager removal; the transaction then rechecks current membership. This serializes primary designation, event deletion and concurrent access removal.
- CREATE has a UUID operation identity backed by unique `{weddingId, operationId}`. Repeat submission returns the same live event with one Activity. Deleted events cannot be resurrected by replay.
- UPDATE/DELETE check a positive event version. Competing edits cannot silently overwrite each other. Primary changes compare the expected previous primary ID. A current Primary must be cleared/reassigned before deletion. Zero-or-one valid same-wedding primary is preserved during races.
- Event state and EVENT_CREATED/UPDATED/DELETED Activity are transactional. Primary changes additionally record PRIMARY_EVENT_CHANGED atomically. Audit failure aborts state changes. Soft deletion retains records and historical actor attribution.
- GET returns at most 40 events ordered by startAt/_id, plus a bounded opaque cursor and authoritative primary ID. All operations remain scoped, including later pages. No guest projection is exposed.
- Existing body-size/UTF-8/JSON/Origin/Host/private-cache adapters are reused. Cursor length is bounded. Standard 401/403/404/409/422 semantics remain sanitized.

Additive index setup applied and verified in BOTH development and test: `event_wedding_chronological` and `event_create_operation_unique`. Existing indexes/data preserved. Run `node --conditions=react-server --import tsx scripts/manage-event-indexes.ts [--test]` to inspect; `--apply` is the deliberate additive setup command. No automatic runtime index creation or repair.

## Automated verification

Final runs after server validation refinements:

- 225 local tests passed; 52 database tests skipped in that local-only command.
- Full isolated Atlas suite: 52/52 passed across 6 files, including 9 Events cases. No live email transport.
- Events unit/route coverage: India/UTC conversion, calendar boundaries and leap years, DST gap/overlap, invalid time/zone/end, past/overnight events, strict claims, supported/hostile YouTube URLs, cookie/private response handling, Origin rejection and safe errors.
- Atlas Events coverage: audit/UTC/manual status, duplicate concurrent creates, tenant concealment/anonymous/unknown claims, Manager CRUD, stale concurrent edits, required-audit rollback, competing Primary assignments, current-Primary deletion rejection, clear/delete, delete-versus-designate integrity, removed Manager rejection and bounded stable pagination.
- Repository ESLint passed with zero warnings. Production build/TypeScript passed on the final retry after the last mobile CSS correction.
- Git whitespace checks performed. Secrets and `.env.events-preview` remain ignored; no credential was added to source/evidence.

The initial YouTube normalization test used a malformed ten-character fixture ID; corrected it to a valid eleven-character synthetic ID. Initial React lint reported synchronous effect-triggered loading; initial network subscription is now queued after mount, cancels Strict Mode cleanup and ignores stale/unmounted responses. A narrow mobile Cancel label wrapping issue was corrected and retested (nowrap, approximately 86x48px at 320px).

## Browser verification

Preview: `http://localhost:3001/events`, explicitly test-database runtime. A new `.invalid` organizer and wedding were prepared with normal identity/wedding services; credentials exist only in ignored `.env.events-preview`. No existing user or wedding was reused/reset/deleted.

Observed signed-out Events redirect to Sign In; normal login with the fixture; real empty state; create Haldi with private venue/description/YouTube/Primary; success/list round-trip; normalized livestream URL/details; Primary Delete disabled with explanation; edit manual status to Completed and clear Primary; successful save; named delete confirmation; Keep Event cancels; confirmation soft-deletes the disposable event; reload persistence.

Native date-time tool fill did not complete the browser's segmented input. Keyboard entry completed a valid `2027-02-09T10:00`; the application saved/displayed 10:00 IST correctly. The first browser-created event intentionally has no end time. Overnight end behavior is covered by automated validation and the retained Sangeet detail fixture, not claimed as manually typed during that journey.

Three additional test events were then created through the real service in this same isolated wedding for visual review: Haldi, Sangeet (overnight) and Wedding Ceremony (Primary). Manual statuses in the preview are intentionally independent of date. `prepare-preview.ts --seed-events` uses stable scoped create identities. Fixtures are retained; no invitation, provider request or customer data was involved.

Event list widths 768, 390 and 320px showed no document overflow (scroll widths 753/375/305px respectively; scrollbar accounts for 15px). Form at 320px also fits at 305px content width. Desktop reviewed at 1440px. Temporary viewport override reset after checks. Keyboard focus outlines, inline panels and native controls are present; no exhaustive screen-reader or cross-browser certification claimed. Manager browser walkthrough was not performed; real Atlas Manager/removed-Manager checks passed.

Screenshots: `empty-desktop.png`, `form-desktop.png`, `details-desktop.png`, `events-desktop.png`, `events-768.png`, `events-390.png`, `events-320.png`, `form-320.png`. Earlier full-page form capture predates complete native time entry; it is layout evidence, not proof of submission. Current card/detail evidence and test results establish persistence.

## Framework warning and handoff

### Reviewer P2: valid Unicode body rejected — 2026-10-23

Confirmed and corrected before release. The Events route reused the auth reader's 10,240-byte limit despite allowing event names/descriptions/addresses whose UTF-8 representation exceeds it. Added `server/events/http.ts` with an Events-only 64 KiB limit; extracted the existing bounded JSON decoder into `readJsonBody(request, maxBytes)`, leaving `readAuthBody` as the original 10 KiB wrapper. Existing content type, malformed-length, streamed-byte cancellation, fatal UTF-8 and JSON error behavior is preserved.

Valid event strings total fewer than 5,200 UTF-16 units. At six bytes per JSON-escaped code unit, plus fixed command keys/IDs, worst-case ordinary serialized commands fit under 40 KiB; 64 KiB provides bounded headroom. Arbitrarily excessive whitespace is still rejected. No domain field length increased or security/auth check weakened.

Added five route cases: valid Hindi CREATE and UPDATE bodies above 10 KiB reach the service; maximum-length six-byte escaped strings fit; oversized declared lengths reject before service; auth retains its lower cap; exactly 64 KiB is accepted while a streamed 64 KiB+1 body with falsely small Content-Length is cancelled/rejected. Focused transport run: 17 tests pass; full local regression run: 232 tests pass (52 database tests intentionally skipped); targeted lint and TypeScript pass. No database writes, email or deployment. Manual tester: create and edit an event with a long Hindi description/address/name within visible field limits, then confirm save and reload persistence. Oversized HTTP bodies should still return 413.

### Manual QA follow-up: input focus theft — 2026-10-23

Owner reported Event name losing focus on every keystroke. Root cause was `useEffect(...focus(), [draft, selected])`: each immutable draft update triggered panel focus. Replaced those dependencies with a stable panel identity (create/edit operation UUID or selected detail ID); opening/switching panels still receives initial focus, and field changes preserve focus/caret. Two component lifecycle regressions exercise real input handlers across repeated name/venue/address/city changes, description/status changes and details-to-edit transitions.

Actual in-app test-database browser check typed `Mehendi` sequentially without reselecting; active input remained focused and caret was 7. Venue `Marigold Gardens` and description continuous typing also retained focus. Home then typing `Our ` produced `Our Mehendi` with caret 4. Native start input filled `2027-02-09T10:00` successfully and stayed focused/valid. Earlier native date-entry difficulty was affected by this defect; initial bulk-fill layout testing did not detect per-character focus theft. Draft was discarded and QA session signed out; no new event or live email. Screenshot: `focus-fix.png`.

Latest verification: all 227 local tests pass (52 DB cases intentionally skipped), targeted source/test lint and TypeScript pass. No server/persistence/security/dependency behavior changed; the prior 52 Atlas tests and production build were not rerun for this UI-only correction. The Next.js security insight is a separate dependency issue, not the cause of typing focus loss. No push/deployment.

Installed Next.js 16.4.0 reported a known security vulnerability. Initial dev/build invocations stopped with an upgrade reminder; identical retries continued and final build exited 0 with the warning still visible. No version change, disablement flag or automated upgrade was performed. Treat the framework upgrade as a separate reviewed security follow-up before publishing new code; successful compilation does not resolve that warning.

Canonical PRD, Database, API, LLD and visual docs were updated with owner-approved scope/manual status and the primary-reference serialization solution. Project Status records implementation, evidence and limitations. No commit/push/deployment in this task. Existing resume ignore change and unrelated `work/` remain untouched. The normal localhost origin/private Resend settings, Atlas network policy and Vercel environment were not changed. Normal development server is running on `http://localhost:3000/events` for the owner's existing development account; the signed-in in-app QA preview remains on port 3001 with isolated test data. Use separate browser profiles when testing different environments/accounts; localhost ports share host cookies.
