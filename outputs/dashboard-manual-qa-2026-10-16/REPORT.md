# Dashboard and celebration manual QA — 16 October 2026

Tested running http://localhost:3000 using the in-app browser. Current PROJECT-STATUS.md consulted for scope; prior implementation-agent test claims were not counted as this pass. No source changes, automatic test runs, resets, direct database writes or service-failure injection.

**Result: 34 Pass, 0 confirmed Fail, 4 Blocked/coverage limits.** No visible crash observed in executed cases.

## Fixtures and final state

Legacy fixture: original organizer bandhan-qa-20261014@example.com and Palak & Rishav — Manual QA 16 Oct wedding created earlier in this chat. Its saved date/location/role matched prior manual evidence and it did not get automatic celebration.

New disposable organizer: bandhan-dashboard-qa-1792141158120@example.com (display name Dashboard QA). Created one wedding: Palak & Rishav — Dashboard QA, 24 December 2026, Jaipur, India, Bride Administrator. Initial celebration was acknowledged through Start Planning. Fixture retained; no password saved in report. Browser left signed in at this new Dashboard for review. A pre-existing signed-in Test account was initially present; it was signed out without editing its wedding.

## Steps, expected and actual

| ID | Status | Steps | Expected | Actual |
|---|---|---|---|---|
| R01 | Pass | Sign in existing legacy wedding organizer | Skip onboarding and automatic celebration | Direct Dashboard with saved Manual QA wedding; no initial modal |
| R02 | Pass | Open /workspace | Compatibility redirect | /dashboard |
| R03 | Pass | Create disposable organizer through signup | Create identity and show Welcome | Welcome offered Create Your Wedding |
| R04 | Pass | Welcome → Create Your Wedding; submit valid Bride/couple/title/date/location | Create wedding and enter Dashboard experience | /dashboard with initial creator celebration |
| D01 | Pass | Inspect legacy Dashboard and compare prior saved fixture | Correct persisted identity | Manual QA title, Palak/Rishav, 16 December 2026, Udaipur India, Groom Administrator |
| D02 | Pass | Inspect new Dashboard | Use newly saved wedding and organizer role | Dashboard QA organizer; Palak & Rishav — Dashboard QA; 24 December 2026; Jaipur India; Bride Administrator |
| D03 | Pass | Inspect navigation and every module status | Honest unavailable states | Events/Guests/Tasks/Vendors/Expenses/Invitations/Live Streams/Gallery/Guest Portal/Activity/Settings marked Soon; finance values Not available yet; no invented counts or transactions |
| D04 | Pass | Use Dashboard link and mobile Wedding menu disclosure | Navigation works | Dashboard link resolves; menu expands/collapses with status-labelled items |
| C01 | Pass | Create eligible wedding | Show creator celebration using saved details | Congratulations Palak & Rishav; December 24 2026 |
| C02 | Pass | Refresh initial celebration before Start Planning | Retain pending initial celebration | Modal reopened after refresh |
| C03 | Pass | Reload pending initial modal and inspect Start Planning before clicking | Immediately usable while animation runs | Enabled at first observation; click accepted without waiting for animation completion |
| C04 | Pass | Click Start Planning | Enter Dashboard and focus main | Modal dismissed; dashboard-content MAIN focused; scrollY 0 |
| C05 | Pass | Refresh after Start Planning | Persist acknowledgement behavior | No Start Planning or automatic modal |
| C06 | Pass | Sign out then later sign in new creator | No automatic replay | Dashboard directly; zero open dialogs or Start Planning buttons |
| K01 | Pass | Replay on legacy and new weddings repeatedly | Keep replay available with correct details | Multiple successful open/close cycles; saved date and names correct |
| K02 | Pass | Replay → Back to Dashboard | Return safely | Dashboard returned; Replay focused |
| K03 | Pass | Replay → Close | Return safely | Dashboard returned; Replay remained usable |
| K04 | Pass | Replay → Escape | Return safely | Dashboard returned; Replay focused |
| K05 | Pass | Repeat replay dismissals then refresh | Do not restore initial celebration behavior | No automatic replay; acknowledgement effects remained stable. Database write counts were not inspected |
| A01 | Pass | Observe initial/replay modal opening focus | Container-first focus | Dialog container focused rather than automatic CTA outline |
| A02 | Pass | Initial modal Shift+Tab from container; Tab from Start Planning | Contain focus in controls | Reverse reached Start Planning; forward wrapped to Pause |
| A03 | Pass | Replay Shift+Tab from Close; Tab forward | Contain reverse/forward focus | Back to Dashboard then Close |
| A04 | Pass | Settled replay Close → Tab repeatedly | Cycle controls only | Pause animation → Back to Dashboard → Close; no background controls |
| A05 | Pass | Pause then Play animation | Expose state-changing controls | Label changed to Play with pressed state; returned to Pause after resuming. Motion cessation not measured frame by frame |
| A06 | Pass | Dismiss replay on mobile | Return focus without unwanted page scroll | Replay focused; scrollY remained 870.4000 before/after close |
| T01 | Pass | Sample opening SVG handoff at desktop | Expand from keepsake toward full artwork | 8 screenshots/geometry samples: moving SVG width 92 → 289 → 427 → 455px, then full artwork; page scroll stable |
| T02 | Pass | Sample closing handoff including final landing | Shrink cleanly with no final full-size flash/jump | 10 screenshots/geometry samples: moving SVG approx 441 → 221 → 125 → 102 → 95 → 92px, then only 92px keepsake. No final full-size flash seen in sampled images |
| T03 | Pass | Compare keepsake rect/scroll during and after closing | No layout shake or unwanted scrolling | Keepsake x 1033.8375, y 354.5500, width 358.9625, height 186.3000 unchanged across 10 samples; scrollY 82.4000 unchanged despite scrollbar restoration |
| L01 | Pass | Inspect mobile Dashboard/menu/replay at verified 390×844 | Usable mobile layout at 100% scale | Scale 1; controls accessible; no horizontal overflow observed; screenshot saved |
| L02 | Pass | Inspect desktop at verified 1440×900 | Usable desktop layout at 100% scale | Scale 1; sidebar/card/footer/CTA readable and reachable; sampled handoff landed stably |
| G01 | Pass | Sign Out in peer while replay open | Revoke session, close modal and redirect peer tabs | Initiator public homepage; replay tab /signin |
| G02 | Pass | While signed out open /dashboard, /workspace, /create-wedding | Require sign-in | All /signin |
| G03 | Pass | Submit empty login then wrong password for new account | Validation and uniform failure | Required email focus; Email or password is incorrect |
| G04 | Pass | Sign in with correct new credentials | Return existing member to Dashboard | Dashboard directly with correct saved wedding |
| B01 | Blocked | Reduced-motion manual run | Verify reduced-motion presentation | Connected browser exposes viewport/visibility but no supported motion-preference override; system settings not altered |
| B02 | Blocked | Acknowledgement failure/access/retry | Dashboard remains usable and retry works | No supported selective request-failure control; no source/service/database manipulation performed |
| B03 | Blocked | Exact 320px run | Verify narrowest breakpoint | Requested override did not apply; measured width remained 1440. Saved screenshots renamed as additional desktop evidence |
| B04 | Blocked | Exhaustive frame-by-frame and cross-browser verification | Prove no flash on every frame/device | Only sampled screenshot/DOM geometry checks and one in-app browser performed; no physical-device or screen-reader audit |

## Transition evidence

`opening-0.jpg` through `opening-7.jpg` and `opening-geometry.json` sample expansion. `landing-0.jpg` through `landing-9.jpg` and `landing-geometry.json` sample shrink/landing. Keepsake DOM rectangle stayed identical while root client width changed when the scrollbar returned. No final full-size flash was seen in the sampled closing screenshots. This is bounded sampling, not a full video/frame guarantee. An attempted animation-frame sampler was unsupported in the read-only browser evaluation scope; evidence instead uses sequential real screenshots and read-only DOM measurements.

## Screenshots

![Initial celebration](initial-celebration.jpg)

![Dashboard after later sign-in](later-signin-dashboard.jpg)

Additional: legacy-dashboard.jpg, new-dashboard.jpg, mobile-menu.jpg, mobile-replay.jpg, final-dashboard.jpg, additional-desktop-dashboard.jpg, additional-desktop-replay.jpg. The latter two are not 320px evidence.

## Material limits

Reduced motion, acknowledgement failure/retry and 320px remain unverified. Signup was checked through successful new-organizer creation rather than repeating every previously tested password boundary. Pause/Play labels and pressed state were checked; motion cessation and reduced motion were not claimed as full visual proofs. UI persistence after refresh/sign-in establishes acknowledgement behavior but not exact internal database state or absence of redundant writes during replay. No server-side tenant-isolation, race, seven-day expiry, production, physical-device or complete screen-reader claims are made.
