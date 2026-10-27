**Make My Marriage**

### Implemented GET /api/v1/dashboard — 2026-10-26

Cookie-authenticated, private/no-store Node read. No client-selected wedding, role, scope or preview mode. Success uses {data:{weddingId,events,tasks},meta:{requestId}}. Events contains total/upcoming/ongoing/completed counts, recent fallback flag and at most three safe event DTOs. Tasks contains existing stats, IST today and at most four incomplete safe task DTOs. Either module can be null on independent read failure; null means unavailable, never zero. Missing session returns 401; absent/changed ACTIVE membership returns 403. Unexpected failures use the shared sanitized error envelope. No mutation or sample endpoint. The client refreshes on focus/pageshow and explicit retry, rejects stale/wrong-scope results, and redirects on 401/403.

**V1 API Design**

Next.js Application API & Server Interaction Design

| **Version**      | 1.0                                                               |
|------------------|-------------------------------------------------------------------|
| **Date**         | 2 October 2026                                                    |
| **Predecessors** | Architecture Design v1.1; Database Architecture & Data Model v1.0 |
| **Application**  | Next.js App Router + TypeScript modular monolith                  |
| **Status**       | API design review                                                 |

**Document boundary**

This document defines request contracts, interaction surfaces, authorization, validation, errors, idempotency, pagination, media/email callbacks, and representative payloads. It does not define UI component structure or class/function-level implementation; those belong to Low-Level Design.

## Decision Status Legend

| **Status**        | **Meaning**                                                                                      |
|-------------------|--------------------------------------------------------------------------------------------------|
| Finalized         | Inherited product/system rule already approved in PRD, Architecture v1.1, or Database Design.    |
| Proposed Baseline | Recommended API mechanism or route shape; may be refined without changing product behavior.      |
| Deferred          | Deliberately postponed to Low-Level Design or implementation; no silent assumption is made here. |

## Document Map

| **Sec.** | **Subject**                                      | **Sec.** | **Subject**                                      |
|----------|--------------------------------------------------|----------|--------------------------------------------------|
| 1        | Purpose, scope and inherited decisions           | 2        | API principles and interaction taxonomy          |
| 3        | Authentication, sessions and authorization       | 4        | Common protocol conventions                      |
| 5        | Errors, idempotency and concurrency              | 6        | Pagination, filtering and caching                |
| 7        | API surface: authentication and organizer access | 8        | API surface: wedding, events and guest parties   |
| 9        | API surface: RSVP, tasks, vendors and finance    | 10       | API surface: invitations, email and guest portal |
| 11       | API surface: media, callbacks and activity       | 12       | Representative JSON contracts                    |
| 13       | Sequence diagrams                                | 14       | Validation, abuse controls and observability     |
| 15       | Deferred decisions and Low-Level Design handoff  |          |                                                  |

# 1 Purpose, scope and inherited decisions

**Finalized —** The API layer is part of the same Next.js modular monolith. This document does not introduce a separate backend service or public third-party API.

**Finalized —** MongoDB Atlas + Mongoose remain the persistence source of truth defined by the approved Database Architecture & Data Model. API contracts must preserve wedding scoping, role invariants, financial authority, guest-party RSVP embedding, and media metadata rules.

**Finalized —** The V1 stack remains Next.js App Router + TypeScript on Vercel, MongoDB Atlas, Mongoose, AWS S3, AWS Lambda image processing, Resend email, and YouTube Live.

## 1.1 Inherited behavior that APIs must preserve

- Bride and Groom are immutable Admins. Managers have the same operational wedding-management access except they cannot add or remove Managers.

- One active wedding per organizer in V1. Every wedding-owned read/write is scoped by a trusted server-derived weddingId.

- Guests have no accounts. One family/party credential bootstraps a protected, revocable HttpOnly guest session and redirects to a clean token-free URL.

- Guest RSVP is event-specific. Primary Wedding Event visibility never creates invitation or RSVP entitlement.

- All valid wedding guests may view all ready gallery albums across events.

- Gallery structure is Event -\> Official Photos + Guest Uploads. Guest uploads do not require organizer approval once processing succeeds.

- No fixed overall wedding budget. Vendor and Expense commitments plus Payment records are authoritative.

- Media bytes bypass Next.js and upload directly to S3 through scoped short-lived authorization. HEIC/HEIF is accepted and processed asynchronously.

- Personalized organizer/guest responses are never shared/public cached.

## 1.2 API design boundary

- This document defines logical request/response contracts and proposed route shapes.

- Exact auth/session library, cookie/session storage, concrete Zod schemas, route file layout, and class/function structure are Low-Level Design concerns.

- Route names prefixed as Proposed are illustrative and may be renamed without changing approved product behavior.

- This document does not modify database collections or indexes except to identify API-level usage of already approved fields/invariants.

# 2 API principles and interaction taxonomy

**Finalized —** All entry points call shared server-side business services. UI controls are not authorization boundaries.

**Proposed Baseline —** Use Server Components for authorized reads where the page can render server-side; use Server Actions for same-origin organizer form mutations where an explicit HTTP contract is unnecessary; use Route Handlers for guest/public machine-addressable interactions, auth, callbacks, webhooks, upload grants, and operations that benefit from explicit retry/idempotency semantics.

![Diagram](assets/api/media/image1.png)

*Figure 1. Interaction surfaces inside the single Next.js modular monolith.*

## 2.1 Interaction classes

| **Class**              | **Typical caller**               | **Use when**                                                                                     | **Examples**                                           |
|------------------------|----------------------------------|--------------------------------------------------------------------------------------------------|--------------------------------------------------------|
| Server Component       | Organizer or guest page render   | Authorized read can stay internal to the Next.js app                                             | Dashboard reads, wedding/event detail, task list       |
| Server Action          | Same-origin organizer UI         | Mutation is only initiated by first-party organizer UI and does not need external retry contract | Create/update event, task, vendor, expense             |
| Route Handler          | Browser or link-based guest flow | Explicit HTTP semantics, guest access, upload authorization, or API-style retry needed           | Login, guest RSVP, gallery cursor reads, upload grants |
| Internal Route Handler | Lambda / trusted worker          | Machine callback with signature/replay protection                                                | Image processing completion                            |
| Provider Webhook       | Resend                           | Third-party delivery event callback                                                              | Delivery/bounce/open telemetry if enabled              |

## 2.2 Shared service boundary

**Proposed Baseline —** Route Handlers and Server Actions share validation DTOs and business services. They must not duplicate role, wedding-scope, finance, RSVP, or media rules.

- No business service accepts a client-supplied trusted role or trusted weddingId.

- Repositories require the trusted wedding scope for wedding-owned data.

- External integration adapters encapsulate S3, Resend and YouTube normalization.

- Mongoose hooks are not used as the primary home of business rules.

# 3 Authentication, sessions and authorization

## 3.1 Organizer authentication

**Finalized —** Organizers authenticate with email + password; V1 includes password reset and no signup email verification.

**Proposed Baseline —** Successful login establishes a Secure, HttpOnly organizer session cookie. Every privileged request resolves the current User and ACTIVE WeddingMembership; removed Managers lose effective access even if an older browser session still exists.

## 3.2 Guest bootstrap

**Finalized —** A guest invitation bearer credential is bootstrap-only. The server hashes the raw credential, resolves GuestParty, establishes a protected/revocable HttpOnly guest session, then redirects to a clean token-free invitation URL before loading external content.

**Finalized —** Raw guest credentials must never be logged, sent to analytics, included in Activity metadata, or retained in URLs after bootstrap.

## 3.3 Authorization sequence

![Diagram](assets/api/media/image2.png)

*Figure 2. Authorization is server-derived and wedding-scoped before business logic executes.*

1.  Resolve organizer session or guest session.

2.  Derive trusted weddingId and, for guest requests, GuestParty identity.

3.  Check role/capability: Admin, Manager, or own guest party.

4.  Load referenced objects using weddingId + object identifier; never authorize by object identifier alone.

5.  Validate business entitlement (for example RSVP only for an invited event).

6.  Execute the service mutation/read and record significant Activity where required.

## 3.4 Role matrix at API boundary

| **Capability**                                               | **Admin**                 | **Manager**               | **Guest**                              |
|--------------------------------------------------------------|---------------------------|---------------------------|----------------------------------------|
| Manage wedding/events/guests/tasks/vendors/finance           | Yes                       | Yes                       | No                                     |
| Manage invitations/email/live links/gallery official content | Yes                       | Yes                       | No                                     |
| Add/remove Managers                                          | Yes                       | No                        | No                                     |
| Remove/demote Admin                                          | No                        | No                        | No                                     |
| Manage guest RSVP records                                    | Yes                       | Yes                       | No                                     |
| Submit RSVP for own party                                    | No                        | No                        | Invited events only                    |
| View all ready gallery albums                                | Yes                       | Yes                       | Valid guest session                    |
| Upload Guest photos                                          | Organizer may also upload | Organizer may also upload | Yes; target-event eligibility Deferred |

# 4 Common protocol conventions

## 4.1 Proposed route namespace

**Proposed Baseline —** Externally addressable application routes use /api/v1/... for explicit HTTP interactions. Link bootstrap pages such as /i/\<token\> are page routes, not a separate REST service. Exact naming remains adjustable until implementation.

## 4.2 Common data conventions

| **Concern** | **Convention**                                                                                                       |
|-------------|----------------------------------------------------------------------------------------------------------------------|
| Identifiers | MongoDB ObjectIds are serialized as opaque strings. Clients must not infer tenancy or permissions from IDs.          |
| Timestamps  | ISO-8601 UTC strings in API responses, e.g. 2026-10-02T10:15:30.000Z.                                                |
| Money       | Integer minor units only, e.g. INR ₹1,250.50 = 125050. Include/derive currencyCode from Wedding.                     |
| Enums       | Stable uppercase values such as TODO, PAID, ATTENDING, READY. Unknown enum values are rejected on writes.            |
| Nullability | Use null for known empty optional values when contract requires presence; omit truly absent optional request fields. |
| Booleans    | Explicit true/false; do not overload strings such as "yes".                                                          |
| JSON        | application/json; UTF-8. Media bytes are never sent through application JSON endpoints.                              |
| Request IDs | Return a correlation/request ID on errors and significant operations for logs/support.                               |

## 4.3 Success envelopes

**Proposed Baseline —** Use a simple consistent envelope for JSON APIs. 204 responses have no body.

**Single resource**

```json
{
  "data": {
    "id": "..."
  },
  "meta": {
    "requestId": "req_..."
  }
}
```

**Paginated list**

```json
{
  "data": [],
  "page": {
    "nextCursor": "opaque-or-null",
    "hasMore": false
  },
  "meta": {
    "requestId": "req_..."
  }
}
```

## 4.4 Standard error envelope

**Error response**

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Request validation failed.",
    "details": [
      {
        "field": "attendingCount",
        "reason": "Must be between 1 and the invited count."
      }
    ],
    "requestId": "req_..."
  }
}
```

# 5 Errors, idempotency and concurrency

## 5.1 HTTP status conventions

| **Status**                 | **Use**                                                                                                        |
|----------------------------|----------------------------------------------------------------------------------------------------------------|
| 200 OK                     | Successful read/update or idempotent operation returning current result.                                       |
| 201 Created                | New resource created.                                                                                          |
| 204 No Content             | Successful delete/logout where no response body is needed.                                                     |
| 400 Bad Request            | Malformed JSON, missing required protocol elements, invalid cursor syntax.                                     |
| 401 Unauthorized           | Missing/invalid/expired organizer or guest session; invalid login credentials use uniform messaging.           |
| 403 Forbidden              | Authenticated principal lacks capability; use 404 instead where cross-wedding existence must not be disclosed. |
| 404 Not Found              | Resource not found within trusted wedding scope, or intentionally concealed cross-wedding identifier.          |
| 409 Conflict               | State/invariant conflict, stale version, occupied Admin slot, duplicate membership, overpayment conflict.      |
| 410 Gone                   | Expired/revoked single-use credential or intentionally invalidated bootstrap link when disclosure is safe.     |
| 413 Payload Too Large      | JSON metadata request or declared upload size exceeds supported boundary.                                      |
| 415 Unsupported Media Type | Unsupported declared/verified image/card type.                                                                 |
| 422 Unprocessable Content  | Semantically invalid request: RSVP to uninvited event, invalid attending count, invalid date relationship.     |
| 429 Too Many Requests      | Abuse/rate limit exceeded.                                                                                     |
| 500 Internal Server Error  | Unexpected application failure.                                                                                |
| 502 Bad Gateway            | Upstream provider returned a terminal unexpected failure when surfaced synchronously.                          |
| 503 Service Unavailable    | Temporary Atlas/provider dependency outage or service protection.                                              |

## 5.2 Stable application error codes

| **Code**                   | **Meaning**                                                       |
|----------------------------|-------------------------------------------------------------------|
| AUTH_INVALID_CREDENTIALS   | Login failed without revealing account existence.                 |
| SESSION_REQUIRED           | Organizer or guest session is required.                           |
| MEMBERSHIP_REQUIRED        | No ACTIVE organizer membership for this wedding.                  |
| RESOURCE_NOT_FOUND         | Scoped resource is unavailable.                                   |
| VALIDATION_FAILED          | Input shape or semantic validation failed.                        |
| ROLE_FORBIDDEN             | Current role cannot perform this operation.                       |
| CONFLICT                   | State changed or invariant would be violated.                     |
| INVITE_EXPIRED             | Organizer invitation expired.                                     |
| GUEST_LINK_REVOKED         | Guest access credential/session is no longer valid.               |
| RSVP_NOT_INVITED           | Guest party is not invited to the target event.                   |
| PAYMENT_EXCEEDS_COMMITMENT | Paid amount would exceed authoritative Vendor/Expense commitment. |
| MEDIA_NOT_READY            | Requested photo derivative is not READY.                          |
| UPLOAD_LIMIT_EXCEEDED      | Batch/file limit exceeded.                                        |
| RATE_LIMITED               | API abuse threshold exceeded.                                     |
| DEPENDENCY_UNAVAILABLE     | Required managed service unavailable.                             |

## 5.3 Idempotency matrix

| **Operation**               | **Expectation**                             | **Mechanism**                                                                                                         |
|-----------------------------|---------------------------------------------|-----------------------------------------------------------------------------------------------------------------------|
| Organizer invite acceptance | Idempotent                                  | Single-use invite + transaction + unique membership/admin-slot constraints; repeat returns existing accepted result.  |
| Guest RSVP submit/update    | Retry-safe                                  | Atomic GuestParty eventInvitations element update; repeated same state returns current state.                         |
| Create payment              | Client retry may duplicate                  | Proposed Idempotency-Key for explicit Route Handler; Server Action uses one submission identity where feasible.       |
| Photo upload reservation    | Idempotent per reservation request identity | Server-generated Photo identity/object key; duplicate grant request reuses or safely replaces unconsumed reservation. |
| Lambda completion callback  | Strictly idempotent                         | processingAttemptId/object identity + state match; stale/duplicate callback cannot duplicate or resurrect.            |
| Provider webhook            | Strictly idempotent                         | provider event/message identity dedupe.                                                                               |
| Bulk/manual email send      | Retry-aware                                 | Stable send operation/recipient idempotency identity; ambiguous provider timeout reconciled before blind resend.      |

## 5.4 Optimistic concurrency

**Proposed Baseline —** Mutations that can race use conditional updates or Mongoose optimistic concurrency/version checks. A stale write returns 409 with the current resource/version where safe. Blind read-modify-save is avoided for RSVP elements, membership invariants, and finance state transitions.

# 6 Pagination, filtering, sorting and caching

## 6.1 Cursor pagination

**Proposed Baseline —** Growing collections use stable opaque cursors rather than offset pagination. Gallery, Activity, Guests, Tasks and Payments may expose cursor pagination where result sets can grow.

**Illustrative query model**

```json
{
  "limit": 40,
  "cursor": "opaque-cursor",
  "sort": "createdAt:desc"
}
```

- Default and maximum page sizes are Deferred to Low-Level Design; the 40-photo gallery page is illustrative only.

- Cursors encode stable ordering keys and must be treated as opaque by clients.

- Invalid/expired cursor format returns 400; a valid cursor that simply has no more results returns an empty data array and nextCursor=null.

## 6.2 Filtering and sorting

| **Domain** | **Proposed filters / sort**                                                        |
|------------|------------------------------------------------------------------------------------|
| Guests     | eventId, RSVP status, side; search by normalized name/email/phone where supported. |
| Tasks      | status, priority, assignedToUserId, eventId; dueDate ascending.                    |
| Vendors    | category, eventId; name ordering.                                                  |
| Payments   | sourceType/sourceId, status, due-date range; dueDate ascending for upcoming.       |
| Photos     | eventId, sourceType; createdAt/\_id stable cursor.                                 |
| Activity   | entityType/entityId; createdAt descending.                                         |

## 6.3 Caching

**Finalized —** Organizer-specific and guest-personalized responses must never use shared/public caches. Cache headers and Next.js dynamic/static settings must preserve this invariant.

**Deferred —** Authorized image-derivative delivery/cache strategy is finalized later; do not infer that gallery visibility makes S3 objects public.

# 7 API surface: authentication and organizer access

**Proposed Baseline —** The paths below are illustrative. Business behavior and authorization are the approved contract; route filenames may change during implementation.

## 7.1 Authentication route catalog

| **Operation**         | **Method + proposed path**        | **Auth**         | **Key result**                                                                                |
|-----------------------|-----------------------------------|------------------|-----------------------------------------------------------------------------------------------|
| Sign up               | POST /api/v1/auth/signup          | None             | Create User plus authenticated organizer session; no Wedding, Membership or role. Membership comes from later onboarding/invite acceptance. |
| Login                 | POST /api/v1/auth/login           | None             | Set organizer session cookie.                                                                 |
| Logout                | POST /api/v1/auth/logout          | Organizer        | Invalidate/clear current organizer session.                                                   |
| Forgot password       | POST /api/v1/auth/password/forgot | None             | Uniform response; request reset email if account exists.                                      |
| Reset password        | POST /api/v1/auth/password/reset  | Reset credential | Change password, consume token, invalidate sessions.                                          |
| Session introspection | GET /api/v1/auth/session          | Organizer        | Current organizer + wedding/role summary; optional if Server Components can resolve directly. |

**Approved signup implementation, 2026-10-14:** body contains `name`, `email`, `password`, and matching `confirmPassword`, with strict validation and the existing 10 KiB transport limit. Canonical email is unique at the database level; password policy is 15–128 Unicode code points plus the approved offline blocklist. Confirmation is never persisted. User and initial seven-day session commit in one service-owned transaction. Only after commit does the handler set the existing organizer cookie and return 201 with `{ data: { user: { id, name }, redirectTo: "/auth-check" }, meta: { requestId } }`. No email verification is added. Validation returns 422; duplicate canonical identity returns generic 409 `CONFLICT` without existing-account details or a cookie; dependency/transaction failure returns a safe failure without claiming signup success. Signup and login have separate durable throttle namespaces; signup defaults to 5 email / 20 network attempts per existing 900-second window. Personalized responses remain private/no-store. This refines implementation details, not wedding permissions.

## 7.2 Organizer invitation routes

**Your Team Phase 1 implementation (2026-10-19):** read-only `GET /api/v1/team` derives identity and ACTIVE wedding scope from the organizer cookie, ignores client wedding/role claims and returns the existing user/workspace context plus a names/roles-only `team` projection. Anonymous requests return 401; an authenticated user without ACTIVE membership receives null workspace/team so the protected page returns to Welcome. The response is private/no-store; no invitation email, credential, delivery detail or identity credential fields are included for either role. The roster contains the two Admin positions' active members and at most 50 Managers, with an explicit overflow indicator. Additional roster-page navigation is not implemented in Phase 1. No mutation routes from the table below are enabled by this phase.


| **Operation**                 | **Method + proposed path**                 | **Auth**                              | **Key validation**                                                                |
|-------------------------------|--------------------------------------------|---------------------------------------|-----------------------------------------------------------------------------------|
| Invite second Admin / Manager | POST /api/v1/organizer-invites             | Admin                                 | Role, partner slot, email, one-wedding rule; Manager role may not create invites. |
| List pending invites          | GET /api/v1/organizer-invites              | Admin                                 | Wedding scoped.                                                                   |
| Revoke invite                 | POST /api/v1/organizer-invites/{id}/revoke | Admin                                 | Pending target within wedding.                                                    |
| Accept invite                 | POST /api/v1/organizer-invites/accept      | Signed-in invitee + invite credential | Email match, expiry, role, slot, membership; transactional/idempotent.            |
| Remove Manager                | DELETE /api/v1/managers/{membershipId}     | Admin                                 | Target must be ACTIVE Manager; Admin targets rejected.                            |

## 7.3 Organizer invite acceptance behavior

- If already accepted by the same user, return 200 with the existing membership rather than creating another membership.

- If expired/revoked, return 410 INVITE_EXPIRED/invalidated as appropriate.

- If invite email does not match current account email, return 403 or 422 without exposing another account’s details.

- If the user already has another ACTIVE wedding membership in V1, return 409.

- Partner Admin slot conflict returns 409 and never demotes/replaces an existing Admin.

# 8 API surface: wedding, events and guest parties

## 8.1 Wedding

| **Operation**               | **Method + proposed path**             | **Auth**      | **Notes**                                                            |
|-----------------------------|----------------------------------------|---------------|----------------------------------------------------------------------|
| Get wedding workspace       | GET /api/v1/wedding                    | Organizer     | Current wedding only.                                                |
| Update wedding              | PATCH /api/v1/wedding                  | Admin/Manager | Allowed editable wedding fields only; server rejects trusted fields. |
| Set/clear Primary Event     | PUT /api/v1/wedding/primary-event      | Admin/Manager | Event must exist in same wedding and not be deleted; null clears.    |
| Request wedding-card upload | POST /api/v1/wedding/card/upload-grant | Admin/Manager | JPG/PNG/PDF; separate from photo pipeline.                           |
| Remove wedding card         | DELETE /api/v1/wedding/card            | Admin/Manager | Soft/physical behavior follows storage design.                       |

## 8.2 Events

**Central Live Streams adapter — 2026-10-23:** `POST /api/v1/events` additionally supports strict STREAM `{id, version, input: {liveEnabled, youtubeUrl, liveTitle}}`. This narrow operation changes no name/date/venue/description/status/Primary fields and shares the current authorization, optimistic version, wedding serialization, atomic Activity, 64 KiB bounded body and private error/response behavior. The organizer `/live-streams` page reads the existing bounded event pages and exposes explicit Load more; configured-stream summaries describe only loaded events. No public guest endpoint is enabled. Existing full event mutation shapes remain compatible, preserving stream settings when the now-simplified Events form saves.

**Request-size correction — 2026-10-23:** Events commands use a dedicated 64 KiB UTF-8 JSON limit, enforced against both Content-Length and actual streamed bytes. The bounded event strings total fewer than 5,200 UTF-16 units; even six-byte JSON escapes plus command metadata fit below 40 KiB. This accommodates valid Hindi/Unicode fields without lifting authentication's separate 10 KiB limit. Oversized bodies remain 413; JSON content type, fatal UTF-8 decoding and Origin/Host checks are unchanged. Excess whitespace/alternative oversized serialization remains bounded.

**Implemented adapter refinement — 2026-10-23:** organizer-only `GET /api/v1/events?cursor=...` returns at most 40 chronological items plus opaque next cursor and current primary ID; cursor orders by `startAt/_id` and never supplies tenant scope. `POST /api/v1/events` accepts a strict discriminated command: CREATE (`operationId` UUID, full validated `input`, `expectedPrimaryEventId`); UPDATE (`id`, positive `version`, full input, expected primary); DELETE (`id`, version). This explicit replay/version contract consolidates the proposed routes below rather than implementing redundant endpoints. Shared service owns permissions, validation and transactions; mutation Origin/Host must match the trusted configured origin. No guest endpoint or public projection is enabled in this phase. Responses/errors are private/no-store; 401 session, 403 missing membership, 404 scoped unavailable, 409 stale/primary conflict, 422 validation. Reject unknown client role/wedding/ownership claims. Disabled livestream clears saved URL/title; enabled links normalize supported HTTPS YouTube video URLs without external fetching.

| **Operation**         | **Method + proposed path**               | **Auth**      | **Notes**                                        |
|-----------------------|------------------------------------------|---------------|--------------------------------------------------|
| List events           | GET /api/v1/events                       | Organizer     | Wedding-scoped; chronological.                   |
| Create event          | POST /api/v1/events                      | Admin/Manager | 201 on success.                                  |
| Get event             | GET /api/v1/events/{eventId}             | Organizer     | Scoped lookup.                                   |
| Update event          | PATCH /api/v1/events/{eventId}           | Admin/Manager | Conditional update if versioning used.           |
| Delete event          | DELETE /api/v1/events/{eventId}          | Admin/Manager | Soft delete; reject while current Primary Event. |
| Configure live stream | PUT /api/v1/events/{eventId}/live-stream | Admin/Manager | Validate/normalize supported YouTube URL.        |

## 8.3 Guest parties

| **Operation**           | **Method + proposed path**                       | **Auth**      | **Notes**                                                                               |
|-------------------------|--------------------------------------------------|---------------|-----------------------------------------------------------------------------------------|
| List/search guests      | GET /api/v1/guests                               | Organizer     | Filters + cursor.                                                                       |
| Create GuestParty       | POST /api/v1/guests                              | Admin/Manager | Creates party and server-side guest credential material according to delivery strategy. |
| Get GuestParty          | GET /api/v1/guests/{guestId}                     | Organizer     | Includes eventInvitations and invitation state.                                         |
| Update GuestParty       | PATCH /api/v1/guests/{guestId}                   | Admin/Manager | Contact/party/notes fields only.                                                        |
| Soft delete GuestParty  | DELETE /api/v1/guests/{guestId}                  | Admin/Manager | Hide operationally, preserve history.                                                   |
| Assign event invitation | PUT /api/v1/guests/{guestId}/events/{eventId}    | Admin/Manager | Create/replace embedded event invitation; event same wedding.                           |
| Remove event invitation | DELETE /api/v1/guests/{guestId}/events/{eventId} | Admin/Manager | Conflict rules if RSVP exists are Proposed/Deferred.                                    |
| Bulk assign event       | POST /api/v1/guests/bulk-event-assignment        | Admin/Manager | Bounded explicit guest IDs + eventId; exact batch limit Deferred.                       |
| Regenerate guest link   | POST /api/v1/guests/{guestId}/access/regenerate  | Admin/Manager | Rotate credential, invalidate old guest sessions.                                       |

## 8.4 Guest credential delivery gap

**Deferred —** Architecture and Database Design finalize digest-only storage of the long-lived guest bearer credential. A digest cannot reconstruct the raw credential for later re-sending. Before implementation, API/LLD must select a safe re-delivery strategy without silently weakening this invariant.

- Option A: rotating the guest credential when an organizer explicitly reissues the link; this invalidates old links/sessions.

- Option B: a separate short-lived single-use delivery/bootstrap credential for each email/share action that resolves to the same GuestParty, while the long-lived digest remains non-recoverable.

- Do not introduce a decryptable stored raw guest token without an explicit architecture/database amendment.

# 9 API surface: RSVP, tasks, vendors and finance

## 9.1 Guest RSVP

| **Operation**                | **Method + proposed path**                  | **Auth**      | **Key rules**                                                                                       |
|------------------------------|---------------------------------------------|---------------|-----------------------------------------------------------------------------------------------------|
| Read own RSVP state          | GET /api/v1/guest/rsvp                      | Guest session | Only current GuestParty invitation entries.                                                         |
| Submit/update one event RSVP | PUT /api/v1/guest/rsvp/{eventId}            | Guest session | Must be invited; attendingCount bounded by invited count; Primary visibility alone is insufficient. |
| Organizer manage RSVP        | PUT /api/v1/guests/{guestId}/rsvp/{eventId} | Admin/Manager | Wedding-scoped management operation; significant changes create Activity.                           |

**Proposed Baseline —** Guest RSVP update is retry-safe and returns the authoritative current event invitation/RSVP state after the atomic update.

## 9.2 Tasks

**Implemented adapter — 2026-10-26:** `/api/v1/tasks` GET and POST follow Events' explicit command pattern rather than implementing each proposed path below. GET accepts scalar search (literal case-insensitive title, max 160), status, priority, assignee (user ID/unassigned), event (ID/none), mine=1, overdue=1, incomplete=1, sort (due/priority/created/updated), cursor. Filters intersect; global wedding stats are independent of filters. Response: up to 30 task DTOs, nextCursor, stats(total/completed/todo/inProgress/overdue), server today (IST), current user ID and bounded ACTIVE member options (max 52, explicit error on overflow). Reference enrichment is scoped and includes availability flags. Events choices reuse the paginated Events API; no unbounded fetch-all.

POST accepts strict CREATE `{operationId,input}`, UPDATE `{id,version,input}`, STATUS `{id,version,status}`, DELETE `{id,version}` with `action`. Input is title, description, status, priority, dueDate (YYYY-MM-DD or empty), assignedToUserId/eventId (ID or null). It never accepts wedding/role/completion claims. Body limit is 64 KiB with streaming enforcement. Same-origin/Host checks precede mutation. Result `{id,replayed}` marks create replay without duplicate Activity. Anonymous 401, inactive membership 403, inaccessible task 404, stale version 409, bad task/reference 422, invalid query/cursor 400, excessive body 413. Ambiguous UI mutation failures ask users to refresh; create retries retain the submission UUID. Explicit create replay never claims later draft edits were applied. No public caching, email, live updates or task reminders.

| **Operation** | **Method + proposed path**    | **Auth**      | **Notes**                                                                |
|---------------|-------------------------------|---------------|--------------------------------------------------------------------------|
| List tasks    | GET /api/v1/tasks             | Organizer     | Filter by status, priority, eventId, assignedToUserId; cursor if needed. |
| Create task   | POST /api/v1/tasks            | Admin/Manager | Assignee must be organizer in same wedding.                              |
| Update task   | PATCH /api/v1/tasks/{taskId}  | Admin/Manager | Status/completion rules validated.                                       |
| Delete task   | DELETE /api/v1/tasks/{taskId} | Admin/Manager | Soft delete.                                                             |

## 9.3 Vendors and expenses

| **Operation**             | **Method + proposed path**                    | **Auth**                  | **Notes**                                        |
|---------------------------|-----------------------------------------------|---------------------------|--------------------------------------------------|
| List/create vendors       | GET/POST /api/v1/vendors                      | Organizer / Admin-Manager | Filter category/event; create agreedAmountMinor. |
| Get/update/delete vendor  | GET/PATCH/DELETE /api/v1/vendors/{vendorId}   | Organizer / Admin-Manager | Delete is soft; agreement changes audited.       |
| List/create expenses      | GET/POST /api/v1/expenses                     | Organizer / Admin-Manager | Standalone commitments only.                     |
| Get/update/delete expense | GET/PATCH/DELETE /api/v1/expenses/{expenseId} | Organizer / Admin-Manager | No vendor duplication.                           |

## 9.4 Payments and finance summary

| **Operation**          | **Method + proposed path**          | **Auth**      | **Rules**                                                              |
|------------------------|-------------------------------------|---------------|------------------------------------------------------------------------|
| List payments          | GET /api/v1/payments                | Organizer     | Filter source/status/due date.                                         |
| Create payment         | POST /api/v1/payments               | Admin/Manager | sourceType/sourceId same wedding; minor units; overpayment protection. |
| Update/correct payment | PATCH /api/v1/payments/{paymentId}  | Admin/Manager | Significant correction audited; optimistic conflict handling.          |
| Soft delete payment    | DELETE /api/v1/payments/{paymentId} | Admin/Manager | Excluded from aggregates; audit required.                              |
| Finance summary        | GET /api/v1/finance/summary         | Organizer     | Derived totals only; no editable cached source-of-truth totals.        |

## 9.5 Finance response semantics

- All amounts are integer minor units and are returned with the wedding currency code.

- Vendor remaining = agreedAmountMinor - sum(non-deleted PAID payments).

- Expense remaining = totalAmountMinor - sum(non-deleted PAID payments).

- Total spent = all non-deleted PAID payments in the wedding.

- Upcoming payments are PENDING entries with dueDate; they are a schedule, not the authoritative total liability.

- Writes that would make remaining commitment negative return 409 PAYMENT_EXCEEDS_COMMITMENT until commitment is updated.

# 10 API surface: invitations, email and Guest Wedding Portal

## 10.1 Communication actions

| **Operation**           | **Method + proposed path**                    | **Auth**      | **Behavior**                                                                                       |
|-------------------------|-----------------------------------------------|---------------|----------------------------------------------------------------------------------------------------|
| Send guest invitations  | POST /api/v1/communications/guest-invitations | Admin/Manager | Explicit recipients; update product Sent state only according to finalized send-success semantics. |
| Send RSVP reminders     | POST /api/v1/communications/rsvp-reminders    | Admin/Manager | Only selected/eligible pending guests.                                                             |
| Send event reminders    | POST /api/v1/communications/event-reminders   | Admin/Manager | Recipients scoped to event assignment and organizer selection.                                     |
| Send announcement       | POST /api/v1/communications/announcements     | Admin/Manager | Explicit bounded audience; no scheduled engine.                                                    |
| Retry failed recipients | POST /api/v1/communications/{sendId}/retry    | Admin/Manager | Only failed/uncertain recipients after reconciliation; exact send-operation model Deferred.        |

## 10.2 Invitation product state

**Finalized —** Product states are NOT_SENT, SENT, VIEWED and RSVP_RECEIVED. Email-provider OPENED telemetry never sets VIEWED.

**Proposed Baseline —** Set VIEWED only after a successful guest bootstrap followed by actual rendering/visit of the invitation page. Automated mail-link preview protection remains Deferred.

## 10.3 Guest bootstrap and portal reads

| **Operation**          | **Surface**                                    | **Auth**              | **Result**                                                                                                      |
|------------------------|------------------------------------------------|-----------------------|-----------------------------------------------------------------------------------------------------------------|
| Bootstrap guest        | GET /i/{rawGuestToken}                         | Raw bearer credential | Validate token, set guest HttpOnly session, redirect to clean token-free invitation URL. No JSON body required. |
| Invitation page data   | GET /api/v1/guest/invitation                   | Guest session         | Party/couple/invited-event summary + overall card metadata.                                                     |
| Portal summary         | GET /api/v1/guest/portal                       | Guest session         | Wedding summary, invited events, restricted Primary Event projection, gallery entry points.                     |
| Visible events         | GET /api/v1/guest/events                       | Guest session         | Invited events + uninvited Primary Event basic public details; hide other uninvited event pages.                |
| Guest live-stream info | GET /api/v1/guest/events/{eventId}/live-stream | Guest session         | Configured invited-event stream or eligible Primary Event public stream.                                        |

## 10.4 Guest portal privacy projection

- Invited event: full permitted details including venue.

- Uninvited Primary Event: only basic public name/date/time and eligible public livestream; no private venue/address.

- Other uninvited event page: 404/hidden semantics rather than leaking existence through detailed errors.

- Gallery remains wedding-wide for every valid guest session, but gallery metadata never includes private event addresses, guest lists, internal notes or organizer finance.

# 11 API surface: media, internal callbacks and activity

## 11.1 Photo upload authorization

| **Operation**                | **Method + proposed path**                        | **Auth**                   | **Key contract**                                                                             |
|------------------------------|---------------------------------------------------|----------------------------|----------------------------------------------------------------------------------------------|
| Request photo upload grants  | POST /api/v1/media/photos/upload-grants           | Organizer or Guest session | 1-25 files; each \<=25 MB declared; server derives wedding/sourceType and generates S3 keys. |
| Read photo processing status | GET /api/v1/media/photos/{photoId}/status         | Organizer or Guest session | Wedding-scoped; guest only for own valid wedding; state only, no raw S3 secrets.             |
| List gallery photos          | GET /api/v1/media/photos                          | Organizer or Guest session | eventId + sourceType + cursor; READY and not deleted only.                                   |
| Delete photo                 | DELETE /api/v1/media/photos/{photoId}             | Admin/Manager              | Soft-hide immediately; physical cleanup async/retriable.                                     |
| Retry failed processing      | POST /api/v1/media/photos/{photoId}/retry         | Admin/Manager              | Only eligible FAILED item; exact retry policy Deferred.                                      |
| Get authorized derivative    | GET /api/v1/media/photos/{photoId}/view-grant     | Organizer or Guest session | Proposed short-lived read grant or mediated delivery; exact mechanism Deferred.              |
| Get original download        | GET /api/v1/media/photos/{photoId}/original-grant | Deferred                   | Original download rights are not approved for all guests.                                    |

**Deferred —** Guest upload target-event authorization is still unresolved. The database supports any event assignment; the likely policy is invited events, with Primary Event behavior decided explicitly. Viewing an album alone never grants upload permission.

## 11.2 Lambda processing callback

| **Operation**           | **Method + proposed path**                         | **Caller** | **Rules**                                                                                                                                  |
|-------------------------|----------------------------------------------------|------------|--------------------------------------------------------------------------------------------------------------------------------------------|
| Report image completion | POST /api/internal/media/photos/{photoId}/complete | AWS Lambda | Authenticated internal callback; processingAttemptId/object version match; idempotent; may set READY only when expected derivatives exist. |
| Report image failure    | POST /api/internal/media/photos/{photoId}/failed   | AWS Lambda | Authenticated; safe error code only; deletedAt always wins over visibility.                                                                |

## 11.3 Resend webhook

**Proposed Baseline —** If enabled, use a verified provider webhook such as POST /api/webhooks/resend. Verify signature/timestamp, deduplicate provider event identity, update EmailLog telemetry, and never map provider OPENED to product VIEWED.

**Deferred —** Exact webhook event set and whether V1 implementation includes it may be decided during Low-Level Design; core manual email sending does not require a webhook to function.

## 11.4 Activity feed

| **Operation**        | **Method + proposed path**                       | **Auth**  | **Notes**                                                                               |
|----------------------|--------------------------------------------------|-----------|-----------------------------------------------------------------------------------------|
| List recent activity | GET /api/v1/activity                             | Organizer | Wedding-scoped cursor pagination; optional entity filters; sensitive metadata redacted. |
| Entity audit history | GET /api/v1/activity?entityType=...&entityId=... | Organizer | Proposed support path; no guest access.                                                 |

# 12 Representative request and response contracts

## 12.1 Login

**Request**

```json
{
  "email": "rishav@example.com",
  "password": "<user supplied>"
}
```

**200 response (session cookie set separately)**

```json
{
  "data": {
    "user": {
      "id": "usr_opaque",
      "name": "Rishav"
    },
    "membership": {
      "role": "ADMIN",
      "adminSlot": "GROOM"
    },
    "wedding": {
      "id": "wed_opaque",
      "title": "Palak & Rishav"
    }
  },
  "meta": {
    "requestId": "req_123"
  }
}
```

## 12.2 Invite a Manager

**POST /api/v1/organizer-invites**

```json
{
  "email": "parent@example.com",
  "role": "MANAGER"
}
```

**201 response**

```json
{
  "data": {
    "inviteId": "inv_opaque",
    "email": "parent@example.com",
    "role": "MANAGER",
    "status": "PENDING",
    "expiresAt": "2026-10-09T12:00:00.000Z"
  },
  "meta": {
    "requestId": "req_124"
  }
}
```

## 12.3 Accept organizer invite

**Request body after sign-in/sign-up**

```json
{
  "inviteToken": "<single-use raw credential>"
}
```

**200/201 idempotent result**

```json
{
  "data": {
    "membership": {
      "weddingId": "wed_opaque",
      "role": "MANAGER",
      "status": "ACTIVE"
    }
  },
  "meta": {
    "requestId": "req_125"
  }
}
```

## 12.4 Guest bootstrap

**HTTP semantics**

```text
GET /i/<raw-guest-token>



302 Location: /i

Set-Cookie: <HttpOnly guest session>
```

**Finalized —** Do not return the raw credential in JSON after successful bootstrap; subsequent guest calls use the protected session.

## 12.5 RSVP update

**PUT /api/v1/guest/rsvp/{eventId}**

```json
{
  "rsvpStatus": "ATTENDING",
  "attendingCount": 3,
  "message": "Looking forward to it!"
}
```

**200 response**

```json
{
  "data": {
    "eventId": "evt_opaque",
    "rsvpStatus": "ATTENDING",
    "invitedCount": 4,
    "attendingCount": 3,
    "respondedAt": "2026-10-02T12:00:00.000Z"
  },
  "meta": {
    "requestId": "req_126"
  }
}
```

## 12.6 Create vendor and payment

**Create vendor request**

```json
{
  "name": "XYZ Photography",
  "category": "PHOTOGRAPHER",
  "eventIds": [
    "evt_1",
    "evt_2"
  ],
  "agreedAmountMinor": 12000000,
  "notes": "Photo + video"
}
```

**Create payment request**

```json
{
  "sourceType": "VENDOR",
  "sourceId": "vendor_opaque",
  "amountMinor": 5000000,
  "status": "PAID",
  "paidAt": "2026-09-25T00:00:00.000Z",
  "notes": "Advance"
}
```

## 12.7 Upload authorization

**POST /api/v1/media/photos/upload-grants**

```json
{
  "eventId": "evt_opaque",
  "files": [
    {
      "clientFileId": "f1",
      "fileName": "IMG_1042.HEIC",
      "mimeType": "image/heic",
      "sizeBytes": 8240123
    },
    {
      "clientFileId": "f2",
      "fileName": "IMG_1043.JPG",
      "mimeType": "image/jpeg",
      "sizeBytes": 5100123
    }
  ]
}
```

**Illustrative response; PUT vs POST remains Deferred**

```json
{
  "data": {
    "uploads": [
      {
        "clientFileId": "f1",
        "photoId": "photo_1",
        "upload": {
          "method": "POST",
          "url": "<short-lived-s3-endpoint>",
          "fields": {
            "...": "..."
          }
        },
        "expiresAt": "2026-10-02T12:10:00.000Z"
      },
      {
        "clientFileId": "f2",
        "photoId": "photo_2",
        "upload": {
          "method": "POST",
          "url": "<short-lived-s3-endpoint>",
          "fields": {
            "...": "..."
          }
        },
        "expiresAt": "2026-10-02T12:10:00.000Z"
      }
    ]
  },
  "meta": {
    "requestId": "req_127"
  }
}
```

## 12.8 Lambda completion callback

**POST /api/internal/media/photos/{photoId}/complete**

```json
{
  "processingAttemptId": "attempt_123",
  "original": {
    "s3Key": "weddings/.../original.heic",
    "versionId": "optional-version"
  },
  "thumbnail": {
    "s3Key": "weddings/.../thumb.webp",
    "width": 400,
    "height": 300
  },
  "gallery": {
    "s3Key": "weddings/.../gallery.webp",
    "width": 1600,
    "height": 1200
  }
}
```

**Idempotent response**

```json
{
  "data": {
    "photoId": "photo_1",
    "processingStatus": "READY"
  },
  "meta": {
    "requestId": "req_internal_1"
  }
}
```

## 12.9 Paginated gallery

**GET /api/v1/media/photos?eventId=...&sourceType=GUEST&limit=40**

```json
{
  "data": [
    {
      "id": "photo_1",
      "eventId": "evt_opaque",
      "sourceType": "GUEST",
      "processingStatus": "READY",
      "thumbnail": {
        "deliveryUrl": "<short-lived-or-authorized-url>"
      },
      "gallery": {
        "deliveryUrl": "<short-lived-or-authorized-url>"
      },
      "createdAt": "2026-10-02T11:30:00.000Z"
    }
  ],
  "page": {
    "nextCursor": "opaque_cursor",
    "hasMore": true
  },
  "meta": {
    "requestId": "req_128"
  }
}
```

## 12.10 Send RSVP reminder

**POST /api/v1/communications/rsvp-reminders**

```json
{
  "guestPartyIds": [
    "guest_1",
    "guest_2"
  ],
  "message": "Please confirm your RSVP."
}
```

**Illustrative synchronous summary**

```json
{
  "data": {
    "requested": 2,
    "accepted": 2,
    "failed": 0,
    "failures": []
  },
  "meta": {
    "requestId": "req_129"
  }
}
```

# 13 Sequence diagrams

![Diagram](assets/api/media/image3.png)

*Figure 3. Organizer login and protected session establishment.*

![Diagram](assets/api/media/image4.png)

*Figure 4. Manager invitation and concurrency-safe membership activation.*

![Diagram](assets/api/media/image5.png)

*Figure 5. Guest bearer credential bootstrap followed by RSVP through a clean session.*

![Diagram](assets/api/media/image6.png)

*Figure 6. Direct S3 upload and asynchronous image processing; media bytes bypass Next.js.*

![Diagram](assets/api/media/image7.png)

*Figure 7. Organizer-initiated manual email send through Resend.*

# 14 Validation, abuse controls and observability

## 14.1 Validation strategy

**Proposed Baseline —** Use shared TypeScript runtime schemas (for example Zod) at Route Handler and Server Action boundaries. Exact schema library and definitions remain Low-Level Design details.

- Parse and validate every client payload before business services execute.

- Derive trusted weddingId, role, sourceType, actor identity, uploadedBy fields, timestamps and audit actor server-side.

- Reject unknown or disallowed writable fields rather than mass-assigning request bodies into Mongoose models.

- Normalize email/phone/search fields using the same rules as the Database Design.

- Validate cross-document same-wedding references in services/repositories.

- File metadata validation at grant time is only the first check; S3/Lambda verifies actual object size/signature/content before publication.

## 14.2 Abuse controls without Redis

**Proposed Baseline —** Use Vercel/platform protections and/or durable MongoDB-backed counters for distributed rate limits. Process-memory counters alone are insufficient across instances.

| **Boundary**        | **Signals / protection**                                                                      |
|---------------------|-----------------------------------------------------------------------------------------------|
| Login               | Email/network rate limits; uniform errors; temporary throttling.                              |
| Password reset      | Account/network request limits; uniform response.                                             |
| Guest token probing | Network and token-failure limits; no existence leakage.                                       |
| Upload grants       | Per session/party request rate, 25 files/batch, 25 MB/file, bounded outstanding reservations. |
| Email sends         | Organizer/wedding recipient-rate protections and explicit bounded audiences.                  |
| Internal callbacks  | Strong machine auth, replay identity, source restrictions where practical.                    |

## 14.3 Observability

- Generate/propagate requestId/correlationId across Vercel, S3/Lambda completion and Resend send identities.

- Log action, wedding scope identifier, outcome and safe error code; never log passwords, raw bearer credentials, presigned URLs or unnecessary guest PII.

- Metrics: auth failures, authorization denials, Atlas latency/errors, upload grant failures, photo processing age/failures, email acceptance/failures, finance conflict counts, rate-limit hits.

- Significant successful/failed mutations create Activity according to Database Design; Activity is not a substitute for infrastructure logs.

## 14.4 Security headers and CSRF

**Proposed Baseline —** Use HTTPS, Secure/HttpOnly cookies, an appropriate SameSite policy, Origin/Host checks and CSRF protection for cookie-authenticated mutations. Set restrictive Referrer-Policy so bootstrap secrets cannot leak. Exact middleware/implementation belongs to Low-Level Design.

# 15 Deferred decisions and Low-Level Design handoff

| **Deferred item**              | **Required decision**                                                                                                                            |
|--------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------|
| Auth/session implementation    | Auth library, organizer/guest session persistence, cookie names/lifetimes, rotation, revocation and reset invalidation mechanics.                |
| Exact route naming             | The proposed /api/v1 paths and page routes may be adjusted while preserving logical contracts.                                                   |
| Runtime validation library     | Zod or equivalent, exact DTO schemas and error-path formatting.                                                                                  |
| Guest upload event eligibility | Decide invited-events-only policy and whether an uninvited Primary Event can accept Guest Uploads.                                               |
| Guest credential re-delivery   | Digest-only long-lived guest credential cannot be reconstructed; choose safe reissue/bootstrap strategy before implementation.                   |
| Guest/invite/reset lifetimes   | Exact organizer invite, password reset and guest session/credential expiry/rotation policy.                                                      |
| Upload primitive               | Presigned PUT vs POST, exact 25 MB byte interpretation, overwrite/version binding and outstanding-reservation limits.                            |
| Media derivatives              | Thumbnail/gallery dimensions, quality, codec packaging, retry count and Lambda completion authentication.                                        |
| Authorized media delivery      | Read-grant/CDN mechanism, derivative cache directives, original-image download rights.                                                           |
| Email webhooks/bulk recovery   | Whether Resend webhook telemetry is implemented in initial V1; batch size, send-operation persistence and retry UI.                              |
| Rate limiting                  | Provider/technology, keys, thresholds and durable counter lifecycle.                                                                             |
| Pagination values              | Default/max page sizes and exact cursor encoding.                                                                                                |
| Optimistic concurrency         | Version field/If-Match conventions and which resources expose versions.                                                                          |
| Reconciliation operations      | Authenticated operator flow for stale media, uncertain email sends and partial cleanup.                                                          |
| Published guest experience     | Database doc intentionally did not add a publication-state field; exact publish UX/contract remains product/API implementation choice if needed. |

## 15.1 Low-Level Design input

**Finalized —** Low-Level Design must implement these API contracts without changing PRD, Architecture v1.1, or Database Design invariants silently. Any product-behavior change requires an explicit upstream design amendment.

- Choose actual Next.js route folders, Server Action modules and shared service interfaces.

- Choose auth/session library and storage/revocation model.

- Define concrete Zod schemas and TypeScript DTOs.

- Define S3 presign helper, Lambda callback verification, Resend adapter and webhook verifier.

- Define repository method signatures with mandatory wedding scoping.

- Define error mapping middleware/helpers and structured logging/correlation propagation.

- Define tests for authorization, conflict handling, retries, media idempotency, finance invariants and cache isolation.

# Appendix A — Logical API surface summary

| **Domain**     | **Logical operations**                                                    |
|----------------|---------------------------------------------------------------------------|
| Auth           | signup, login, logout, forgot/reset password, session                     |
| Membership     | invite partner/Manager, list/revoke invite, accept invite, remove Manager |
| Wedding        | read/update workspace, primary event, wedding card                        |
| Events         | list/create/get/update/delete, live stream                                |
| Guests         | CRUD, event assignment, bulk assignment, credential regeneration          |
| RSVP           | guest own RSVP, organizer RSVP management                                 |
| Tasks          | list/create/update/delete                                                 |
| Vendors        | CRUD, event associations, agreement amount                                |
| Expenses       | CRUD standalone commitments                                               |
| Payments       | list/create/update/soft-delete                                            |
| Finance        | derived summary/upcoming payables                                         |
| Communications | guest invites, reminders, announcements, retry failures                   |
| Guest Portal   | bootstrap, invitation, portal summary, events/live streams                |
| Media          | upload grants, status, gallery list, delete/retry, authorized delivery    |
| Internal       | Lambda completion/failure; optional Resend webhook                        |
| Activity       | recent feed, optional entity history                                      |

# Screen 2 interaction implementation note — 2026-10-15

The same-origin organizer setup uses the `submitWedding` Server Action at `/create-wedding`; no separate public creation HTTP endpoint is added. It accepts only `adminSlot` (BRIDE/GROOM), `brideName`, `groomName`, `title`, a real `YYYY-MM-DD` calendar `weddingDate`, and optional `city`/`country` text. The server resolves identity from the existing cookie and generates ownership/identifiers. Expected failures return a safe message and optional field errors; success is reported only after the service transaction commits or confirms an already committed active workspace. The browser then loads `/workspace` from persisted data.

`GET /api/v1/auth/session` preserves `data.user` and adds `data.workspace` (null without ACTIVE membership). The workspace DTO includes only id, title, couple names, calendar date, city/country and current role/Admin slot. It is private/no-store, resolves current membership on each request, and ignores any client wedding-selection claim. Page guards independently enforce the same session/membership boundary. Dependency failure does not imply onboarding eligibility. Wedding creation introduces no invitation/email, Primary Event or celebration side effects.

# Appendix B — Source hierarchy

**Combined Phase C, 2026-10-16:** Replay and shared-element presentation are client UI over the current membership-authorized workspace DTO; replay adds no HTTP interaction or persistence write. Initial Start Planning retains the existing guarded idempotent acknowledgement Server Action, independently of animation success. The former review URL redirects to `/dashboard`; canonical authorization and private session contracts remain intact.

**Dashboard Phase B interaction (2026-10-16):** the private session workspace DTO now includes server-derived `creationCelebrationPending`. It is true only for explicitly enrolled, unacknowledged current creator Admin memberships. The `acknowledgeCelebration(weddingId)` Dashboard Server Action checks the configured Origin/Host and resolves the cookie, current ACTIVE membership and creator on the server. The supplied wedding ID is only a stale-page consistency check, never authorization evidence. It returns `{ ok: true }` only after an atomic, idempotent acknowledgement; failures return `{ ok: false }` without private diagnostics. No public celebration API route or mutation on reads is added. Creation remains independent of presentation. Replay is not enabled in this phase.

**Dashboard Phase A navigation refinement (2026-10-16):** successful creation now opens `/dashboard`; existing ACTIVE members bypass `/auth-check` and `/create-wedding` to that destination. `/workspace` redirects to `/dashboard`, which independently enforces session and membership. The existing private session contract remains `data.user` plus `data.workspace`; its DTO is not renamed merely because the page URL changed. This phase adds no HTTP endpoint, celebration mutation, eligibility/acknowledgement field, or planning-module queries.

- 1\. Make My Marriage — Product Requirements Document V1 (approved product scope).

- 2\. Make My Marriage — Architecture Design Document v1.1 (approved system/high-level architecture).

- 3\. Make My Marriage — Database Architecture & Data Model v1.0 (approved persistence design).

- 4\. This API Design v1.0 (request and interaction contracts).

- 5\. Low-Level Design (next document; implementation structure).

## Phase 2A organizer invitation implementation — 2026-10-19

GET /api/v1/organizer-invites returns Admin-only invitation DTOs, 20 rows per page, descending ObjectId cursor, nextCursor. POST accepts strict {kind: PARTNER|MANAGER,email,operationId: UUID}; PATCH accepts strict {action: REVOKE|REISSUE,id,operationId: UUID}. No client role, Admin slot, wedding or inviter claim is accepted. All operations derive identity and current ACTIVE Admin membership server-side; targets are wedding-scoped, other-wedding IDs return 404. Cookie mutations enforce the existing exact Origin/Host policy and 10 KiB JSON bound. Responses are private/no-store and contain no tokens or provider diagnostics. Pending email and Admin slot duplicates return conflict. Identical issuance retries return the durable result without another provider call; conflicting reissues require refresh.

Emails link to /join#<credential>. The fragment avoids HTTP URL/referrer token exposure. The client removes it with replaceState before a same-origin POST /api/v1/organizer-invites/preview; that endpoint returns generic validity only and does not consume the credential, disclose invitation details, hand off authentication or activate membership. It checks authoritative status and expiresAt. Reloading the cleaned URL requires reopening the email. No analytics/external resources are introduced.

Send result messaging separates provider acceptance, definite request failure, unknown outcome and inability to persist an outcome. No webhook/delivery claim or automatic retry is added. Reissue is an explicit replacement send, invalidating the predecessor even when the new send fails. Manager membership removal and invitation acceptance remain unavailable. All 32 real database integration tests and real HTTP authorization regressions passed after Atlas IP access was corrected. The user subsequently approved retaining the default testing sender and sending only to the provider-identified account mailbox in addition to the original explicit allowlist. Four controlled invitation requests were accepted. Recipients are plain validated email addresses, not display-name wrappers. Human inbox receipt is unconfirmed; no DELIVERED state or broader API-key permissions were added. No custom domain is required at this development checkpoint.

## Organizer collaboration routes — approved 2026-10-20

- POST /api/v1/organizer-invites/handoff: strict {token}; network throttle, exact Origin/Host validation, 30-minute digest-backed HttpOnly handoff cookie; fixed /join destination. No membership mutation.
- GET /api/v1/organizer-invites/review: cookie-derived private review, including safe signin/wrong-account/other-wedding/occupied/already-joined/ready states. Unavailable credentials return generic 410.
- POST /api/v1/organizer-invites/accept: strict empty JSON object, authenticated intended email, cookie credential and exact same-origin mutation. Atomic explicit activation; fixed /dashboard destination. Clears handoff only on success. Idempotent accepted replay requires current matching ACTIVE membership.
- DELETE /api/v1/team/managers/[id]: exact same-origin and ACTIVE Admin authorization, trusted wedding scope; immutable Admin protection, cross-wedding 404, idempotent Manager removal.
- GET /api/v1/team/partner: ACTIVE Admin-only opposite-slot reminder state; no client wedding/role authority.

All responses are private/no-store with no-referrer. Acceptance is limited to 10 attempts per user/15 minutes, removal 20 and bootstrap 30 per trusted network; existing durable invite/auth limits remain. Conflicts use 409, wrong email/role 403, missing session 401 and unavailable credential 410. Internal/provider errors are sanitized. Auth signup/login return fixed /join only while the cookie references a live pending invitation; ordinary flows retain /auth-check. Client redirect inputs are never followed.


## Approved Guests + Invitations + RSVP implementation — 2026-10-27

The owner approved the integrated implementation and resolved the previously deferred guest session, digest-only re-delivery and card limits on 2026-10-27. The current implementation decisions and contracts are recorded in [GUESTS-IMPLEMENTATION.md](GUESTS-IMPLEMENTATION.md); external setup and verification boundaries are in [GUESTS-SETUP.md](GUESTS-SETUP.md). These decisions supersede earlier implementation gates for these specific topics only. Other deferred gallery/upload/retention/product decisions remain deferred.

GuestParty represents an individual/family; event invitations and RSVP remain embedded. Guest links have no automatic expiry; distinct database-backed guest sessions expire after seven days and revalidate credential generation. Explicit reissue invalidates old links/sessions while preserving responses. Newly created parties have no usable credential until explicit issuance; digest/issuedAt are required once issued. The optional current overall JPG/PNG/PDF card is limited to 10 MiB, privately stored in S3 with immutable version-bound downloads. Counts distinguish parties, list headcount and attendance per event. ACTIVE Admins/Managers manage guest operations; guest credentials never grant organizer access. Resend durable intent/acceptance/failure/unknown outcome and signed delivery telemetry are separate from product Sent/Viewed/RSVP Received. No automatic email retry, account creation, editor, scheduled reminder or gallery upload is introduced.


**Guest email policy refinement — owner approved 2026-10-27:** deliberate organizer guest sends may target any valid recipient; the application test-address/environment gate was removed. Automated tests mock email instead of restricting manual product use. Authorization, event entitlement, abuse limits, permanent application deduplication and no-blind-retry rules remain unchanged. See GUESTS-IMPLEMENTATION.md for the current policy.
