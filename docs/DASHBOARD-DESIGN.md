# Design System: BandhanHQ Planning Home

Stitch-oriented design specification, approved scope 26 October 2026. Reference: project `4921241033130565611`, Organizer Dashboard `efd9471f8b4c42c08d51cb3e1cb8e760`. Screenshot and HTML were retrieved through Stitch for analysis; no generated template or remote stylesheet is embedded in the app.

## 1. Visual theme and atmosphere

A calm, populated wedding planning home: balanced daily-workspace density (6/10), deliberate main/supporting asymmetry (5/10), restrained motion (2/10). Borrow Stitch's compact overview metrics, date tiles, inset rows and coherent card headers. Adapt it to real feature availability rather than its illustrative buttons, counts and typography artifacts. Preserve the approved celebration keepsake and Replay choreography as the personal moment in the supporting column.

## 2. Color palette and roles

- Warm ivory canvas `#FCF8F7`, white surfaces `#FFFFFF`, charcoal-plum body `#302629`.
- Royal Plum `#6B2D5C` for navigation, links, important icons and task progress; deep plum `#501644` for identity/headings.
- Champagne `#F5EADB` and gold ink `#795824` for event/date/Primary accents and celebration framing.
- Warm muted text `#806B76`, borders `#EADFE3`, soft row tint `#FCF7F9`.
- Sage `#3C734C` on `#EDF4E9` for ongoing/confirmed status; rose `#9C4548` on `#FBE9E8` for overdue/high priority. Every status also has a written label.

The existing user-approved plum/gold identity overrides the skill's generic one-accent/neutral-palette defaults. No neon glows or decorative gradient text.

## 3. Typography rules

Retain local Outfit headings and Plus Jakarta Sans body, not remote font imports. Wedding title 28–40px with controlled tracking; panel headings 17–19px; event names 15–18px; task names 14–15px; supporting metadata 10–12px. Numbers use tabular figures and a clear 31–36px overview scale. Long names/titles wrap within minmax(0,1fr) columns. The celebration's existing Bree Serif display face/artwork remains untouched; it is an approved isolated brand exception.

## 4. Component styling

Four compact overview metrics under the wedding banner: Events, Guests invited, Confirmed RSVP, Open tasks. In the real Dashboard only implemented counts are numeric; unfinished modules show em dashes/Coming soon. Module failures are unavailable, never fabricated zeroes. Real counts and detailed previews share one private overview read.

White 14–15px-radius panels with 20–24px internal gutters. Card headers consistently pair an icon/title/subtitle with a restrained module link or availability label. Event rows use month/day tiles, explicit manual status, time/zone, venue and Primary label. Tasks use an inset progress container, bounded rows and wrapping metadata. No interactive-looking fake checkboxes. Partner reminder copy occupies the left flexible column; Review/Dismiss are grouped at the far right.

Future RSVP/vendor/activity cards remain quieter than working modules. Finance reserves a stable three-metric structure with unavailable values. The sample-only preview fills the same components with coherent illustrative values and clearly labels the page and sections. Sample controls do not perform real module mutations.

## 5. Layout principles

Retain the shared sidebar/header and saved wedding banner. Overview strip below the banner, partner reminder next, then roughly 1.85:1 main/supporting grid. Main: Events, Tasks, Finance. Support: Celebration keepsake, RSVP, Vendors, Guest experience, Activity. The largest useful information belongs to Events/Tasks; no oversized empty illustrations for unimplemented sections.

Desktop content cap 1560px, 22px section gaps, 36px outer gutters. Tablet narrows gutters and main/support ratio. Under 768px the content becomes one column, ordered Events → Tasks → Celebration → RSVP → Vendors → Finance → Guest experience → Activity. Overview metrics use the explicitly approved two-column mobile grid, overriding generic single-column skill rules for these compact counters. Forms/actions use accessible touch areas; no horizontal overflow at 320px.

## 6. Motion and interaction

Existing celebration entrance/replay/flight and reduced-motion behavior are preserved. Overview cards use only subtle hover border/shadow feedback; no infinite pulses, count-up fiction or distracting stagger. Loading/error/empty/completed states retain section structure. Native progress is semantic and inset. Unfinished modules have no dead primary actions. Only the local development preview uses sample data; production cannot render that route.

## 7. Anti-patterns

No invented wedding data in real views, fake budget cap, guest entitlement assumptions, payment processing, search/notifications/Quick Add without backing functionality, broken image assets, placeholder event counts derived from the first page, full-card edge-to-edge progress, unclipped long text, duplicate reads per summary widget, new UI framework, or automatic preview seeding. No celebration replacement, permission changes, commits or deployment without explicit owner authorization.
