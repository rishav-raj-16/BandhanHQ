# BandhanHQ manual authentication QA — 14 October 2026

Environment: local running http://localhost:3000, Codex in-app browser, manual UI interactions. Fresh pass only; no prior result is treated as proof for this pass. Forgot/reset password excluded by user. Email verification excluded by current approved V1 design. /auth-check is the only implemented protected confirmation page; dashboard and wedding workflows are not implemented. No code changes.

Test accounts: original bandhan-qa-20261014@example.com and newly created bandhan-qa-fresh-20261014@example.com. Accounts retained; passwords omitted from this report. Both sessions were logged out at the end.

## Confirmed defect

**D01 — Medium (P2): Open tab retains authenticated success UI after logout elsewhere.**

1. Sign in in tab A.
2. Open http://localhost:3000/auth-check in tab B of the same browser; verify authenticated success.
3. Log out in tab A.
4. Observe tab B without reloading.

Expected: tab B updates to logged-out UI or redirects to login. Actual: tab B still displays Authentication successful and Log Out. Reproduced twice. Refreshing B redirects to login, and repeated logout in B safely returns home. This is a stale UI/session-awareness defect; continued authorized access was not demonstrated. Explicit foreground-focus-triggered synchronization was not separately verified.

![Stale success screen after logout](stale-tab-after-logout.jpg)

## Executed scenarios and limits

| ID | Status | Reproduction steps | Expected | Actual |
|---|---|---|---|---|
| L01 | Pass | Submit empty login | Require email | Required-field prompt; email focused |
| L02 | Pass | Enter bademail and submit | Reject malformed email | Missing @ prompt |
| L03 | Pass | Enter valid email; leave password empty; submit | Require password | Required-field prompt; password focused |
| L04 | Pass | Enter wrong password for original account | Deny access with uniform failure | Email or password is incorrect; stayed on login |
| L05 | Pass | Submit unknown account | Same failure as wrong password | Email or password is incorrect |
| L06 | Pass | Toggle Show then Hide | Reveal then mask same password | Input type text then masked; labels toggled |
| L07 | Pass | Submit original valid credentials with Enter | Authenticate | Reached /auth-check and Authentication successful |
| L08 | Pass | Submit padded uppercase fresh-account email with exact password | Normalize email | Successful login |
| L09 | Pass | Append space to valid fresh-account password; submit | Do not silently trim password | Incorrect-credentials rejection; exact password then succeeded |
| L10 | Pass | Observe pending and completed login | Loading feedback; prevent repeated submit during request | Signing in; fields/button disabled; restored on failure; error cleared during retry |
| S01 | Pass | Submit empty signup | Require Name | Required-field prompt; Name focused |
| S02 | Pass | Fill Name only; submit | Require email | Email focused with required validation |
| S03 | Pass | Use bademail; submit | Reject malformed email | Missing @ prompt |
| S04 | Pass | Fill Name/email; submit without password | Require password | Password focused with required validation |
| S05 | Pass | Fill password; leave confirmation blank; submit | Require confirmation | Confirmation focused; account not created |
| S06 | Pass | Use short, then 14-character matching passwords | Reject below 15 characters | 15–128 character error |
| S07 | Pass | Use matching 129-character passwords | Reject above 128 characters | 15–128 character error remained |
| S08 | Pass | Use valid password and different confirmation | Reject mismatch | Passwords must match exactly |
| S09 | Pass | Use spaces-only Name with otherwise valid details | Reject empty normalized name | Check your name, email, and matching passwords |
| S10 | Pass | Use passwordpassword in both fields | Reject common password | Password blocklist message |
| S11 | Pass | Toggle signup password and confirmation Show/Hide | Independent reveal/mask controls | Both reached input type text; both toggled back to Show |
| S12 | Pass | Register uppercase/space-padded original email with a different password | Reject canonical duplicate | Could not create account; sign-in/other-email guidance |
| S13 | Pass | After duplicate attempt log in with original password | Existing credentials remain valid | Successful original-account login |
| S14 | Pass | Register fresh email with valid Name and matching passwords | Create and automatically authenticate | Authentication successful at /auth-check; no verification step |
| S15 | Pass | Log out then log in to fresh account | Account is persisted and usable | Successful re-login |
| S16 | Pass | Submit exact 15- and 128-character passwords using existing email | Length validation allows inclusive limits; duplicate still rejected | Both reached server request and returned duplicate guidance. This validates acceptance by form, not new-account persistence at those lengths |
| S17 | Pass | Observe pending signup | Disable repeated submission while creating | Creating account; fields, toggles and button disabled |
| T01 | Pass | Refresh signed-in protected page | Keep valid session | Verifying session then Authentication successful |
| T02 | Pass | Create second tab at /auth-check in same browser | Share existing browser session | Authenticated without credentials |
| T03 | Pass | Close secondary tab; create another at /auth-check while signed in | Keep session after tab closure | Authenticated without credentials |
| T04 | Pass | While signed in navigate directly to /login | Redirect to protected page | URL /auth-check |
| T05 | Pass | While signed in navigate directly to /signup | Redirect to protected page | URL /auth-check; session verified after refresh |
| T06 | Pass | Click Log Out | End current session and leave protected page | Returned to homepage |
| T07 | Fail | Sign in; open second protected tab; log out in first; inspect second without reload | Other open tab should update to logged-out state | Second tab still said Authentication successful and displayed Log Out; reproduced twice |
| T08 | Pass | Refresh stale second tab after first-tab logout | Deny authenticated access | Redirected to /login |
| T09 | Pass | Click Log Out in stale tab after session was already revoked | Handle repeated logout safely | Returned to homepage |
| T10 | Pass | While logged out navigate directly to /auth-check | Redirect to login | Redirected to /login |
| T11 | Pass | Use Back after logout | Do not restore usable authenticated page | First sequence showed login; later sequence signup |
| T12 | Pass | Use Forward after logged-out Back navigation | Do not regain protected access | Homepage |
| U01 | Pass | Inspect login/signup at actual narrow viewport; measure DOM width | Readable forms without horizontal overflow | 458px client and scroll widths; controls visible through vertical scrolling |
| U02 | Pass | Inspect desktop login and protected page in secondary tab | Readable layout and controls | Desktop layout rendered normally |
| B01 | Blocked | Request exact 320px viewport | Validate 320px layout | Override did not take effect; actual width remained 458px |
| B02 | Blocked | Separate browser/profile session independence | Fresh profile requires its own login | Only same in-app browser session used; no separate browser/profile tested |
| B03 | Blocked | Seven-day expiry/full browser restart | Validate expiry and restart persistence | Not executed in this manual session |
| B04 | Blocked | Offline/database-outage recovery and throttle thresholds | Verify reliable recovery and limits | Not deliberately induced; earlier-turn temporary-service-unavailable result was not reproduced in this pass |
| B05 | Blocked | Complete keyboard-only/accessibility coverage | Verify full focus order and assistive behavior | Enter submission and validation focus verified; full accessibility audit not performed |
| B06 | Blocked | Successful creation at exact 15/128 lengths and Unicode supplementary-character boundaries | Verify persistence and Unicode counting | Only inclusive form acceptance against existing email checked; Unicode boundary cases not executed |

## Evidence

- successful-login.jpg — valid sign-in result.
- stale-tab-after-logout.jpg — D01 stale authenticated display.
- login-narrow-458px.jpg and signup-narrow.jpg — narrow layout observations.
- login-desktop.jpg — desktop sign-in layout.

The blocked entries are limits, not passes or confirmed product defects. Manual checks do not establish server-side tenant isolation, cookie security, CSRF handling, expiry behavior or concurrency correctness. No forced outage, database modification, credential reset, source fix, or automated API test was performed.
