# Wedding creation manual QA — 16 October 2026

Environment: local running http://localhost:3000 in the in-app browser. Manual UI interactions only. Current docs/PROJECT-STATUS.md consulted for expected implemented scope. No code edits, automated tests, database inspection or cleanup.

Result: 30 Pass, 0 confirmed Fail, 4 Blocked/coverage limits. No visible crash observed during the executed cases; this is not a guarantee for all inputs or failures.

## Created test data

Existing original organizer: bandhan-qa-20261014@example.com. Created and retained one wedding titled **Palak & Rishav — Manual QA 16 Oct**, couple Palak & Rishav, main date **16 December 2026**, destination Udaipur, India, creator **Groom · Administrator**. Leading/trailing spaces supplied in the form were normalized in the displayed saved results. No partner invitation or second wedding was created. Existing fresh QA account was used only for isolation/navigation checks and retains no wedding from this pass. Original organizer is left signed in at the saved workspace for review; passwords omitted.

## Observations

- A full form refresh clears the unsubmitted draft. Leaving via Back to Welcome and returning with browser Back also restored an empty form. No draft persistence requirement was established, so this is a usability observation, not a confirmed defect. A save-draft or unsaved-change warning could be considered if desired.
- The final screen is the saved temporary workspace, with Your wedding workspace is ready and A beautiful beginning. The separate celebration animation is intentionally inactive according to current project status.
- Initial generic date fill did not survive rerender; the supported native date-value entry did, updated the live summary, and persisted correctly. This was treated as a tool-interaction limitation rather than an app defect.

## Scenario record

| ID | Status | Reproduction steps | Expected | Actual |
|---|---|---|---|---|
| 01 | Pass | Sign in with original existing QA credentials | Welcome for organizer without membership | Welcome at /auth-check; correct name |
| 02 | Pass | Click Create Your Wedding | Open functional second screen | /create-wedding form opened |
| 03 | Pass | Submit completely blank form | Reject missing role, names, title and date; focus first invalid | All five required errors; Bride role focused |
| 04 | Pass | Select Bride, then Groom | Mutually exclusive explicit permanent seat | Only one selected; explanatory creator/partner text shown |
| 05 | Pass | Enter Palak and Rishav | Suggest couple-based title and update summary | Palak & Rishav’s Wedding generated |
| 06 | Pass | Customize title then change bride name | Preserve custom title | QA Custom Celebration unchanged |
| 07 | Pass | Click Use suggested name | Restore current couple suggestion | Suggestion restored using current Unicode bride name |
| 08 | Pass | Enter Devanagari plus flower emoji bride name | Display without breaking UI | Name and suggested title rendered correctly; no creation with Unicode fixture |
| 09 | Pass | Submit whitespace-only names/title | Reject empty normalized fields | Three required-text errors; bride name focused |
| 10 | Pass | Use 121 characters for both names/city/country and 161 for title; submit | Reject values beyond limits | 120/160-character errors for every overlength field |
| 11 | Pass | Use exact 120 characters in names/city/country and 160 title; leave date blank; submit | Text validation accepts inclusive maxima; date still required | Only date error; exact-limit database persistence not tested |
| 12 | Pass | Keep optional city and country blank during invalid required-field cases | Do not require optional location | No destination-required errors; blank-location successful creation not tested |
| 13 | Pass | Enter 2024-02-29 via supported native date control | Accept real past leap day in form/summary | 29 February 2024 displayed; no past-date submission performed |
| 14 | Pass | Enter today 2026-10-16 | Accept today in form/summary | 16 October 2026 displayed |
| 15 | Pass | Enter future 2026-12-16 | Accept and format future date | 16 December 2026 in summary and final persisted workspace |
| 16 | Pass | Enter Udaipur and India; edit both | Update live destination preview | Udaipur · India shown |
| 17 | Pass | Enter harmless <b>QA & Celebration</b> title | Render literal input in summary | Literal angle-bracket text appeared; not a complete injection/security audit |
| 18 | Pass | Switch to second same-browser form tab, return to first | Retain mounted first-tab draft | Role, names, title, date and destination retained |
| 19 | Pass | Click Back to Welcome | Return safely before creation | Welcome displayed; no wedding created by navigation |
| 20 | Pass | Inspect form at actual 458px and 1265px widths | Readable responsive form with no horizontal overflow | Client width equaled scroll width at both widths; vertical scrolling reaches fields |
| 21 | Pass | Submit valid padded text and future date with Groom role | Create one test wedding; show pending feedback | Creating your workspace; fields/role/button disabled, then /workspace |
| 22 | Pass | Inspect created workspace | Match submitted normalized details and creator role | Palak & Rishav — Manual QA 16 Oct; Palak & Rishav; 16 December 2026; Udaipur, India; Groom · Administrator |
| 23 | Pass | Refresh workspace | Reload persisted data | Same title/date/couple/location/role returned |
| 24 | Pass | Refresh second tab originally open at setup after creation | Resolve existing membership | Redirected to /workspace |
| 25 | Pass | After creation open /create-wedding, /auth-check, /signin and /signup | Bypass repeat onboarding and retain existing workspace | All four redirected to same workspace with unchanged title |
| 26 | Pass | Sign out with second workspace tab open | End current session across tabs | Initiating tab public homepage; peer /signin |
| 27 | Pass | While logged out open /create-wedding and /workspace | Require sign-in | Both redirected to /signin |
| 28 | Pass | Sign in as fresh QA organizer with no membership; open /workspace | Do not show original organizer wedding | Welcome with Bandhan QA fresh; /workspace redirected to /auth-check |
| 29 | Pass | Sign out fresh organizer; sign in original organizer again | Return directly to saved workspace | /workspace displayed original test wedding; no setup required |
| 30 | Pass | Inspect final welcome/completion message | Confirm successful setup consistent with implemented scope | Your wedding workspace is ready and A beautiful beginning; planning features described as future |
| 31 | Blocked | Enter impossible 2027-02-29 | Reject nonexistent calendar date | Supported input method rejected value before app submission; app-level impossible-date validation not independently executed |
| 32 | Blocked | Exact 320/390px, all browsers/devices and full accessibility audit | Verify independently | Actual observations at 458px and 1265px only; complete keyboard/screen-reader audit not performed |
| 33 | Blocked | Simultaneous conflicting final submissions and network/database failure recovery | Prove concurrency/rollback/retry correctness | Not induced; only returning-member redirects and disabled pending controls checked manually |
| 34 | Blocked | Animated celebration/dashboard following creation | Verify complete animation/planning flow | Current project status says animation inactive and full dashboard unimplemented; observed persisted temporary workspace as expected |

## Evidence

![Created workspace](created-workspace.jpg)

Other evidence: required-errors.jpg, filled-form.jpg, form-desktop.jpg, workspace-desktop.jpg, returning-member-workspace.jpg.

## Limits

Manual UI results do not establish transaction atomicity, database uniqueness, server-side authorization completeness, CSRF, expiry, race safety, or production behavior. Optional destination acceptance and maximum text lengths were checked at form-validation level; successful creation used ordinary names/title and both destination fields. Impossible date input was rejected by the browser-control method before application submission. No destructive actions, production deployment, invitations, real personal data or messaging were involved.
