# BandhanHQ V1 — Low-Level Design

### Tasks search disclosure — approved 2026-10-27

TasksContent keeps search/filter controls hidden initially behind an aria-expanded/aria-controls disclosure. Collapse changes presentation only; draft and applied values survive. Applied search/status/priority/assignee/event/deadline count and a non-default sort indication remain visible outside the panel. Clear/Reset restores default criteria/sort while preserving All/My Tasks. Existing event deep links, explicit Apply, focused editor and query/authorization contracts remain unchanged. Scoped CSS ensures hidden controls leave both layout and keyboard navigation.

### Dashboard redesign implementation — 2026-10-26

shared/dashboard defines overview/sample types; server/dashboard/service composes existing Events/Tasks reads with initial/final membership checks. events/service.getEventOverview implements scoped aggregate counts and bounded event previews. app/api/v1/dashboard adapts cookie reads through shared private HTTP semantics.

DashboardOverview owns the single shared read, request sequencing, abort/cleanup, retry and focus/pageshow refresh; DashboardOverviewView renders metrics, Events, Tasks, unavailable states and reserved future panels. The old TaskSummary fetch component is retired. DashboardScreen retains the shared shell, wedding identity and original keepsake refs/Replay; PartnerReminder groups its actions at the right edge without behavior changes. overview.css is scoped to Dashboard and handles inset progress, long content and responsive ordering. DashboardDesignPreview reuses this view with local fixtures and populated/empty/completed/unavailable controls. The protected preview route is production-disabled before data access. No seed, email, acknowledgement or membership mutation is triggered by preview fixtures.

**Approved naming refinement — 2026-10-14:** the public sign-in page is `/signin`, with `/login` retained as a redirect. User-facing controls use Sign In and Sign Out. Earlier `/login` page references below describe the original implementation; API contracts `/api/v1/auth/login` and `/api/v1/auth/logout` are unchanged. Session handling and authorization behavior are unchanged.

**D01 session-display correction — 2026-10-14:** after successful server-side logout, the protected confirmation UI publishes a credential-free browser BroadcastChannel notification. Other same-browser protected tabs hide their confirmation and revalidate through the existing private session endpoint; the notification itself grants no authority. Superseded session checks cannot restore stale authenticated UI. Focus/history checks remain as fallback where BroadcastChannel is unavailable. No session lifetime, revocation scope or server infrastructure changes are introduced.

**Approved navigation refinement — 2026-10-14:** `/login` and `/signup` resolve the existing organizer session server-side using current identity/session state. Valid signed-in organizers redirect to the temporary `/auth-check` page; absent, expired or revoked sessions show the appropriate form. Database failures are not treated as successful authentication. The landing page remains public for all visitors. Membership-based onboarding/dashboard routing and personalized landing navigation remain future work.

| Attribute | Value |
| --- | --- |
| Version | 1.0 |
| Date | 8 October 2026 |
| Status | Approved implementation decisions recorded; remaining baselines and phase gates explicit |
| System | Next.js App Router, TypeScript modular monolith |
| Scope | Implementation design only; not authorization to implement features |

## 1. Purpose and source documents

This document bridges the approved scaffold and backend development. It defines module boundaries, trusted contexts, persistence access, transaction ownership, error handling, and verification. Examples are design sketches, not existing source files or finalized endpoint names.

Read alongside [Engineering Instructions](../AGENTS.md), [PRD](01-PRD.md), [Architecture](02-ARCHITECTURE.md), [Database Design](03-DATABASE-DESIGN.md), and [API Design](04-API-DESIGN.md). Legacy references to Make My Marriage identify this same product.

The PRD governs product scope; Architecture governs system/security boundaries; Database Design governs persistence invariants; API Design governs interaction contracts. This LLD records the subsequent explicit implementation approvals. It does not silently change Finalized product behavior.

## 2. Decision status and interpretation

| Label | Meaning |
| --- | --- |
| Finalized — inherited | An approved requirement from the source documents. |
| Finalized Implementation Decision | An implementation choice explicitly approved for this LLD. |
| Proposed Baseline | Recommended implementation detail; requires refinement or acceptance when its phase begins. |
| Deferred | No outcome selected; do not implement behavior depending on it. |

An approved mechanism does not finalize every parameter. For example, Argon2id is Finalized, while work factors require runtime measurements. MongoDB-backed abuse counters are Finalized, while thresholds remain configuration decisions.

### 2.1 Approved refinements to earlier wording

| Earlier wording or gap | Explicit approved interpretation |
| --- | --- |
| Database wording can imply exactly one active wedding membership per organizer. | At most one ACTIVE membership; zero is valid after signup and before creation/acceptance. |
| Managers have equal operational access, while API invite listing/revocation is Admin-only. | Manager administration includes pending Manager invite listing, creation, revocation, and removal; these are Admin-only. Ordinary operations remain equal. |
| Architecture uses Planning in places. | The module vocabulary is `tasks`; no separate planning domain. |
| Auth/session storage and validation library were handed off to LLD. | Custom opaque database-backed organizer sessions, Argon2id, and Zod are now Finalized Implementation Decisions. |
| Initial wedding creation lacks a complete API catalog entry. | Signup creates User only; wedding creation transaction creates Wedding and creator membership with chosen BRIDE/GROOM slot. |
| Earlier handoffs suggest resolving guest upload eligibility before implementation. | It remains Deferred by explicit approval; gate that feature, not unrelated identity work. |

The four predecessor documents are intentionally unchanged in this documentation-only change. These refinements record the explicit approval rather than concealing differences. Any other apparent contradiction must be surfaced before production code encodes an interpretation.

## 3. Inherited V1 invariants

**Finalized — inherited.** The application runs as one Next.js modular monolith on Vercel with MongoDB Atlas/Mongoose, private S3, Lambda image processing, Resend, and YouTube Live links/embeds. It does not require a separate backend, Redis, Kafka, Elasticsearch, Kubernetes, WebSockets, a queue, or scheduled reminder infrastructure.

- Bride and Groom occupy immutable Admin slots; neither can remove or demote the other. Managers have the same operational access except Manager administration.
- Users hold organizer identity, not wedding roles. Memberships hold wedding authorization.
- Every wedding-owned operation uses trusted server-derived wedding scope; personalized data never enters a shared/public cache.
- Guests have no accounts. A family/party bearer credential bootstraps a distinct revocable HttpOnly guest session and a clean URL.
- RSVP is event-specific within `GuestParty.eventInvitations[]`; Primary Event visibility does not confer RSVP entitlement.
- Valid wedding guests can view all ready gallery albums/photos across events. Guest upload eligibility remains Deferred.
- Money uses integer minor units. Commitments and payments are authoritative; no fixed wedding budget or duplicate vendor expense entry.
- Image bytes go directly to S3, not through Next.js bodies. Upload completion and readiness differ; duplicate/out-of-order processing must be safe.
- Preserve soft deletion, historical attribution, bounded lists, and approved idempotency rules. No new product modules or integrations are implied here.

## 4. Repository organization

The inspected scaffold contains `src/app/layout.tsx`, `page.tsx`, and `globals.css`, Next.js/TypeScript/Tailwind/ESLint configuration, pnpm lockfile, and an environment template. It has no backend modules. Existing scripts are `dev`, `build`, `start`, `lint`, and `typecheck`. This LLD adds no packages or source files.

**Finalized Implementation Decision:** retain `src/`, pnpm, App Router, TypeScript, Tailwind, and function-based modular organization. Create files only when needed.

The following is an eventual layout, not a request to generate empty folders:

```text
src/
  app/                       # Pages/layouts and thin interaction adapters
    api/                     # Only explicit HTTP contracts actually implemented
  components/                # Rendering and client interaction
  server/
    config/                  # Server-only validated configuration
    context/                 # Identity, membership, guest context and scope
    db/                      # Connection and transaction helpers
    errors/                  # Application errors and transport-neutral normalization
    integrations/            # Resend/S3 adapters, added at their phase
    modules/
      identity/
      wedding/
      events/
      guests/
      tasks/
      finance/
      communications/
      media/
      activity/
  shared/                    # Browser-safe contracts and genuinely shared pure values
tests/                       # Integration/contract/E2E suites, added when needed
```

**Proposed Baseline:** use the supporting folder names above. `finance` owns vendor/expense/payment behavior; `guests` owns party invitations and RSVP; `identity` owns organizer credentials/sessions; `wedding` owns memberships and organizer invitations. No separate domain per database collection is required.

## 5. Dependency direction and module interfaces

**Finalized Implementation Decision:**

```text
app adapters ──> server public entrypoints ──> private repositories/models
      │                    │
      └──> components      └──> server infrastructure/integrations
                │                        │
                └──────────> shared <────┘
```

`src/app` may import components, browser-safe contracts, and exported server functions from server-rendered code. `src/components` imports browser-safe shared code; it receives safe DTOs/callbacks rather than importing server implementations. `src/server` may import shared pure types/utilities, persistence libraries, and integrations. `src/shared` imports neither server nor app code and contains no environment access, Mongoose models, secrets, or authorization context constructors.

Services do not import React, `Request`, `NextResponse`, cookies, or UI state. Route Handlers/Actions translate transport concerns. Models and repositories are private to their owning module; cross-domain calls use narrow exported functions. Do not expose a generic repository or raw MongoDB filter API.

**Proposed Baseline:** apply server-only import guards and lint import restrictions when backend tooling is introduced. An `index.ts` exports only deliberate capabilities. Avoid runtime import cycles; compose workflows in their owning service rather than making reciprocal domain imports. No DI container, base repository, class hierarchy, or event bus is needed.

## 6. Trusted request context

**Proposed Baseline:** use separate server-only types with non-public constructors:

```ts
type IdentityContext = { userId: UserId; requestId: string };
type OrganizerContext = {
  actor: IdentityContext;
  membershipId: MembershipId;
  role: "ADMIN" | "MANAGER";
  scope: WeddingScope;
};
type GuestContext = {
  guestPartyId: GuestPartyId;
  guestSessionId: GuestSessionId;
  scope: WeddingScope;
  requestId: string;
};
// WeddingScope is opaque/branded and constructible only inside trusted resolution.
```

These illustrate responsibilities, not final type syntax. A signed-in organizer without membership has `IdentityContext`, not an invented wedding or role. Creation and acceptance consume that context. Ordinary wedding operations require `OrganizerContext` from current membership resolution. Guest context cannot satisfy organizer signatures. A verified machine callback has its own narrow callback context and cannot impersonate either principal.

**Finalized Implementation Decision:** trusted context comes from server-side session and current database state, never a client role/membership/ownership claim. Request-local reuse must not become cross-request authorization caching. Services perform capability checks using that trusted context; adapters do not independently reimplement role matrices.

## 7. Organizer identity and sessions

### 7.1 Credentials

**Finalized Implementation Decisions:** custom email/password authentication; Argon2id; trim and lowercase email, validate format, and enforce uniqueness on the canonical identity. An optional display email is separate. Password bytes are never trimmed, case-folded, normalized, logged, or stored in plaintext.

Use a maintained Node Argon2id implementation when implementation begins; `@node-rs/argon2` is the preferred example, not an installed dependency or final package pin. Benchmark memory/time/parallelism against the selected Vercel Node runtime. Hash metadata supports verification and later work-factor upgrades.

**Approved authentication-phase decisions (2026-10-13):** newly created/reset passwords require at least 15 Unicode code points and at most 128. Allow spaces and Unicode without composition rules, trimming, truncation, case folding, or normalization. Reject commonly used/compromised passwords at creation/reset; blocklist source and checking mechanism remain implementation gates. Login does not enforce the new creation minimum on existing accounts. Apply a separate bounded HTTP body; the exact size remains to be selected. Argon2id parameters still require runtime benchmarking. This is the project's password policy, not a claim of full NIST compliance.

### 7.2 Opaque session protocol

**Finalized Implementation Decision:** a high-entropy random organizer session token exists raw only in the protected organizer cookie/transient establishment path. Store its digest in MongoDB, not a recoverable token. Cookie is HttpOnly, Secure in production, SameSite=Lax, and appropriately scoped. No Auth.js or external auth framework is selected.

**Approved authentication-phase decisions (2026-10-13):** organizer sessions expire at a fixed seven days with no automatic renewal. Multiple device sessions are allowed. Normal logout revokes only the current session; password reset invalidates all user sessions. Expiry is enforced by application logic, independently of TTL cleanup. Durable MongoDB-backed email/network throttling is approved; trusted network extraction, thresholds/windows, and privacy-preserving key configuration still require concrete selection. These approvals do not finalize guest-session behavior.

**Proposed Baseline, now implemented for organizer login:** private `organizer_sessions` contains unique `tokenDigest`, `userId`, `authVersion`, `createdAt`, `expiresAt`, and nullable `revokedAt`. Index lookup by digest, user lookup, and expiry TTL. Database Design now records this support collection. Concrete organizer cookie/lifetime/cleanup settings are documented in the implementation baseline below; guest/invite/reset parameters remain separate gates.

Login sequence: validate shape and normalize email; apply durable abuse protection; load identity through a narrow email lookup; verify Argon2id using a uniform failure path; persist session; then set cookie. Never set a cookie for a failed session write. Unknown user and bad password receive the same public failure message. Login can succeed with no active membership; the API example showing membership is not a requirement to fabricate one.

Authenticated requests digest the cookie, resolve a live non-revoked session and current User, and reject expired/invalid records. TTL cleanup is eventual, so expiry is checked in application logic. Logout revokes the current session and clears its cookie with matching attributes.

Password reset must consume the valid reset credential, update the password hash, and invalidate existing organizer sessions without partial success. **Proposed Baseline:** coordinate database changes in a service-owned transaction and use a concurrency guard so an in-flight login using the old hash cannot publish a surviving session after reset. Exact guard/version fields and reset-token schema must be designed before this workflow; a transaction alone does not prove this race safe. Send/reset responses preserve API uniformity and do not reveal account existence or delivery outcome.

## 8. Membership and organizer authorization

### Signup implementation baseline — approved 2026-10-14

Signup is now implemented at `/signup` and `POST /api/v1/auth/signup`. It reuses the login visual shell, validation/normalization, Argon2id/blocklist policy, secure session material/cookies, and protected confirmation page. Successful signup signs in automatically. It creates User and Session only, with no wedding, membership, Admin/Manager assignment, or email-verification workflow. Password confirmation must match exactly and is discarded after validation.

The service validates shape/password policy, applies durable signup throttles, hashes outside the transaction, then creates User and initial Session atomically. Repositories accept that transaction handle; cookies are set only after commit. Duplicate canonical email relies on the existing unique index and returns a generic conflict without replacing credentials. Session-write failure rolls back account creation. Signup keys use distinct HMAC namespaces from login; defaults are 5 email / 20 network attempts per existing 900-second window, configurable by `AUTH_SIGNUP_EMAIL_ATTEMPTS` / `AUTH_SIGNUP_NETWORK_ATTEMPTS`. No new infrastructure/index is introduced. Password recovery, onboarding, dashboard, and active-membership routing remain later work; the temporary success destination is `/auth-check` as approved.

### Organizer login implementation baseline — 2026-10-13

The approved phase implements `/login`, `/api/v1/auth/login`, `/api/v1/auth/logout`, `/api/v1/auth/session`, and temporary protected `/auth-check`. It requires organizer identity, not wedding membership. Logout revokes the current session before clearing the cookie and navigating to `/`. Signup, password reset, dashboard and wedding onboarding remain outside this phase.

Selected implementation baselines:

- Argon2id: 19 MiB, 2 iterations, parallelism 1, 32-byte output. Five local hash-plus-verify measurements were 27–36 ms; Vercel runtime tuning is still required before production.
- Creation blocklist: whole-password, case-insensitive comparison against offline `passwords-common` from `@zxcvbn-ts/language-common`, including common leaked-password data. Hashing preserves exact input. This finite corpus is not an exhaustive breach search. No password/derived prefix is sent to an external API.
- JSON bodies: 10 KiB declared/streamed byte bound. Login does not enforce the new creation minimum. Reject malformed Unicode instead of silently repairing it.
- Tokens: 32 random bytes, base64url; SHA-256 digest persisted. Cookie: `bandhanhq_organizer` locally, `__Host-bandhanhq_organizer` in production; HttpOnly, Secure in production, SameSite=Lax, Path=/, fixed seven-day expiry, no Domain/renewal.
- Durable fixed-window limits: 5 email / 50 network attempts per 900 seconds, configurable. Count all valid-shaped attempts, including successful ones; HMAC keys retain no raw identifiers. Fail closed on counter/dependency failures. Window boundaries can permit consecutive bursts; platform protections may supplement before launch.
- Trust a single valid `x-forwarded-for` IP only behind actual Vercel ingress, which overwrites it. Local development ignores forwarding headers and shares one local bucket. Other production ingress requires review; never pretend a direct server is Vercel.
- Cookie mutations require exact configured Origin and Host; absent/mismatched Origin is rejected. Auth errors/DTOs are safe and personalized responses are private/no-store.
- Current User `authVersion` is checked per session resolution. Future reset must update it with password/token consumption atomically; reset is not claimed complete.
- Protected page: server authorization plus no-store client checks on mount/focus/pageshow, hidden confirmation during restoration checks, full navigation after login/logout.
- Development account command: interactive hidden password, shared normalization/policy/hashing, insert-only, unique index verified, non-development use and credential arguments refused. No default credentials/bypass.

See `DEVELOPMENT-SETUP.md`. These baselines do not change Finalized product permissions or guest authentication. The current database configuration intentionally refuses production use until separate production infrastructure is provisioned.

**Finalized Implementation Decisions:** a User may have zero or one ACTIVE wedding membership. Signup creates only User. Wedding creation creates Wedding plus the initial ACTIVE Admin membership transactionally. The creator selects BRIDE or GROOM; the other slot remains reserved for the partner. The initial workspace is usable before the second Admin accepts.

### Screen 2 implementation baseline — approved 2026-10-15

- `/auth-check` remains Welcome for signed-in users without membership. `/create-wedding` is the protected setup form; `/workspace` is the temporary persisted workspace. Existing ACTIVE members bypass Welcome/setup, while a workspace visitor without membership returns to Welcome. Sign-in/signup retain the existing `/auth-check` landing handoff, which now resolves membership. Public landing remains public.
- The App Router Server Action `submitWedding` enforces the configured Origin/Host and reads the organizer cookie. The transport-neutral wedding service independently resolves the live session; strict shared Zod input rejects client ownership/role/wedding identifiers. Private repository lookup bootstraps ACTIVE membership from that trusted user and constructs a branded WeddingScope for wedding reads. No browser-provided wedding ID selects workspace data.
- Creation adopts the documented Proposed Baseline atomic audit guarantee: Wedding, chosen-slot ACTIVE Admin membership and a privacy-safe `WEDDING_CREATED` Activity commit together. Audit or membership failure aborts all three. All transaction reads/writes share the service-owned Mongoose session; callbacks perform database work only.
- Repeated valid submissions from an existing member return success for navigation to the existing workspace, without overwriting it. A concurrent unique-index loser rolls back its entire candidate wedding and resolves the winner's current membership; it reports failure if no committed workspace can be confirmed. This implements one-wedding creation safety, not a generic idempotency-key subsystem.
- Database indexes are additive, explicitly managed by `db:wedding-indexes`, with `--test` selecting the isolated test database. No startup index synchronization, drops, backfills or duplicate-data repair is performed. The plan includes all four documented wedding/membership constraints and two documented Activity access indexes.
- Browser session revalidation keeps logout broadcasts/history race protection. Workspace information comes freshly from the private session response; setup values remain mounted but hidden during revalidation and reset when organizer identity changes. Data is not stored in localStorage, URLs, or shared caches.
- Focus refinement (2026-10-16): ordinary focus revalidation runs in the background to avoid screenshot/focus flashes. Missing/invalid sessions, malformed responses and dependency failures hide the protected content. Logout notifications and pagehide/pageshow history restoration remain blocking checks. Hidden content is inert and removed from the accessibility tree while retaining layout height, avoiding scroll collapse. Server-side authorization remains enforced on every protected read/mutation.
- See Database Design for the date-only UTC convention and bounded display-field defaults. Past/today/future dates are approved; no automatic Event, partner account/invite, or finance writes occur.
- Celebration is explicitly excluded. The approved future concept is a creator-and-wedding-specific first dashboard visit, retained through refresh/interruption until Start Planning persists dismissal. No celebration state, fields or routing are introduced in this phase.

For every privileged operation, resolve current ACTIVE membership. A previously issued session does not retain a removed Manager's rights on subsequent operations. Any role stored as session metadata is non-authoritative. Recheck mutable membership/slot conditions within protected transactional workflows; avoid claiming that an already-running request is retroactively cancelled by removal.

| Operation | Admin | Manager |
| --- | --- | --- |
| Ordinary wedding/event/guest/task/finance/media/communication management | Yes | Yes |
| Invite/remove Managers and manage pending Manager invitations | Yes | No |
| Invite the partner into the vacant Admin slot | Yes | No |
| Remove/demote either Admin | No | No |

**Proposed Baseline:** define capability functions such as `requireOrganizerOperation` and `requireManagerAdministration`; do not introduce granular Manager scopes. Scoped target lookups precede target-specific validation to avoid cross-wedding disclosure.

Organizer invite acceptance uses signed-in identity plus credential. Compare canonical email, validate pending/expiry state, check other active membership and reserved slot, then commit membership and accepted invite state together. Repetition by the same accepted user returns the existing result; another wedding/occupied slot returns the approved conflict. No accepted invite can silently replace an Admin.

## 9. Guest access is a separate boundary

**Finalized — inherited:** guest bearer credentials are digest-only bootstrap material, not accounts or organizer sessions. Validate the credential, establish a protected/revocable HttpOnly guest session, and redirect to a clean token-free URL before external resources load. Do not log the token or expose it in analytics, Activity, JSON, or referrers.

**Finalized Implementation Decision:** guest and organizer cookies/context types remain separate. The choice of database-backed organizer sessions does not implicitly finalize guest session persistence or rotation mechanics.

Every subsequent guest request revalidates the party/wedding access and any credential/session revocation linkage. Party identity comes from the guest context, not a submitted party ID. RSVP requires the corresponding invitation entry; primary visibility and gallery viewing do not confer RSVP or upload permission.

DTO projections differ: invited event permitted details; uninvited Primary Event only approved basic public details/eligible stream; other uninvited event details concealed. Gallery DTOs omit addresses, notes, guest lists, finance, and credentials. Guest credential re-delivery, upload-event eligibility, original downloads, preview protection, and guest session mechanics remain gated.

## 10. Structural wedding scoping

**Finalized Implementation Decision:** `WeddingScope` is mandatory for wedding-owned repository operations. The constructor is trusted server code; an identifier string cast by a caller is not authorization.

**Proposed Baseline signatures:**

```ts
findTask(scope: WeddingScope, taskId: TaskId, tx?: DbTransaction): Promise<TaskRecord | null>
updateTask(scope: WeddingScope, taskId: TaskId, patch: TaskPatch, tx?: DbTransaction): Promise<TaskRecord>
listTasks(scope: WeddingScope, query: TaskListQuery): Promise<TaskPage>
```

- Every lookup/update/delete includes wedding scope and identifier; creation derives `weddingId` from scope. Ownership is immutable through update DTOs.
- Start aggregation with scope constraints; scope joined collections/subpipelines too. Do not let caller filters override trusted scope via object spread, `$or`, or arbitrary operators.
- Repositories translate allowlisted query/update types to MongoDB operations. Do not accept client-provided MongoDB expressions, raw sort paths, or arbitrary update documents.
- Same-wedding references are verified through scoped reads or narrow domain assertions, including assignees, event links, and financial sources.
- A cross-wedding identifier behaves like unavailable data, normally `RESOURCE_NOT_FOUND`, without existence disclosure.
- Keep raw Mongoose models private, guard imports, and test two-wedding scenarios. Type branding reduces mistakes but cannot alone guarantee isolation.

Narrow exceptions are necessary: login by canonical email, session lookup by digest, current membership lookup by authenticated user, organizer invite acceptance by credential, guest bootstrap by credential, and verified callback reservation lookup. Each exception has a purpose-specific interface and derives/verifies the resulting wedding binding before any wedding mutation. Never export a generic unscoped `findById` escape hatch.

## 11. Three validation layers

**Finalized Implementation Decision:** Zod performs runtime boundary validation; client validation provides UX only.

| Layer | Responsibility | Examples |
| --- | --- | --- |
| Request | Shape, types, enums, identifiers, bounded input, writable allowlist | Reject unknown fields and client-supplied trusted actor/role fields. |
| Domain | Current entitlement and mutable business rules | ACTIVE same-wedding assignee, invited RSVP event, capability, permitted transition. |
| Persistence | Last-line integrity under concurrency | Unique indexes, schema enums, atomic conditions, required fields. |

**Proposed Baseline:** boundary adapters parse once into a validated command; services own domain validation and are callable independently of HTTP. Trusted context stays separate from command data. Internal callers must construct validated commands through the same schema/factory rather than bypassing invariants. Pure domain checks can be extracted into `rules.ts`; database-dependent checks remain service orchestration.

Canonical email normalization is shared by signup/login/reset/invite matching. Other normalization follows the source design; do not invent phone normalization or password mutation. Ensure identifiers and monetary integers are representable safely; floating-point rupee input never becomes authoritative money. Response projection is explicit rather than serializing documents wholesale.

## 12. Typical domain module: tasks

**Implemented 2026-10-26:** `src/server/tasks/{models,service}.ts`, browser-safe `src/shared/tasks.ts`, `/api/v1/tasks` and `/tasks`. This follows the function-module decision using the repository's established `server/<domain>` layout, not an empty duplicate `modules/tasks` tree. Services perform scoped Mongoose calls directly as Events does. Fresh membership plus the shared Wedding transaction guard protect mutations/references, optimistic versioning protects edits, and required Activity shares the commit. Create UUID replay returns the original ID and replay flag; deleted tasks never resurrect. UI uses stable editor identity for focus (not mutable draft), synchronous mutation locks, request revisions, private fetches and explicit pagination. Summary is a reusable bounded Dashboard reader. No task-specific auth, separate audit collection or new framework dependency.

**Finalized Implementation Decision:** use functions and only needed files. The following is a Proposed Baseline for a populated module, not mandatory boilerplate:

```text
server/modules/tasks/
  index.ts          # Narrow public query/command exports
  service.ts        # Authorization, domain orchestration, audit invocation
  rules.ts          # Pure status/completion and related domain checks
  validation.ts     # Request command/query schemas
  repository.ts     # Scoped database operations and conditional writes
  model.ts          # Private Mongoose schema/model and index declarations
  types.ts          # Private records, commands, repository types
  mapper.ts         # Explicit safe DTO projection when substantial
```

Illustrative public functions are `listTasks(context, query)`, `createTask(context, command)`, and `updateTask(context, taskId, command)`. Types shared with the browser belong in a small browser-safe contract file, not a barrel that also exports the Mongoose model.

For an update: adapter validates input/resolves current organizer; service authorizes operation; repository loads task within scope; service validates requested fields, same-wedding event, and ACTIVE assignee through narrow exported checks; repository performs conditional scoped update; service records required Activity; mapper returns a DTO. A stale conditional update becomes a conflict rather than overwriting concurrent state. Status/version details follow the approved model and later concurrency decision.

Do not add fake services, empty repositories, `.gitkeep`, or classes solely to represent the future tree.

## 13. Persistence and concurrency boundaries

**Finalized — inherited:** MongoDB Atlas is authoritative; Mongoose is the application persistence library. Preserve original collection invariants, partial/unique indexes, embedded RSVP, soft deletion, and historical attribution.

**Proposed Baseline:** one server-only connection helper reuses an established connection/promise per runtime instance. Do not assume Vercel instances share process memory. Model initialization tolerates module reloads. Repositories return deliberate records, not hydrated documents crossing public module boundaries.

Queries apply documented operational `deletedAt` filtering; historical queries explicitly include retained records where authorized. Do not impose one generic deletion rule on every collection. Deleted photos cannot become visible through late READY callbacks.

Map known duplicate-key/write-conflict outcomes to stable application errors without exposing index names or database messages. Reject blind read-modify-save for bounded RSVP elements and competing invariant changes. Unique ACTIVE user membership and occupied Admin-slot constraints are database-backed, not merely preflight checks.

The session and abuse-counter collections required by approved mechanisms need explicit schemas/index definitions during their phase and corresponding persistence documentation updates. This LLD does not pretend they already exist in Database Design.

## 14. Transaction ownership and workflow boundaries

**Central stream configuration — 2026-10-23:** owner approved `/live-streams` in the shared Dashboard frame. `LiveStreamsContent` uses explicit event selection and a narrow shared `liveStreamInput`/STREAM command. Shared event service applies only the stream subdocument plus version and required EVENT_STREAM_UPDATED Activity within its existing transaction. Retain fresh ACTIVE membership, trusted wedding scope, stale-version rejection, same wedding lock and safe URL normalization. No duplicated CRUD service, broadcast API, database migration or guest-access expansion. Event editor retains existing saved stream values while removing its setup controls; conflicting edits must reload.

**Events implementation refinement — 2026-10-23:** `shared/events` owns strict inputs, DST-safe local-to-UTC conversion and HTTPS YouTube normalization; `server/events` owns models, authorized list and transactional mutation service; `/api/v1/events` supplies the bounded JSON/Origin/private response adapter. Event create/edit/delete plus EVENT_CREATED/UPDATED/DELETED Activity are atomic; PRIMARY_EVENT_CHANGED Activity accompanies reference changes. A shared Wedding write guard (also used by Manager removal) serializes all event invariants and post-lock ACTIVE-membership checks. Optimistic per-event versions reject lost updates; expected-primary comparisons reject stale designation changes; unique create identities and transactional replay prevent duplicate creates/audit. No email/media side effects inside retry callbacks. Owner chose manual status; Primary deletion race is resolved by the shared guard. These two earlier Deferred implementation boundaries are resolved for this module.

**Finalized Implementation Decision:** services own transaction orchestration. Repositories accept the same Mongoose session/transaction handle and neither start independent nested transactions nor commit it. All relevant reads/writes participate in that session. Validate cheap input outside; recheck mutable invariants inside. Retry callbacks contain database work only, no email, cookies, S3 calls, or other external effects.

| Workflow | Boundary and completion |
| --- | --- |
| Wedding creation | Begin before final no-active-membership check; create Wedding and creator ACTIVE Admin membership, plus atomic audit if selected; commit before returning workspace/cookie effects. |
| Organizer invite acceptance | Read/recheck invite, current membership and slot; create/reuse appropriate membership and consume invite in one transaction; return idempotent accepted result after commit. |
| Invite issuance with required audit | Persist invite and required Activity atomically; commit; only then attempt Resend and record delivery result. |
| Password reset | Proposed transactional password/token/session invalidation orchestration; additionally solve concurrent login guard before implementation. |
| High-risk financial correction | Use a transaction when required authoritative changes/audit span documents. Exact serialization protocol remains Deferred. |
| Guest RSVP | Atomic conditional update of the matching embedded invitation in one GuestParty. Do not introduce a multi-document transaction unless a future explicit requirement changes this boundary. |

Do not wrap every CRUD operation in a transaction. Conversely, snapshot reads in a transaction alone do not prevent cross-document finance write skew: two concurrent payments must contend on a shared authoritative guard or equivalent approved mechanism. No concurrency algorithm is silently selected here. Event deletion versus primary-reference changes needs a phase-specific solution as well.

## 15. Errors from persistence to transport

**Proposed Baseline:** repositories normalize known infrastructure outcomes; services raise transport-neutral application errors; adapters map to the API envelope/status. Unexpected exceptions are logged with requestId and redacted context, then become a safe public failure. Do not expose stack traces, database internals, credentials, or cross-tenant facts.

| Condition | API result following API Design |
| --- | --- |
| Malformed JSON/protocol/cursor | 400 |
| Missing/invalid/expired session or uniform login failure | 401 with appropriate stable code |
| Authenticated capability denied | 403, except concealment requires 404 |
| Scoped resource unavailable | 404 `RESOURCE_NOT_FOUND` |
| Stale state, uniqueness or invariant conflict | 409 `CONFLICT` or approved specific code |
| Expired/revoked credential when safe to disclose | 410 |
| Payload/media boundary failure | 413 or 415 |
| Request/domain validation failure | 422 `VALIDATION_FAILED` or approved semantic code |
| Durable throttle | 429 `RATE_LIMITED` |
| Unexpected failure / upstream terminal failure / temporary dependency failure | 500 / 502 / 503 respectively |

Preserve API codes such as `RSVP_NOT_INVITED`, `PAYMENT_EXCEEDS_COMMITMENT`, and `DEPENDENCY_UNAVAILABLE`. Error DTO uses `error.code`, safe `message`, optional field details, and `requestId`. Server Actions return a serializable equivalent for expected failures; programming/dependency failures are normalized centrally. Do not make repositories import HTTP status utilities.

## 16. Route Handlers, Actions, and Server Components

**Finalized — inherited:** all entrypoints share server-side rules. **Proposed Baseline:** Server Components call authorized query services directly; no internal loopback HTTP. Same-origin organizer forms use Server Actions when no explicit HTTP/idempotency contract is necessary. Auth, guest interactions, callbacks, upload grants, and explicit retry contracts use Route Handlers.

Adapter order: establish request correlation; apply protocol/body limits and mutation-origin checks; validate input; resolve appropriate trusted context; invoke service; map safe output/errors; apply cookie/cache semantics. Authentication endpoints use their specific unauthenticated/bootstrap context, not a fabricated organizer context.

The `/api/v1` route shapes in API Design remain Proposed. Implement only actual needed contracts; do not create a route for every internal service. Server Actions are independently callable and require full server-side authorization. Revalidation/navigation occurs after service success and is a presentation concern. No personalized result may be put in a global shared cache. `shared` DTOs contain strings/serializable values rather than ObjectIds, dates, Mongoose documents, or secrets.

## 17. Activity and audit policy

**Finalized Implementation Decision:** services initiate Activity; presentation code and Mongoose hooks do not own audit behavior. Use a narrow activity writer and allowlisted event-specific metadata. Include trusted wedding/actor attribution, entity identity, action, safe changed-field information, and correlation where appropriate. Preserve historical attribution after removal/deletion. Never store passwords, bearer tokens, cookie contents, signed URLs, or unrestricted before/after documents.

The following is a **Proposed Baseline audit matrix**, to make atomicity explicit before each mutation is coded:

| Mutation | Proposed guarantee | Failure/retry behavior |
| --- | --- | --- |
| Wedding creation, membership acceptance/removal, organizer invite issuance/revocation | Atomic state plus required Activity | Audit failure aborts transaction; retry must not duplicate membership/invite or audit. |
| Significant finance correction/deletion | Atomic authoritative change plus Activity where multi-document | Abort on audit failure; use stable operation identity. Finance protocol still gated. |
| Event/task/guest edits and organizer RSVP management | Required significant-change Activity | Start with atomic audit where required; do not claim best-effort recovery without a durable design. |
| Media processing callback | Idempotent transition/audit identity | Duplicate/stale callbacks do not duplicate Activity or resurrect media. |
| Delivery outcome | May tolerate recoverable post-commit Activity/result-recording failure only with a durable attempt/recovery protocol | Do not roll back invitation; preserve uncertain versus confirmed failure and protect retries with an operation identity. |

If a phase selects recoverable audit failure rather than atomic logging, it must define a durable recoverable record, a detection method, and an authorized synchronous/manual recovery path. A log line or unawaited promise is insufficient. For post-commit delivery, the Proposed Baseline is a durable attempt identity recorded before sending, with an unresolved outcome discoverable after a recording failure; the concrete persistence/reconciliation protocol must be approved in that phase. No queue, background worker, or event bus is introduced. Document each implemented operation's audit event and guarantee; this table does not turn every read or authentication attempt into wedding Activity.

## 18. Centralized configuration

**Proposed Baseline:** server-only config validates typed environment categories once per relevant runtime boundary. Consumers import config accessors, not scattered `process.env`. Fail clearly for missing required configuration; do not require unused integration settings during identity-only development. Client-safe public configuration is explicitly separated; secrets never use public prefixes or cross DTO boundaries.

| Category | Needed phase |
| --- | --- |
| MongoDB connection/database identity and connection bounds | Persistence foundation |
| Canonical application origin/trusted host policy | Identity and browser mutations |
| Session/reset/invite expiry, cookie policy, token/revocation parameters | Identity/onboarding |
| Argon2id work factors and input bounds | Identity; benchmark before production |
| Durable abuse windows/thresholds and privacy-safe key derivation policy | Auth endpoints |
| Resend credentials/sender and delivery controls | Password email/invitation phase |
| Private S3 location/authorization, processing callback authentication | Media phase |
| Pagination/body/batch limits and safe observability settings | Corresponding feature phase |

These are categories, not invented environment variable names or secrets. Some values may be typed application constants rather than environment variables. Extend `.env.example` only during authorized implementation with justified names/placeholders. Do not introduce speculative YouTube API credentials for link/embed support.

## 19. Browser security and durable abuse protection

**Local preview implementation refinement — 2026-10-16:** `AUTH_ORIGIN` remains canonical. Optional comma-separated exact `AUTH_DEV_ORIGINS` applies only when both Node and application environments are development; it also supplies explicit hostnames to Next.js `allowedDevOrigins` so LAN clients can hydrate. Auth mutations require an exact allowlisted Origin and its matching Host/port, with no wildcard or forwarding-header trust. Production and test environments ignore the additional list. This supports laptop/phone preview without replacing the canonical origin or bypassing CSRF checks; host-only session cookies remain separate across addresses.

**Finalized Implementation Decisions:** HttpOnly cookies, Secure production transport, SameSite=Lax, and Origin/Host validation for cookie-authenticated mutations are the CSRF baseline. Validate against configured trusted origins/hosts, not arbitrary forwarded headers. Define missing/invalid Origin handling before endpoints; do not silently bypass checks. Native Server Action protections complement, rather than replace, the shared boundary policy. Cross-origin deployment or cookie changes require reassessment; no complex CSRF framework is selected without a concrete requirement.

Use durable MongoDB abuse counters with TTL indexes, not process-memory-only limits. Initial protected operations are login, forgot/reset password, and invitation acceptance; guest probing, upload grants, and sends gain their documented controls when implemented.

**Proposed Baseline:** atomic bucket increments with a unique policy/key/window identity and an expiry index. Check windows/expiry explicitly because TTL deletion is delayed. Derive privacy-conscious bounded keys from appropriate identity/network signals; do not store raw passwords/tokens or rely on untrusted forwarding headers. Exact keys, windows, thresholds, retention, and dependency-failure behavior need phase approval. Avoid race-prone read-then-increment counters. Platform protections may supplement durable counters; no Redis is needed.

Set restrictive referrer behavior for bootstrap pages, limit bodies before expensive work, and keep cookie/token values out of telemetry. Callback authenticity/replay checks belong to the machine boundary, not browser CSRF logic.

## 20. Email and external integrations

**Finalized Implementation Decision:** commit durable state before Resend. For an organizer invitation: validate/authorize; commit invitation and required Activity; attempt send; persist provider acceptance/failure/uncertainty. A failed send leaves the invitation valid. Admins can manually retry/resend under the approved credential and idempotency protocol. Do not roll back durable invitation state or introduce jobs/queues.

Provider acceptance is not delivery, and a timeout is not proof of failure. Do not blindly duplicate an uncertain send. Sensitive forgot/reset flows retain uniform account-safe responses regardless of account existence or email outcome. Do not mark product VIEWED from provider OPENED telemetry.

**Deferred implementation detail:** digest-only invitation material cannot reconstruct a lost raw token for later manual resend. Guest re-delivery remains explicitly Deferred. Organizer invite retry/reissue also needs a concrete credential-safe protocol before that operation is implemented. The approved manual retry requirement does not authorize storing decryptable raw tokens. A request-local raw token can support its initial post-commit send but does not solve later retries after process loss.

**Proposed Baseline:** integration adapters accept explicit safe commands and return normalized provider outcomes; domain services decide product state. S3 grants remain short-lived/scoped; Lambda callbacks bind object/attempt identity and never resurrect deleted records. YouTube support validates supported links/embeds, not a new streaming service. Media delivery, upload primitive, codecs, callback authentication details, and optional Resend webhooks remain Deferred.

## 21. Testing strategy

**Finalized Implementation Decisions:** Vitest for initial backend/domain/integration tests; Playwright later for critical browser flows. Use a real transaction-capable MongoDB replica set for persistence tests, preferably a development/CI replica set. Production stays Atlas. No test dependencies are installed by this document.

| Suite | Required evidence |
| --- | --- |
| Domain | Pure rules, capability matrix, validation, money invariants, allowed transitions; focused collaborators/stubs where suitable. |
| Repository | Actual indexes, scoped reads/writes/aggregates, conditional updates, soft deletion, transaction rollback and duplicates. |
| Tenant isolation | Two weddings; foreign resource/reference IDs cannot read, mutate, leak, or enter aggregate/join results through any entrypoint. |
| Authorization | Current membership, removed Manager with existing session, no-membership user, immutable Admin slots, guest/organizer separation. |
| API contracts | Zod errors, envelope/status, cookies, origin checks, cache privacy, idempotency, serialization and safe failures. |
| Concurrency | Competing creations/acceptances, reset/login race, duplicate RSVP/callback/payment requests; finance races when protocol is approved. |
| Browser E2E | Signup/login/reset, create wedding, partner/Manager invite, removal, guest clean bootstrap/RSVP; finance/media when implemented. |

**Proposed Baseline:** colocate pure/domain tests where useful; organize database and transport suites under `tests/integration` and `tests/contracts`, browser suites under `tests/e2e`. Use isolated test databases and fixture scopes, await cleanup, never production credentials. Test real transaction behavior rather than mocking Mongoose sessions. Add suites with actual feature behavior; do not generate empty tests or test scaffolding alone.

## 22. Index management and deployment checks

**Finalized Implementation Decision:** development auto-indexing may be enabled deliberately; production auto-indexing is disabled. Index changes use an explicit controlled process/script and deployment verification.

**Proposed Baseline deployment workflow:**

1. Review schema/index declarations and required uniqueness/partial predicates, including support collections.
2. Inspect existing data for conflicts and plan remediation before a uniqueness change.
3. Apply reviewed index operations through an authorized maintenance process against the intended database; never blindly drop indexes or run destructive synchronization.
4. Verify expected indexes/predicates and application compatibility before enabling dependent writes.
5. Deploy compatible application changes; run scoped smoke checks and observe safe operational metrics.

TTL is cleanup, not authorization expiry enforcement. Document rollback/forward recovery for incompatible changes. Hosting region, backup/restore targets, secret provisioning, and production operational procedures remain explicit deployment decisions; no Kubernetes or migration framework is implied.

## 23. Development sequence after explicit implementation approval

| Phase | Deliverable and gate |
| --- | --- |
| 1. Backend foundation | Config, error/context boundaries, Mongoose connection, scoped access conventions, controlled indexes, Vitest and real test database. No speculative feature tree. |
| 2. Identity | User normalization, Argon2id, organizer sessions, login/logout/signup, abuse counters, reset. Set lifetime/password/CSRF/race parameters first; Resend only when email is implemented. |
| 3. Onboarding and membership | Transactional wedding creation, slot invariants, partner/Manager invites/acceptance/removal, audit and post-commit delivery. Resolve resend protocol before exposing resend. |
| 4. Events and tasks | Scoped CRUD, authorized reads, validation/DTOs, audit. Resolve event status/primary deletion race before those operations. |
| 5. Guests and RSVP | Party invitations, separate bootstrap/session, portal projections and atomic embedded RSVP. Resolve re-delivery and preview gates as needed. |
| 6. Finance | Commitments/payments/derived summaries; approve serialization, correction/deletion and idempotency first. |
| 7. Communications | Explicit bounded manual audiences and send outcomes; resolve partial/uncertain recovery. No scheduler. |
| 8. Media | Direct upload, idempotent processing, authorized ready gallery; resolve media and guest-upload gates before exposing them. |

Each phase includes relevant tenant/authorization/contract tests and documentation updates. Integrate UI and later Playwright coverage as actual flows exist. This sequence is a Proposed Baseline, not authorization to start phase 1. Stop after documentation until the user explicitly approves implementation.

## 24. Deferred decisions and phase gates

No value or product outcome is selected by this register.

| Deferred item | Gate / safe treatment before resolution |
| --- | --- |
| Guest upload event eligibility, including uninvited Primary Event | Before guest upload authorization; gallery visibility is not upload permission. |
| Guest credential re-delivery | Before repeat invitation/share flows; digest-only invariant stays intact. |
| Guest session persistence/revocation/rotation mechanics | Before guest bootstrap; organizer mechanism does not decide it. |
| Guest/invite/reset cookie and lifetime/rotation parameters | Organizer cookie and fixed seven-day expiry are implemented; remaining credential settings must be selected before their endpoints. |
| Production Argon2id runtime tuning | Creation/reset length, offline blocklist, HTTP body bound and initial work factors are implemented as recorded above; benchmark the selected production runtime before launch. |
| Concurrent password-reset/login invalidation guard | Before reset/session implementation is considered complete. |
| Organizer invitation manual reissue credential protocol | Before retry/resend after raw token loss; no recoverable token storage assumed. |
| Original-image download rights | Before original grants; retention does not imply guest entitlement. |
| Authorized media delivery/cache strategy | Before delivery grants; S3 remains private. |
| Presigned PUT versus POST, byte interpretation, overwrite/version and outstanding limits | Before upload grants. Approved 25 files/25 MB boundaries are not replaced by invented values. |
| Derivative sizes/quality/codecs, retries, callback authentication and replay details | Before media pipeline; retain format and EXIF requirements. |
| Card-specific limits and processing/delivery | Before wedding-card implementation; do not apply photo assumptions. |
| Publication workflow/field | Before publication-dependent guest experience; do not add a publication-state field silently. |
| Automated invitation preview protection / VIEWED detection | Before tracking product visits; OPENED remains distinct. |
| Finance concurrency, idempotency details, source/payment correction and deletion | Before finance writes; snapshot transaction alone is insufficient for overpayment protection. |
| Event status manual versus derived | Before status behavior depends on one model. |
| Event deletion versus Primary Event reference race | Before deletion/primary operations; retain same-wedding and no-delete-current-primary rules. |
| Bulk email partial recovery, send-operation model, webhook inclusion/event set | Before relevant communication features; manual sends do not require webhook telemetry. |
| Exceptional Admin recovery | No recovery endpoint or demotion shortcut until explicitly approved. |
| Pagination sizes/cursor encoding and version/If-Match contract | Before growing-list/concurrent-update contracts; API examples are illustrative. |
| Bulk-assignment limits and removing invitations after RSVP | Before those guest operations. |
| Audit event-level atomic/recoverable policy | Before each significant mutation; no undocumented best-effort loss. |
| Rate-limit keys/thresholds/expiry/failure policy and missing-Origin handling | Before public identity endpoints; mechanisms are approved, parameters are not. |
| Retention/purge, stale media cleanup and reconciliation operations | Before corresponding cleanup/recovery capability; no background infrastructure assumed. |
| Production regions, backup/restore targets and operational settings | Before production deployment; not a blocker for isolated foundation work. |

Deferred product behavior can remain unresolved while unrelated backend foundation/identity work proceeds. When a gate is reached, obtain the explicit decision and update the relevant design documents in the implementation change.

## 25. Implementation decision register

### Combined Phase C — celebration completion, 2026-10-16

**Your Team Phase 1 (2026-10-19):** the dynamic `/settings/team` page uses existing session/current-membership guards. `SessionCheck` reads `/api/v1/team` only for this screen, revalidates on focus/history/logout and hides/unmounts protected roster content on blocking verification. `getTeamContext` in the wedding service resolves the authenticated user's ACTIVE membership; repository reads accept only its trusted scope and select ACTIVE rows from that wedding. User lookup projects names only; DTOs whitelist membership id, display name, role, Admin slot and current-user flag. Bounded reads return up to two Admins plus 50 Managers and an overflow indicator; full pagination is a future refinement. No invitation reads/writes, schema/index changes or audit writes occur. Existing Dashboard frame/navigation is reused with a current-page marker and optional Team content; the Dashboard/celebration default rendering is preserved. Admin management inputs are disabled with explicit availability copy, Managers receive no invitation/management controls and no private invitation data is loaded for anyone. No Settings overview or duplicate management route is introduced.

**Public landing account links (2026-10-19):** keep `/` public and statically rendered. A shared client provider reads the existing private/no-store session endpoint once per check and supplies presentation-only account links: anonymous → signup/Sign In, authenticated without ACTIVE membership → Continue Setup (`/auth-check`), ACTIVE member → Open Dashboard. Header/mobile/hero/closing/footer share the same state. Unknown or failed checks use a neutral Continue link to the protected routing resolver, never infer onboarding eligibility from dependency failure. Focus/pageshow/logout revalidation rejects stale responses and aborts on cleanup. No personalized HTML is put in shared caches and destination routes retain independent authorization.

- `DashboardExperience` owns initial-versus-replay presentation and a bounded opening/closing handoff. Initial entry keeps Phase B's server membership acknowledgement and optional pending-save recovery. Voluntary replay never calls acknowledgement or writes pending-save storage. Existing session/current-membership guards remain unchanged; replay uses that already-authorized wedding DTO and creates no API or data records.
- `DashboardScreen` exposes the keepsake artwork/button refs and delegates Replay to its caller. `CelebrationCard` optionally exposes its central artwork ref. SVG paths, original confetti and ring/botanical timing are unchanged. A separate static instance of the approved SVG moves between measured viewport rectangles; text/card/confetti do not shrink into the tile.
- Native Web Animations transforms run for 650ms. A 1000ms safety deadline, cancellation/rejection handling, resize/scroll/tab-hidden and motion-preference listeners ensure completion. Missing/offscreen/nonfinite geometry, unsupported animation and reduced motion admit/reveal directly; do not force a scroll to an offscreen keepsake. Opening mounts a fresh approved card sequence after arrival; closing reveals the existing Dashboard underneath, hiding only the duplicate target artwork during the handoff.
- The native dialog remains modal throughout handoff. Background stays inert/aria-hidden until completion; hidden stage controls are inert during transition. Initial focus stays on the modal container, keyboard rings remain visible, initial entry restores main-content focus, and voluntary close returns focus to Replay without scrolling. Replay Close/Escape/Back never alter acknowledgement. Existing Pause and reduced-motion CSS remain in effect.
- Session verification must also own the modal lifetime: `SessionCheck` unmounts `DashboardExperience` whenever verification blocks the page. This closes the native top-layer dialog, cancels its flight and releases the body scroll lock instead of only hiding an ancestor. Successful verification remounts from the fresh session/workspace DTO and existing pending-save hint; interruption itself does not acknowledge the celebration. Setup-form drafts remain mounted separately under the hidden/inert wrapper.
- The temporary design-review mode/props are removed. Its old URL performs a no-data redirect to independently protected `/dashboard`, where real Replay replaces review access. No new dependency, schema/index or environment configuration. Earlier Phase A/B sections are historical milestones.

### Dashboard Phase B — creator celebration integration, 2026-10-16

**Review refinement:** the modal now provides one persistent bottom Start Planning button and suppresses the embedded card CTA through an optional presentation prop. `/dashboard/celebration-preview` is an authenticated, ACTIVE-member-only development review page; it is notFound outside development before data access. It can replay the local visual sequence for review regardless of first-visit eligibility. Its Restart/Close/Start Planning callbacks do not call acknowledgement or change pending-save storage. Production Replay and shared-element transitions remain out of scope. This permits repeated UI review without resetting memberships or creating accounts.

- Explicit version 1 enrollment is inserted on new creator memberships in the existing creation transaction; no default/backfill. Eligibility also verifies ACTIVE Admin role and wedding creator identity. The session DTO exposes only a pending boolean. Legacy creators, partners and Managers are not automatically enrolled.
- `DashboardExperience` wraps the existing shell under the current session guard. A native modal dialog reuses the approved `CelebrationCard`, with real saved names/date and existing pause/reduced-motion behavior. Background content is inert/hidden; initial focus goes to the modal container without highlighting a button. The single fixed-bottom Start Planning control remains immediately available, with visible focus when reached by keyboard. Intentional entry restores focus to Dashboard content. Escape on the initial modal is an acknowledgement/Skip, not temporary dismissal.
- The Dashboard Server Action revalidates Origin/Host, session, current membership, expected wedding and creator before a separate single-document acknowledgement. Conditional update preserves the first timestamp across repeat/concurrent requests. Creation does not wait for animation or acknowledgement. No new index, collection or dependency.
- Entry immediately reveals Dashboard without waiting for animation/network completion. A pending local retry hint scoped by user and wedding prevents repeat interruption in the same browser/origin if the acknowledgement fails or navigation interrupts its response. It is never an authorization source. Server persistence remains authoritative across devices. Successful acknowledgement clears the hint; failed/pending saves provide an explicit Retry saving control. If browser storage is unavailable, current-tab entry still works, but a failed save can recur on reload until retried.
- A presentation error boundary keeps Start Planning outside the artwork failure boundary. No shared-element shrink/expand transition or voluntary replay is implemented; those retain separate review points. Phase A entries below describe the earlier milestone.

### Dashboard Phase A implementation — approved 2026-10-16

- `/dashboard` is canonical. Its dynamic Node Server Component resolves the existing organizer cookie and ACTIVE membership through `getWeddingContext`; anonymous users redirect to `/signin`, signed-in users without membership to `/auth-check`. `/workspace` redirects without data to `/dashboard`, whose guard independently authorizes access. Existing creator/returning-member handoffs now target `/dashboard`; Sign In/Sign Up retain the established `/auth-check` routing resolver. Protected routes remain private/no-store.
- `SessionCheck` retains logout broadcast, fixed session policy, response-race checks, blocking history restoration and background focus revalidation. It renders the dashboard from the private session endpoint's fresh, membership-scoped workspace DTO. No client-selected wedding/role is authorization evidence. Missing membership hides dashboard content and returns to onboarding.
- `DashboardScreen` is presentation-only. No schema, index, collection, environment variable, new package or product API was introduced. Planning sections are unavailable, not fabricated data or query-derived zeroes. No global search, notification or Quick Add behavior is simulated.
- The keepsake imports only `CelebrationArtwork` with `animate={false}` and its existing scoped stylesheet. The full card/confetti are not mounted, Replay is disabled and visibly Coming soon, and no acknowledgement/eligibility state or mutations exist. Existing celebration source and experimental worktree remain unchanged.
- Initial server authorization is outside route-level streaming loading boundaries so anonymous requests preserve HTTP redirects. The existing session-verification view handles client loading; dependency failures use the protected error/retry boundary. Calendar-day display retains explicit UTC formatting.
- Future separately authorized work must distinguish legacy weddings from eligible new creations explicitly. A missing acknowledgement alone is insufficient. Start Planning/Skip acknowledges; optional replay dismissal does not. No persistence strategy for those future decisions is selected by Phase A.

| ID | Decision | Status |
| --- | --- | --- |
| LLD-01 | Custom opaque database-backed organizer sessions; raw cookie token, persisted digest | Finalized Implementation Decision |
| LLD-02 | Argon2id; maintained Node implementation, exact tuning later | Finalized Implementation Decision |
| LLD-03 | Trim/lowercase/validate canonical organizer email; unique identity | Finalized Implementation Decision |
| LLD-04 | Zod request validation; separate domain and persistence validation | Finalized Implementation Decision |
| LLD-05 | Zero or one ACTIVE membership; signup User only | Finalized Implementation Decision |
| LLD-06 | Admin-only Manager administration including pending Manager invites | Finalized Implementation Decision |
| LLD-07 | Wedding plus creator BRIDE/GROOM Admin transaction; partner slot reserved | Finalized Implementation Decision |
| LLD-08 | Trusted WeddingScope required; private models and narrow bootstrap exceptions | Finalized Implementation Decision |
| LLD-09 | Function modules: identity, wedding, events, guests, tasks, finance, communications, media, activity | Finalized Implementation Decision |
| LLD-10 | App adapters to server entrypoints; browser-safe shared; services transport-neutral | Finalized Implementation Decision |
| LLD-11 | Service-owned transactions; shared repository session; no external side effects in retry bodies | Finalized Implementation Decision |
| LLD-12 | Service-triggered privacy-safe Activity with explicit audit guarantees | Finalized Implementation Decision |
| LLD-13 | Commit before Resend; failed delivery leaves valid invite; manual retry, no queue | Finalized Implementation Decision |
| LLD-14 | Vitest first; Playwright later; real replica-set persistence tests | Finalized Implementation Decision |
| LLD-15 | Controlled production indexes; auto-index disabled in production | Finalized Implementation Decision |
| LLD-16 | Cookie security plus Origin/Host validation CSRF baseline | Finalized Implementation Decision |
| LLD-17 | Durable MongoDB abuse counters and TTL; no memory-only distributed limits | Finalized Implementation Decision |
| LLD-18 | Exact file/type signatures, support schemas, audit matrix and phase ordering in this document | Proposed Baseline |
| LLD-19 | Unselected outcomes and parameter gates in section 24 | Deferred |

### Decisions we must make before implementation

For the first backend foundation phase only:

- Accept or refine the Proposed Baseline public module/context/repository contracts and initial support-schema/index plan when those files are introduced.
- Select the transaction-capable development/CI MongoDB test arrangement and safe configuration provisioning approach.

Before the subsequent identity endpoints, additionally set password bounds, session/reset policy, durable throttle parameters, trusted-origin handling, and the reset/login concurrency guard. No guest, finance, or media product decision blocks the initial isolated backend foundation. This document requests no secrets and authorizes no implementation.

### Resend transport configuration — 2026-10-16

Configuration-only foundation: `src/server/integrations/resend.ts` reads private `RESEND_API_KEY` and `RESEND_FROM_EMAIL` lazily, so existing identity/wedding pages do not require email settings. Native fetch submits a single-recipient plain-text message with mandatory stable provider idempotency key, no shared caching, redirects refused and a 15-second timeout. No automatic retry: network/5xx/timeout or invalid acceptance response is unknown and requires reconciliation. Only a provider message ID is returned on acceptance; provider response bodies and credentials are not logged. Future feature services still own authorization, bounded recipient selection, durable send intent/outcome history and retry reconciliation. This phase introduces no database writes, public email route, webhook or product email behavior; password recovery stays postponed.

### Phase 2A organizer invitation sending — approved 2026-10-19

The wedding domain owns invitations.ts, invitation-repository.ts, invitation-models.ts, invitation-config.ts and invitation-email.ts. Thin GET/POST/PATCH Route Handlers translate strict commands into shared services; the existing Resend transport only adds optional validated HTML alongside text. Email templates escape dynamic HTML and explicitly identify development/test, role, inviter, wedding, UTC expiry and the non-accepting preview. Existing AUTH_ORIGIN is the trusted link base, independent of request Host. INVITE_TEST_RECIPIENTS is a server-only, explicit mailbox allowlist; blank disables sends. No real participant invitation is authorized before Phase 2B.

Resolved organizer reissue protocol: generate 32 random bytes in request memory, store SHA-256 only, atomically revoke/link predecessor and create replacement plus Activity and email intent, then send once after commit. A stable provider identity is organizer-invite/<new invite ID>. Transaction retries do not send. A UUID submission identity deduplicates same-operation retries. Concurrent reissue losers return conflict, never reconstruct or resend old raw material. Failed or ambiguous sends retain the new valid invitation; Admins reconcile provider/inbox before explicitly reissuing. A crash between commit/send or send/outcome write leaves REQUESTED (unknown), with no automatic recovery job or false success claim. No membership write occurs.

Durable invitation-specific HMAC counter namespaces reuse auth_abuse_counters: default 10 attempts per organizer and 3 per normalized recipient per 3600-second fixed window, configurable with INVITE_ORGANIZER_ATTEMPTS, INVITE_RECIPIENT_ATTEMPTS and INVITE_WINDOW_SECONDS. Creation/reissue share limits and count valid-shaped authorized attempts, including conflicts/retries; failures to update counters fail closed. Revocation and listing do not send or consume email quotas. Fixed-window boundaries permit bursts. Test-only processes may explicitly increase limits for isolated fixture coverage.

Your Team enables partner/Manager email forms, synchronous submission locks, retained drafts/errors, explicit send feedback and an Admin-only paginated invitation history/list. Managers retain names/roles-only roster access and receive no invitation request/data. Membership removal remains disabled. Request-local mutation output excludes secrets. All 32 database tests and real HTTP authorization/authentication checks passed after Atlas IP access was updated. Controlled browser verification covered opposite Admin forms, persistence, truthful rejected-send status, replacement history, revoke, Manager read-only access and celebration/replay. The user approved completing development with BandhanHQ <onboarding@resend.dev> and the explicitly authorized Resend account mailbox. The original approved Gmail address did not match that mailbox; only the provider-identified mailbox was added to private INVITE_TEST_RECIPIENTS. Four real request acceptances and two token-free Resend-supported provider simulation acceptances were verified. The existing send-only key cannot retrieve event metadata (401 restricted_api_key); its permissions are unchanged. The user reported not receiving inbox emails yet. Acceptance and Dashboard reminders remain separately unauthorized; a branded verified domain is deferred to production readiness.

## Organizer collaboration modules — 2026-10-20

invitation-handoff.ts owns private cookie policy, 30-minute digest-backed context, bootstrap and pending-context detection. collaboration.ts owns authorized review, explicit transactional acceptance, removal and durable limits. collaboration-http.ts centralizes sanitized private errors. partner-reminder.ts derives opposite-slot membership and latest invitation/email state. Existing invitations.ts/repository retain issuance, revoke/reissue serialization, seven-day credential expiry and post-commit Resend dispatch.

/join renders invitation review; signup/signin consume fixed server routing while the HttpOnly cookie survives. A synchronous client lock prevents duplicate submissions; server transactions/indexes provide actual concurrency safety. Team removal requires an inline named confirmation, then revalidates the roster. Dashboard PartnerReminder replaces the existing attention notice while applicable; sessionStorage stores only a user/wedding-scoped status fingerprint, never a credential or invitation email. Focus/pageshow refresh authorized state and invalidate stale dismissals. Managers/unavailable/occupied states render the existing ordinary planning notice. The celebration component and creator acknowledgement logic are unchanged.

Verification is in collaboration.integration.test.ts, collaboration-routes.test.ts, partner-reminder.test.ts and existing invitation/auth/celebration regressions; verify-collaboration-http.ts exercises real routes with simulated email fixtures. Browser fixture provisioning accepts digests only and never sends email; browser token material exists only in test runtime memory. Real Resend sends remain explicit controlled-recipient checks.


## Approved Guests + Invitations + RSVP implementation — 2026-10-27

The owner approved the integrated implementation and resolved the previously deferred guest session, digest-only re-delivery and card limits on 2026-10-27. The current implementation decisions and contracts are recorded in [GUESTS-IMPLEMENTATION.md](GUESTS-IMPLEMENTATION.md); external setup and verification boundaries are in [GUESTS-SETUP.md](GUESTS-SETUP.md). These decisions supersede earlier implementation gates for these specific topics only. Other deferred gallery/upload/retention/product decisions remain deferred.

GuestParty represents an individual/family; event invitations and RSVP remain embedded. Guest links have no automatic expiry; distinct database-backed guest sessions expire after seven days and revalidate credential generation. Explicit reissue invalidates old links/sessions while preserving responses. Newly created parties have no usable credential until explicit issuance; digest/issuedAt are required once issued. The optional current overall JPG/PNG/PDF card is limited to 10 MiB, privately stored in S3 with immutable version-bound downloads. Counts distinguish parties, list headcount and attendance per event. ACTIVE Admins/Managers manage guest operations; guest credentials never grant organizer access. Resend durable intent/acceptance/failure/unknown outcome and signed delivery telemetry are separate from product Sent/Viewed/RSVP Received. No automatic email retry, account creation, editor, scheduled reminder or gallery upload is introduced.


**Guest email policy refinement — owner approved 2026-10-27:** deliberate organizer guest sends may target any valid recipient; the application test-address/environment gate was removed. Automated tests mock email instead of restricting manual product use. Authorization, event entitlement, abuse limits, permanent application deduplication and no-blind-retry rules remain unchanged. See GUESTS-IMPLEMENTATION.md for the current policy.
