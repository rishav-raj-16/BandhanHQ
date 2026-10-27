# Guests + Invitations + RSVP — manual QA handoff

Use an isolated test wedding and clearly named QA parties. Do not import real contact lists or send real invitations during automated/manual development checks. Never paste invitation credentials into reports, chat, screenshots or issue trackers. Test organizer invitations separately; guest links do not create memberships.

## Main workflow

1. Sign in as an ACTIVE Admin. Open Guests. Verify current wedding only, real counts, empty state where appropriate, no fictional product records. Guests and Invitations & RSVP sidebar links should work. Existing Events, Tasks, Your Team and celebration replay should still work.
2. Add a party without email: party/contact name, four people, family side, private notes. Select two real events; give one an allowance of two and leave the other at four. Saving must not send mail or create an account.
3. Edit on its focused screen. Type complete Unicode names continuously without losing focus. Cancel returns to the guest list; saved edits persist after refresh. Try zero/fractional/negative/oversized counts and duplicate event assignments.
4. Expand Details within that party, without a duplicate panel elsewhere. Verify contact/notes/assigned events/status. Create a secure link. Copy it immediately. Confirm later regeneration clearly warns that old links/sessions stop working.
5. Open the link in a separate browser/profile if possible. It should redirect to clean `/invitation`, need no signup, show the correct couple/family and own invited events, and expose no organizer controls, other parties, private notes or guest contacts.
6. If an uninvited Primary Event exists, verify only basic name/date/time and an eligible YouTube link; no private venue/address/description/RSVP. Other uninvited events must be absent.
7. Attend event A with two people, decline event B. Confirm each saves independently. Try attendance above allowance and non-integer values; UI/server reject. Confirm saved states survive refresh/reopening.
8. Update event A to one attendee. Open organizer Invitations & RSVP, Refresh: verify one attending person for A, zero for B, one declined party for B. The party has four people on the list; do not confuse that with event attendance or add repeated event attendance into unique guests.
9. Correct A operationally as an Admin, then as an ACTIVE Manager. Verify updated guest response and audit history. Reduce allowance below the recorded attendance: explicit conflict, no truncation. Remove an assignment with a response: explicit conflict until corrected to Pending.
10. Reissue the link, using the warning. The old link and existing guest session must fail; new link works and responses remain. Revoke access: all links/current sessions fail safely, historical responses remain. Reissue intentionally to regain access. Test random malformed/unknown links and expired sessions. A valid link can bootstrap a new session after session expiry.

## Guest list and bulk

11. Search by name/contact/email; filter side and invitation state. Apply event+RSVP filter and ensure both conditions match the same event. Paginate beyond 30 parties without duplicates. Verify summary counts describe the whole active wedding list, not the loaded page.
12. Import CSV with required headers `displayName,primaryContactName,defaultInvitedCount`. Optional headers: email,phone,relationship,side,notes. Test quoted comma/newline/Unicode, blank optional email, invalid counts/emails, unknown/duplicate headers, duplicate parties, malformed quoting, >100 rows, >256 KiB. Invalid input must not partially validate/send. Valid import outcomes are per row, no automatic emails.
13. Exact party name/contact/email duplicates conflict, while differently named parties sharing an email remain valid. Repeating the same submitted import/create operation should not create duplicate rows.
14. Select up to 25 parties and bulk-assign a real event. Existing assignments/responses remain, per-party outcomes are shown. Cross-wedding/unavailable event IDs must fail. Over-limit or duplicate party IDs must be rejected.
15. Selected reissue/email supports up to ten parties with an explicit invalidation warning. Verify email-less parties have a truthful failure and still support copied secure links. All outcomes must be individual; no blanket “delivered” message.

## Email (requires explicit controlled recipient and appropriate configuration)

16. With test mode and a controlled allowlisted mailbox, issue and send once. Verify a plain recipient email, existing branded sender, correct private link and development subject. ACCEPTED means submitted, not inbox delivery; check Spam manually and confirm receipt separately.
17. Duplicate/concurrent SEND of the same generation must produce at most one provider request, including beyond 24 hours. Confirmed 4xx rejection is FAILED; timeout/5xx/lost response is UNKNOWN. No blind retry. Reissue only explicitly after reviewing provider status and the invalidation warning.
18. Configure the signed webhook following GUESTS-SETUP.md. Verify delivered/bounced/complained/failed/delayed telemetry. OPENED must not set product Viewed. A true invitation-page visit may set Viewed. Replay a signed callback: no duplicate processing. Forged/changed/stale signatures fail. Older delivery events must not overwrite newer state. A signed tagged callback can reconcile UNKNOWN submission without sending again.
19. Manual organizer sends may target any valid recipient; no application test-recipient/environment gate remains. Automated test runs must mock transport rather than send actual guest email. Prior GUEST_EMAIL_MODE/GUEST_TEST_RECIPIENTS settings are ignored. Verify existing authorization, send limits and duplicate-send protections remain.

## Storage (blocked until owner-configured private AWS S3)

20. With no S3 settings, optional upload should show an honest unavailable/setup state; digital invitation, copied links and RSVP still work.
21. After approved setup: JPG/PNG/PDF up to exactly 10 MiB succeeds through browser→S3 directly, not a large Next.js request. A guest/anonymous user cannot request an upload grant. Removed Manager cannot grant/complete/remove. Foreign wedding reservation ID is unavailable.
22. Reject >10 MiB, mismatched size/type, invalid file signature, expired authorization and missing bucket versioning. An invalid replacement must keep the old card. Concurrent valid replacements must conflict rather than silently overwrite a newer current card.
23. Every valid guest of that wedding may download the one overall current card, independent of event assignments. Public S3 URL must deny access. Authorized links are short-lived, version-bound attachments; PDFs never render inline. Replacement/removal makes new grants reflect the current state. Already-issued read URLs may remain valid for their 60-second lifetime.

## Security, regression and usability

24. Guest credential/session never opens organizer Dashboard/APIs; organizer cookie alone never authorizes guest RSVP. Cross-wedding party/event/card IDs do not reveal resource existence. Remove a Manager and test all guest management operations immediately.
25. Two windows edit the same party/RSVP: different stale changes conflict and cannot overwrite the winner. Same-state RSVP retry is safe. Lowering allowances/credential revocation/event deletion racing with RSVP must preserve authorization/count rules.
26. Verify HttpOnly/SameSite cookies, Secure production cookies, separate guest/organizer names, no-store/private headers and no-referrer bootstrap. Database/log/audit records must contain digests, not raw link/session tokens. Origin-forged mutations and abuse limits must fail safely.
27. Check desktop, tablet and 390/320px layouts, keyboard labels/focus, loading/empty/error states, long unbroken Unicode names and email addresses. Optional card unavailability must not block other features.
28. Dashboard shows party count/list headcount/parties responded and separate per-event attendance, with working links. Events/Tasks previews, partner reminder alignment and Replay Celebration remain. No misleading Guest RSVP “coming soon” label.

## Executed evidence versus remaining checks

Implementation browser pass covered isolated party creation, event override, link bootstrap/clean redirect, actual guest RSVP and independent decline, operational correction, current reports/Dashboard, revocation denial, disabled unconfigured upload, and responsive measurements. Automated Atlas tests cover authorization, tenant isolation, removed Manager, expiry/reissue, concurrency, counts, imports, mocked provider outcomes, real signed callbacks, mocked S3 invariants and audit rollback. Real AWS IAM/CORS/upload/download, hosted webhooks and fresh real mailbox receipt remain unverified. Exhaustive cross-browser/assistive-technology and every manual case above remain tester work; do not equate this checklist with all-manual-cases-passed.
