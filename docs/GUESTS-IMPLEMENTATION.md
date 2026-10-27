# Guests, Invitations and RSVP — approved implementation

Owner approval: 2026-10-27. This records the approved integrated module and resolves the earlier guest-session, credential re-delivery and card-upload implementation gates. It does not add gallery uploads, an invitation editor, organizer membership privileges, scheduled reminders or general announcements.

## Party and attendance

- `GuestParty` is an individual/family invitation unit, not an account. Contact email/phone are optional; an email is required only to send. A shared email across differently named parties is allowed. Canonical party name + contact name + email prevents exact duplicates within an active wedding list.
- Default allowance is an integer 1–1000; each assigned event can override it. At most 100 event assignments per party; each event appears once. RSVP is embedded in the party, not a separate collection. An attendee name directory is outside this module.
- Pending has count zero; Attending has count 1 through the event allowance; Not Attending has count zero. Guest response message is optional, max 1000 characters. No implicit truncation when reducing allowances. Reset a responded assignment explicitly to Pending before removing it; audit retains the previous response. Deleted events remain historical assignments and are excluded from guest pages and current reports.
- Parties are soft-deleted and immediately lose access. Lists paginate 30 rows with literal search and side/invitation/event/RSVP filters. Event+RSVP filtering uses the same embedded entry. CSV imports validate all rows before processing, accept at most 100 rows / 256 KiB, report each outcome, replay by operation identity and never send email. Bulk assignment is additive and bounded at 25 parties; selected reissue+send is bounded at 10, with explicit invalidation warning and individual outcomes.
- Party count, default list headcount, historical product response state, and event-specific confirmed people are distinct. Event attendance is never summed into “unique confirmed wedding guests.”

## Guest access

- Newly generated credentials use 32 random bytes, encoded base64url; only SHA-256 digests persist. No automatic invitation expiry in V1. Create/save does not expose or email a credential; issue it explicitly after assigning at least one available event.
- `/i/<credential>` validates the bearer credential, establishes a distinct database-backed seven-day HttpOnly guest session and redirects to `/invitation` before content loads. Cookies are SameSite=Lax, Secure in production and use a separate `__Host-` name. The clean invitation and API responses are private/no-store, no-referrer and noindex.
- Guest sessions store only session-token digest, trusted party/wedding binding and current credential generation. Every request revalidates session expiry and party/wedding/generation/revocation. A new link invalidates all previous links and derived sessions without changing RSVP history. Expired sessions can reopen a still-valid invitation link. Link possession is party access, not verified email ownership.
- Raw invitation links exist only in the immediate authorized issuance response/UI and outbound email. They are not recoverable from the database, audit, delivery records or webhook data. Later re-delivery requires explicit credential rotation. A lost issuance response requires explicit reissue, never recovery of a stored token.
- Invited events expose permitted details/venue and own-party RSVP. An uninvited Primary Event exposes basic name/time and an enabled validated YouTube link, without venue, description or RSVP. Other uninvited events are hidden. Guest contexts never resolve organizer identity or membership access.
- Bootstrap and RSVP have durable HMAC-keyed network throttles. Guest RSVP uses optimistic party versioning, a transaction with required audit, and the shared Wedding guard to serialize with event deletion, assignment edits and credential changes. An identical stale retry returns success; a competing different edit returns conflict.

## Organizer access and email

- Every privileged operation resolves an ACTIVE Admin/Manager membership and trusted wedding scope. Mutation transactions recheck membership under the same Wedding guard used by Manager removal and Events. Read responses recheck access after loading. Cross-wedding IDs are unavailable; client wedding/role claims are rejected. Same-origin mutations are enforced.
- Organizer invitations and all their credentials, cookies, acceptance and membership flows remain separate.
- Resend uses the existing verified sender and plain recipient address. An atomic durable send intent per party credential generation precedes transport. A single claim changes INTENT to UNKNOWN before the network call; process crashes cannot cause a second automatic attempt. Application deduplication has no 24-hour TTL. Reusing a send identity or generation never resends, even after provider idempotency expiry.
- ACCEPTED means provider submission, not inbox placement. FAILED means confirmed rejection/local recipient blocking. UNKNOWN means uncertain acceptance. Delivery status (unconfirmed/delivered/bounced/complained/delayed/failed) is separate. An explicit reissue after review creates a new credential and invalidates the old one; no blind retry or background job exists.
- Sending is bounded at five requests per recipient/wedding/hour and 200 per wedding/hour. Tests mock Resend. Owner-approved refinement on 2026-10-27: no application guest test-mode or recipient allowlist. Explicit organizer sends may target any valid address. Automated tests mock provider transport, including database suites; obsolete GUEST_EMAIL_MODE/GUEST_TEST_RECIPIENTS values are ignored.
- Signed Resend callbacks verify exact raw bytes through Svix, including freshness, before parsing. A signed `bandhan_guest_send` tag binds callbacks to the durable intent, including UNKNOWN requests whose response was lost. Event IDs deduplicate permanently. Delivery updates compare provider timestamps so delayed older callbacks do not overwrite newer state. Non-guest events are ignored. Provider OPENED never sets product Viewed; only an invitation page read does. Signed callbacks can be replayed from Resend for reconciliation without resending mail.

## Optional uploaded card

- The built-in invitation/RSVP works with no upload. One current JPG/PNG/PDF, max 10 MiB, implements PRD GST-06/07. No designer or generated PDF.
- Private S3, public access blocked, bucket-owner-enforced ownership, versioning required, restricted server credentials. Direct presigned POST expires in five minutes and binds a unique scoped key, exact MIME and exact bounded size. Server-side completion verifies HEAD length/type, actual file signature and immutable S3 version. Current metadata is swapped only after successful verification and expected-revision comparison. Concurrent replacements conflict. Upload grants are limited to 20 per wedding/hour.
- Downloads reauthorize current organizer/guest access, sign only the current version for 60 seconds and force attachment/octet-stream (including PDFs). An upload grant cannot change the already verified version. Removal detaches the current card but does not erase historical S3 objects. Existing signed URLs remain usable until their short expiry. No browser receives AWS credentials.
- No Lambda/gallery pipeline is required for this card-only module. Old versions and failed/orphan uploads need explicit retention/cleanup; do not configure a blanket current-object expiration that could delete the live card.

## Persistence and routes

New collections: `guest_parties`, `guest_sessions`, `guest_email_logs`, `guest_email_events`, `guest_rate_limits`, `wedding_card_uploads`. Guest audit entries share `activities`; the current optional card is embedded in `Wedding.weddingCard`. No RSVP, guest-user or Family collection. Create/issue/send UUID identity and party versions protect replay/concurrency. Apply additive indexes through `scripts/manage-guest-indexes.ts`; app startup never creates indexes.

Organizer pages: `/guests`, `/invitations`. Guest page: `/invitation`, bootstrap `/i/[token]`.

HTTP contracts: private `GET /api/v1/guests` (filters/cursor); same-origin `POST /api/v1/guests` (strict CREATE/UPDATE/DELETE/CORRECT/ISSUE/SEND/REVOKE commands); `POST /api/v1/guests/bulk` (IMPORT/ASSIGN/SEND_SELECTED); card `GET/POST /api/v1/guests/card` (download, GRANT/COMPLETE/REMOVE); guest-session `GET /api/v1/guest/invitation`, `PUT /api/v1/guest/rsvp`, `GET /api/v1/guest/card`; signed `POST /api/v1/webhooks/resend`.

Dashboard extends its existing private reader with real guest summaries; existing Events/Tasks/celebration remain. No fake product guest/RSVP records. Automated/browser fixtures are isolated in the test database and explicitly named QA.

Configuration: [GUESTS-SETUP.md](GUESTS-SETUP.md). QA/report: `outputs/guests-invitations-rsvp-2026-10-27/`.


### Search reset refinement — 2026-10-27

Guests and Invitations & RSVP provide Reset filters next to Apply. It clears draft/applied search, side, invitation state, event and RSVP filters, resets pagination/selection/expanded details and reloads the complete first page. Clearing only search and applying keeps other filters intentional. Visible loading feedback distinguishes pending results from a completed no-change response. No persistence or permission decision changed.


### Filter and selection layout refinement — 2026-10-27

Search occupies a separate full-width row; four equal-width filters sit below; Apply/Reset share a separated action footer. Selected-party operations use a consistent count/action toolbar with bottom-aligned controls, stacking on mobile. This is presentation-only; existing filter, selection, delivery and assignment behavior is unchanged.


### Invitation status and sending feedback — 2026-10-27

Expanded party cards present customer-facing statuses (Ready to invite, Choose celebrations first, Invitation on its way, Email delivered/not sent, Sending not yet confirmed, RSVP received, Invitation paused). No-event creation is explained inline before a request, while the server still independently enforces assignment. Send progress/results/errors stay beside the party controls; pause/remove actions are visually separated. Test-mode refusal explicitly says no email was sent. Provider acceptance, delivery, product visit state, and uncertain outcomes remain distinct; no configuration or retry policy was weakened.


### Owner-approved removal of guest test-address gating — 2026-10-27

Manual organizer guest invitation sending is unrestricted by application environment or recipient allowlist. The owner clarified that the development-test safeguard must not block intentional manual sends. Automated tests retain mocked network delivery. Existing ACTIVE membership, event assignment, validation, send rate limits, durable idempotency and uncertain-outcome recovery remain. No live email, commit, push or deployment was performed for this change. Earlier test-mode UI/behavior notes are historical.


### Notification lifetime and invitation branding — 2026-10-27

Success feedback uses a dismissible eight-second notification and does not hide current RSVP status. Closing/switching party details clears transient feedback. Errors/progress remain inline. Guest invitation header uses the existing full ring logo; the hero ornament uses the existing interlocking-ring design instead of a star.
