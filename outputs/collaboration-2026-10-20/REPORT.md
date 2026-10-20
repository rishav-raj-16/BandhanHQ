# BandhanHQ organizer collaboration completion report

Date: 2026-10-20. Ready for development review; human inbox delivery and the received-email walkthrough remain unconfirmed. No commit, merge, push or deployment.

## 1. Delivered behavior

- Invitation review shows the wedding, couple, inviting Admin, intended email, role and expiry. Opening/reviewing never creates a User, activates membership or consumes the invitation.
- Signup/signin return to review while a live pending invitation handoff exists. Acceptance is a separate authenticated action. Wrong accounts can switch without changing membership; other-wedding users and occupied Admin positions are safely blocked.
- Explicit acceptance activates Bride Admin, Groom Admin or Manager membership in the existing wedding. Successful acceptance enters `/dashboard`, survives refresh/subsequent sign-in, and never opts the recipient into creator celebration.
- ACTIVE Admins can remove Managers with a named confirmation. Users and historical attribution remain. Removed Managers can authenticate but have no wedding workspace; old accepted links cannot restore access. A fresh invitation and explicit acceptance reactivate the original eligible Manager membership row.
- The existing Dashboard attention area now offers a server-derived opposite-partner reminder and existing Team deep link. It distinguishes vacant/revoked, pending, expired, definite send failure and uncertain result. Occupied slots, Managers and unavailable state expose no invitation action. Dismissal is session-only, organizer/wedding scoped and invalidated by a changed server fingerprint.
- Existing invite/revoke/reissue, creator Welcome/Create Wedding/celebration, keepsake and Replay remain. No role conversion, extra Admin, occupied Admin replacement, Admin removal, guest workflow, new provider or domain requirement was added.

## 2. Security and transactions

Invitation credentials remain 32 random bytes with SHA-256 storage and seven-day expiry. Links use the URL fragment. After client startup the fragment is removed and submitted to the same-origin handoff endpoint. A separate random handoff is set in a 30-minute host-only HttpOnly SameSite=Lax cookie; production adds Secure and the `__Host-` prefix. MongoDB stores only handoff/invitation digests and references. TTL cleanup is backed by application expiry checks. No raw credential is put in authentication query parameters, redirect inputs or session/local storage.

Acceptance requires a live organizer session, possession of the credential through the handoff, canonical invited-email matching, no conflicting ACTIVE wedding membership, and an unoccupied target Admin slot. It takes the same Wedding revision lock as issue/revoke/reissue/removal. Membership insertion/reactivation, invitation consumption and required Activity commit together. Unique wedding/user, ACTIVE-user and ACTIVE-Admin-slot indexes remain the final race guards. Audit failure rolls all changes back. Duplicate acceptance by the accepted user is idempotent only while the matching membership remains ACTIVE. Success clears the handoff cookie. Consumed/non-pending handoffs do not reroute ordinary authentication.

Removal rechecks ACTIVE Admin membership inside the locked transaction and targets only a same-wedding Manager membership. Cross-wedding IDs return 404; Admin removal and Manager management attempts are rejected. Removal and required Activity are atomic. Reactivation preserves original membership ID/join date and previous removal attribution in Activity, clears current removal fields, and cannot convert an existing role.

New mutations enforce exact same Origin/Host and strict input. Credentials/roles/wedding ownership come from server context, never client claims. Private responses use no-store and no-referrer. Durable limits: bootstrap 30 per trusted network, acceptance 10 per user, removal 20 per user, each per 15-minute window. Existing auth/invitation limits remain. Redirect destinations are fixed local paths. Internal errors are sanitized.

## 3. Routes

| Route | Behavior |
| --- | --- |
| POST `/api/v1/organizer-invites/handoff` | Validate fragment credential; private cookie; no consumption |
| GET `/api/v1/organizer-invites/review` | Authorized, whitelisted invitation review |
| POST `/api/v1/organizer-invites/accept` | Explicit transactional acceptance; fixed Dashboard destination |
| DELETE `/api/v1/team/managers/[id]` | Scoped ACTIVE Admin-only Manager removal |
| GET `/api/v1/team/partner` | Scoped Admin-only reminder state |
| `/join` | Real recipient review/acceptance, replacing Phase 2A informational preview |
| Auth signup/login and `/auth-check` | Preserve live pending invitation context; otherwise original routing |

Existing Team, invitation management and generic validity-preview routes remain compatible.

## 4. Verification

| Check | Final result |
| --- | --- |
| Local Vitest | **210 passed**, 30 files; 43 database tests intentionally skipped in this command |
| Real Atlas integration runner | **43 passed**, five files, isolated `bandhanhq_test`; mocked provider |
| TypeScript | Passed; production build also completed TypeScript |
| ESLint | Passed with zero warnings |
| Production build | Passed; new routes emitted as dynamic server routes |
| HTTP collaboration | Passed real signup/login/handoff/accept/removal/reinvitation routes with simulated email fixtures |
| HTTP authentication regressions | Passed ordinary signup/login, uniform failures, CSRF, logout, independent sessions |
| Indexes | All ten invitation/email/handoff indexes verified in development and test, additive only |
| Whitespace review | No whitespace errors; existing repository CRLF normalization warnings only |

`tests/wedding/collaboration.integration.test.ts` covers no activation from opening/signup; digest-only handoff; new-user signup and existing-user signin; wrong email, anonymous and other-wedding rejection; both Bride/Groom slots; Manager activation; occupied slot; missing/invalid/expired/revoked/replaced/used credentials; expired handoff; concurrent/idempotent acceptance; audit rollback for acceptance and removal; acceptance versus revoke/reissue races; competing wedding creation; immutable Admins; Manager denial; cross-wedding removal; immediate removed access loss; same-row reinvitation; session revocation; rate limiting; and all reminder server states.

`collaboration-routes.test.ts` covers CSRF, strict bodies, fixed destinations, private cookie/response policy, safe errors, cookie-derived authority and denied removal. `partner-reminder.test.ts` covers server-state copy, no Manager fetch, unavailable/occupied/stale tenant suppression, session dismissal/remount, organizer/wedding scoping and meaningful state changes. Existing 193 local regressions and 32 Atlas regressions remain included.

An initial production build found a widened string type in a new test fixture; the fixture was corrected and the complete build/typecheck passed. No application code changed after the final successful database suite and build. Later changes are documentation/evidence only.

## 5. Browser evidence

Actual isolated preview at `http://127.0.0.1:3001`, real Atlas persistence, simulated delivery for independent fixture identities:

- Anonymous invitation → signup → token-free READY review → explicit accept → correct Manager Dashboard, with no creator modal.
- 390px review/Team layout, approximately 49px acceptance target, no horizontal overflow. Desktop 1440px review/Team/Dashboard also checked without overflow.
- Manager Team roster read-only, no email fields or management controls.
- Admin named removal confirmation → active roster refresh → removed user signin → Welcome; old accepted link rejected.
- Fresh link → wrong-account warning → Switch account → existing-user signin → explicit keyboard acceptance → correct Dashboard after refresh. Same-row reactivation independently verified by DB/HTTP tests.
- Accepted link shows already-joined Dashboard navigation rather than creating another grant.
- Reminder dismissal and refresh behavior checked, with unchanged creator Replay opening/closing into Dashboard. The late-mounted partner deep link was corrected and verified on desktop/mobile (target approximately 100px from the viewport top after session verification). Backend/local tests cover all reminder states; no claim that every rare state was manually displayed.

Screenshots:

- [Anonymous review](invitation-review-anonymous.jpg)
- [Ready after signup](invitation-ready-after-signup.jpg)
- [Mobile review](invitation-review-mobile.jpg)
- [Manager mobile Dashboard](manager-dashboard-mobile.jpg)
- [Manager read-only mobile Team](manager-readonly-team-mobile.jpg)
- [Named removal confirmation](manager-removal-confirmation-mobile.jpg)
- [Team after removal](admin-team-after-removal-mobile.jpg)
- [Removed Manager Welcome](removed-manager-welcome.jpg)
- [Old link rejected](removed-manager-old-invitation.jpg)
- [Wrong account](invitation-wrong-account.jpg)
- [Ready after signin](invitation-ready-after-signin.jpg)
- [Already joined, desktop](invitation-already-joined-desktop.jpg)
- [Manager desktop Dashboard](manager-dashboard-desktop.jpg)
- [Live test invitation status, desktop](admin-team-live-invite-desktop.jpg)
- [Partner reminder](partner-reminder.jpg)
- [Desktop partner reminder](partner-reminder-desktop.jpg)
- [Partner deep link, desktop](partner-deep-link-desktop.jpg)
- [Partner deep link, mobile](partner-deep-link-mobile.jpg)

Browser limitation: one early automation snapshot included an already-consumed, removed-access fixture link in navigation metadata before hydration stripped the fragment. It could not grant access; the check was corrected to wait for completed cleanup. Saved evidence and this report contain no credentials. Browser fixtures use explicit token possession and normal account/email checks; fictional addresses are not treated as independently verified inbox ownership. No physical-device, exhaustive screen-reader or multi-inbox delivery claim.

## 6. Resend and human inbox check

Sender remains **BandhanHQ <onboarding@resend.dev>**. Recipient remains the explicitly authorized account mailbox **rishabhraj291@gmail.com**, passed as a plain address. The previously approved other Gmail differs from the Resend account and remains subject to its restriction. No domain/provider/security configuration change was made.

One fresh development Manager invitation replaced the prior pending test Manager link. The server returned HTTP 200 and: “Invitation created. Resend accepted the email request; inbox delivery is not yet confirmed.” The Team page displays PENDING and “Provider accepted · Delivery unconfirmed.” The old link is revoked. No automatic retry was attempted. Subject: **[BandhanHQ Development Test] Your wedding invitation**. At the pre-send check the permitted mailbox had no User or ACTIVE membership in the isolated test database; no real mailbox account was created by the agent.

Actual inbox receipt and clicking that received email remain **unconfirmed**, not passed. Automated multi-identity delivery is mocked; browser/HTTP fixtures do not send email. Required production work remains configuring a verified branded domain/sender and separately verifying real delivery when ready; acceptance logic does not require replacement.

## 7. Exact manual one-mailbox journeys

Keep the isolated preview running on **127.0.0.1:3001**. The retained QA Admin tab is a disposable Bride Admin in the test database; it is not your real Admin identity. Existing private QA credentials stay in ignored local files and are not included here.

**A — New User**

1. Check the permitted Gmail inbox/spam for the latest development invitation above. Use the latest email; the previous pending Manager link was replaced. Do not share its link/token.
2. Open it on this computer in a separate private browser window, leaving the Admin tab available. It points to the isolated local preview, so another device needs an explicitly approved accessible origin rather than assuming localhost is reachable.
3. Review the saved wedding and Manager role. Choose **Create an account**, using the invited Gmail and a password you choose. If you have already registered during your own test, use Sign in instead; do not delete an account to force this branch.
4. Confirm signup returns to review. It has not joined yet. Click **Accept invitation**.
5. Verify the existing wedding Dashboard, Manager role, refresh persistence, no automatic creator celebration and read-only Your Team.
6. In the Admin tab, open Your Team, find that newly joined Manager, choose **Remove Manager**, read the named warning and confirm. Never remove/reset a Bride/Groom Admin.
7. Refresh/navigate in the Gmail window. Wedding access must be gone; ordinary signin remains available and leads to Welcome. The old email must not reactivate access.

**B — Existing User**

1. As the same test Admin, issue a **new Manager invitation** to the permitted Gmail after removal. This sends one new development email; do not blindly retry if the result is uncertain.
2. Sign out in the Gmail window. Open the newest received email, choose **Sign in**, and use the existing Gmail account/password.
3. Confirm return to review and choose **Accept invitation** explicitly.
4. Verify the same existing wedding Dashboard, Manager role and refresh/subsequent signin. The original membership row reactivates; no duplicate identity, membership or creator celebration is created.

If email does not arrive, record delivery as unconfirmed and inspect the provider/inbox before manually choosing reissue. Do not bypass recipient limits or retrieve/share raw credentials from storage. The implemented multi-identity lifecycle is already independently covered by mocked-delivery DB/HTTP/browser tests.

## 8. File inventory and preserved work

New milestone modules: `src/server/wedding/{collaboration,collaboration-http,invitation-handoff,partner-reminder}.ts`; new handoff/review/accept Route Handlers; `src/app/api/v1/team/{partner,managers/[id]}/route.ts`; `src/components/dashboard/partner-reminder.tsx`; `src/components/wedding/remove-manager.tsx`; `src/app/join/review.css`; three new collaboration/reminder test files; `scripts/{verify-collaboration-http,provision-collaboration-browser}.ts`; this evidence folder.

Updated existing feature files: invitation models (handoff and Activity enums), shared invitation DTOs, join page/review client, invitation email template/copy, Team controls, SessionCheck roster refresh listener, Dashboard attention wrapper/styles, auth login/signup routes/forms, auth-check routing, private join headers and database test runner. Canonical docs 01–05, development setup and project status record the approved milestone and manual procedure.

Prior Phase 2A/Team/landing/auth/celebration working-tree changes were already present and preserved. No wholesale reset, existing-data deletion, role migration or credential/TLS/connection-string alteration was performed. Only additive indexes, isolated retained fixtures and the explicitly authorized replacement invitation were written externally. Existing suites clean up only their own new disposable fixtures; collaboration fixtures are retained. No unresolved implementation blocker remains within this development scope; human received-email verification remains outstanding.
