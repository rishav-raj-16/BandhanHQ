# BandhanHQ Engineering Instructions

This repository implements **BandhanHQ**, formerly documented in some engineering files as **Make My Marriage**. Treat those legacy product-name references as referring to the same V1 product unless a document explicitly says otherwise.

## Read the design documents before implementing

The canonical engineering context is under `/docs`:

1. `docs/01-PRD.md` — V1 product scope, user behavior, permissions, acceptance boundaries, and deferred product decisions.
2. `docs/02-ARCHITECTURE.md` — system architecture, trust boundaries, security model, major flows, service boundaries, deployment, and reliability assumptions.
3. `docs/03-DATABASE-DESIGN.md` — MongoDB/Mongoose collections, invariants, indexes, lifecycle, concurrency, and persistence rules.
4. `docs/04-API-DESIGN.md` — server interaction model, authorization, validation, error semantics, idempotency, pagination, media/email callbacks, and representative contracts.
5. `docs/05-LOW-LEVEL-DESIGN.md` — implementation-level modules, types, schemas, functions, state machines, and code organization.

Do not rely on this file as a substitute for the relevant design document. Use it as a routing and guardrail file.

## How to resolve requirements

- Preserve all requirements marked **Finalized**.
- Treat **Proposed Baseline** as the preferred engineering direction, but allow refinement when implementation evidence justifies it and the product behavior does not change.
- Do not silently implement behavior marked **Deferred**. Stop and surface the decision if implementation requires it.
- Later technical documents may refine implementation details, but they do not override Finalized product behavior without an explicit decision.
- For product behavior or scope, use the PRD.
- For system/security boundaries, use Architecture.
- For persistence invariants, use Database Design.
- For request/response and interaction contracts, use API Design.
- If two documents appear to conflict, do not guess. Identify the conflict and ask for a decision before encoding it in production code.

## V1 product boundaries

Do not add functionality outside the approved V1 scope unless explicitly requested.

Key V1 boundaries include:

- Bride and Groom are the two Admins.
- Managers have the same operational wedding-management access as Admins except only Admins may add/remove Managers.
- Bride/Groom Admins cannot remove or demote each other.
- Guests do not have accounts.
- One invitation credential represents one guest family/party.
- RSVP is event-specific and available only for invited events.
- Primary Wedding Event visibility never grants RSVP entitlement.
- All valid wedding guests may view all ready gallery albums/photos across events.
- Guest photo-upload event eligibility is Deferred unless a later approved decision resolves it.
- Email communication uses Resend.
- YouTube Live is the only livestream integration in V1.
- There is no WhatsApp or SMS integration.
- There is no fixed wedding-wide budget.
- BandhanHQ records financial commitments and payments; it does not process or transfer money.
- There is no vendor marketplace/discovery system.
- There is no accommodation, flight, hotel, or transportation-management module.
- There are no granular Manager permission scopes.
- There are no scheduled/background reminder jobs in V1.
- There is no AI feature requirement in V1.
- There is no separate microservice backend, Redis, Kafka, Elasticsearch, Kubernetes, or WebSocket requirement in V1.

## Approved technical stack

- Next.js App Router
- TypeScript
- Vercel
- Modular monolith
- MongoDB Atlas
- Mongoose
- Private AWS S3 for media
- AWS Lambda for image processing
- Resend for email
- YouTube Live links/embeds
- Email/password organizer authentication

Do not introduce a separate Express/Fastify backend without an explicit architecture change.

## Multi-tenancy and authorization

- Every wedding-owned operation must be scoped by a trusted server-derived `weddingId`.
- Never trust a client-supplied role, membership, ownership claim, or `weddingId` as authorization evidence.
- Every privileged organizer operation must resolve the current ACTIVE membership so removed Managers lose access immediately.
- Cross-wedding identifiers must not leak the existence of resources.
- UI visibility is not an authorization boundary; enforce capabilities server-side.

## Guest access

- Guest invitation URLs use a high-entropy bearer credential only for bootstrap.
- Store only a digest/hash of the guest credential, not the raw token.
- After validation, establish a protected/revocable HttpOnly guest session and redirect to a clean token-free URL.
- Subsequent guest portal, RSVP, gallery, and upload requests use the guest session and revalidate the relevant party/wedding authorization.
- Never place personalized organizer or guest responses in shared/public caches.

## Finance rules

- Store monetary values in integer minor units (paise), never JavaScript floating-point rupee values.
- Vendor financials include agreed amount, recorded payments, remaining balance, and pending/upcoming installments where defined.
- Overall finance views are derived from authoritative vendor/expense/payment records.
- Do not create an overall wedding-budget cap or remaining-budget calculation.
- Vendor payments must feed overall expense/financial views without duplicate entry.

## Media rules

- Media bytes upload directly from the browser to private S3 using scoped, short-lived authorization.
- Do not proxy large image bytes through Next.js application request bodies.
- Lambda produces browser-friendly derivatives while originals are retained according to the approved media design.
- Photo upload and photo readiness are distinct states.
- Processing must tolerate duplicate and out-of-order S3 notifications and remain idempotent.
- Accepted guest image formats include JPEG, PNG, WebP, HEIC, and HEIF within the approved limits.
- Derivatives should strip location-sensitive EXIF metadata.
- Original retention does not automatically grant guests original-download permission.

## API and server implementation

- Keep authorization and business rules in shared server-side modules used by all entry points.
- Prefer Server Components for authorized reads where appropriate.
- Prefer Server Actions for same-origin organizer mutations when an explicit HTTP contract is unnecessary.
- Use Route Handlers for auth, guest/public interactions, callbacks/webhooks, upload grants, and operations needing explicit HTTP/idempotency semantics.
- Keep stable application error semantics and uniform login failure messaging.
- Use bounded pagination for growing collections; do not load an entire large gallery into one response.
- Preserve idempotency and concurrency rules described in the API and database documents.

## Data-model constraints

- `users` contains organizer identity/credentials, not wedding role.
- Wedding role belongs in `wedding_memberships`.
- A V1 organizer has at most one active wedding membership.
- `Wedding.primaryEventId` represents the optional Primary Wedding Event.
- Guest RSVP lives in the bounded `eventInvitations[]` structure on the guest party as defined by Database Design; do not add a separate RSVP collection in V1.
- Photo metadata records are the durable media records; image bytes stay in S3.
- Use transactions only where the approved design requires true multi-document invariants.
- Follow approved soft-delete and historical-attribution rules.

## Implementation discipline

Before writing code for a feature:

1. Read the relevant sections of the PRD.
2. Read the matching Architecture section.
3. Read the matching Database/API sections.
4. Identify Finalized, Proposed Baseline, and Deferred decisions involved.
5. Implement the smallest solution that satisfies the approved V1 behavior.
6. Add tests for authorization, tenant isolation, validation, and important invariants.
7. Do not invent missing product behavior to make a screen or endpoint convenient.

When a feature touches a Deferred boundary, leave a clear TODO only if the code can remain correct without selecting an outcome. If an outcome is required to proceed, ask for the product/architecture decision instead of choosing silently.

## Naming and examples

- Product name: **BandhanHQ**.
- Some source documents retain the former name **Make My Marriage**; do not create a second product or namespace because of this.
- When sample couple names are needed, use **Palak & Rishav**.

## Documentation maintenance

Read `docs/PROJECT-STATUS.md` for the current development state and update it alongside meaningful changes or explicit pauses/postponements. Keep it focused on execution progress; do not populate its pending section with the full product backlog or Deferred design decisions. It does not override the canonical design documents. Distinguish UI previews from implemented and verified product behavior.

When an approved implementation decision changes a documented Proposed Baseline or resolves a Deferred decision, update the relevant Markdown design document in the same change or explicitly note why documentation is intentionally unchanged.

Do not rewrite Finalized requirements merely to match an implementation shortcut.
