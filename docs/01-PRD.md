**BandhanHQ**

### Approved Dashboard refinement — 2026-10-26

Use a compact wedding overview strip and populated read-only Events/Tasks previews within the existing organizer Dashboard. Preserve the saved wedding identity, partner invitation reminder, creator celebration and voluntary Replay. Show real event totals/statuses, at most three non-completed events in chronological order (or recent completed events when none remain), and real task counts/progress with at most four incomplete tasks. Unavailable data must not appear as zero.

Reserve consistent layouts for Guests/RSVP, Vendors, Finance, Guest experience and Activity without claiming these modules are implemented. Illustrative values belong only to a clearly labeled, authenticated development design preview; never seed or mix them into real wedding views. This approves presentation and overview reads, not implementation of the future modules or changes to guest entitlement, finances or organizer permissions.

**V1 Product Requirements Document**

**Architecture-Aligned Revision v1.1**

Where every wedding comes together.

| **Document status** | Approved product baseline for V1 planning                                     |
|---------------------|-------------------------------------------------------------------------------|
| **Version**         | 1.1                                                                           |
| **Date**            | 7 October 2026                                                                |
| **Product name**    | BandhanHQ (formerly Make My Marriage)                                         |
| **Primary purpose** | Define V1 product scope, behavior, user permissions and acceptance boundaries |

# Architecture-aligned revision summary

| **Why v1.1 exists** This PRD refresh supersedes the earlier product draft and incorporates the finalized product-level corrections and exceptions captured during Architecture Design v1.1. Engineering mechanisms that remain Proposed Baseline or Deferred in architecture are not promoted into product requirements here. |
|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

- Bride and Groom are immutable Admins. Managers have the same operational access, except only Admins may add or remove Managers.

- A wedding may have 0 or 1 Primary Wedding Event during setup. If Primary Event functionality is used in the published guest experience, one must be selected before publishing.

- Primary Event visibility does not grant RSVP entitlement. Other uninvited events remain hidden.

- All valid wedding guests may view all ready gallery albums/photos across events, even for events they were not invited to.

- Guest photo upload event eligibility remains deliberately deferred; gallery visibility is not upload permission.

- Guest invitation links use a secure bootstrap flow: validate the bearer credential, establish a revocable protected guest session, and continue on a clean token-free URL.

- Product invitation state “Viewed” means an actual invitation-page visit. Email-provider “Opened” telemetry must not set Viewed.

- There is no fixed wedding-wide budget and no payment gateway. BandhanHQ records financial commitments and payments; it does not move money.

- V1 has manually triggered reminders only, no scheduled reminder engine.

- The gallery publishes guest uploads after processing succeeds; there is no pre-publication moderation queue.

# Contents

- 1\. Product overview

- 2\. Goals, success signals and non-goals

- 3\. Users, roles and permissions

- 4\. Core user journeys

- 5\. Functional requirements

- 6\. Guest visibility and invitation rules

- 7\. Finance model

- 8\. Gallery, media and upload behavior

- 9\. Security and privacy requirements

- 10\. Technical product constraints

- 11\. Scale, performance and reliability expectations

- 12\. UX and accessibility expectations

- 13\. V1 acceptance criteria

- 14\. Deferred decisions and open boundaries

- 15\. Change log from the earlier PRD baseline

- Appendix A. Terminology

# 1. Product overview

BandhanHQ is a shared wedding operations workspace built for the multi-event, multi-day nature of Indian weddings. It gives the bride, groom, and trusted helpers one place to coordinate events, guests, RSVP, tasks, vendors, expenses, invitation communication, YouTube Live links, and wedding photos.

The product deliberately focuses on coordination and visibility rather than becoming a marketplace, payment processor, logistics platform, social network, or wedding-card design tool. V1 should feel practical, calm, collaborative, and easy enough for family members to use without training.

## V1 product principles

- One shared wedding workspace, with every wedding-owned object scoped to that wedding.

- Simple role model: Bride and Groom as Admins; trusted helpers as Managers; Guests without accounts.

- Event-first planning that reflects real Indian wedding ceremonies and custom functions.

- Guest access through secure family/party invitation links, not guest accounts.

- Financial tracking without imposing a fixed overall wedding budget.

- Private-by-default organizer data and link-authorized guest experiences.

- Direct, scalable photo uploads and event-organized memories without a moderation bottleneck.

# 2. Goals, success signals and non-goals

## Product goals

- Reduce fragmentation across spreadsheets, family chats, phone calls, and ad-hoc notes.

- Make ownership clear by assigning tasks, event responsibilities, guest actions, and financial records.

- Give couples and helpers a reliable operational view of what is upcoming and what needs attention.

- Give guests a simple, account-free wedding portal for invitations, event details, RSVP, livestreams, and photos.

- Preserve privacy boundaries while keeping the guest experience frictionless.

## V1 success signals (no fixed numeric target)

- Organizers can complete setup and manage a wedding without needing a separate spreadsheet for the core V1 workflows.

- Guests can open their invitation and submit event-level RSVP without creating an account.

- Managers can perform day-to-day planning work without requiring granular permission setup.

- Financial totals remain understandable without a wedding-wide budget requirement.

- Large wedding galleries remain usable as photo counts grow into the thousands.

## Explicit non-goals for V1

- AI features or recommendations.

- Vendor marketplace or discovery.

- Payment gateway or money movement.

- Guest accommodation, hotel, flight, airport, room-allocation, shuttle, or transport logistics.

- WhatsApp or SMS delivery/integration.

- Guest accounts.

- Granular organizer permissions or event-scoped Manager roles.

- BandhanHQ-hosted video streaming; V1 uses YouTube Live links only.

- AI photo recognition, face matching, or advanced analytics.

- Automated/scheduled reminders.

- Wedding invitation card generator or generated PDFs.

- Pre-publication moderation queue for guest uploads.

- Microservices, Redis, Kafka, Kubernetes, Elasticsearch, or WebSockets as V1 product dependencies.

# 3. Users, roles and permissions

The V1 role model is intentionally small. Role checks are enforced server-side; hiding a UI control is never the authorization boundary.

| **Role**               | **V1 capability boundary**                                                                                                                                                                     |
|------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Bride — Admin**      | One of the two immutable Admin identities. Full operational access. Can invite/remove Managers. Cannot remove or demote the other Admin.                                                       |
| **Groom — Admin**      | The other immutable Admin identity. Full operational access. Can invite/remove Managers. Cannot remove or demote the other Admin.                                                              |
| **Manager**            | Trusted family member, friend, planner/helper, parent or sibling. Same operational access as Admins except cannot add/remove Managers or alter Admin identities.                               |
| **Guest party/family** | No account. Uses a secure invitation link/session. May view permitted guest content and submit RSVP for its own invited events. May upload guest photos only where upload eligibility permits. |

## Key permission rules

- Bride and Groom Admin identities are immutable in V1.

- The sole functional Admin-vs-Manager difference is Manager administration: only Admins can add or remove Managers.

- Admins and Managers may manage guest RSVP records as organizer operations.

- Only a Guest submits RSVP as its own party, and only for events to which that party is invited.

- Manager removal takes effect immediately for future privileged operations; historical task/activity attribution remains.

# 4. Core user journeys

**J1 — Create wedding:** Bride or groom signs up with email/password, creates the wedding, and becomes the initial Admin.

**J2 — Add the second Admin:** Initial Admin invites the other partner by email into the reserved second Admin slot. The recipient signs up/signs in with the invited email and accepts.

**J3 — Build the wedding plan:** Admins/Managers create events, import/add guest parties, assign invitations, create tasks, add vendors and financial commitments.

**J4 — Invite guests:** Organizer sends the secure invitation link by email. Guest opens it, establishes protected guest access, sees permitted wedding content, and RSVPs per invited event.

**J5 — Run the wedding:** Organizers track tasks, RSVP, vendor dues, standalone expenses, manually send reminders/announcements, and configure YouTube Live links.

**J6 — Share memories:** Organizers upload Official Photos. Guests upload to Guest Uploads when eligible. Ready photos appear in the wedding gallery without a moderation queue.

**J7 — Review activity:** Organizers use the dashboard/activity feed/search and filters to understand what changed and what needs attention.

# 5. Functional requirements

## 5.1 Authentication, onboarding and wedding membership

| **ID**      | **Requirement**                                                                                                     | **Status**    |
|-------------|---------------------------------------------------------------------------------------------------------------------|---------------|
| **AUTH-01** | Organizers authenticate using email and password.                                                                   | **Finalized** |
| **AUTH-02** | V1 includes forgot-password/reset-password. Signup email verification is not required.                              | **Finalized** |
| **AUTH-03** | The first bride/groom account creates the wedding and becomes the initial Admin.                                    | **Finalized** |
| **AUTH-04** | The second partner is invited by email into the reserved other Admin slot. Acceptance must match the invited email. | **Finalized** |
| **AUTH-05** | Only Admins may invite or remove Managers; Managers cannot promote themselves or others.                            | **Finalized** |
| **AUTH-06** | An organizer may belong to only one active wedding in V1.                                                           | **Finalized** |
| **AUTH-07** | Removed Managers must lose effective privileged access immediately while historical attribution is retained.        | **Finalized** |

## 5.2 Wedding setup and settings

| **ID**     | **Requirement**                                                                                                                       | **Status**    |
|------------|---------------------------------------------------------------------------------------------------------------------------------------|---------------|
| **WED-01** | Create and edit core wedding information such as couple names, wedding dates and high-level location/context.                         | **Finalized** |
| **WED-02** | Support 0 or 1 Primary Wedding Event during setup; never more than one.                                                               | **Finalized** |
| **WED-03** | If Primary Wedding Event functionality is used in the published guest experience, a Primary Event must be selected before publishing. | **Finalized** |
| **WED-04** | Provide organizer settings for Managers, invitation card, guest portal preview/settings and wedding configuration.                    | **Finalized** |

**Approved Your Team Phase 1 (2026-10-19):** `/settings/team` is the single Team Management destination, with a Your Workspace → Your Team sidebar shortcut. ACTIVE Admins see management-oriented presentation with explicitly unavailable mutation controls; ACTIVE Managers see a read-only names/roles roster without private pending invitation details. Wedding couple names do not imply joined Admin membership. This phase enables authorized roster reads and navigation only; invitation creation/delivery/acceptance, Manager removal and the Dashboard partner reminder remain separate phases.

**Approved Screen 2 decision (2026-10-15):** the required main wedding date accepts past, present and future calendar dates. Reject impossible dates, including invalid leap days, and preserve the selected calendar day across storage/display. Entering it does not create a Primary Wedding Event. Wedding creation proceeds directly to a protected temporary workspace while the dashboard is unimplemented. Celebration integration remains a separate phase; it must not block creation.

**Approved Dashboard Phase A (2026-10-16):** the protected `/dashboard` shell replaces that temporary destination; `/workspace` remains a compatibility redirect. Use real saved wedding identity and current ACTIVE membership, with truthful unavailable states for unfinished modules. A static approved-artwork keepsake is present for placement review only; no replay, automatic celebration or acknowledgement persistence is implemented in Phase A. For future separately authorized celebration integration, automatic eligibility applies only to eligible newly created weddings, not legacy creators with a missing acknowledgement. Start Planning or any separate Skip acknowledges entry; voluntary replay Close/Escape does not change acknowledgement. Failed acknowledgement must not permanently block Dashboard access. These future decisions do not authorize Phase B implementation.

**Approved Dashboard Phase B (2026-10-16):** newly created wedding creators now receive the approved full-screen celebration within `/dashboard`, using committed names/date. Refresh or later sign-in before acknowledgement retains it. Start Planning is available immediately and persists creator/wedding acknowledgement; Escape on this initial modal is treated as Skip and also acknowledges. Existing weddings are not enrolled. Failed acknowledgement allows Dashboard access with a retry, rather than trapping the organizer. The original animation is reused; the shared-element transition and voluntary replay remain later phases. No new onboarding form/route is introduced.

## 5.3 Events

**Approved Events implementation scope — 2026-10-23:** organizer event creation/list/details/edit/soft-delete, optional Primary designation and YouTube Live configuration. Required name and start date/time; editable IANA time zone defaults to Asia/Kolkata. Optional end date/time must follow start and may cross midnight. Venue name/address/city/state/postal code/country and guest-facing description are optional. Status is explicitly manual (Upcoming/Ongoing/Completed), not clock-derived. Past and overlapping events are allowed. Names may use ceremony suggestions or free text. No automatic emails on save. Cover uploads await the private media foundation; Guest assignment/RSVP awaits the Guest system, with no fabricated counts. No separate event categories, dress-code, map-link or internal-notes fields in this scope. Bride/Groom Admins and ACTIVE Managers share these operational capabilities. Existing Primary visibility/venue privacy and no-delete-current-primary requirements remain Finalized.

**Approved combined celebration completion — Phase C, 2026-10-16:** the existing keepsake now supports voluntary Replay for current authorized organizers, including legacy weddings. Replay starts the approved animation again; Close, Escape and Back to Dashboard return without changing first-visit acknowledgement. Start Planning on the initial creator experience independently acknowledges and moves only the central SVG artwork toward the keepsake while the Dashboard is revealed. Use a brief shared-element-style handoff when both endpoints are visible, with immediate fallback for reduced motion, offscreen geometry or animation failure. Preserve focus/background isolation, readable responsive sizing and Dashboard access on save failure. The temporary review UI is retired; its old URL redirects to `/dashboard`. This completes the previously separated transition/replay/accessibility milestone, not the unfinished wedding-planning modules.

| **ID**     | **Requirement**                                                                                                                                     | **Status**    |
|------------|-----------------------------------------------------------------------------------------------------------------------------------------------------|---------------|
| **EVT-01** | Create multiple named events such as Roka, Mehendi, Haldi, Sangeet, Wedding, Reception, and custom events.                                          | **Finalized** |
| **EVT-02** | Each event supports date/time, venue information, guest assignment, and an optional YouTube Live URL.                                               | **Finalized** |
| **EVT-03** | Invited guests see full permitted event details including venue.                                                                                    | **Finalized** |
| **EVT-04** | An uninvited Primary Event exposes only basic details such as name/date/time and an eligible public livestream; private venue/address stays hidden. | **Finalized** |
| **EVT-05** | Other uninvited event pages are hidden.                                                                                                             | **Finalized** |
| **EVT-06** | Primary Event visibility does not grant RSVP entitlement.                                                                                           | **Finalized** |

## 5.4 Guests, invitations and RSVP

| **ID**     | **Requirement**                                                                                                                 | **Status**    |
|------------|---------------------------------------------------------------------------------------------------------------------------------|---------------|
| **GST-01** | Maintain a central guest-party/family list. One party may represent multiple attendees.                                         | **Finalized** |
| **GST-02** | Assign each guest party to specific events and maintain invited count per party.                                                | **Finalized** |
| **GST-03** | Track per-event RSVP as Pending, Attending or Not Attending, plus attending count and optional message.                         | **Finalized** |
| **GST-04** | Guests do not create accounts. One secure invitation credential represents the family/party, not each attendee.                 | **Finalized** |
| **GST-05** | A guest may submit RSVP only for its own party and invited events. Admins/Managers may manage RSVP records operationally.       | **Finalized** |
| **GST-06** | Provide a web invitation and a downloadable single overall wedding invitation card uploaded by an organizer as JPG, PNG or PDF. | **Finalized** |
| **GST-07** | The invitation card is not personalized per event; replacing it updates the single current card.                                | **Finalized** |
| **GST-08** | Product invitation states are Not Sent, Sent, Viewed and RSVP Received. Viewed means an actual invitation-page visit.           | **Finalized** |
| **GST-09** | Email-provider Opened telemetry must not set product invitation Viewed.                                                         | **Finalized** |
| **GST-10** | Provide search/filtering across guest records and invitation/RSVP state.                                                        | **Finalized** |

## 5.5 Tasks

**Approved implementation scope — 2026-10-26:** Tasks includes shared create/detail/edit/soft-delete, TODO/IN_PROGRESS/COMPLETED with completion/reopen, LOW/MEDIUM/HIGH priority, optional description/deadline/single ACTIVE organizer assignee/event. No categories in this version. Deadlines are date-only, due through the selected day in Asia/Kolkata; incomplete tasks become overdue the next day. Completion records actor/time; reopen clears current completion metadata while Activity retains history. Removed assignee IDs and deleted-event references remain historical, visibly flagged and clearable/reassignable; unavailable references cannot be newly assigned. The Tasks page includes All/My Tasks, title search, composable filters, sorting, bounded pagination, global counts/progress and a genuine empty state. Dashboard reads real counts and an incomplete-task preview. Event details links to event-filtered Tasks. No sample-task creation, notifications, categories, subtasks, recurring work, attachments, dependencies or guest work is introduced.

| **ID**     | **Requirement**                                                                                         | **Status**    |
|------------|---------------------------------------------------------------------------------------------------------|---------------|
| **TSK-01** | Create shared tasks with title/description, assignee, priority, due date and status.                    | **Finalized** |
| **TSK-02** | A task may optionally be associated with a specific event; otherwise it applies to the wedding overall. | **Finalized** |
| **TSK-03** | Admins and Managers can create/update/complete tasks within the wedding.                                | **Finalized** |
| **TSK-04** | Retain historical attribution when a Manager is later removed.                                          | **Finalized** |

## 5.6 Vendors and financial tracking

| **ID**     | **Requirement**                                                                                    | **Status**    |
|------------|----------------------------------------------------------------------------------------------------|---------------|
| **VEN-01** | Maintain a simple vendor list with vendor information and optional event association.              | **Finalized** |
| **VEN-02** | Track agreed vendor amount, recorded payments, total paid and remaining amount.                    | **Finalized** |
| **VEN-03** | Support payment history and pending installments with optional due dates.                          | **Finalized** |
| **VEN-04** | Track standalone wedding expenses such as clothing or jewellery.                                   | **Finalized** |
| **VEN-05** | Vendor payments feed the overall expense view once; do not require duplicate manual expense entry. | **Finalized** |
| **VEN-06** | BandhanHQ records payments only and does not process or transfer money.                            | **Finalized** |

## 5.7 Email communication

| **ID**     | **Requirement**                                                                                                                            | **Status**    |
|------------|--------------------------------------------------------------------------------------------------------------------------------------------|---------------|
| **COM-01** | Use email delivery for partner invites, Manager invites, password reset, guest invitations, manual RSVP/event reminders and announcements. | **Finalized** |
| **COM-02** | An organizer explicitly selects recipients and initiates reminders; V1 has no scheduled reminder engine.                                   | **Finalized** |
| **COM-03** | No WhatsApp or SMS sending/integration is part of V1.                                                                                      | **Finalized** |

## 5.8 Live streams

**Approved central setup decision — 2026-10-23:** configure optional YouTube links in the Dashboard's dedicated Live Streams section, not Create/Edit Event. Organizers select an existing event and enable/update/disable its stream. The same YouTube URL may be reused for multiple events; events without a broadcast need no setup. Retain event association and the Finalized guest visibility/venue privacy rules. This does not introduce an unrestricted wedding-wide stream. The future guest portal uses one Watch Live entry point with event-authorized contents; that portal is not implemented by this organizer setup change. Saving a link does not start/schedule a YouTube broadcast or send email.

| **ID**      | **Requirement**                                                                                     | **Status**    |
|-------------|-----------------------------------------------------------------------------------------------------|---------------|
| **LIVE-01** | Allow an organizer to add a YouTube Live URL to an event.                                           | **Finalized** |
| **LIVE-02** | Embed or link to YouTube Live from the guest experience where event visibility permits.             | **Finalized** |
| **LIVE-03** | BandhanHQ does not ingest, transcode or host video.                                                 | **Finalized** |
| **LIVE-04** | The product should not imply that a public/unlisted YouTube URL cannot be shared outside BandhanHQ. | **Finalized** |

## 5.9 Activity and discovery

| **ID**     | **Requirement**                                                                          | **Status**    |
|------------|------------------------------------------------------------------------------------------|---------------|
| **ACT-01** | Provide an organizer activity feed for significant wedding changes.                      | **Finalized** |
| **ACT-02** | Provide useful search and filtering across core modules where record volumes warrant it. | **Finalized** |
| **ACT-03** | Activity should preserve actor attribution even when an organizer is later removed.      | **Finalized** |

# 6. Guest visibility and invitation rules

| **Core rule** Guest access is link-authorized, not public anonymous access. Possessing/forwarding a valid invitation link transfers the capabilities of that guest party until the link/session is revoked. |
|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

## Event visibility matrix

| **Guest relationship to event** | **Event page**                                         | **Venue/address** | **RSVP**              |
|---------------------------------|--------------------------------------------------------|-------------------|-----------------------|
| Invited event                   | Visible with permitted details                         | Visible           | Allowed for own party |
| Uninvited Primary Event         | Basic name/date/time + eligible public livestream only | Hidden            | Not allowed           |
| Other uninvited event           | Hidden                                                 | Hidden            | Not allowed           |

## Gallery visibility exception

All valid wedding guests can view all Ready gallery albums/photos across all events, including events to which they were not invited. This is an intentional V1 exception to event-page visibility. Album names and photos may therefore reveal that another event occurred. Gallery access does not expose private venue/address, guest lists, organizer notes or finance data, and it does not automatically grant upload permission.

# 7. Finance model

BandhanHQ V1 does not require or model a fixed wedding-wide budget. The product tracks actual and committed obligations so couples can understand what has been paid, what remains payable and what is coming due.

| **Metric**                     | **Definition**                                                            |
|--------------------------------|---------------------------------------------------------------------------|
| **Total Spent**                | All recorded paid amounts across vendor payments and standalone expenses. |
| **Total Payable**              | Outstanding financial commitments that remain to be paid.                 |
| **Total Financial Commitment** | Total Spent + Total Payable.                                              |
| **Upcoming Payments**          | Pending vendor installments/obligations with upcoming due dates.          |
| **Vendor Remaining**           | Agreed vendor amount minus total recorded paid amount.                    |

- No “remaining wedding budget”, “budget cap”, or “percentage of budget” metric is required in V1.

- Payment processing language must be avoided. User actions are “Record Payment” or equivalent.

- Currency arithmetic must use exact integer minor units (paise) in implementation; floating-point money math is not acceptable.

# 8. Gallery, media and upload behavior

## Gallery hierarchy

Gallery → Event → Official Photos / Guest Uploads

| **ID**     | **Requirement**                                                                                                                                        | **Status**    |
|------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|---------------|
| **MED-01** | Support JPEG, PNG, WebP, HEIC and HEIF image uploads.                                                                                                  | **Finalized** |
| **MED-02** | Maximum 25 MB per image and at most 25 images per upload batch. Additional batches are allowed; there is no fixed total per-guest quota.               | **Finalized** |
| **MED-03** | Design for approximately 5,000+ photos per wedding as a scale target, not a quota or hard maximum.                                                     | **Finalized** |
| **MED-04** | Guest uploads belong to Guest Uploads; organizer/professional uploads may populate Official Photos.                                                    | **Finalized** |
| **MED-05** | Guest uploads become visible after processing succeeds; there is no pre-publication organizer moderation queue.                                        | **Finalized** |
| **MED-06** | Admins and Managers may delete any photo in either category.                                                                                           | **Finalized** |
| **MED-07** | All valid wedding guests may view all Ready albums/photos across all events.                                                                           | **Finalized** |
| **MED-08** | Guest upload event eligibility is not yet finalized. Seeing an album does not grant upload permission.                                                 | **Deferred**  |
| **MED-09** | Original-image download permissions and original retention duration are not yet finalized. Retaining an original does not grant guest download rights. | **Deferred**  |

## User-visible processing behavior

- “Uploaded” does not mean “Ready.” The UI should represent upload/processing/ready/failure states clearly.

- Guest uploads become visible when browser-compatible processing succeeds.

- HEIC/HEIF should be accepted, but raw HEIC should not be forced into browsers that cannot display it.

- Gallery retrieval must be paginated/lazy-loaded rather than loading thousands of full-resolution originals at once.

# 9. Security and privacy requirements

| **ID**     | **Requirement**                                                                                                                                                                | **Status**                     |
|------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------|
| **SEC-01** | Invitation credentials must be cryptographically random bearer credentials, not database IDs or PII in URLs.                                                                   | **Finalized**                  |
| **SEC-02** | Store only a digest/hash of the raw guest invitation credential; links must be revocable and regeneratable.                                                                    | **Finalized**                  |
| **SEC-03** | Validate the raw invitation credential server-side, create a protected/revocable HttpOnly guest session, then redirect to a clean token-free URL before loading guest content. | **Finalized**                  |
| **SEC-04** | Subsequent portal, RSVP and upload-authorization requests use the protected guest session and revalidate wedding/party access as required.                                     | **Finalized**                  |
| **SEC-05** | Organizer/private and guest-personalized responses must never be served through shared/public caches.                                                                          | **Finalized**                  |
| **SEC-06** | All wedding-owned records are scoped by wedding identity to prevent cross-wedding access.                                                                                      | **Finalized**                  |
| **SEC-07** | Password reset must use a short-lived one-use credential and should not reveal whether an account exists.                                                                      | **Finalized**                  |
| **SEC-08** | Successful password reset invalidates existing sessions/reset credentials.                                                                                                     | **Finalized**                  |
| **SEC-09** | Upload and media access are authorized; private media storage is the expected baseline.                                                                                        | **Finalized product boundary** |

## Privacy implications organizers should understand

- Forwarding a valid guest link transfers that party’s capabilities until revoked/regenerated.

- The single overall wedding invitation card is downloadable by every valid wedding guest, so organizers should not place restricted venue/event information on it.

- All-ready gallery access means album titles/photos may reveal otherwise hidden event existence.

- Public/unlisted YouTube links remain shareable outside the portal.

# 10. Technical product constraints

These constraints define the approved V1 implementation envelope; they are not a detailed low-level design.

- Application: Next.js App Router + TypeScript as a modular monolith; no separate Express/Fastify API service.

- Hosting: Vercel for the Next.js application.

- Application data: MongoDB Atlas with Mongoose.

- Files/photos: private AWS S3.

- Image processing: AWS Lambda triggered from original-object uploads, generating browser-friendly derivatives while retaining originals.

- Email: Resend.

- Livestream: organizer-provided YouTube Live URLs.

- Organizer auth: email/password with password reset; no signup email verification in V1.

- No background/scheduled reminder engine in V1.

- No WebSockets requirement; normal request/response and bounded status polling are sufficient for V1.

# 11. Scale, performance and reliability expectations

| **Dimension**            | **Expected V1 envelope**                  |
|--------------------------|-------------------------------------------|
| **Organizers**           | ~2–15 per wedding                         |
| **Guest parties/guests** | ~100–500 invited guests per wedding       |
| **Events**               | ~5–20 per wedding                         |
| **Vendors**              | ~10–100 per wedding                       |
| **Tasks**                | ~50–500 per wedding                       |
| **Photos**               | ~5,000+ design target, not a hard maximum |

## Product expectations

- Growing lists (guests, tasks, activity, photos) use bounded pagination/cursor/infinite-scroll patterns rather than unbounded “load all.”

- Photo upload UX should support individual file progress and failures without forcing successful files to restart.

- Processing failure must be visible and recoverable; a slow conversion should not be presented as a missing upload.

- The product must preserve wedding isolation under concurrent usage and access revocation.

# 12. UX and accessibility expectations

- Organizer experience is desktop-first responsive SaaS: clear, data-dense, operational, and consistent.

- Guest experience is mobile-first: elegant, emotional, simple, and account-free.

- Use Outfit for headings and Plus Jakarta Sans for body/UI in the current brand direction.

- Use Royal Plum + Champagne Gold with warm ivory/white surfaces; gold is an accent, not the dominant UI color.

- Finance/count displays should use tabular numeric figures where available.

- Forms show inline validation and predictable loading/success/error states; do not rely on browser alerts.

- CRUD operations should generally use modals/drawers/forms instead of proliferating separate screens.

- Dark mode is not required for V1.

- Basic accessibility: keyboard-operable controls, visible focus states, sufficient contrast, meaningful labels, and responsive touch targets.

# 13. V1 acceptance criteria

**Roles —** Verify Bride/Groom Admin immutability; Managers can do operational work but cannot add/remove Managers.

**Wedding membership —** Verify one active wedding per organizer and cross-wedding data isolation.

**Primary Event —** Verify 0-or-1 during setup; reject multiple; require selection before publishing if Primary functionality is used.

**Guest visibility —** Verify invited event details, restricted uninvited Primary details, hidden other events, and no RSVP entitlement from visibility.

**Guest access —** Verify guest link bootstrap → protected HttpOnly session → clean token-free URL; revoked/regenerated links invalidate effective access.

**RSVP —** Verify a guest party can submit only for its invited events; organizers manage records separately.

**Invitation state —** Verify actual invitation page visits set Viewed; provider email Opened does not.

**Finance —** Verify Total Spent, Total Payable, Total Financial Commitment and vendor remaining values without fixed-budget semantics or money transfer.

**Email —** Verify partner/Manager invites, password reset, guest invitations, manual reminders and announcements; no scheduled reminders.

**Live stream —** Verify YouTube Live per event and event-visibility rules.

**Gallery visibility —** Verify every valid wedding guest can view all Ready albums/photos across events.

**Media limits —** Verify accepted formats, ≤25 MB/image, ≤25 images/batch, additional batches, and no fixed guest total quota.

**Media publication —** Verify guest uploads appear after processing succeeds without moderator approval; Admin/Manager deletion works.

**Scale —** Verify bounded gallery/list retrieval and usability at ~5,000+ photos.

**Caching/privacy —** Verify personalized organizer/guest responses are never shared between different users through public/shared caches.

# 14. Deferred decisions and open boundaries

| **Do not treat these as missing bugs** These items are deliberately deferred from the product baseline and should be resolved before implementation in the affected area, or explicitly carried into a later release decision. |
|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

| **ID**   | **Deferred decision**                                                                                                           | **Resolve by**                             |
|----------|---------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------|
| **D-01** | Guest photo upload event eligibility: likely invited events; decide whether an uninvited Primary Event is ever upload-eligible. | Before final gallery/upload implementation |
| **D-02** | Original photo download permissions for guests/organizers.                                                                      | Low-Level Design / product decision        |
| **D-03** | Original/media retention and purge duration.                                                                                    | Operational / Low-Level Design             |
| **D-04** | Exact guest-session lifetime, revalidation cadence and regeneration mechanics.                                                  | API / Low-Level Design                     |
| **D-05** | Exact card file size limit and upload mechanics.                                                                                | API / Low-Level Design                     |
| **D-06** | Exceptional Admin identity recovery procedure.                                                                                  | Operational design                         |

# 15. Change log from the earlier PRD baseline

The following changes are the product-level corrections incorporated from the Architecture v1.1 review. They supersede any earlier PRD wording that conflicts with them.

**Roles corrected:** Separated organizer management of RSVP records from guest-party RSVP submission. Reaffirmed that Manager administration is the only functional Admin/Manager difference.

**Primary Event clarified:** Changed any “exactly one primary” assumption to 0-or-1 during setup, with conditional selection before publishing when Primary functionality is used.

**Guest bootstrap hardened:** Made token digest storage, revocation/regeneration, HttpOnly guest session bootstrap and token-free redirect explicit product/security requirements.

**Guest portal terminology:** Replaced ambiguous “public guest access” concepts with link-based Guest Wedding Portal access.

**Gallery exception explicit:** All valid wedding guests may see all Ready albums/photos across events, but that does not grant private event metadata or upload permission.

**Invitation telemetry corrected:** Product Viewed means actual invitation-page visit; provider Opened is separate telemetry.

**Finance boundary locked:** No mandatory/fixed wedding-wide budget and no payment processing.

**Reminder boundary locked:** Manual reminders only; no scheduled reminder engine.

**Photo publication locked:** Guest photos publish after successful processing; no pre-publication moderation queue.

**Deferred items preserved:** Guest upload event eligibility and original-download rights remain deferred rather than being guessed in the PRD.

# Appendix A. Terminology

| **Term**                       | **Definition**                                                                                                                         |
|--------------------------------|----------------------------------------------------------------------------------------------------------------------------------------|
| **Admin**                      | Bride or Groom. Immutable organizer identity with full operational access and the ability to add/remove Managers.                      |
| **Manager**                    | Trusted organizer/helper with full operational access except Manager administration.                                                   |
| **Guest party**                | Family/party record represented by one secure invitation credential and an invited count.                                              |
| **Primary Wedding Event**      | Optional 0-or-1 designated event used to provide limited guest-visible wedding context even when a guest is not invited to that event. |
| **Official Photos**            | Organizer/professional photo category within an event album.                                                                           |
| **Guest Uploads**              | Guest-submitted photo category within an event album.                                                                                  |
| **Ready**                      | Photo processing has succeeded and browser-compatible gallery media is available.                                                      |
| **Viewed**                     | Product invitation state set when the guest actually visits the invitation page; not the same as provider email Opened.                |
| **Total Financial Commitment** | Total Spent + Total Payable.                                                                                                           |
| **Guest Wedding Portal**       | The link-authorized guest experience for invitation, events, RSVP, livestream and gallery access.                                      |

**End of BandhanHQ V1 Product Requirements Document v1.1**

## Approved Organizer Invitations Phase 2A — 2026-10-19

**Superseding recipient decision — 2026-10-26:** with the branded domain verified, the owner approved organizer invitations to any valid recipient email. The former controlled-test-recipient allowlist no longer applies to issuance/reissue. ACTIVE Admin authorization, wedding isolation, slot/account eligibility, rate limits, token security and explicit acceptance remain unchanged. This does not implement guest/bulk email features or guarantee inbox delivery.

Your Team Phase 1 has been accepted. Phase 2A authorizes organizer invitation creation, email sending, Admin-only listing, revocation and replacement reissue. Invitations expire seven days after issuance and do not create recipient accounts or ACTIVE memberships. The available opposite Admin position is derived from current server membership and occupancy. Manager removal, recipient authentication/acceptance and the Dashboard partner reminder are excluded. Until Phase 2B, email sends are restricted to explicitly authorized controlled development/test recipients. Links show a generic, non-accepting informational preview. Provider acceptance is distinct from delivery; uncertain outcomes must remain uncertain. This approves scope and implementation decisions, not a claim of completed integration verification.

**Approved Phase 2A development verification adjustment (2026-10-19):** retain Resend’s default testing sender during development; no custom-domain purchase/verification is required for this checkpoint. Controlled sends may use the explicitly authorized Resend account mailbox when it differs from the initial approved Gmail recipient. Preserve recipient allowlisting, digest-only invitation credentials and truthful accepted-versus-delivered reporting. Mock automated delivery and use documented provider simulation addresses only for explicit transport tests. Human inbox confirmation is separate evidence. A verified branded sending domain is deferred to production readiness; this changes no wedding permissions and does not authorize Phase 2B.

## Approved organizer collaboration milestone — 2026-10-20

The user now authorizes recipient review, invitation-aware signup/signin, explicit acceptance, Manager removal/reinvitation and the Dashboard partner reminder. This supersedes the earlier Phase 2A scope exclusions; all finalized role and tenant rules remain unchanged. Opening an email, creating an account or signing in never accepts an invitation. Acceptance requires both a valid credential and an authenticated account matching the normalized invited email. Only the immutable Bride/Groom Admin positions and Manager role are supported. An organizer has at most one ACTIVE wedding membership.

Only ACTIVE Admins may remove Managers. Removal preserves the User and history, immediately ends wedding authorization, and leaves ordinary authentication available. A fresh Manager invitation plus explicit acceptance may reactivate the existing REMOVED membership; old accepted links never restore removed access. No role conversion, occupied Admin replacement, third Admin or Admin removal is authorized.

The existing Dashboard attention area offers an opposite-partner prompt only from authorized server state. Pending, expired, revoked, failed and uncertain-send states remain truthful. ACTIVE opposite Admin occupancy hides it; Managers and unavailable team state get no invitation action. Dismissal is session-only and scoped to organizer/wedding/state. Your Team remains accessible. Invited organizers enter the existing Dashboard without creator celebration; original creator onboarding and Replay are preserved. Resend default sender and controlled-recipient restrictions remain, with human inbox confirmation separate from provider acceptance.


## Approved Guests + Invitations + RSVP implementation — 2026-10-27

The owner approved the integrated implementation and resolved the previously deferred guest session, digest-only re-delivery and card limits on 2026-10-27. The current implementation decisions and contracts are recorded in [GUESTS-IMPLEMENTATION.md](GUESTS-IMPLEMENTATION.md); external setup and verification boundaries are in [GUESTS-SETUP.md](GUESTS-SETUP.md). These decisions supersede earlier implementation gates for these specific topics only. Other deferred gallery/upload/retention/product decisions remain deferred.

GuestParty represents an individual/family; event invitations and RSVP remain embedded. Guest links have no automatic expiry; distinct database-backed guest sessions expire after seven days and revalidate credential generation. Explicit reissue invalidates old links/sessions while preserving responses. Newly created parties have no usable credential until explicit issuance; digest/issuedAt are required once issued. The optional current overall JPG/PNG/PDF card is limited to 10 MiB, privately stored in S3 with immutable version-bound downloads. Counts distinguish parties, list headcount and attendance per event. ACTIVE Admins/Managers manage guest operations; guest credentials never grant organizer access. Resend durable intent/acceptance/failure/unknown outcome and signed delivery telemetry are separate from product Sent/Viewed/RSVP Received. No automatic email retry, account creation, editor, scheduled reminder or gallery upload is introduced.


**Guest email policy refinement — owner approved 2026-10-27:** deliberate organizer guest sends may target any valid recipient; the application test-address/environment gate was removed. Automated tests mock email instead of restricting manual product use. Authorization, event entitlement, abuse limits, permanent application deduplication and no-blind-retry rules remain unchanged. See GUESTS-IMPLEMENTATION.md for the current policy.
