# BandhanHQ V1 — Organizer Invitations & Team Management Manual QA

Date: 2026-10-20 (Asia/Calcutta)  
Environment: local development app at `http://localhost:3000`, built-in browser, signed-in disposable organizer fixture.  
Scope: browser-observed checks only; no source changes, database mutation, configuration changes, or cleanup.

## Executive summary

The local application was reachable and the existing organizer Dashboard and Your Team surfaces loaded successfully. The Admin Team view showed the saved wedding, occupied Bride Admin, vacant Groom Admin, empty Manager roster, invitation forms, and an honest empty Pending Invitations state. Dashboard reminder text correctly identified the missing Groom Admin and linked to `/settings/team#partner`.

The practical live-email journey was not executed because it requires submitting the authorized Gmail address to the provider, and no explicit action-time confirmation was available in this turn. The recipient inbox was not opened. Therefore invitation creation, delivery, acceptance, removal, re-invitation, Manager view, and partner acceptance remain blocked for manual browser evidence. No defect is claimed from those blocked cases.

Result: **12 PASS, 0 FAIL, 16 BLOCKED, 0 NOT TESTED, 0 AUTOMATED EVIDENCE ONLY.** Recommendation: **CONDITIONAL PASS** for the currently observed Admin Team/navigation/authentication surfaces; invitation collaboration is not ready to close from this manual pass because its end-to-end journey remains unverified.

## Test execution matrix

| Test ID | Area | Scenario | Status | Expected | Actual | Evidence |
|---|---|---|---|---|---|---|
| T01 | Access | Local app opens | PASS | App loads | Landing page loaded at localhost:3000 | Browser state |
| T02 | Dashboard | Existing organizer enters Dashboard | PASS | Saved wedding context shown | Dashboard QA wedding loaded with Palak & Rishav, 24 Dec 2026, Jaipur, India | `admin-team.jpg` / live page |
| T03 | Reminder | Missing partner reminder | PASS | Correct missing role and action | “Invite Rishav … Groom Admin”; link targets `/settings/team#partner` | Live Dashboard |
| T04 | Routing | `/workspace` compatibility redirect | PASS | Redirect to Dashboard | `/workspace` redirected to `/dashboard` | Browser URL |
| T05 | Team shell | Admin Team page | PASS | Real roster/forms/status | Bride joined, Groom not joined, Manager empty, Pending Invitations empty | `admin-team.jpg` |
| T06 | Team data | Saved names vs memberships | PASS | Distinguish saved couple from joined identity | UI explicitly says “Name saved with your wedding” and “Joined organizer” | Live page |
| T07 | Validation | Invalid Manager email | PASS | Reject invalid input without send | Native email validation rejected `bad` and showed an explanatory message | Live page |
| T08 | Pending state | Empty invitations | PASS | Honest empty state | “No invitations on this page”; no fabricated delivery data | Live page |
| T09 | Admin controls | Forms and role copy | PASS | Correct partner/Manager labels and guardrails | Groom Admin and Manager forms visible; development authorized-recipient note shown | Live page |
| T10 | Sign out | Organizer sign-out | PASS | Session ends | Returned to public landing page | Browser URL/state |
| T11 | Protected access | Signed-out Team route | PASS | Redirect to sign-in | `/settings/team` redirected to `/signin` | Browser URL |
| T12 | Auth regression | Wrong password | PASS | Uniform failure | “Email or password is incorrect.” remained on sign-in | Live page |
| T13 | Auth regression | Valid sign-in | PASS | Existing member returns to Dashboard | Correct disposable organizer returned to `/dashboard` with saved wedding | Live page |
| T14 | Live invitation | Submit Manager invite to authorized Gmail | BLOCKED | Invitation persisted and send outcome shown | Not submitted; action-time confirmation for live email transmission was unavailable | — |
| T15 | Live invitation | Submit partner invite to authorized Gmail | BLOCKED | Invitation persisted and send outcome shown | Not submitted | — |
| T16 | Delivery | Resend accepted vs delivered | BLOCKED | Provider result and inbox receipt checked | No live send/inbox access in this pass | — |
| T17 | New recipient | Sign-up through invitation and accept | BLOCKED | Context survives signup; explicit acceptance activates Manager | Requires live invitation link and inbox | — |
| T18 | Existing recipient | Sign-in through invitation and accept | BLOCKED | Existing account offered sign-in and explicit accept | Requires live invitation link and inbox | — |
| T19 | Manager permissions | Read-only roster/admin denial | BLOCKED | Manager can read roster, cannot manage invitations/roles | No joined Manager fixture available in browser | — |
| T20 | Removal | Remove Manager and revoke access | BLOCKED | ACTIVE membership removed; stale session rejected | No Manager membership available | — |
| T21 | Re-invite | Removed Manager rejoin | BLOCKED | Fresh invite/token; no duplicate active membership | Depends on T20 and live recipient | — |
| T22 | Partner slot | Groom acceptance | BLOCKED | Correct immutable Admin slot activated | No live invitation acceptance | — |
| T23 | Lifecycle | Duplicate pending/send concurrency | BLOCKED | Safe idempotent handling | Requires persisted invitation(s) and repeat submission | — |
| T24 | Lifecycle | Revoke pending invitation | BLOCKED | Old link invalidated; status updated | No pending invitation fixture | — |
| T25 | Lifecycle | Reissue invitation | BLOCKED | New token; old token invalid | No pending invitation fixture | — |
| T26 | Negative security | Invalid/revoked/expired/wrong-email acceptance | BLOCKED | Reject without membership activation | No safe browser fixture/link available | — |
| T27 | Reminder states | Pending/expired/revoked/joined/dismissed | BLOCKED | Correct state-aware Dashboard copy | Only “partner not invited” state observed | — |
| T28 | Responsive/accessibility | Team page at 1440/768/390/320, keyboard/modal | BLOCKED | No overflow and accessible controls | This pass used the existing browser viewport; exact requested viewport matrix and Manager modal evidence were not rerun | — |

## Confirmed defects

None observed in the executed scenarios.

## Full journey assessment

The Admin-side entry point is coherent and correctly scoped: the Dashboard reminder routes to one Team destination, the Team page uses the saved wedding and membership data, and signed-out access is protected. The actual invitation lifecycle is unresolved by this pass because the authorized recipient email was not submitted and the Gmail inbox was not inspected. Provider acceptance must not be treated as delivery; no delivery claim is made.

## Security and data observations

The browser showed no raw invitation token, password, cookie, or API key. The Team page explicitly states that invitations do not activate membership and distinguishes saved couple names from joined organizer identities. Transaction atomicity, digest storage, expiry, concurrency, and cross-wedding isolation were not manually proven here; any existing automated evidence remains separate from this browser report.

## Visual and accessibility review

The observed Admin page presented clear role cards, responsive-looking stacked invitation sections, readable status copy, and native email-field validation. This pass did not claim the full responsive matrix, screen-reader behavior, modal focus containment, or Manager-specific presentation because the required fixtures/viewports were not exercised.

## Test data inventory

- Existing disposable organizer: `bandhan-dashboard-qa-1792141158120@example.com` (password omitted).
- Wedding: `Palak & Rishav — Dashboard QA`, 24 December 2026, Jaipur, India.
- Membership state: creator is Bride Admin; Groom position vacant; no Manager membership created by this pass.
- No invitation, membership, or account was deleted.
- No live email was sent in this pass.

## Recommendation

**CONDITIONAL PASS — Minor issues or environmental limitations remain.** The tested Admin Team shell, reminder, routing, validation, sign-out, protected access, and authentication regression checks behaved correctly. Before closing the organizer-collaboration milestone, run the live invitation journey with the one authorized Gmail after confirming the action-time send, then inspect the received link and exercise acceptance, Manager authorization, removal, re-invite, and delivery-state handling.
