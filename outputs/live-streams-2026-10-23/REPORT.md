# Central Live Streams setup — 2026-10-23

## Approved change and implementation

Owner accepted the recommendation to centralize optional YouTube setup while retaining event association and guest-visibility rules. `/live-streams` reuses the Dashboard and is available from desktop/mobile Communication navigation. Select an existing event, enable its stream and supply a supported YouTube video URL and optional title. Update or disable centrally. Same URL reuse across events is allowed. There is no wedding-wide unrestricted stream.

Create/Edit Event no longer has YouTube inputs. Its Primary controls and ordinary fields remain. Existing stream values are retained in event drafts so normal edits preserve them, with version checks preventing stale overwrites. Existing event details may link to a configured stream; central setup is the sidebar destination.

The shared events API accepts strict STREAM `{id, version, input:{liveEnabled,youtubeUrl,liveTitle}}`. Shared validation normalizes HTTPS watch/live/embed/youtu.be links, checks lengths and rejects unknown claims. The mutation writes only liveStream and increments version, recording EVENT_STREAM_UPDATED atomically. Fresh ACTIVE membership, trusted wedding scope, shared wedding lock, stale-write rejection, bounded request body, private caching and error envelopes remain. Disable clears URL/title. No new database collection, index, migration, API key, YouTube API, OAuth or dependency.

Existing bounded event pagination is reused with explicit Load more. Configured-stream summaries explicitly cover loaded events. No automatic external embed or YouTube fetch; Open YouTube is an organizer-initiated link. UI says Link configured rather than pretending a broadcast is running. Saving links neither starts/schedules a YouTube broadcast nor sends email.

Finalized visibility is unchanged: invited event stream as permitted; uninvited Primary basic/public stream only where eligible; other uninvited events hidden. Venue privacy and RSVP entitlement remain distinct. No guest endpoint is implemented here. One guest Watch Live entry point remains a future Guest portal integration and must apply these event permissions. Public/shared YouTube URLs are independently accessible according to YouTube, regardless of portal presentation.

## Verification

- All 233 local tests passed; 55 database cases intentionally skipped in local-only run.
- All 55 Atlas integration tests passed, including three new stream scenarios: Manager stream-only update preserving name/date/status/venue/Primary, same URL for two events, normalization and disabling/clearing; anonymous/cross-wedding/invalid/stale rejection; required-audit failure rollback. Existing removed-Manager case now also checks STREAM denial.
- New narrow input validation rejects forged event fields/ownership and unsupported hosts. Existing focus, auth, Events, Unicode body-limit and collaboration regressions pass.
- Repository ESLint passed with zero warnings. Production build includes `/live-streams`; TypeScript completed. Existing Next.js 16.4.0 security upgrade reminder required a retry, remains unresolved and was not disabled; no dependency upgrade performed in this task.
- No real email, external video access or production deployment. Atlas tests use isolated retained fixtures, with no existing data deletion.

## Browser observations

Used the existing `.env.events-preview` credentials in the isolated test-database runtime at localhost:3001. Verified anonymous `/live-streams` redirects to Sign In, normal fixture login, active sidebar shortcut and same Dashboard frame without the removed wedding summary card.

Selected Sangeet, enabled a stream, continuously typed URL/title with focus retained, saved and saw normalized Open YouTube link and honest success message. Reused the exact URL for Wedding Ceremony; both cards held the same normalized link. Disabled Sangeet and verified only Wedding Ceremony remained configured. Invalid non-YouTube URL produced validation feedback; Cancel discarded draft/error. Edited Wedding Ceremony's ordinary description through Events (zero YouTube inputs or stream checkboxes) and saved; central stream title/link persisted. No actual video was opened. All writes are disposable QA-event changes, not customer/development wedding edits.

At 768,390,320px the document had no horizontal overflow (scroll widths 753,375,305px, accounting for scrollbar). Temporary viewport overrides reset. Screenshots `desktop.png`, `width-768.png`, `width-390.png`, `width-320.png` show real QA fixture data. The in-app preview is retained for review. Manager and concurrent-write behavior is verified by Atlas tests, not claimed as a separate Manager browser walkthrough. Pagination control is implemented; multi-page stream UI was not manually exercised.

## Tester handoff

1. Confirm Create/Edit Event has no YouTube setup and still saves ordinary details/Primary settings.
2. Open Live Streams from desktop and mobile navigation. With no events, it should link to Events.
3. Choose an event, enable a stream, type a valid YouTube link and optional title, save and refresh.
4. Reuse the same link on another event; verify both remain associated with their own event.
5. Update a title/link; disable one stream and verify its saved link/title clear without affecting another event.
6. Reject invalid/non-YouTube URLs. Cancel must discard draft changes and clear validation feedback.
7. Edit an event afterward; its saved stream must remain. Concurrent stale event/stream saves should conflict and require reload.
8. Test Admin/Manager access, removed Manager denial and cross-wedding isolation. Stream changes must not change event date/status/venue/Primary.
9. If more than 40 events exist, Load more must expose remaining events; configured summary must not imply all events are loaded.
10. Check continuous typing, keyboard controls and mobile layout. Saving must never send email or claim to start YouTube broadcasting.

Guest watching, actual broadcast availability and YouTube-side permissions are outside this organizer configuration release. No push/commit/deploy authorized for this change. Earlier Events/resume-ignore changes and unrelated manual QA outputs/work directory are preserved. Project Status and canonical PRD/Architecture/Database/API/LLD/visual notes updated.
