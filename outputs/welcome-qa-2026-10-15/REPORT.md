# BandhanHQ welcome-screen manual QA — 15 October 2026

Tested the running http://localhost:3000 site through the in-app browser. Reviewed docs/PROJECT-STATUS.md for current scope: new welcome at /auth-check, canonical /signin, current organizer name, coming-soon Create Your Wedding, session protection and cross-tab sign-out. This is a manual UI pass, not source review or an automated test run. No code changes or account creation. Existing original and fresh QA accounts used; both left signed out. Passwords omitted.

Result: 20 Pass, 0 confirmed Fail, 4 Blocked/coverage limits. Earlier stale cross-tab logout defect did not reproduce in either normal or modal-open scenario. No reproducible defect confirmed in this welcome-page pass.

| ID | Status | Steps | Expected | Actual |
|---|---|---|---|---|
| W01 | Pass | Sign in using original test account | Show new protected welcome | Welcome title and page at /auth-check; no old authentication-success screen |
| W02 | Pass | Inspect header for original organizer | Display actual identity | Bandhan QA and Signed in |
| W03 | Pass | Click Create Your Wedding | Open documented placeholder | Wedding onboarding is coming soon dialog |
| W04 | Pass | Press Escape in modal | Dismiss and return focus | Dialog closed; Create Your Wedding focused |
| W05 | Pass | Reopen; click Keep exploring | Dismiss safely | Returned to welcome; session remained usable after refresh |
| W06 | Pass | Reopen; click Close dialog | Dismiss safely and restore focus | Dialog closed; primary action focused |
| W07 | Pass | Activate primary button with Enter | Support keyboard activation | Coming-soon dialog opened |
| W08 | Pass | Refresh protected welcome | Revalidate and preserve session | Verifying your session then correct name and welcome |
| W09 | Pass | Open second tab at /auth-check | Share browser session | Welcome without another login |
| W10 | Pass | Leave modal open in tab A; Sign Out in tab B | Remove protected welcome and modal in A | Both tabs redirected to /signin |
| W11 | Pass | After logout open /auth-check directly | Require authentication | Redirected to /signin |
| W12 | Pass | Sign in with fresh test account | Use new account identity | Bandhan QA fresh; did not display original name |
| W13 | Pass | Open protected welcome in second tab after account switch | Use current identity | Bandhan QA fresh in second tab |
| W14 | Pass | While signed in open /signin | Redirect to welcome | Returned to /auth-check |
| W15 | Pass | While signed in open /signup | Redirect to welcome | Returned to /auth-check |
| W16 | Pass | Click header logo then browser Back | Navigate home and restore protected page with current identity | Home at /#top; Back restored welcome with Bandhan QA fresh |
| W17 | Pass | Normal Sign Out while other welcome tab open | End session in both tabs | Both showed /signin; earlier stale authenticated UI not reproduced |
| W18 | Pass | Back after logout then open protected URL | Do not restore usable authenticated welcome | Sign In; direct /auth-check also redirected to /signin |
| W19 | Pass | Inspect full desktop layout and artwork | Readable intact layout; no horizontal overflow | Desktop client/scroll width both 1265px; heading, CTA, features, guidance, ring artwork intact |
| W20 | Pass | Inspect narrow layout from header to footer | Readable stacked layout without horizontal overflow | Client/scroll width both 458px; features wrap; artwork and footer reachable by scrolling |
| W21 | Blocked | Complete modal focus-trap audit | Verify Tab and Shift+Tab stay in modal | Keyboard probing encountered transient session revalidation and modal teardown; focus-trap outcome inconclusive, no confirmed defect |
| W22 | Blocked | Real wedding creation and field validation | Proceed to onboarding | Not implemented by approved current scope; CTA is intentionally coming soon, not a defect |
| W23 | Blocked | Exact 320/390px layouts, reduced-motion preference, mouse-hover animation and full screen-reader audit | Verify each independently | Not executed; observations cover actual 458px and 1265px widths only |
| W24 | Blocked | Restore historical account A page from browser cache after signing in as B | Show B identity without A leakage | Account switch and new-tab identity passed, but exact historical cache-restoration sequence not established |

## Evidence

![Desktop welcome](welcome-desktop.jpg)

![Narrow welcome](welcome-narrow.jpg)

Additional screenshots: coming-soon-dialog.jpg, protected-after-signout.jpg.

## Limits

No server-side persistence, tenant isolation, expiry, failure injection, invite acceptance, or production behavior was verified. Wedding creation is intentionally a placeholder; no wedding was created. The welcome screen has no data-entry fields, so no welcome-form validation exists to exercise. Modal keyboard focus cycling was inconclusive; do not interpret that as a pass or confirmed accessibility bug. No full signup regression was repeated in this welcome-only pass.
