System design and high level implementation boundaries

### Dashboard overview read boundary — 2026-10-26

The private Node GET /api/v1/dashboard resolves the session and current ACTIVE membership, reads Events and Tasks through their authorized server modules in parallel, then revalidates the same wedding membership before returning. All resource queries use server-derived wedding scope. Reads are eventually consistent, not a multi-module transactional snapshot. Independent module failures return null while successful module data remains useful; no fabricated counts or automatic writes. Client scope checks and stale-response suppression supplement server authorization.

The authenticated /dashboard/design-preview route returns notFound in production before context reads. Its local fixtures perform no overview/provider reads or wedding mutations. Existing session checks, private cache policy and creator/replay lifecycle remain in force.

Version 1.1 \| 1 October 2026 \| Architecture review

## Architecture overview

**Finalized —** Make My Marriage V1 is a wedding coordination application for the bride and groom, their Managers, and invited families. One Next.js application provides the organizer workspace, invitation experience, guest portal, and server-side business logic. Managed services provide persistence, file storage, image processing, email delivery, and live video.

**Finalized —** The architecture is a modular monolith built with TypeScript and the Next.js App Router, hosted on Vercel. MongoDB Atlas and Mongoose handle application data. Browsers upload directly to AWS S3 using presigned authorization; AWS Lambda produces browser-friendly image derivatives while retaining originals. Resend delivers email, and YouTube hosts live streams.

## Document boundary

This System and High-Level Architecture document defines system responsibilities, access rules, major flows, reliability, security, deployment, and capacity planning. It does not define MongoDB collections, schemas, fields, indexes, embedding or reference decisions, or transaction design. Database Architecture & Data Model is the next document. Detailed endpoints and request and response contracts follow in API Design, then implementation mechanisms in Low-Level Design.

## Decision Status Legend

**Finalized —** explicitly agreed product or system architecture decision. **Proposed Baseline —** recommended engineering approach subject to detailed design; not an additional approved product requirement. **Deferred —** decision deliberately postponed to Database Design, API Design, or Low-Level Design. Labels apply to the paragraph or table they introduce; mixed passages label each part separately. All three statuses occur throughout this document, including media architecture in sections 5 and 6.

## Reading guide

| **Section** | **Subject**                                            |
|-------------|--------------------------------------------------------|
| 1–2         | Scope and system architecture                          |
| 3–4         | Identity, permissions, invitation and visibility       |
| 5–6         | File upload, image processing and gallery              |
| 7–8         | Business flows, email and data boundaries              |
| 9–10        | Security, resilience and observability                 |
| 11–12       | Deployment, scaling, validation and deferred decisions |

# 1 Scope and architectural decisions

**Finalized —** V1 coordinates a wedding through events, guest parties and RSVP, tasks, vendors, payment records, standalone expenses, invitations, announcements, photos, and live stream links. Organizers have one wedding each in V1; all operations remain scoped to their wedding so future multi-wedding support remains possible.

| **Area**         | **Finalized choice**                                                                                  |
|------------------|-------------------------------------------------------------------------------------------------------|
| Application      | Modular monolith; Next.js only; TypeScript; App Router; Vercel                                        |
| Persistence      | MongoDB Atlas with Mongoose; application data and media metadata only                                 |
| Media            | AWS S3 originals and derivatives; direct browser uploads; Lambda processing                           |
| Communication    | Resend email; organizer initiated reminders; YouTube Live per event                                   |
| Organizer access | Email and password; password reset; no email verification in V1                                       |
| Guest access     | Cryptographically random family/party credential; HttpOnly guest-session bootstrap; no guest accounts |
| Capacity         | Design for approximately 5,000 or more photos per wedding                                             |
| Upload limits    | 25 MB per image; up to 25 images per batch; additional batches allowed                                |

## Design principles

**Proposed Baseline —** Keep authorization and business rules in server-side modules shared by all entry points. Treat browser input as untrusted, keep media bytes out of application request bodies, and use bounded reads for growing data. Prefer explicit state and safe retries over hidden background work. Use managed infrastructure only where it serves a defined responsibility.

## Non goals

**Finalized —** V1 excludes microservices, a separate API server, Redis, Kafka, Kubernetes, Elasticsearch, and WebSockets. It also excludes a payment gateway, AI features, WhatsApp or SMS delivery, guest accounts, granular organizer permissions, private albums, automated reminders, prepublication photo moderation, a card designer, and generated invitation PDFs.

## Capacity assumptions

**Finalized —** Approximately 5,000+ photos per wedding is a design target, not a product quota or hard maximum. **Deferred —** Concurrent weddings, peak guest traffic, storage retention, availability and recovery objectives require selection in Low-Level Design and operational planning. **Proposed Baseline —** Establish an operating envelope with capacity tests before launch. No free-tier or zero-cost assumption is part of this design.

# 2 System architecture

![system context](assets/architecture/media/image1.png)

Figure 1. Finalized application and managed service boundaries. Private S3 access shown is a Proposed Baseline. Browsers access wedding content through organizer or link-based guest access; media bytes go directly to S3 after authorization. Guest external content loads only after the token-free bootstrap in Figure 2.

## Application structure

**Proposed Baseline —** App Router pages and layouts present the organizer workspace, invitation experience, and Guest Wedding Portal. Server Components perform authorized reads. Route Handlers and, where appropriate, Server Actions validate mutations and call shared business services. Services own rules; repository adapters isolate Mongoose access; integration adapters isolate S3, Resend, and processing callbacks. These are code boundaries inside the finalized Next.js application, not independent network services.

**Proposed Baseline —** Use the Node.js runtime for code that accesses Mongoose. Reuse a connection within each warm runtime and bound connection pools across instances. Do not assume a global singleton exists across Vercel instances. Mongoose documents its Next.js runtime and connection guidance in reference 1.

## Module responsibilities

**Proposed Baseline —** Identity owns sessions and organizer invitations. Wedding and Events own configuration and visibility. Guests owns party access and RSVP. Planning owns tasks. Finance owns vendors, payment records, and standalone expenses. Invitations and Communications own the card and email actions. Media owns upload grants, processing state, and gallery access. Activity records significant changes across modules.

**Finalized —** Lambda is supporting media infrastructure, not a separate business backend. It cannot administer weddings or grant guest privileges. **Proposed Baseline —** Report completion through an authenticated internal Next.js handler to keep business persistence rules in the monolith. **Deferred —** The reporting contract and authentication mechanism belong in API Design and Low-Level Design.

## Application wide caching rule

**Finalized —** Never serve organizer-specific or guest-personalized responses through shared/public caches. This applies to Next.js Server Components, Route Handlers, server-side data reuse, and Vercel response caching; framework defaults are not an authorization boundary.

Organizer/private data and guest-specific invitation, RSVP and portal data: no shared caching. Public/static application assets: may be aggressively cached. Image derivatives: caching depends on the final authorized delivery design; gallery visibility alone does not permit public media caching.

**Deferred —** Exact cache directives, invalidation and authorized derivative delivery belong in API and Low-Level Design. **Proposed Baseline —** Test cached responses with different organizers and guest parties, including after access revocation.

# 3 Organizer identity and permissions

**Finalized —** The bride and groom are immutable Admins. Admins cannot remove or demote each other, and Managers cannot replace them. Managers have the same operational wedding-management access as Admins. The only functional role difference in V1 is that only Admins may add or remove Managers. The table describes capabilities of the acting role; organizer management of RSVP records is separate from guest-party RSVP submission. **Deferred —** Exceptional Admin identity recovery belongs in operational design, not an additional editable role.

| **Capability**                                                 | **Admin** | **Manager** | **Guest party**                  |
|----------------------------------------------------------------|-----------|-------------|----------------------------------|
| Manage events, guests, tasks and finance                       | Yes       | Yes         | No                               |
| Manage invitations, email, Guest Wedding Portal and live links | Yes       | Yes         | No                               |
| Upload official photos and delete any photo                    | Yes       | Yes         | No                               |
| Add or remove Managers                                         | Yes       | No          | No                               |
| Remove or demote an Admin                                      | No        | No          | No                               |
| Manage guest RSVP records                                      | Yes       | Yes         | No                               |
| Submit RSVP for own guest party                                | No        | No          | Yes, for own invited events only |
| View all ready gallery albums                                  | Yes       | Yes         | Yes, with valid guest access     |

**Finalized —** Guests may upload to Guest Uploads. **Deferred —** Which events they may upload to must be decided before Database/API design; full gallery access is not permission to upload to every event.

## Organizer onboarding flow

**Finalized —** 1. The initiating bride or groom creates an account and wedding and becomes the initial Admin. One wedding per organizer applies in V1. **Proposed Baseline —** Enforce the rule server-side, including concurrent creation or acceptance requests.

**Finalized —** 2. The initial Admin invites the other partner to establish the second immutable Admin identity. This is initial partner onboarding, not an ongoing role-management capability. Admins invite Managers by email; Managers cannot add or remove Managers or escalate roles.

**Finalized —** 3. Resend delivers the organizer invitation. The recipient signs up or signs in and accepts with an account whose email matches the invited email. **Proposed Baseline —** Use a single-use invitation and validate expiry, revocation, intended role, wedding, partner slot, and existing membership. **Deferred —** Lifetimes and acceptance mechanics belong in detailed design.

**Proposed Baseline —** 4. Make invitation acceptance and membership assignment concurrency-safe, with repeat acceptance returning the existing result. **Finalized —** Conflicting membership in another wedding is rejected. **Deferred —** The persistence and concurrency mechanism belongs in Database Architecture & Data Model; no transaction design is prescribed here.

## Login and password reset

**Finalized —** Organizers use email and password with password reset and no signup email verification in V1. **Proposed Baseline —** Store only adaptive password hashes, establish a protected organizer session, and check current membership for privileged actions so removed Managers lose effective access. **Deferred —** Auth library, hashing parameters, organizer session strategy, and session storage belong in Low-Level Design and Database Design.

**Proposed Baseline —** Forgot password returns a uniform response, sends a short-lived one-use link through Resend, and accepts a new password only after validating that link. Reset completion invalidates existing sessions and outstanding reset credentials. **Deferred —** Exact token lifetimes and invalidation mechanics belong in detailed design. **Finalized —** Invited organizers join through invitation-based onboarding; password reset does not grant wedding membership.

# 4 Guest invitation and visibility

**Finalized —** One cryptographically random bearer credential represents an invited family or party, not each attendee. Guests do not create accounts. The Guest Wedding Portal and guest-accessible gallery use link-based guest access, not unrestricted anonymous internet access. Forwarding a link transfers its party capabilities. Store only a digest or hash of the raw credential; guest links can be revoked and regenerated.

**Finalized —** On invitation access, the server validates the token, creates a protected/revocable HttpOnly guest session, and redirects to a clean token-free invitation URL. Subsequent invitation, RSVP, portal and upload-authorization requests use that session and revalidate party/wedding access as required. Raw tokens must not remain in content URLs while external or image resources load.

![Finalized guest bootstrap: invitation token validation, protected revocable HttpOnly session, clean redirect, invitation page, separate guest portal, session-based requests with party and wedding revalidation.](assets/architecture/media/image2.png)

Figure 2. Finalized guest bootstrap. Validate the invitation credential, establish a protected and revocable HttpOnly guest session, then redirect to a clean token-free invitation URL before loading content. The separate Guest Wedding Portal uses that session. Exact routes and session implementation remain Deferred.

| **Finalized visibility** | **Invited event**                            | **Uninvited Primary Event**                           | **Other uninvited event** |
|--------------------------|----------------------------------------------|-------------------------------------------------------|---------------------------|
| Event details            | Full permitted event details including venue | Basic public name/date/time; no private venue/address | Hidden                    |
| RSVP                     | Own party may respond                        | Not allowed                                           | Not allowed               |
| Live stream              | Configured event stream                      | Eligible public stream if enabled                     | No event page access      |
| Gallery                  | All ready photos                             | All ready photos                                      | All ready photos          |

**Finalized —** A wedding may have 0 or 1 Primary Wedding Event during setup and must never have more than one. If Primary Wedding Event functionality is used in the published guest experience, one must be selected before publishing. An invited event exposes full permitted details including venue; an uninvited Primary Event exposes only basic public details such as name, date and time and an eligible public livestream, never private venue or address. Other uninvited event pages are hidden. Visibility never creates RSVP entitlement. **Deferred —** Replacement and deletion handling must preserve these rules; detailed mechanics belong in Database and API Design.

## Privacy boundaries

**Finalized —** All valid wedding guests may view all ready gallery albums across events, including events they are not invited to. Album labels and photos may reveal activities at otherwise hidden events. Full gallery visibility does not mean anonymous public access, event-page access, or upload permission. **Proposed Baseline —** Gallery responses omit private addresses, guest lists, internal notes, and organizer finance data. Full gallery access is not a promise of event secrecy.

**Finalized —** There is one downloadable overall wedding card, uploaded by an organizer as JPG, PNG, or PDF. It is not personalized per event; replacing it updates the single current card. No card designer or PDF generator is required. **Proposed Baseline —** Organizers should exclude restricted venue or event information from this card because every valid wedding guest can download it.

# 5 Direct upload and image processing

**Finalized —** Accepted image formats are JPEG, PNG, WebP, HEIC and HEIF. Maximum size is 25 MB per image, with at most 25 images per batch. Additional batches are allowed; there is no fixed total per-guest quota. **Proposed Baseline —** Server-side abuse controls protect storage and processing capacity without creating a new business quota.

![media pipeline](assets/architecture/media/image3.png)

Figure 3. Finalized media pipeline. Next.js returns short-lived scoped S3 upload authorization; the browser uploads directly to S3. An S3 event invokes Lambda to write thumbnail and gallery derivatives, followed by an application completion or status update. Private storage, reservations and the reporting mechanism shown are Proposed Baselines.

## Upload request flow

**Proposed Baseline —** 1. Resolve the organizer session or bootstrapped guest session, check wedding scope and the target event, and assign the source category server-side. **Finalized —** Guests upload to Guest Uploads, not Official Photos. **Deferred —** Finalize guest event upload eligibility before Database/API design. Evaluate invited events as the likely allowed set and explicitly decide Primary Event upload behavior. Viewing an event album alone grants no upload permission.

**Finalized —** 2. Issue short-lived scoped S3 upload authorization. **Proposed Baseline —** Validate declared type and size, reserve an upload identity, and use a server-generated object key. A presigned POST content-length policy is one candidate for enforcing size at storage. **Deferred —** PUT versus POST, enforcement details, and contracts belong in API and Low-Level Design; browser validation alone is insufficient.

**Finalized —** 3. The browser uploads directly to S3. Uploaded does not mean ready. **Proposed Baseline —** Bound concurrency, show per-file progress, verify actual object size and content before publication, and retry interrupted files individually without restarting successful uploads.

**Finalized —** 4. An S3 original-object event invokes Lambda to generate a thumbnail and a gallery-sized browser-compatible WebP or JPEG derivative while retaining originals. **Proposed Baseline —** Verify the expected object and signature, limit decoded pixels, correct orientation, and remove location-sensitive EXIF from derivatives. **Deferred —** Dimensions, quality, and validation limits belong in Low-Level Design.

**Finalized —** 5. Update application processing status after derivatives are generated. **Proposed Baseline —** The worker reports through an authenticated completion handler; Next.js accepts expected upload identities and versions, applies an idempotent transition, and exposes ready images. Bounded status polling avoids WebSockets. **Deferred —** Completion contracts, polling intervals, and replay protection belong in API and Low-Level Design.

# 6 Media lifecycle and gallery

## Publication and processing state

**Finalized —** Guest uploads appear without organizer approval once processing succeeds and browser-compatible media is ready. **Proposed Baseline —** Track a conceptual lifecycle of Uploading → Uploaded → Processing → Ready, with Failed and Deleted outcomes. A temporary placeholder may appear after upload completion; do not force raw HEIC into the viewer. These are behavioral states, not a database schema or a new moderation workflow.

**Finalized —** HEIC/HEIF support must be tested with actual device files. **Proposed Baseline —** Include tested native decoders and validate orientation, color profiles, malformed files, and high pixel counts. Sharp alone does not guarantee that a packaged runtime supports every HEIC file. **Deferred —** Choose a reproducible Lambda package/layer or Lambda container image according to codec dependencies during Low-Level Design. See reference 4.

## Retries and duplicate events

**Proposed Baseline —** S3 notifications can be delivered more than once and out of order. Processing must be idempotent for an upload and original object version. Derivative writes must be deterministic for that version, and only the matching attempt may finalize metadata. Filter triggers to original prefixes so derivative writes cannot recursively invoke the worker. See reference 2.

**Proposed Baseline —** Presigned URLs are reusable until expiry and can overwrite an existing key. Use unique keys plus a write-once or version-bound upload protocol, and never let a later overwrite silently replace an accepted original. Pin processing to the accepted object version or equivalent identity. Select the exact enforcement in API and storage design. See reference 3.

## Gallery retrieval

**Finalized —** Gallery hierarchy is Event → Official Photos and Guest Uploads. All valid wedding guests can view all ready albums in both categories. **Proposed Baseline —** Retrieve bounded pages with a stable cursor, lazy-load thumbnails, and open a gallery-sized derivative in the viewer. Never retrieve all 5,000+ records or full originals to render a grid. **Deferred —** Cursor and page-size contracts belong in API Design.

**Proposed Baseline —** Keep S3 private and authorize media access before issuing a short-lived read grant. Scope metadata to the wedding. **Finalized —** Personalized responses must not use shared/public caches; derivative caching follows the eventual authorized delivery design. **Deferred —** Original-image download permissions and retention duration remain undecided. Retaining an original does not grant guests download rights: originals may contain EXIF/GPS information and be much larger than derivatives.

## Organizer deletion

**Finalized —** Admins and Managers can remove inappropriate or accidental photos in either category. **Proposed Baseline —** Hide removed items from new gallery responses, prevent late processing from restoring them, and retry physical cleanup separately. Under a signed-read delivery design, issued grants may remain usable until expiry. **Deferred —** Deletion, retention and purge mechanisms and read-grant lifetimes belong in detailed design; original retention does not override explicit removal.

## Card and other files

**Finalized —** The one overall wedding card supports JPG, PNG or PDF. **Proposed Baseline —** Use a separate validated upload path; exclude PDFs from photo conversion, validate signatures, use safe download headers, and isolate rendering from application HTML. **Deferred —** Card size and upload details belong in API and Low-Level Design; the 25 MB limit is the finalized photo-image constraint.

# 7 Business requests and communications

## RSVP and operational changes

**Finalized —** For guest RSVP submission, resolve the protected guest session to its party and wedding, revalidate access, and confirm an invitation to the target event. Only the guest role submits for its own party and invited events; Admins and Managers manage guest RSVP records through organizer operations. Primary Event visibility alone grants no RSVP entitlement. **Proposed Baseline —** Validate counts and make retries safe; return current state and handle conflicting edits. **Deferred —** Conflict and persistence mechanics belong in Database and API Design.

**Proposed Baseline —** Organizer mutations follow the same sequence: authenticate, resolve current wedding membership, authorize the operation, validate input, execute the business rule, persist the result, and record a significant activity. All object lookups include wedding scope. UI controls are a convenience, not the permission boundary.

## Tasks and financial records

**Tasks implementation refinement — 2026-10-26:** shared server functions in `src/server/tasks` own queries/mutations; the first-party `/api/v1/tasks` command adapter follows implemented Events patterns. Every mutation locks the existing Wedding organizerInvitationRevision guard inside a transaction, rechecks ACTIVE membership, verifies changed assignee/event references, conditionally writes the task version and appends required Activity atomically. This serializes against Manager removal and Event deletion without changing those features. Reads resolve fresh membership before and after database work, return private DTOs, bounded cursor pages and scoped aggregate counts. No external effects or email are part of Tasks. Existing Activity collection is reused; there is no new audit service or background deadline job.

**Finalized —** Tasks may apply to the wedding or an event and may be assigned to an organizer. **Proposed Baseline —** Removing a Manager ends access while preserving task and activity attribution; historical records do not disappear simply because participation ends.

**Finalized —** Vendor financials track agreed amounts, recorded payments, and remaining amounts. Standalone expenses cover items such as clothing or jewellery. Vendor payments feed the overall expense view once, without duplicate manual entry. There is no mandatory wedding budget and no payment gateway: the application records payments, it does not move money.

**Proposed Baseline —** Derive financial summaries from authoritative records. Remaining vendor liability is agreed amount minus paid amount, not the sum of planned installments. Use exact monetary arithmetic and define correction and concurrency rules. **Deferred —** Data relationships and transaction design belong entirely in Database Architecture & Data Model.

## Email request flow

**Approved organizer recipient refinement — 2026-10-26:** the verified branded Resend sender supports organizer invitations to any validated email selected by an authorized ACTIVE Admin. The historical development mailbox allowlist is retired, including for the portfolio deployment exception below. Wedding/role authorization, per-actor/per-recipient throttles, durable send intent, provider idempotency and unknown-outcome reconciliation remain enforced.

**Finalized —** Resend delivers partner and Manager invitations, password reset links, guest invitations, manually triggered RSVP and event reminders, and announcements. An organizer explicitly chooses recipients and initiates each reminder. V1 has no scheduled reminder engine.

**Proposed Baseline —** The application validates recipient scope, records the send intent, and submits a bounded batch to Resend with a stable retry identity. Record per-recipient acceptance or failure and expose a retry action for failures. An ambiguous timeout must be reconciled before blind resend to avoid duplicates. Accepted by the provider is distinct from delivered, bounced, or opened.

**Proposed Baseline —** Verified provider webhooks may update email delivery or engagement telemetry and are processed idempotently. Avoid unbounded loops or fire-and-forget work after a request; use bounded, resumable send operations. Email-provider Opened events, if available, must not set product invitation Viewed. **Deferred —** Webhooks, send recovery and batching contracts belong in API and Low-Level Design; automatic reminder scheduling remains outside V1.

## Invitation state and email telemetry

**Finalized —** Product invitation states are Not Sent, Sent, Viewed and RSVP Received. Viewed means the guest actually visited the Make My Marriage invitation page through the guest access flow. Email-provider Opened events, if available, are separate engagement telemetry and must never set product Viewed.

**Proposed Baseline —** Record Viewed after successful bootstrap and an actual invitation-page visit, not merely token validation or a delivery webhook; repeat visits should not regress RSVP Received. **Deferred —** Exact state transitions, send-success semantics, and protection against automated link previews belong in Database, API and Low-Level Design.

## YouTube Live

**Organizer setup refinement — 2026-10-23:** the owner approved a centralized Live Streams workspace that selects the associated event and manages optional enabled/title/YouTube URL settings. The Events form omits stream setup. Persistence and portal authorization remain per event; link reuse is allowed and never widens portal permissions. No YouTube OAuth, video ingestion, broadcast scheduler, anonymous viewing endpoint or new integration is introduced. A single future guest Watch Live navigation entry may aggregate only streams permitted to that guest.

**Finalized —** Organizers configure a YouTube Live URL per event. Event visibility rules govern the portal presentation; an uninvited Primary Event may show an eligible public livestream. The app does not ingest or transcode video. A public YouTube URL remains shareable outside the portal. **Proposed Baseline —** Validate supported links, use an embed or external link, and load guest external content only after the token-free redirect.

# 8 Data ownership and consistency

## Persistence responsibilities

**Finalized —** MongoDB Atlas holds application data and media metadata through Mongoose; S3 holds file bytes. **Proposed Baseline —** Treat application state, authorization context, RSVP, operations, financial records, processing metadata and relevant activity as authoritative application data. Use durable media identities rather than expiring delivery URLs. This describes ownership only, not collections or field definitions.

**Proposed Baseline —** Browsers receive no database credentials or unrestricted storage credentials. Next.js owns business writes. Under the proposed callback design, Lambda has only storage and completion-reporting permissions and does not write arbitrary business data. **Finalized —** Lambda remains supporting media infrastructure. **Deferred —** Worker authentication and reporting mechanics belong in detailed design.

## Cross service consistency

**Proposed Baseline —** A database update and an S3 upload are not one atomic transaction. Reserve an upload before signing it, verify the completed object, and reconcile stale reservations or orphaned objects. Publish ready metadata only after the expected derivatives exist. Repeated callbacks and duplicate upload completion requests must have the same final effect as a single successful attempt.

**Proposed Baseline —** Similarly, saving an email intent and sending through Resend are separate operations. Preserve send identity and outcome so partial failures are recoverable. Never claim that a rolled-back application request unsent an email already accepted by the provider.

## Deletion and audit principles

**Proposed Baseline —** Soft deletion hides operational items while preserving attribution and allowing controlled recovery. Media hiding and physical removal are separate steps. Finance history, guest details, credentials, and originals may need different retention rules. **Deferred —** Scope, retention, purge, and recovery mechanisms belong in Database and Low-Level Design; this document approves no fixed retention period.

**Proposed Baseline —** Record significant actions such as role invitations and removal, event visibility changes, RSVP changes, finance edits, bulk email actions, and photo deletion. Record actor, wedding scope, action, time, outcome, and a correlation identifier without recording passwords, raw bearer tokens, or signed URLs. Application audit history is append-oriented; stronger tamper evidence is a future requirement unless explicitly selected.

## Database modeling is next

**Deferred —** Database Architecture & Data Model will select collection boundaries, relationships, embedding/reference choices, indexes, validation, concurrency constraints, transaction design, retention mechanisms, and query patterns. It must implement the finalized one-wedding rule, immutable Admin identities, and 0-or-1 Primary Event cardinality with the conditional publishing rule. Evaluate proposed one-time invitation acceptance, consistent finance updates, and processing idempotency there without treating their mechanisms as already selected.

**Deferred —** No collection list, document schema, field catalog, entity relationship design, or preliminary schema from earlier discussion is approved by this architecture document. API contracts and low level implementation should follow the database design rather than infer it from the diagrams here.

# 9 Security architecture

| **Boundary or threat**  | **Control and decision status**                                                                                                                                                |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Cross wedding access    | Finalized — Wedding access is scoped. Proposed Baseline — Resolve trusted context server-side and test guessed cross-wedding identifiers.                                      |
| Organizer session theft | Proposed Baseline — HTTPS; Secure and HttpOnly cookies; appropriate SameSite policy; origin and CSRF checks on mutations; session invalidation.                                |
| Guest link leakage      | Finalized — Digest/hash only; revocable/regeneratable links; protected HttpOnly session and clean redirect. Proposed Baseline — Redacted logs and restrictive referrer policy. |
| Privilege escalation    | Finalized — Admin immutability and Manager role rules. Proposed Baseline — Current membership checks and server-assigned source categories.                                    |
| Upload abuse            | Finalized — Short-lived scoped grants and 25 MB/25-image limits. Proposed Baseline — Storage/content validation, pixel limits and bounded retries.                             |
| Worker impersonation    | Proposed Baseline — Authenticated callback with replay protection, attempt identity, narrow result validation, and rotating credentials.                                       |
| Third party callbacks   | Proposed Baseline — Verify signatures and timestamps; deduplicate events; reject untrusted payloads before state changes.                                                      |
| Secrets and storage     | Proposed Baseline — Private S3 buckets; least-privilege IAM; encryption in transit and at rest; isolated environment secrets.                                                  |

## Guest bootstrap and token handling

**Finalized —** The invitation bearer token is bootstrap-only: validate it on the server, establish a protected and revocable HttpOnly guest session, then redirect to a clean token-free URL before loading YouTube, analytics, images, or other content. Subsequent requests use the guest session and revalidate party/wedding access as required. Store only the raw credential digest/hash; support link revocation and regeneration, including invalidation of derived guest sessions.

**Proposed Baseline —** Use at least 256 bits of cryptographic randomness, secure cookie settings, purpose-specific invitation/reset credentials, redacted logs and a restrictive referrer policy. Avoid leaking token-bearing URLs in errors or monitoring. **Deferred —** Session storage, lifetime, revalidation mechanics, expiry and regeneration details belong in Database, API and Low-Level Design; HttpOnly bootstrap, clean redirect and revocability are already Finalized.

## Abuse prevention without Redis

**Proposed Baseline —** Use shared server-enforced abuse controls through selected platform protections or durable counters; process-local counters alone do not protect multiple instances. Cover login, password resets, token probing, upload grants and email sends. **Deferred —** Technology, thresholds, data needs and enforcement mechanics belong in detailed design; no Redis dependency or total guest photo quota is introduced.

## Unverified organizer emails

**Finalized —** Signup email verification is excluded from V1; invited onboarding still requires the invitation and matching account email. **Proposed Baseline —** Do not treat a signed-in account as proof of verified email ownership. Handle existing accounts and reset flows without exposing account existence or allowing an invitation to overwrite a password.

# 10 Failure handling and observability

| **Failure**                         | **Proposed Baseline recovery behavior**                                                                               |
|-------------------------------------|-----------------------------------------------------------------------------------------------------------------------|
| Atlas unavailable                   | Fail affected reads and writes safely with a retryable response; do not grant access from missing authorization data. |
| Upload interrupted or grant expired | Show per-file failure and preserve successes; reauthorize a safe retry; reconcile abandoned reservations.             |
| Decode or conversion fails          | Show a failed processing state, preserve the original privately, and offer a retry or organizer removal.              |
| Duplicate event or callback         | Return the prior result or ignore the stale attempt; never duplicate gallery entries or resurrect a deleted item.     |
| Worker completion unavailable       | Retry within bounded service limits; retain diagnostics; reconcile stale processing states with existing objects.     |
| Resend timeout or rejection         | Expose pending or failed recipient outcomes; reconcile uncertain sends before manual retry.                           |
| YouTube unavailable                 | Show a neutral unavailable state and external link when valid; leave the rest of the portal usable.                   |
| Deletion or purge partially fails   | Keep the item hidden, record pending physical cleanup, and retry without restoring gallery visibility.                |

## Operational signals

**Proposed Baseline —** Use structured application logs in Vercel and worker logs and alarms in AWS. Correlate request, upload, processing attempt, and email send identities across boundaries. Observe request latency and errors, authorization denials, database latency and connection pressure, upload failures, processing duration and age, retry counts, email failures, and storage growth. Redact sensitive credentials and minimize guest personal data in logs.

**Proposed Baseline —** Alert on sustained server errors, database connectivity loss, rising image failure rates, stale processing, and abnormal storage or email activity. Exact thresholds follow load tests. An operational view should distinguish uploaded, processing, ready, and failed media so a slow conversion is not confused with a missing upload.

## Recovery and support

**Proposed Baseline —** Maintain runbooks for failed uploads, safe conversion retries, leaked-link regeneration, Manager revocation, uncertain email sends and partial deletion. An operator-triggered reconciliation operation is a candidate for stale media and send intents. **Deferred —** Its interface, authorization, batch limits, and ownership belong in API and Low-Level Design.

**Deferred —** Select Atlas and S3 recovery policies, retention, recovery point and recovery time objectives, regions and operational ownership in detailed design. **Proposed Baseline —** Restore metadata and matching media together, verify references, and perform a restore drill before relying on backups.

# 11 Deployment and scaling

## Deployment topology

**Finalized —** Host Next.js on Vercel, media processing on AWS Lambda, data on Atlas, files on S3, email through Resend, and livestreams on YouTube. **Proposed Baseline —** Co-locate compatible S3/Lambda resources and minimize application/database latency and transfer. **Deferred —** Regions, plans and codec packaging belong in deployment design; a registry is needed only if Lambda uses a container image.

**Proposed Baseline —** Separate development, preview or staging, and production data, buckets, credentials, callback secrets, and email destinations. Preview deployments must not read production guest information or trigger real bulk emails. Configure S3 CORS for approved origins and ensure environment-specific upload events target the matching worker and callback.

## Release flow

**Proposed Baseline —** Source change → type and code checks → business and authorization tests → isolated deployment → integration smoke tests → production release → health checks. Pin compatible runtime and dependency versions after validation. Do not include database credentials or secret API keys in browser-exposed environment variables.

**Proposed Baseline —** Deploy backward-compatible processing callbacks and state handling before a worker that uses them. Keep app and worker rollback versions available. Prefer additive data changes until all active versions support them. A rollback must preserve uploaded originals and must not replay emails or finance writes unintentionally.

## Capacity model

| **Scenario**                        | **Proposed Baseline estimate**                                  |
|-------------------------------------|-----------------------------------------------------------------|
| 5,000 originals at 5 MB average     | About 25 GB of original bytes per wedding                       |
| 5,000 originals at the 25 MB limit  | About 125 GB before derivatives or version history              |
| 25 images at 25 MB                  | Up to 625 MB per batch; upload with bounded browser concurrency |
| 5,000 images at 40 per gallery page | 125 pages; page size 40 is illustrative, not a locked API value |

**Proposed Baseline —** The table provides planning arithmetic using decimal MB and GB, not capacity guarantees. **Deferred —** Fix the exact 25 MB byte interpretation consistently across UI, API and storage. Derivatives, retries, versions, backups, request charges and download traffic add to totals.

## Scaling within the chosen architecture

**Proposed Baseline —** Scale stateless application capacity with bounded database connections and queries. Choose paginated access patterns in Database Design, limit worker concurrency, and avoid loading a whole batch into memory. **Finalized —** No shared caching of organizer or guest-personalized responses. **Deferred —** Authorized derivative caching, delivery method and any CDN remain detailed-design choices; do not assume publicly cacheable media.

**Proposed Baseline —** Measure storage, egress, database capacity, worker duration, and provider email volume. Test 5,000-plus-photo weddings and bursty simultaneous uploads. If sustained traffic exceeds the validated envelope, first tune pagination, connection pools, derivative sizes, and concurrency. No microservice split or message platform is assumed for V1.

# 12 Validation and deferred decisions

## Architecture acceptance checks

**Finalized checks —** Verify the RSVP role split, Admin immutability, the sole Admin-only capability of adding/removing Managers, one wedding per organizer, and isolation between weddings. Test zero or one Primary Event in setup, rejection of multiple primaries, and selection before publishing when Primary Event functionality is used. Verify full permitted invited-event details, restricted uninvited Primary Event details, hidden other event pages, no RSVP entitlement from visibility, and complete ready-gallery access for valid guests.

**Finalized checks —** Cover 25 MB/image, at most 25 images/batch, additional batches, no fixed total guest quota, actual-device HEIC/HEIF processing, retained originals, both derivatives, and visibility without organizer approval after success. **Proposed Baseline checks —** Exercise malformed and high-pixel images, duplicate events, overwrite attempts, callback replay, deletion races, interrupted uploads, and more than 5,000 photos with bounded memory. **Deferred —** Confirm upload event eligibility before specifying allowed/denied event cases; no original-download permission is inferred.

**Proposed Baseline checks —** Cover expired/reused organizer invites, mismatched emails, concurrent acceptance, reset invalidation, send reconciliation, unavailable streams, environment isolation and restore recovery once mechanisms are selected. These are validation plans, not evidence of a tested implementation. Finalized guest-session, caching and invitation-state checks are stated below.

**Finalized checks —** Verify the HttpOnly session bootstrap and token-free redirect before external/image loads; subsequent requests must use the session. Test revoked/regenerated links and derived-session invalidation. Verify that two organizers or guest parties never receive one another’s personalized content through shared caches. Verify that email Opened does not set Viewed, while an actual invitation-page visit does.

| **Deferred item**        | **Decision needed before implementation or launch**                                                                                                                                                                                                                                   |
|--------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Database architecture    | Deferred to Database Design — Collections, relationships, constraints, indexes, transaction design and queries; next document.                                                                                                                                                        |
| Auth and guest lifecycle | Deferred to Database/API/Low-Level Design — Library, storage, lifetimes, expiry and revocation mechanics. HttpOnly bootstrap, clean redirect, credential digest and revocability are Finalized.                                                                                       |
| Event policies           | Deferred before Database/API design — Guest upload eligibility; evaluate invited events and explicitly decide Primary Event uploads. Deferred mechanics — Primary replacement/deletion and exact public detail projection. Cardinality and conditional publishing rule are Finalized. |
| Upload and processing    | Deferred to API/Low-Level Design — PUT/POST, exact byte limit, overwrite protection, derivative dimensions, native codec packaging, completion and retry contracts.                                                                                                                   |
| Privacy and retention    | Deferred to Database/API/Low-Level Design — Original-download permissions, authorized derivative delivery/caching, card size, retention, purge and audit retention. Do not assume guests may download originals.                                                                      |
| Operations               | Deferred to Low-Level Design — Regions, plans, backup objectives, ownership, rate limits, alert thresholds, release and recovery procedures.                                                                                                                                          |
| API and user experience  | Deferred to API/Low-Level Design — Routes, contracts, validation, pagination, errors, conflicts, cache controls and invitation-state mechanics. Email Opened must not set product Viewed.                                                                                             |

## Next document

**Deferred —** Prepare Database Architecture & Data Model next, using finalized access rules and business invariants while evaluating the labelled Proposed Baselines. Resolve guest upload event eligibility before starting Database/API design. After database review, prepare API Design and then Low-Level Design. This architecture document intentionally contains no detailed database model, transaction design, or endpoint contracts.

## Technical references

Technical references retained from v1.0, checked 1 October 2026. Product decisions follow the finalized scope. These references explain platform constraints; they do not confer approval on a Proposed Baseline.

1\. Mongoose — Using Mongoose with Next.js. https://mongoosejs.com/docs/nextjs.html

2\. AWS — S3 Event Notifications. https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html

3\. AWS — Presigned URLs. https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html

4\. Sharp — Installation and native dependencies. https://sharp.pixelplumbing.com/install/

# Changes from v1.0 to v1.1

Corrected the capability matrix: organizer RSVP management and guest-party RSVP submission are distinct. The only functional Admin/Manager difference remains Manager administration; bride and groom identities are immutable.

Clarified 0-or-1 Primary Event during setup and conditional selection before publishing. Preserved event detail restrictions and the separation between visibility and RSVP entitlement.

Made credential digest storage, revocable/regeneratable guest links, HttpOnly session bootstrap and token-free redirection explicit. Updated only the guest-access diagram and aligned subsequent request flows.

Replaced ambiguous public-access wording with the Guest Wedding Portal and link-based guest access. Added the application-wide private-response caching rule and separated email Opened from product invitation Viewed.

Preserved the gallery hierarchy, upload limits, 5,000+ photo target, retained originals and S3/Lambda pipeline. Kept event upload eligibility and original-download rights Deferred; gallery access grants neither automatically.

Added the Decision Status Legend and labelled engineering mechanisms as Proposed Baselines or Deferred choices. Updated security controls, validation scenarios and the deferred-decision register; retained Database Architecture & Data Model as the next document.

## Revision boundary

This revision preserves the twelve-section architecture, system and media diagrams, selected stack and V1 product scope. It introduces no detailed database model, transaction design or API contract. Finalized corrections reflect the v1.1 review decisions; Proposed Baselines remain subject to detailed design.

## Organizer collaboration implementation refinement — 2026-10-20

An invitation email uses a 256-bit fragment credential. The client removes the fragment and posts it once to a same-origin bootstrap endpoint. The server stores a separate 256-bit handoff digest, invitation digest/reference and a 30-minute expiry, and sets a host-only HttpOnly SameSite=Lax cookie (Secure/__Host- prefix in production). No raw invitation token is persisted in cookies, databases, auth redirect parameters or browser storage. A TTL index reclaims handoffs; application expiry checks remain authoritative. Public link fetching/review cannot consume an invitation.

Authentication preserves this cookie and returns only fixed local destinations. Pending live context returns to /join; otherwise normal /auth-check routing applies. Explicit acceptance atomically checks intended email, live credential, expiry, current membership and Admin-slot occupancy before consuming the invitation, activating membership and recording required Activity. All lifecycle mutations and Manager removal serialize on the same wedding revision lock; unique indexes are final concurrency guards. Success clears the handoff cookie. Consumed links may identify an already-joined organizer only after matching current authorization; they cannot restore removed access. Privileged entry points continue to resolve ACTIVE membership server-side.

Removal updates membership and required Activity in one transaction. A removed Manager retains their identity and can authenticate; fresh eligible acceptance reactivates their original membership row, preserving join attribution and removal/acceptance Activity. No role conversion or Admin recovery is implied. Email transmission remains post-commit through existing Resend transport; acceptance does not depend on provider-status claims.

## Owner-approved Vercel portfolio demo exception — 2026-10-21

For the current portfolio/demo deployment only, the owner explicitly chose the existing development Atlas database rather than creating a separate demo database. Production Node runtime may access that development target only with BANDHANHQ_ENV=development, VERCEL=1 and the exact opt-in BANDHANHQ_VERCEL_DEV_DATABASE=true. Without this opt-in the existing production refusal remains; BANDHANHQ_ENV=production is still unsupported. Automated-test isolation, TLS, current authorization, Secure production cookies, HTTPS canonical origin and controlled Resend recipients remain enforced. This exception intentionally shares local/demo data and is not approval for real production/customer usage. Restore separate environment data/credentials before actual production readiness. Atlas network/security changes require their own explicit review; the opt-in does not change network access.

**Demo network decision (2026-10-21):** after live Vercel connection timeouts and inspection of Atlas’s individual-IP rules, the owner separately approved 0.0.0.0/0 with no expiry for this portfolio demo. The project-wide rule was applied and observed Active; database authentication and TLS remain required and existing rules were preserved. Hosted signup, wedding creation, authorized reads and logout subsequently passed. This is an explicit demo tradeoff, not the intended real-production network policy.


## Approved Guests + Invitations + RSVP implementation — 2026-10-27

The owner approved the integrated implementation and resolved the previously deferred guest session, digest-only re-delivery and card limits on 2026-10-27. The current implementation decisions and contracts are recorded in [GUESTS-IMPLEMENTATION.md](GUESTS-IMPLEMENTATION.md); external setup and verification boundaries are in [GUESTS-SETUP.md](GUESTS-SETUP.md). These decisions supersede earlier implementation gates for these specific topics only. Other deferred gallery/upload/retention/product decisions remain deferred.

GuestParty represents an individual/family; event invitations and RSVP remain embedded. Guest links have no automatic expiry; distinct database-backed guest sessions expire after seven days and revalidate credential generation. Explicit reissue invalidates old links/sessions while preserving responses. Newly created parties have no usable credential until explicit issuance; digest/issuedAt are required once issued. The optional current overall JPG/PNG/PDF card is limited to 10 MiB, privately stored in S3 with immutable version-bound downloads. Counts distinguish parties, list headcount and attendance per event. ACTIVE Admins/Managers manage guest operations; guest credentials never grant organizer access. Resend durable intent/acceptance/failure/unknown outcome and signed delivery telemetry are separate from product Sent/Viewed/RSVP Received. No automatic email retry, account creation, editor, scheduled reminder or gallery upload is introduced.


**Guest email policy refinement — owner approved 2026-10-27:** deliberate organizer guest sends may target any valid recipient; the application test-address/environment gate was removed. Automated tests mock email instead of restricting manual product use. Authorization, event entitlement, abuse limits, permanent application deduplication and no-blind-retry rules remain unchanged. See GUESTS-IMPLEMENTATION.md for the current policy.
