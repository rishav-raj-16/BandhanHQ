**Make My Marriage**

### Implemented Dashboard projection — 2026-10-26

No new collection, index or migration. Events overview matches trusted weddingId and deletedAt:null in a bounded aggregate: full status counts plus at most three ascending non-completed and three descending completed rows, choosing the completed fallback only if no active rows exist. Primary is derived from Wedding.primaryEventId. Tasks reuses the existing authorized incomplete/deadline-sorted read and global stats, exposing at most four task rows. Counts never derive from preview-page length. Reads are independent and may observe concurrent changes; mutations and their existing invariants are unchanged. Sample preview figures are component fixtures, never persisted records.

**V1 Database Architecture & Data Model**

MongoDB Atlas + Mongoose persistence design

Version 1.0 \| 1 October 2026 \| Database design review

| **Predecessor** | Make My Marriage V1 Architecture Design v1.1                               |
|-----------------|----------------------------------------------------------------------------|
| **Database**    | MongoDB Atlas                                                              |
| **ODM**         | Mongoose                                                                   |
| **Scope**       | Collections, relationships, indexes, invariants, concurrency and lifecycle |

*This document intentionally does not define HTTP endpoints, UI flows, or detailed session implementation.*

# Document map

| **Section** | **Subject**                                         |
|-------------|-----------------------------------------------------|
| 1           | Purpose, scope and inherited architecture decisions |
| 2           | Database decisions finalized here                   |
| 3           | Modeling principles                                 |
| 4           | High-level relationship model                       |
| 5           | Collection catalog                                  |
| 6           | Detailed collection designs                         |
| 7           | Embedding vs referencing rationale                  |
| 8           | Indexes and database constraints                    |
| 9           | Query patterns and access paths                     |
| 10          | Financial consistency model                         |
| 11          | Guest credentials and temporary credentials         |
| 12          | Media metadata and idempotency                      |
| 13          | Soft deletion, retention and audit                  |
| 14          | Concurrency and transaction boundaries              |
| 15          | Mongoose responsibilities and validation            |
| 16          | Lifecycle, cleanup and reconciliation               |
| 17          | Evolution and future multi-wedding support          |
| 18          | Persistence failure considerations                  |
| 19          | Validation checklist                                |
| 20          | Deferred items and next design document             |

# 1 Purpose, scope and inherited architecture decisions

This document converts the approved V1 architecture into a concrete MongoDB persistence model. It defines collection boundaries, references and embeddings, database-enforceable constraints, indexes, authoritative data sources, transaction boundaries, lifecycle rules and persistence-level failure handling. It is subordinate to the approved Architecture Design v1.1 and must preserve its role, guest-access, media, finance and wedding-isolation rules.

| **Boundary —** API endpoint contracts, route naming, UI flow details, auth-library selection, organizer/guest session storage, and low-level Lambda callback contracts remain outside this document. |
|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

## 1.1 Decisions inherited from Architecture v1.1

- MongoDB Atlas is the application database and Mongoose is the persistence access layer.

- Every organizer belongs to exactly one active wedding in V1; future multi-wedding support must remain possible.

- Bride and Groom are immutable Admins. Managers have the same operational access except they cannot add or remove Managers.

- Guests are not authenticated users. One cryptographically random credential represents one invited family or party; the stored value is a digest/hash, not the raw token.

- Guest RSVP is event-specific. Visibility of the Primary Wedding Event never creates RSVP entitlement.

- All valid wedding guests may view all ready gallery albums across events. Guest upload event eligibility remains a separate authorization rule.

- Financial tracking has no fixed wedding-wide budget. Vendor commitments, standalone expenses and recorded payments drive the financial view.

- Image bytes live in S3; MongoDB stores durable media metadata. S3/Lambda processing is asynchronous and must be idempotent.

- Personalized organizer and guest data must remain wedding-scoped and must not rely on shared/public caching for authorization.

# 2 Database decisions finalized here

- Use focused collections rather than embedding the entire wedding into one document.

- Keep role assignment in WeddingMembership rather than on User.

- Use BRIDE and GROOM admin slots on active Admin memberships to enforce at most two immutable Admin identities per wedding.

- Use Wedding.primaryEventId rather than Event.isPrimaryEvent so the database model naturally represents zero or one primary event.

- Represent each invitation unit as GuestParty. Embed its small eventInvitations/RSVP array; do not create a separate RSVP collection for V1.

- Use one shared Payment collection for Vendor and standalone Expense payment entries.

- Store all monetary values as integer minor currency units (paise for INR); never use floating-point currency arithmetic.

- Create Photo metadata before issuing direct-S3 upload authorization. The Photo record itself acts as the upload reservation and processing identity; no separate upload-reservation collection is required in V1.

- Keep Activity append-oriented and separate from operational entities. Keep important deleted records soft-deleted where history matters.

- Every wedding-owned collection carries weddingId even where it can technically be derived through another reference.

# 3 Modeling principles

| **Principle**                                | **Database consequence**                                                                                                                                               |
|----------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Wedding scoping                              | Every query and mutation on wedding-owned data includes a trusted server-derived weddingId. Object IDs alone are never sufficient authorization.                       |
| Single-document atomicity first              | Prefer designs where common writes modify one document. Use MongoDB transactions only for genuine multi-document invariants.                                           |
| Bounded embedding                            | Embed small, naturally owned structures that cannot grow without practical bound. Guest event invitations are bounded by wedding events and belong to the guest party. |
| Reference independently queried data         | Events, tasks, vendors, payments, expenses, photos and activities grow independently and are queried separately, so they use their own collections.                    |
| Authoritative records over duplicated totals | Do not persist editable copies of derived totals such as totalPaid, remainingAmount or weddingTotalSpent.                                                              |
| Durable object identity                      | Persist S3 keys/version identity, never presigned URLs as permanent media identity.                                                                                    |
| Auditability                                 | Role changes, RSVP changes, finance edits and photo removals preserve actor/time/history through Activity and soft-delete metadata.                                    |
| Future evolution                             | V1 restrictions such as one active wedding per organizer are enforced with constraints that can be deliberately relaxed later without redesigning core entities.       |

# 4 High-level relationship model

![Diagram](assets/database/media/image1.png)

*Figure 1. V1 persistence relationship model. Guest event RSVP is embedded inside GuestParty; S3 stores media bytes while Photo stores metadata.*

The Wedding is the tenancy/workspace root, but most growing domain objects live in separate collections. User identity and wedding role are intentionally separated so a future version can support one person participating in multiple weddings without changing User documents.

# 5 Collection catalog

| **Collection**        | **Responsibility**                                                                | **Class**  |
|-----------------------|-----------------------------------------------------------------------------------|------------|
| users                 | Authenticated organizer identity and credentials                                  | Core       |
| weddings              | Wedding workspace configuration, currency, primary event, overall invitation card | Core       |
| wedding_memberships   | User-to-wedding role, immutable Admin slot, active/removed state                  | Core       |
| organizer_invites     | Second-Admin and Manager onboarding credentials/state                             | Core       |
| events                | Wedding events and event-specific public/operational details                      | Core       |
| guest_parties         | One person/family invitation unit, guest credential and embedded event RSVP       | Core       |
| tasks                 | Wedding/event planning work assigned to organizers                                | Core       |
| vendors               | Vendor records, event associations and agreed financial commitment                | Core       |
| expenses              | Standalone non-vendor wedding commitments                                         | Core       |
| payments              | Paid/pending entries against a Vendor or Expense                                  | Core       |
| photos                | S3 media metadata, uploader identity and processing state                         | Core       |
| activities            | Append-oriented audit/activity history                                            | Core       |
| email_logs            | Application-level send intent/provider outcome history                            | Supporting |
| password_reset_tokens | Short-lived password reset credentials                                            | Supporting |

# 6 Detailed collection designs

## 6.1 users

Represents authenticated Admins and Managers only. Guests never create User documents.

| **Field**             | **Type**     | **Required** | **Purpose / invariant**                                                                                 |
|-----------------------|--------------|--------------|---------------------------------------------------------------------------------------------------------|
| \_id                  | ObjectId     | Yes          | Primary identifier.                                                                                     |
| name                  | String       | Yes          | Organizer display name.                                                                                 |
| emailNormalized       | String       | Yes          | Lower-cased/normalized login identifier; unique.                                                        |
| passwordHash          | String       | Yes          | Adaptive password hash only; never store plaintext password.                                            |
| createdAt / updatedAt | Date         | Yes          | Mongoose timestamps.                                                                                    |
| deletedAt             | Date \| null | No           | Account-level soft deletion if later required; normal organizer removal is handled by membership state. |

| **Role location —** Do not store ADMIN or MANAGER on User. Role is wedding-specific and belongs to WeddingMembership. |
|-----------------------------------------------------------------------------------------------------------------------|

### 6.1.1 Organizer authentication support — approved implementation, 2026-10-13

User identity now includes integer `authVersion`, default 0. Existing records without it are interpreted as 0; no bulk rewrite is performed. Future reset must increment it atomically with password change/reset-token consumption. Session resolution compares against the current User version, so an old-password login racing with reset cannot retain effective access. Reset itself is not implemented yet.

`organizer_sessions` stores `tokenDigest`, `userId`, `authVersion`, `createdAt`, `expiresAt`, and nullable `revokedAt`. Raw 256-bit tokens exist only in protected cookies/transient establishment; MongoDB stores SHA-256 digests. Expiry is fixed at creation plus seven days and checked independently of TTL. Normal logout revokes the current digest. No role or wedding authority is retained in a session.

`auth_abuse_counters` stores HMAC-derived `key`, `windowStart`, atomic attempt `count`, and `expiresAt`. Email/network keys use distinct domains and a private environment secret. No raw emails, IPs, passwords, or tokens are retained. Defaults: 5 email / 50 network attempts per 900-second fixed window. Delayed TTL cleanup never extends a policy window. Concurrent first-use collisions retry an atomic increment on the winning bucket.

Controlled additive indexes: canonical user email unique; session digest unique, user lookup and expiry TTL; abuse `(key, windowStart)` unique and expiry TTL. Application startup does not build/synchronize indexes. `db:auth-indexes` prints the plan; `--apply` explicitly applies/verifies it against the selected development/test database. Conflicts stop for review; no existing data/index is dropped automatically.

**Approved signup atomicity, 2026-10-14:** signup creates only a User and its initial organizer session in one transaction using the existing canonical-email/digest uniqueness indexes. The service owns the transaction; repository inserts share its session. Hashing and request/domain validation occur before the transaction, and cookies/navigation occur after commit. A failed session insert rolls back the new User. Concurrent duplicate signups cannot overwrite an existing identity. No Wedding, Membership, role, plaintext password or confirmation is inserted, and no new index/collection is required.

## 6.2 weddings



Root configuration for one wedding workspace. This document stays intentionally small and does not embed growing guests, tasks, vendors, photos or activities.

| **Field**             | **Type**                | **Required** | **Purpose / invariant**                                                                           |
|-----------------------|-------------------------|--------------|---------------------------------------------------------------------------------------------------|
| \_id                  | ObjectId                | Yes          | Wedding identifier / tenant key.                                                                  |
| title                 | String                  | Yes          | Wedding display title.                                                                            |
| slug                  | String                  | Yes          | Unique human-readable wedding slug used by guest-facing navigation.                               |
| brideName             | String                  | Yes          | Bride display name.                                                                               |
| groomName             | String                  | Yes          | Groom display name.                                                                               |
| weddingDate           | Date                    | Yes          | Primary wedding date for dashboard/countdown.                                                     |
| primaryLocation       | Embedded object         | No           | Name/city/state/country-level wedding location.                                                   |
| description           | String                  | No           | Wedding description.                                                                              |
| currencyCode          | String                  | Yes          | V1 default INR; all monetary records in a wedding use this currency.                              |
| primaryEventId        | ObjectId \| null        | No           | Reference to Event in the same wedding; zero or one primary event.                                |
| coverImageKey         | String \| null          | No           | Durable S3 key for optional cover image; not an expiring URL.                                     |
| weddingCard           | Embedded object \| null | No           | Current overall card metadata: s3Key, fileName, mimeType, sizeBytes, uploadedByUserId, updatedAt. |
| createdByUserId       | ObjectId                | Yes          | Initial Admin who created the wedding.                                                            |
| createdAt / updatedAt | Date                    | Yes          | Timestamps.                                                                                       |

| **Primary event invariant —** primaryEventId may be null. If non-null it must resolve to a non-deleted Event with the same weddingId. Deleting the referenced event is rejected until the primary reference is cleared or reassigned. |
|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

**Screen 2 implementation baseline (2026-10-15):** `weddingDate` represents a calendar day stored at UTC midnight and serialized as `YYYY-MM-DD`; date-only display explicitly uses UTC. This is not an event start timestamp or a selected wedding timezone. Calendar validation accepts years 0001–9999 with Gregorian leap-year rules and no past/future restriction. Workspace titles are bounded at 160 characters; couple/location display fields at 120 (JavaScript string length). Optional location stores city/region text in `primaryLocation.city` and country display text in `primaryLocation.country`. A server-generated title-derived slug plus random UUID satisfies uniqueness; no custom slug editor is introduced. `primaryEventId` remains null.

## 6.3 wedding_memberships

Authoritative organizer access record. Preserves role history independently of User identity.

| **Field**             | **Type**                    | **Required** | **Purpose / invariant**                         |
|-----------------------|-----------------------------|--------------|-------------------------------------------------|
| \_id                  | ObjectId                    | Yes          | Membership identifier.                          |
| weddingId             | ObjectId                    | Yes          | Wedding scope.                                  |
| userId                | ObjectId                    | Yes          | Organizer User.                                 |
| role                  | Enum ADMIN \| MANAGER       | Yes          | Operational role.                               |
| adminSlot             | Enum BRIDE \| GROOM \| null | Conditional  | Required for ADMIN; null for MANAGER.           |
| status                | Enum ACTIVE \| REMOVED      | Yes          | Only ACTIVE membership grants organizer access. |
| joinedAt              | Date                        | Yes          | Activation time.                                |
| removedAt             | Date \| null                | No           | Manager removal time.                           |
| removedByUserId       | ObjectId \| null            | No           | Admin who removed a Manager.                    |
| createdAt / updatedAt | Date                        | Yes          | Timestamps.                                     |

| **Admin immutability —** ADMIN memberships cannot transition to REMOVED in normal product flows. BRIDE and GROOM slots are unique per wedding. |
|------------------------------------------------------------------------------------------------------------------------------------------------|

| **One-wedding V1 rule —** A partial unique index on userId for ACTIVE memberships enforces one active wedding per organizer. This index is the main constraint to relax for future multi-wedding support. |
|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

### 6.3.1 Creator celebration — Phase B implementation, 2026-10-16

Optional `creationCelebrationVersion: 1` and `creationCelebrationAcknowledgedAt: Date` live on the creator's membership. The version is explicitly inserted only with new initial Admin memberships in the existing wedding-creation transaction. It has no schema default and is never backfilled, so missing acknowledgement on legacy weddings does not enroll them. Eligibility additionally requires the current ACTIVE Admin membership and matching `Wedding.createdByUserId`; partner/Manager memberships are not enrolled.

Acknowledgement is a separate atomic conditional update, scoped by server-derived wedding, user, ACTIVE status, Admin role and version. It sets the timestamp only when absent; repeated/concurrent calls preserve the first timestamp. No new collection/index or migration is required. Animation has no place in the creation transaction. Existing records remain unchanged on reads.

## 6.4 organizer_invites

Persists second-Admin and Manager invitations without exposing raw invitation credentials.

| **Field**              | **Type**                                       | **Required** | **Purpose / invariant**                                      |
|------------------------|------------------------------------------------|--------------|--------------------------------------------------------------|
| \_id                   | ObjectId                                       | Yes          | Invite identifier.                                           |
| weddingId              | ObjectId                                       | Yes          | Target wedding.                                              |
| emailNormalized        | String                                         | Yes          | Only an account with this normalized email may accept.       |
| role                   | Enum ADMIN \| MANAGER                          | Yes          | Intended role.                                               |
| adminSlot              | Enum BRIDE \| GROOM \| null                    | Conditional  | Required only for partner Admin invitation.                  |
| tokenDigest            | String                                         | Yes          | Hash/digest of raw single-use invitation credential; unique. |
| status                 | Enum PENDING \| ACCEPTED \| REVOKED \| EXPIRED | Yes          | Invite lifecycle.                                            |
| expiresAt              | Date                                           | Yes          | Acceptance deadline.                                         |
| invitedByUserId        | ObjectId                                       | Yes          | Inviting Admin.                                              |
| acceptedByUserId       | ObjectId \| null                               | No           | User who successfully accepted.                              |
| acceptedAt / revokedAt | Date \| null                                   | No           | Lifecycle timestamps.                                        |
| createdAt / updatedAt  | Date                                           | Yes          | Timestamps.                                                  |

| **Acceptance atomicity —** Invite acceptance and membership activation are a required multi-document transaction. Unique indexes remain the final guard against duplicate Admin slots or a second active wedding. |
|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

## 6.5 events

**Central Live Streams refinement — 2026-10-23:** the separate organizer setup page writes the existing `Event.liveStream` object. No new collection, wedding-wide URL, index or migration. URL reuse across events is intentional. STREAM writes only liveStream and increments the same event version, under the existing wedding guard/ACTIVE membership transaction, with atomic `EVENT_STREAM_UPDATED` Activity. Disabled streams clear URL/title. Concurrent event edits conflict rather than losing stream changes; existing saved links remain available after moving UI controls.

**Implementation baseline — 2026-10-23:** manual status selected by owner. Persist `timeZone` (validated IANA), `startLocal` and optional `endLocal` alongside canonical UTC `startAt`/`endAt`; reject nonexistent/repeated DST wall times instead of silently shifting them. `venue` contains optional name/address/city/state/postalCode/country; `liveStream` contains enabled/normalized YouTube URL/title. Event `version` starts at 1 and increments on edit/delete; scoped `operationId` makes create replay safe. Explicit additive indexes: `{weddingId, deletedAt, startAt, _id}` chronological and unique `{weddingId, operationId}`. No global unique event name or overlapping-time constraint. Soft-deleted events retain attribution. Cover image is not populated before media work.

All event mutations acquire the existing Wedding `organizerInvitationRevision` write guard in a transaction, shared with organizer removal; then recheck ACTIVE membership and same wedding. Read/increment the event version and write required Activity in that transaction. Primary designation and deletion contend on that same guard. Primary changes compare the caller's expected prior primary ID, preserving the zero-or-one valid same-wedding reference. Reject deletion of the current primary until cleared/reassigned. Create replays return the original live event without duplicate Activity; deleted creates never resurrect. No migration/reset of existing weddings is needed.

Represents each wedding event independently so it can be queried, referenced and soft-deleted without growing the Wedding document.

| **Field**                   | **Type**                              | **Required** | **Purpose / invariant**                                                         |
|-----------------------------|---------------------------------------|--------------|---------------------------------------------------------------------------------|
| \_id                        | ObjectId                              | Yes          | Event identifier.                                                               |
| weddingId                   | ObjectId                              | Yes          | Wedding scope.                                                                  |
| name                        | String                                | Yes          | Event name.                                                                     |
| startAt                     | Date                                  | Yes          | Canonical event start time.                                                     |
| endAt                       | Date \| null                          | No           | Optional end time.                                                              |
| venue                       | Embedded object                       | No           | Venue name and private/public address components as required by API projection. |
| description                 | String                                | No           | Event description.                                                              |
| coverImageKey               | String \| null                        | No           | Optional durable S3 key.                                                        |
| status                      | Enum UPCOMING \| ONGOING \| COMPLETED | Yes          | V1 operational status; service rules decide manual/derived behavior.            |
| liveStream                  | Embedded object                       | No           | enabled, youtubeUrl, title.                                                     |
| createdByUserId             | ObjectId                              | Yes          | Creator.                                                                        |
| createdAt / updatedAt       | Date                                  | Yes          | Timestamps.                                                                     |
| deletedAt / deletedByUserId | Date/ObjectId \| null                 | No           | Soft deletion metadata.                                                         |

| **Primary deletion guard —** If Wedding.primaryEventId points to this event, normal deletion is rejected until that reference is cleared or reassigned. |
|---------------------------------------------------------------------------------------------------------------------------------------------------------|

## 6.6 guest_parties

Represents one invited individual/family unit and owns the small bounded set of event invitations and RSVP responses.

| **Field**                             | **Type**                                         | **Required** | **Purpose / invariant**                                                                     |
|---------------------------------------|--------------------------------------------------|--------------|---------------------------------------------------------------------------------------------|
| \_id                                  | ObjectId                                         | Yes          | Guest-party identifier.                                                                     |
| weddingId                             | ObjectId                                         | Yes          | Wedding scope.                                                                              |
| displayName                           | String                                           | Yes          | Invitation-party label, e.g. Sharma Family.                                                 |
| primaryContactName                    | String                                           | Yes          | Primary contact person.                                                                     |
| emailNormalized                       | String \| null                                   | No           | Required only when email communication is used.                                             |
| phoneNormalized                       | String \| null                                   | No           | Optional phone contact.                                                                     |
| relationship                          | String \| null                                   | No           | Relationship to couple.                                                                     |
| side                                  | Enum BRIDE \| GROOM \| COMMON                    | Yes          | Guest grouping.                                                                             |
| defaultInvitedCount                   | Integer                                          | Yes          | Default party size, \>= 1.                                                                  |
| notes                                 | String \| null                                   | No           | Organizer notes; never exposed by default to guest portal.                                  |
| access.tokenDigest                    | String                                           | Yes          | Unique digest of current raw guest credential.                                              |
| access.issuedAt                       | Date                                             | Yes          | Credential issue time.                                                                      |
| access.revokedAt                      | Date \| null                                     | No           | Revocation marker; regeneration replaces digest and invalidates prior access/session state. |
| invitationState                       | Enum NOT_SENT \| SENT \| VIEWED \| RSVP_RECEIVED | Yes          | Product invitation state; separate from email telemetry.                                    |
| invitationSentAt / invitationViewedAt | Date \| null                                     | No           | Product lifecycle timestamps.                                                               |
| eventInvitations\[\]                  | Embedded array                                   | Yes          | Bounded event assignment and RSVP data; shape below.                                        |
| createdAt / updatedAt                 | Date                                             | Yes          | Timestamps.                                                                                 |
| deletedAt / deletedByUserId           | Date/ObjectId \| null                            | No           | Soft deletion metadata.                                                                     |

| **Embedded event invitation —** Each array element contains eventId, invitedCountOverride?, rsvpStatus PENDING/ATTENDING/NOT_ATTENDING, attendingCount?, respondedAt?, message?. eventId must be unique within one GuestParty. |
|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

| **Guest credential —** Raw guest tokens are never stored. Credential regeneration updates the digest and must invalidate derived guest sessions according to the later auth/session design. |
|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

## 6.7 tasks

**Implemented refinement — 2026-10-26:** title max 160, description max 3000; optional references default null. dueDate is a validated calendar day stored at UTC midnight as a date-only representation, never interpreted as the organizer's local instant; overdue uses the current Asia/Kolkata date. Added completedByUserId, version (starts 1), operationId (create UUID), priorityRank (HIGH=0/MEDIUM=1/LOW=2), and dueSort (dueDate or 9999-12-31T23:59:59.999Z for undated-last sorting). Completion time/actor are set only on transition into COMPLETED, retained on subsequent completed edits, and both cleared on reopening. Soft deletion retains references. Existing removed assignees/deleted events may remain unchanged on edits but cannot be newly selected; reassignment never rewrites previous Activity.

Indexes applied additively: task_operation_unique `{weddingId:1,operationId:1}` unique; task_due `{weddingId:1,deletedAt:1,dueSort:1,_id:1}`; task_assignee `{weddingId:1,deletedAt:1,assignedToUserId:1,status:1}`; task_status `{weddingId:1,deletedAt:1,status:1,dueDate:1}`. No pre-existing task data migration/backfill was required. App startup never creates indexes automatically. Atomic Activity keys: TASK_CREATED/UPDATED/ASSIGNED/COMPLETED/REOPENED/DELETED, entityType TASK. Small metadata retains old/new assignment IDs and status transitions; no task description, credential or unnecessary PII is logged.

Stores wedding-level or event-specific tasks independently for filtering by assignee, event, status and due date.

| **Field**                   | **Type**                              | **Required** | **Purpose / invariant**    |
|-----------------------------|---------------------------------------|--------------|----------------------------|
| \_id                        | ObjectId                              | Yes          | Task identifier.           |
| weddingId                   | ObjectId                              | Yes          | Wedding scope.             |
| eventId                     | ObjectId \| null                      | No           | Optional related event.    |
| title                       | String                                | Yes          | Task title.                |
| description                 | String \| null                        | No           | Task details.              |
| assignedToUserId            | ObjectId \| null                      | No           | Admin or Manager assignee. |
| priority                    | Enum LOW \| MEDIUM \| HIGH            | Yes          | Priority.                  |
| status                      | Enum TODO \| IN_PROGRESS \| COMPLETED | Yes          | Workflow state.            |
| dueDate                     | Date \| null                          | No           | Due date.                  |
| createdByUserId             | ObjectId                              | Yes          | Creator.                   |
| completedAt                 | Date \| null                          | No           | Completion time.           |
| createdAt / updatedAt       | Date                                  | Yes          | Timestamps.                |
| deletedAt / deletedByUserId | Date/ObjectId \| null                 | No           | Soft deletion metadata.    |

| **Removed organizer attribution —** Removing a Manager does not null historical task assignment. The User and Membership history remain referenceable. |
|--------------------------------------------------------------------------------------------------------------------------------------------------------|

## 6.8 vendors

Stores simple vendor records and the authoritative agreed financial commitment.

| **Field**                               | **Type**              | **Required** | **Purpose / invariant**                                                                                 |
|-----------------------------------------|-----------------------|--------------|---------------------------------------------------------------------------------------------------------|
| \_id                                    | ObjectId              | Yes          | Vendor identifier.                                                                                      |
| weddingId                               | ObjectId              | Yes          | Wedding scope.                                                                                          |
| name                                    | String                | Yes          | Vendor/business name.                                                                                   |
| category                                | Enum                  | Yes          | Photographer, Decorator, Caterer, Makeup, DJ/Music, Venue, Invitation Designer, Florist, Priest, Other. |
| customCategoryLabel                     | String \| null        | No           | Used when category=OTHER.                                                                               |
| contactPerson / phone / email / address | String(s)             | No           | Contact information.                                                                                    |
| eventIds\[\]                            | ObjectId array        | Yes          | Events served by vendor; empty is allowed for wedding-wide vendor.                                      |
| agreedAmountMinor                       | Integer               | Yes          | Current agreed commitment in wedding currency minor units; \>= 0.                                       |
| notes                                   | String \| null        | No           | Operational notes.                                                                                      |
| createdByUserId                         | ObjectId              | Yes          | Creator.                                                                                                |
| createdAt / updatedAt                   | Date                  | Yes          | Timestamps.                                                                                             |
| deletedAt / deletedByUserId             | Date/ObjectId \| null | No           | Soft deletion metadata.                                                                                 |

| **No duplicated totals —** totalPaid and remainingAmount are not authoritative fields. They are derived from non-deleted PAID Payment records and agreedAmountMinor. |
|----------------------------------------------------------------------------------------------------------------------------------------------------------------------|

## 6.9 expenses

Represents standalone wedding commitments not already represented by a Vendor.

| **Field**                   | **Type**              | **Required** | **Purpose / invariant**                                                                    |
|-----------------------------|-----------------------|--------------|--------------------------------------------------------------------------------------------|
| \_id                        | ObjectId              | Yes          | Expense identifier.                                                                        |
| weddingId                   | ObjectId              | Yes          | Wedding scope.                                                                             |
| name                        | String                | Yes          | Expense name.                                                                              |
| category                    | Enum                  | Yes          | Clothing, Jewellery, Invitations, Shopping, Miscellaneous, Other; category set may evolve. |
| customCategoryLabel         | String \| null        | No           | Used when category=OTHER.                                                                  |
| totalAmountMinor            | Integer               | Yes          | Total commitment in minor units; \>= 0.                                                    |
| expenseDate                 | Date \| null          | No           | Relevant date.                                                                             |
| notes                       | String \| null        | No           | Notes.                                                                                     |
| createdByUserId             | ObjectId              | Yes          | Creator.                                                                                   |
| createdAt / updatedAt       | Date                  | Yes          | Timestamps.                                                                                |
| deletedAt / deletedByUserId | Date/ObjectId \| null | No           | Soft deletion metadata.                                                                    |

| **No vendor duplication —** Vendor commitments/payments are not re-entered here. Expense is only for standalone financial commitments. |
|----------------------------------------------------------------------------------------------------------------------------------------|

## 6.10 payments

Shared payment/installment records for Vendor or Expense sources.

| **Field**                   | **Type**               | **Required** | **Purpose / invariant**                                          |
|-----------------------------|------------------------|--------------|------------------------------------------------------------------|
| \_id                        | ObjectId               | Yes          | Payment identifier.                                              |
| weddingId                   | ObjectId               | Yes          | Wedding scope, even though source also belongs to wedding.       |
| sourceType                  | Enum VENDOR \| EXPENSE | Yes          | Determines source collection.                                    |
| sourceId                    | ObjectId               | Yes          | Vendor or Expense identifier; must belong to same weddingId.     |
| amountMinor                 | Integer                | Yes          | Amount in wedding currency minor units; \> 0.                    |
| status                      | Enum PENDING \| PAID   | Yes          | PENDING is scheduled/expected; PAID contributes to actual spend. |
| dueDate                     | Date \| null           | No           | Expected due date for pending installment.                       |
| paidAt                      | Date \| null           | Conditional  | Required when status=PAID; null for pending.                     |
| notes                       | String \| null         | No           | Payment note.                                                    |
| recordedByUserId            | ObjectId               | Yes          | Organizer who recorded/changed the entry.                        |
| createdAt / updatedAt       | Date                   | Yes          | Timestamps.                                                      |
| deletedAt / deletedByUserId | Date/ObjectId \| null  | No           | Soft deletion metadata.                                          |

| **Vendor remaining liability —** agreedAmountMinor - SUM(non-deleted PAID payments). Pending payment entries are schedules and do not define the authoritative remaining commitment. |
|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

| **Overpayment rule —** V1 service logic rejects a PAID state that would make the authoritative source remaining commitment negative; organizers must update the vendor agreement/expense commitment first if the commitment legitimately increases. |
|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

## 6.11 photos

Stores media metadata and the state needed to safely reconcile direct S3 uploads and asynchronous Lambda processing.

| **Field**                   | **Type**                                                    | **Required** | **Purpose / invariant**                                             |
|-----------------------------|-------------------------------------------------------------|--------------|---------------------------------------------------------------------|
| \_id                        | ObjectId                                                    | Yes          | Photo/upload identity created before S3 authorization.              |
| weddingId                   | ObjectId                                                    | Yes          | Wedding scope.                                                      |
| eventId                     | ObjectId                                                    | Yes          | Album/event assignment.                                             |
| sourceType                  | Enum OFFICIAL \| GUEST                                      | Yes          | Server-assigned gallery category.                                   |
| uploadedByUserId            | ObjectId \| null                                            | Conditional  | Set for organizer upload.                                           |
| uploadedByGuestPartyId      | ObjectId \| null                                            | Conditional  | Set for guest upload.                                               |
| original.s3Key              | String                                                      | Yes          | Unique durable original-object key.                                 |
| original.fileName           | String                                                      | Yes          | Sanitized display/original filename.                                |
| original.mimeType           | String                                                      | Yes          | Declared/verified original type.                                    |
| original.sizeBytes          | Integer                                                     | Yes          | Verified object size once available.                                |
| original.versionId / eTag   | String \| null                                              | No           | Optional accepted object identity for overwrite/version protection. |
| thumbnail.s3Key             | String \| null                                              | No           | Generated thumbnail key.                                            |
| gallery.s3Key               | String \| null                                              | No           | Generated browser-friendly image key.                               |
| processingStatus            | Enum UPLOADING \| UPLOADED \| PROCESSING \| READY \| FAILED | Yes          | Persistence-level media state.                                      |
| processingAttemptId         | String \| null                                              | No           | Current idempotency/attempt identity.                               |
| processingErrorCode         | String \| null                                              | No           | Safe diagnostic category, not raw sensitive errors.                 |
| uploadExpiresAt             | Date \| null                                                | No           | Reservation/grant reconciliation deadline.                          |
| createdAt / updatedAt       | Date                                                        | Yes          | Timestamps.                                                         |
| deletedAt / deletedByUserId | Date/ObjectId \| null                                       | No           | Soft-delete marker; late worker completion must respect it.         |

| **No folder collection —** Event -\> Official Photos / Guest Uploads is a query over eventId + sourceType, not a separate folder entity. |
|------------------------------------------------------------------------------------------------------------------------------------------|

| **Upload eligibility —** The schema supports any event assignment. Exact guest authorization (invited events and optional Primary Event behavior) remains deferred to API/Low-Level Design and requires no schema change. |
|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

## 6.12 activities

Append-oriented record of significant operations for support, audit and the organizer activity feed.

| **Field**         | **Type**                     | **Required** | **Purpose / invariant**              |
|-------------------|------------------------------|--------------|--------------------------------------|
| \_id              | ObjectId                     | Yes          | Activity identifier.                 |
| weddingId         | ObjectId                     | Yes          | Wedding scope.                       |
| actorType         | Enum USER \| GUEST \| SYSTEM | Yes          | Actor class.                         |
| actorUserId       | ObjectId \| null             | Conditional  | Organizer actor.                     |
| actorGuestPartyId | ObjectId \| null             | Conditional  | Guest actor.                         |
| action            | String/enum                  | Yes          | Stable action key.                   |
| entityType        | String/enum                  | Yes          | Target type.                         |
| entityId          | ObjectId \| null             | No           | Target identifier.                   |
| outcome           | Enum SUCCESS \| FAILURE      | Yes          | Recorded outcome where applicable.   |
| metadata          | Embedded object              | No           | Small redacted contextual data only. |
| correlationId     | String \| null               | No           | Cross-boundary trace identifier.     |
| createdAt         | Date                         | Yes          | Append timestamp.                    |

| **Sensitive data —** Never place passwords, raw guest/invite/reset tokens, presigned URLs, or unnecessary guest PII in Activity.metadata. |
|-------------------------------------------------------------------------------------------------------------------------------------------|

| **Immutability —** Activity records are append-oriented and are not ordinary soft-deleted operational data. |
|-------------------------------------------------------------------------------------------------------------|

## 6.13 email_logs

Tracks important application-level email sends independently of provider dashboards.

| **Field**                | **Type**                                                               | **Required** | **Purpose / invariant**                                                                          |
|--------------------------|------------------------------------------------------------------------|--------------|--------------------------------------------------------------------------------------------------|
| \_id                     | ObjectId                                                               | Yes          | Email log identifier.                                                                            |
| weddingId                | ObjectId \| null                                                       | No           | Wedding scope; password reset may be user-scoped before wedding resolution.                      |
| type                     | Enum                                                                   | Yes          | ORGANIZER_INVITE, GUEST_INVITATION, RSVP_REMINDER, EVENT_REMINDER, ANNOUNCEMENT, PASSWORD_RESET. |
| recipientEmailNormalized | String                                                                 | Yes          | Recipient.                                                                                       |
| guestPartyId / userId    | ObjectId \| null                                                       | No           | Related application principal.                                                                   |
| idempotencyKey           | String \| null                                                         | No           | Stable application send identity when used.                                                      |
| providerMessageId        | String \| null                                                         | No           | Resend/provider identifier.                                                                      |
| providerStatus           | Enum REQUESTED \| ACCEPTED \| FAILED \| DELIVERED \| BOUNCED \| OPENED | Yes          | Transport/engagement state only.                                                                 |
| sentByUserId             | ObjectId \| null                                                       | No           | Organizer initiating wedding communication.                                                      |
| errorCode                | String \| null                                                         | No           | Safe normalized failure category.                                                                |
| createdAt / updatedAt    | Date                                                                   | Yes          | Timestamps.                                                                                      |

| **Viewed separation —** Provider OPENED never sets GuestParty.invitationState=VIEWED. VIEWED is driven by actual Make My Marriage invitation-page access. |
|-----------------------------------------------------------------------------------------------------------------------------------------------------------|

## 6.14 password_reset_tokens

Short-lived one-use password reset credentials.

| **Field**   | **Type**     | **Required** | **Purpose / invariant**                |
|-------------|--------------|--------------|----------------------------------------|
| \_id        | ObjectId     | Yes          | Credential identifier.                 |
| userId      | ObjectId     | Yes          | Target organizer.                      |
| tokenDigest | String       | Yes          | Unique digest/hash of raw reset token. |
| expiresAt   | Date         | Yes          | TTL expiry target.                     |
| usedAt      | Date \| null | No           | One-use marker.                        |
| revokedAt   | Date \| null | No           | Optional invalidation marker.          |
| createdAt   | Date         | Yes          | Creation time.                         |

| **TTL —** Use a TTL index on expiresAt for cleanup. Authorization still checks usedAt/revokedAt/expiry; TTL deletion is cleanup, not the security boundary. |
|-------------------------------------------------------------------------------------------------------------------------------------------------------------|

# 7 Embedding vs referencing rationale

| **Structure**                        | **Decision**                    | **Reason**                                                                                           |
|--------------------------------------|---------------------------------|------------------------------------------------------------------------------------------------------|
| GuestParty.eventInvitations\[\]      | Embed                           | Small, bounded by event count, always owned by one party, commonly loaded together for portal/RSVP.  |
| Wedding.weddingCard                  | Embed                           | Exactly one current overall card and small metadata.                                                 |
| Event.liveStream / venue             | Embed                           | Small value objects with no independent lifecycle.                                                   |
| Payments                             | Reference / separate collection | Independent lifecycle, filtering by due/paid status, auditability, shared use by Vendor and Expense. |
| Photos                               | Separate collection             | Thousands per wedding, independent paging and processing state.                                      |
| Tasks                                | Separate collection             | Independent filtering by status, due date, assignee and event.                                       |
| Activities                           | Separate collection             | Append-only, grows independently and is queried chronologically.                                     |
| Membership                           | Separate collection             | Role/history belongs to User-Wedding relationship and enables future multi-wedding.                  |
| OrganizerInvite / PasswordResetToken | Separate collection             | Security credentials have lifecycle, expiry and uniqueness independent from User/Wedding documents.  |

# 8 Index and database-constraint strategy

Indexes are selected for approved access patterns and invariants, not added indiscriminately. Soft-deleted rows remain in storage, so uniqueness and query filters must explicitly define whether deleted/removed records participate.

| **Collection**        | **Index**                                                       | **Type**                                     | **Purpose**                                                |
|-----------------------|-----------------------------------------------------------------|----------------------------------------------|------------------------------------------------------------|
| users                 | { emailNormalized: 1 }                                          | Unique                                       | Login identity.                                            |
| weddings              | { slug: 1 }                                                     | Unique                                       | Guest-facing wedding slug.                                 |
| wedding_memberships   | { weddingId:1, userId:1 }                                       | Unique                                       | One membership history row per user/wedding.               |
| wedding_memberships   | { userId:1 } WHERE status=ACTIVE                                | Partial unique                               | One active wedding per organizer in V1.                    |
| wedding_memberships   | { weddingId:1, adminSlot:1 } WHERE role=ADMIN AND status=ACTIVE | Partial unique                               | At most one BRIDE and one GROOM Admin slot.                |
| organizer_invites     | { tokenDigest:1 }                                               | Unique                                       | Credential lookup.                                         |
| organizer_invites     | { weddingId:1, emailNormalized:1, status:1 }                    | Non-unique / optional partial unique PENDING | Pending invite management.                                 |
| events                | { weddingId:1, startAt:1 }                                      | Non-unique                                   | Upcoming/event ordering.                                   |
| guest_parties         | { access.tokenDigest:1 }                                        | Unique                                       | Guest credential bootstrap lookup.                         |
| guest_parties         | { weddingId:1, eventInvitations.eventId:1 }                     | Multikey                                     | Event guest list / assignment query.                       |
| guest_parties         | { weddingId:1, primaryContactName:1 }                           | Non-unique                                   | Guest search; normalized search field may be added in LLD. |
| tasks                 | { weddingId:1, status:1, dueDate:1 }                            | Non-unique                                   | Task queues.                                               |
| tasks                 | { weddingId:1, assignedToUserId:1, status:1 }                   | Non-unique                                   | My Tasks / assignee view.                                  |
| vendors               | { weddingId:1, category:1 }                                     | Non-unique                                   | Vendor filter.                                             |
| payments              | { weddingId:1, sourceType:1, sourceId:1, status:1 }             | Non-unique                                   | Source financial history and paid aggregates.              |
| payments              | { weddingId:1, status:1, dueDate:1 }                            | Non-unique                                   | Upcoming payments.                                         |
| expenses              | { weddingId:1, category:1 }                                     | Non-unique                                   | Expense filtering/reporting.                               |
| photos                | { original.s3Key:1 }                                            | Unique                                       | Original-object identity.                                  |
| photos                | { weddingId:1, eventId:1, sourceType:1, createdAt:-1 }          | Non-unique                                   | Gallery cursor pages.                                      |
| photos                | { processingStatus:1, updatedAt:1 }                             | Non-unique                                   | Stale-processing reconciliation.                           |
| activities            | { weddingId:1, createdAt:-1 }                                   | Non-unique                                   | Recent activity.                                           |
| activities            | { weddingId:1, entityType:1, entityId:1, createdAt:-1 }         | Non-unique                                   | Entity audit history.                                      |
| email_logs            | { providerMessageId:1 }                                         | Unique partial                               | Webhook/provider reconciliation.                           |
| password_reset_tokens | { tokenDigest:1 }                                               | Unique                                       | Reset validation.                                          |
| password_reset_tokens | { expiresAt:1 }                                                 | TTL                                          | Expired token cleanup.                                     |

| **Index caution —** Exact index names, collation, normalization fields and partial-filter expressions must be verified against MongoDB/Mongoose behavior during implementation. The logical constraints above are the approved database intent. |
|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

# 9 Query patterns and expected access paths

| **Use case**                | **Primary access path**                                                                                                                                       |
|-----------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Organizer request bootstrap | User/session -\> active WeddingMembership -\> weddingId. Every subsequent object lookup includes weddingId.                                                   |
| Dashboard                   | Parallel bounded counts/aggregations for upcoming events, guest RSVP summary, task status, vendors, finance summaries, upcoming payments and recent Activity. |
| Event guest list            | guest_parties by weddingId + eventInvitations.eventId, with \$elemMatch for event-specific RSVP/status filtering.                                             |
| Guest invitation bootstrap  | Hash raw credential -\> guest_parties.access.tokenDigest -\> weddingId/party -\> establish guest session; no search by raw token.                             |
| Guest portal                | GuestParty eventInvitations + Wedding.primaryEventId + permitted Event projections. Gallery visibility is independent and wedding-wide for valid guests.      |
| RSVP update                 | Atomic update of one GuestParty eventInvitations element; no separate RSVP collection or multi-document transaction.                                          |
| My Tasks                    | tasks by weddingId + assignedToUserId + status, ordered by dueDate.                                                                                           |
| Vendor detail               | Vendor by weddingId/\_id plus Payments by sourceType=VENDOR/sourceId.                                                                                         |
| Financial dashboard         | Aggregate non-deleted PAID Payments plus Vendor.agreedAmountMinor and Expense.totalAmountMinor; pending due entries provide upcoming schedule.                |
| Gallery                     | photos by weddingId + eventId + sourceType, READY and not deleted, cursor-ordered by createdAt/\_id; never return all images at once.                         |
| Media reconciliation        | photos by processingStatus and age to find stale UPLOADING/PROCESSING/FAILED records.                                                                         |
| Activity feed               | activities by weddingId ordered newest-first with bounded pagination.                                                                                         |

# 10 Financial consistency model

![Diagram](assets/database/media/image2.png)

*Figure 2. Authoritative financial records. Pending installments schedule payments; commitments come from Vendor/Expense totals.*

## 10.1 Authoritative formulas

- Vendor paid = sum(amountMinor) of non-deleted Payment records where sourceType=VENDOR, sourceId=vendorId and status=PAID.

- Vendor remaining = Vendor.agreedAmountMinor - vendor paid.

- Expense paid = sum(PAID Payment.amountMinor) for the Expense.

- Expense remaining = Expense.totalAmountMinor - expense paid.

- Wedding total spent = sum of all non-deleted PAID Payments in the wedding.

- Wedding total payable = sum of authoritative Vendor/Expense commitments minus corresponding paid totals.

- Upcoming payments = non-deleted PENDING Payment records with a dueDate; their sum is a schedule, not necessarily the complete outstanding liability.

- Total commitment = total spent + total payable. No fixed wedding budget is persisted.

## 10.2 Currency representation

All amounts use integer minor units. For INR, ₹1,250.50 is stored as 125050 paise. The Wedding holds the currencyCode and V1 expects one currency per wedding. Mongoose validators require integer, non-negative commitment amounts and positive payment amounts.

## 10.3 Corrections and deletions

Payments may be corrected by an authorized organizer, but every significant finance edit must create an Activity record containing safe before/after context or a normalized change description. Hard deletion is not used for financial records in ordinary flows. Soft-deleted payments are excluded from all financial aggregates. If a paid amount would exceed the authoritative commitment, the write is rejected until the commitment is deliberately updated.

# 11 Guest credentials and temporary credentials

## 11.1 Guest credential

1.  Generate a high-entropy raw guest credential outside MongoDB.

2.  Persist only its digest in GuestParty.access.tokenDigest.

3.  Use the digest for bootstrap lookup; after successful validation, later requests use the guest session mechanism defined in the auth/API design.

4.  Credential regeneration replaces the digest and records issuedAt/revokedAt semantics. Derived guest sessions must be invalidated by the eventual session design.

5.  Guest credentials do not expire automatically in V1 unless later product/session policy introduces expiry.

## 11.2 Organizer invitation

OrganizerInvite persists a single-use digest plus explicit expiry, role and intended email. Acceptance must be idempotent and transactional with membership activation. Expired/accepted/revoked invite records remain available for audit; the digest may be cleared after terminal state if the implementation prefers minimizing credential material.

## 11.3 Password reset

PasswordResetToken is short-lived, purpose-specific and cleaned by TTL. Security checks use expiry/used/revoked state rather than depending on TTL deletion timing.

# 12 Media metadata, state and idempotency

![Diagram](assets/database/media/image3.png)

*Figure 3. Photo persistence lifecycle. deletedAt is orthogonal to processing state and always wins for visibility.*

## 12.1 Reservation through readiness

6.  Create Photo with processingStatus=UPLOADING and a server-generated original.s3Key before returning S3 upload authorization.

7.  After verifying the uploaded object, move to UPLOADED. S3/Lambda may race with browser completion, so transitions must accept expected prior states rather than assume one callback order.

8.  Lambda processing uses processingAttemptId and accepted object identity/version metadata to make duplicate or out-of-order S3 notifications idempotent.

9.  Only when both derivative keys are accepted does status become READY.

10. If processing fails, status becomes FAILED while the original remains private for retry/removal.

11. If deletedAt is set at any point, gallery queries exclude the record and a later worker completion may update diagnostics but must never restore visibility.

## 12.2 S3 identity rules

- Persist object keys, not presigned URLs.

- original.s3Key is unique and generated by the server; clients do not choose trusted storage paths.

- Optional versionId/eTag fields allow the eventual upload protocol to bind processing to the accepted object version without changing the schema.

- Derivative keys are deterministic or safely tied to the Photo/attempt identity so duplicate processing does not create duplicate gallery records.

# 13 Soft deletion, retention and audit

Soft deletion is used where historical attribution, finance integrity or asynchronous cleanup matters. Normal reads include deletedAt=null. Physical purge is a separate lifecycle step and is not part of ordinary delete semantics.

| **Entity**                 | **Deletion policy**                                                                                                            |
|----------------------------|--------------------------------------------------------------------------------------------------------------------------------|
| WeddingMembership          | Manager removal uses status=REMOVED rather than deleting history. Admin memberships are immutable.                             |
| Event                      | Soft delete. If primary, deletion is blocked until primaryEventId is changed/cleared.                                          |
| GuestParty                 | Soft delete preserves invitation/RSVP history and activity references.                                                         |
| Task                       | Soft delete preserves assignment history.                                                                                      |
| Vendor / Expense / Payment | Soft delete required so historical finance changes remain auditable and aggregates can exclude deleted rows deterministically. |
| Photo                      | deletedAt hides immediately; physical S3 cleanup is asynchronous/retriable.                                                    |
| Activity                   | Append-oriented; not ordinary soft-delete data.                                                                                |
| PasswordResetToken         | TTL cleanup is appropriate because it is temporary security material.                                                          |

| **Retention deferred —** Exact purge windows for guest PII, audit history, originals, deleted photos and email logs remain operational/privacy decisions. Database fields support later policy without requiring immediate physical deletion. |
|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

# 14 Concurrency and transaction boundaries

MongoDB single-document writes are atomic and should be the default. Transactions are reserved for multi-document invariants whose partial completion would violate product rules.

| **Operation**                                                               | **Decision**                                                                                                                                | **Reason**                                                                                                                            |
|-----------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| Create wedding + initial Admin membership                                   | Required transaction                                                                                                                        | Prevents orphaned wedding or unowned workspace.                                                                                       |
| Accept organizer invite + activate/create membership + mark invite accepted | Required transaction                                                                                                                        | Role/membership and one-time invitation state must commit together; unique indexes resolve races.                                     |
| Guest RSVP update                                                           | No transaction                                                                                                                              | One GuestParty document element is updated atomically.                                                                                |
| Set/replace primaryEventId                                                  | No transaction for simple set                                                                                                               | One Wedding document. Target event existence/scope is checked first. Deleting current primary is rejected until reference is changed. |
| Create/update Vendor, Expense or Payment                                    | Usually no transaction                                                                                                                      | Each authoritative change is a single document; dashboard totals are derived.                                                         |
| Finance change + Activity                                                   | Transaction for high-risk finance corrections where audit must be guaranteed; otherwise operation fails/retries if audit cannot be recorded | Keeps sensitive corrections accountable without wrapping every read in transactions.                                                  |
| Photo reservation / S3 upload / Lambda result                               | No cross-service transaction possible                                                                                                       | Use explicit states, idempotency and reconciliation.                                                                                  |
| Email intent / Resend send                                                  | No cross-service transaction possible                                                                                                       | Persist intent/outcome and reconcile uncertain provider responses.                                                                    |

## 14.1 Optimistic/concurrent edits

For state that users may edit concurrently (RSVP responses, tasks, vendor agreements, payment state), the service should use atomic match-and-update conditions and, where needed, Mongoose versioning/optimistic concurrency. Blind read-modify-save sequences are avoided for counters or membership invariants. Exact conflict responses belong to API Design.

# 15 Mongoose responsibilities and validation

- Mongoose schemas enforce field type, requiredness, enums, integer/non-negative monetary constraints, timestamps and basic embedded-shape validation.

- Mongoose indexes express approved uniqueness and query indexes, but startup index creation behavior must be managed deliberately in production.

- Business services enforce cross-document rules: same-wedding references, Manager membership restrictions, Admin immutability, primary-event referential checks, guest RSVP entitlement, finance overpayment protection and upload authorization.

- Model hooks must not become the primary home of business logic. Hooks may handle narrowly scoped persistence concerns only when behavior remains explicit and testable.

- Repository functions always accept/derive weddingId for wedding-owned entities. Generic findById without scope is not exposed to business services for tenant-owned data.

- Use projections/lean reads where appropriate for high-volume listing such as gallery metadata, but do not bypass authorization or validation on writes.

# 16 Data lifecycle, cleanup and reconciliation

| **Data**                       | **Lifecycle rule**                                                                                                                           |
|--------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------|
| PasswordResetToken             | TTL removes expired rows; used/revoked checks remain explicit before expiry.                                                                 |
| OrganizerInvite                | Mark terminal status; retain metadata for audit. Optional later purge policy.                                                                |
| Photo UPLOADING                | If uploadExpiresAt passes without accepted object, reconciliation marks FAILED/ABANDONED-equivalent state or soft-deletes after checking S3. |
| Photo PROCESSING               | Stale-processing reconciliation checks S3 derivative/original state and safely retries or marks failed.                                      |
| Deleted Photo                  | Hide immediately; physical S3 objects are purged asynchronously and retries do not restore visibility.                                       |
| EmailLog                       | Retain enough history to answer whether an invite/reminder was attempted and provider outcome; exact retention deferred.                     |
| GuestParty / financial records | No automatic TTL; retention/purge is explicit privacy/operational policy.                                                                    |

# 17 Evolution and future multi-wedding support

The model deliberately separates User from WeddingMembership, so future multi-wedding support is primarily a policy/index/UI evolution rather than an entity redesign.

12. Remove or replace the V1 partial unique index that allows only one ACTIVE membership per user.

13. Keep the existing unique (weddingId,userId) membership constraint.

14. Add organizer wedding-selection context to authentication/session flows.

15. Continue requiring weddingId on all wedding-owned documents and queries.

16. No migration is required for GuestParty, Event, Vendor, Payment, Expense, Photo or Activity ownership because those records already carry weddingId.

## 17.1 Schema evolution strategy

- Prefer additive fields with defaults/backfills over destructive renames.

- Deploy application code that can tolerate old/new shapes before running large backfills.

- Use explicit migration scripts for index changes, derived normalization fields or structural migrations; never depend on arbitrary Mongoose hooks to mutate all historical records.

- Test migrations against a staging copy and preserve rollback/backup procedures before production changes.

# 18 Persistence failure and reconciliation considerations

| **Failure**                                                | **Persistence response**                                                                                                                               |
|------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| Duplicate organizer invite acceptance                      | Unique indexes + transaction make second acceptance return existing membership/result rather than a second role assignment.                            |
| Cross-wedding ObjectId guessing                            | Repository query includes trusted weddingId; not-found/forbidden handling must not leak another wedding.                                               |
| S3 object exists but Photo is stale                        | Reconciliation uses durable s3Key/object identity to advance or clean the reserved Photo record.                                                       |
| Photo READY callback duplicated                            | Idempotent match on Photo/attempt/object identity; no duplicate Photo creation.                                                                        |
| Photo deleted during processing                            | deletedAt wins; callback never clears deletion or republishes.                                                                                         |
| Resend accepted but application response timed out         | EmailLog/providerMessageId/idempotency identity allows reconciliation before resend.                                                                   |
| Finance write succeeds but dashboard request fails         | Authoritative Payment/Vendor/Expense records remain correct; dashboard recomputes on next request.                                                     |
| Activity write fails during critical finance/member change | For operations designated transactionally audited, roll back. For non-critical activity, retry/reconcile without treating Activity as source of truth. |
| Atlas transaction transient error                          | Retry transaction according to driver guidance with bounded retries; unique constraints remain final invariant guard.                                  |

# 19 Validation checklist and sample invariants

- Creating a second ACTIVE wedding membership for one user is rejected in V1, including concurrent requests.

- A wedding cannot have more than one active BRIDE Admin or more than one active GROOM Admin.

- Admin membership cannot be removed/demoted by product operations.

- OrganizerInvite acceptance with mismatched email, expired/revoked token, occupied Admin slot or existing active wedding fails safely.

- Wedding.primaryEventId cannot point to another wedding or a deleted event.

- A GuestParty cannot contain duplicate eventInvitations for the same event.

- Guest RSVP changes are accepted only for an invitation entry belonging to that GuestParty; other events are not writable through guest RSVP.

- Guest credential regeneration makes the old digest unusable and preserves party identity/history.

- Monetary fields reject floats/non-integer minor units and negative commitment values.

- PAID payment totals cannot make Vendor/Expense remaining commitment negative in V1.

- Soft-deleted payments are excluded from spent/payable aggregates.

- Photo sourceType=GUEST requires uploadedByGuestPartyId; OFFICIAL requires organizer uploader identity.

- Photo READY requires accepted derivative metadata; gallery queries require READY and deletedAt=null.

- A duplicate/stale media completion cannot create another Photo or clear deletedAt.

- Every wedding-owned repository read/write includes weddingId.

- Provider email OPENED does not modify GuestParty invitationState to VIEWED.

# 20 Deferred items and next design document

The database model is complete enough to proceed to API Design, but the following decisions remain intentionally outside this document or require the API/Low-Level layer to finalize behavior.

| **Deferred item**                                      | **Boundary**                                                                                                                                                                                              |
|--------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Guest photo upload event eligibility                   | Schema supports all event assignments. Final rule should decide whether guests may upload only to invited events and whether the uninvited Primary Event is also upload-eligible.                         |
| Organizer and guest session persistence                | Auth library, session-store technology, cookie lifetime, rotation and revocation mechanics.                                                                                                               |
| Exact guest token / organizer invite / reset lifetimes | Credential shapes support expiry/revocation where required; product/security durations remain LLD choices.                                                                                                |
| Invitation preview protection                          | How automated email link previews interact with Viewed state.                                                                                                                                             |
| S3 upload primitive                                    | Presigned PUT vs POST, object-version/write-once enforcement and exact byte interpretation of the 25 MB limit.                                                                                            |
| Derivative dimensions / quality / codec package        | Low-Level media implementation.                                                                                                                                                                           |
| Original-image download rights                         | Not inferred by this schema; original retention does not grant guest download permission.                                                                                                                 |
| Retention / purge periods                              | Guest PII, originals, deleted files, Activity, EmailLog and finance history.                                                                                                                              |
| Detailed API conflict semantics                        | HTTP status codes, idempotency keys, pagination cursor format and validation error shape.                                                                                                                 |
| Published guest-experience state                       | Architecture defines the primary-event publishing rule, but an explicit publication-state field/workflow has not been approved; do not invent one at database level until product/API design requires it. |

| **Next document —** Prepare API Design from this approved persistence model. API Design should define organizer and guest request contracts, authorization flows, idempotency, pagination, validation/error semantics and media/email interaction contracts without changing database invariants silently. |
|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

# Appendix A — Collection relationship summary

| **Entity**      | **Relationship summary**                                                                                     |
|-----------------|--------------------------------------------------------------------------------------------------------------|
| User            | 1 -\> 1 active WeddingMembership in V1; 1 -\> N history/future                                               |
| Wedding         | 1 -\> N Memberships, Events, GuestParties, Tasks, Vendors, Expenses, Payments, Photos, Activities, EmailLogs |
| GuestParty      | Embeds N eventInvitations/RSVP entries; owns one current guest access digest                                 |
| Vendor          | N -\> N Events by eventIds; 1 -\> N Payments through polymorphic source                                      |
| Expense         | 1 -\> N Payments through polymorphic source                                                                  |
| Event           | 1 -\> N Photos; optional relation from Tasks; N \<-\> N Vendors                                              |
| Photo           | N -\> 1 Event; metadata -\> S3 original/thumbnail/gallery objects                                            |
| OrganizerInvite | N -\> 1 Wedding; accepted by at most one User                                                                |
| Activity        | N -\> 1 Wedding; optionally references actor and target entities                                             |

## Phase 2A persistence refinement — 2026-10-19

Organizer invitation lifetime is now seven days. Additive fields on organizer_invites: issuedAt, operationId, optional supersedesId, nullable replacementId. Reissue revokes the predecessor and inserts a new digest-only invitation plus send intent and Activity in one service-owned transaction. Predecessors remain for history; one successor per predecessor is enforced. No recipient User or Membership is created. Token digests remain unique and are excluded from normal projections. Expired PENDING rows are treated as expired from expiresAt on every validity read; mutation transactions materialize EXPIRED when releasing pending uniqueness. No TTL deletion is configured for invites.

Add partial unique pending (weddingId,emailNormalized) and pending Admin (weddingId,adminSlot) indexes; unique (weddingId,operationId), partial unique supersedesId, and (weddingId,_id descending) pagination. Existing memberships remain authoritative for actual slot occupancy. Wedding.organizerInvitationRevision is an optional monotonically incremented transaction serialization field with no default/backfill. Creation/reissue/revocation acquire it before rechecking ACTIVE Admin membership and slot constraints. Future invitation acceptance must acquire the same lock before checking/activating the partner slot; membership unique constraints remain required.

The existing email_logs collection gains an inviteId relation, REQUESTED/ACCEPTED/FAILED/UNKNOWN statuses for this workflow, stable idempotencyKey, safe normalized errorCode, and optional providerMessageId. UNKNOWN is an approved extension for ambiguous send outcomes. REQUESTED without a final outcome is never evidence of delivery and requires manual reconciliation after a crash. One organizer-invite log per invite and a partial unique provider message ID are indexed. Invitation validity is separate from transport status. No raw token, message body or credential-bearing URL is persisted in either collection or Activity. Activities use ORGANIZER_INVITED, ORGANIZER_INVITE_REVOKED and ORGANIZER_INVITE_REISSUED with identifiers/actor/time only.

Indexes are defined in invitationIndexPlan and applied only by the additive db:invitation-indexes command. Application startup does not create indexes. All eight additive invitation/email indexes were applied and verified in both authorized development/test databases after the user updated Atlas IP access. All 32 persistence integration tests passed. No data repair or existing-data deletion was performed.

## Organizer collaboration persistence — approved 2026-10-20

Added organizer_invite_handoffs: tokenDigest (unique, hidden), inviteId, inviteDigest (hidden), createdAt, expiresAt (TTL expireAfterSeconds=0). Raw credentials are never stored. Each handoff lasts 30 minutes and every read checks expiry regardless of TTL cleanup delay. Ten additive invitation/email/handoff indexes are managed by the existing index script; existing data/indexes are preserved.

Acceptance transaction locks Wedding.organizerInvitationRevision, rechecks invitation/email/expiry/slot and one-ACTIVE-wedding eligibility, inserts membership or reactivates an eligible same-wedding REMOVED MANAGER row, sets invitation ACCEPTED/acceptedByUserId/acceptedAt, and writes ORGANIZER_INVITE_ACCEPTED Activity. Replays by the accepted user with matching ACTIVE role/slot are idempotent. Any required write failure rolls everything back. Existing unique wedding/user, ACTIVE user and ACTIVE Admin-slot indexes remain unchanged. Creator-only celebration fields are never populated by acceptance.

Removal uses the same wedding lock and current Admin authorization; only a scoped MANAGER row can become REMOVED with removedAt/removedByUserId plus MANAGER_REMOVED Activity (entityType WEDDING_MEMBERSHIP). Repeated removal is idempotent. Reactivation clears current removal fields, preserves original joinedAt and membership ID, and retains previous removal attribution in immutable Activity. Users and historical financial/task attribution are never deleted or rewritten.


## Approved Guests + Invitations + RSVP implementation — 2026-10-27

The owner approved the integrated implementation and resolved the previously deferred guest session, digest-only re-delivery and card limits on 2026-10-27. The current implementation decisions and contracts are recorded in [GUESTS-IMPLEMENTATION.md](GUESTS-IMPLEMENTATION.md); external setup and verification boundaries are in [GUESTS-SETUP.md](GUESTS-SETUP.md). These decisions supersede earlier implementation gates for these specific topics only. Other deferred gallery/upload/retention/product decisions remain deferred.

GuestParty represents an individual/family; event invitations and RSVP remain embedded. Guest links have no automatic expiry; distinct database-backed guest sessions expire after seven days and revalidate credential generation. Explicit reissue invalidates old links/sessions while preserving responses. Newly created parties have no usable credential until explicit issuance; digest/issuedAt are required once issued. The optional current overall JPG/PNG/PDF card is limited to 10 MiB, privately stored in S3 with immutable version-bound downloads. Counts distinguish parties, list headcount and attendance per event. ACTIVE Admins/Managers manage guest operations; guest credentials never grant organizer access. Resend durable intent/acceptance/failure/unknown outcome and signed delivery telemetry are separate from product Sent/Viewed/RSVP Received. No automatic email retry, account creation, editor, scheduled reminder or gallery upload is introduced.
