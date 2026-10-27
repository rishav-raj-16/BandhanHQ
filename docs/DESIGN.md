# BandhanHQ visual design system

### Dashboard planning home — approved 2026-10-26

The Dashboard-specific specification is [DASHBOARD-DESIGN.md](DASHBOARD-DESIGN.md), based on the retrieved Stitch organizer reference and existing BandhanHQ brand. Compact four-metric strip; right-aligned reminder actions; asymmetric main/support columns; real date-tile event previews and inset task progress; preserved celebration keepsake/Replay. Future sections retain stable, quiet layouts. Dummy figures appear only in a labeled development preview. Other feature shells retain their established styles.

## Tasks & Planning — approved 2026-10-26

**Approved interaction refinement:** Add/Edit replaces the main Tasks content with a focused form; shared sidebar/header remain. Statistics, filters and checklist are absent during editing. Back/Cancel/Escape returns to retained filter/list state and entry scroll/focus. Details expands within the selected task card (one at a time), adding description/history/actions without repeating the card's existing fields. Delete confirmation stays in that expanded card. Quick complete/reopen stays on the row. Dirty drafts use a native accessible in-app discard dialog for internal exit/navigation and the browser's standard protection for refresh/close; unchanged drafts exit without warning. Browser Back first returns to the checklist. Saved rows receive a brief gold highlight with a reduced-motion alternative. No separate detail panel above the list.

Reuse the shared Dashboard frame, local Outfit/Jakarta fonts, Royal Plum, Champagne Gold and warm ivory. Use one clear heading/Add Task action, compact global counts/progress, All/My Tasks, practical filters and a readable checklist. Rows show status, written priority, readable due date, overdue text, assignee and event; never rely on color alone. Inline create/detail/edit panels have visible labels, 44px controls, stable focus, Escape/Close and explicit soft-delete confirmation. Removed assignments/deleted events are labeled for reassignment without losing context. Small status/error feedback remains user-facing. No categories, stock tasks, decorative cover photos, Kanban or separate nested dashboard. Stack forms and task metadata at narrow widths; keep Details below the content on phones. Dashboard replaces only the Tasks Coming Soon card with actual progress and a bounded incomplete-task preview.

## Live Streams — central organizer setup, 2026-10-23

Use the existing Dashboard navigation and ivory/plum/gold palette at `/live-streams`. A clear event selector and optional YouTube fields sit beside a compact explanation of broadcast setup and event-based privacy; stack them on mobile. Configured-link cards show event attribution and Open YouTube/Manage actions, never pretend Live or Broadcasting status. Load more events explicitly rather than hiding pagination. Create/Edit Event no longer contains YouTube inputs. Existing event details may show a saved stream; sidebar Live Streams is the setup destination. No external video/embed is loaded automatically.

## Events — approved scope, 2026-10-23

Reuse the Dashboard frame and active Events navigation. Ivory/plum/champagne surfaces contain a chronological two-column card list (one on phones), intentional empty state and inline create/edit/details panels. Use existing local fonts, visible labels, named deletion confirmation, manual status badges, Primary badge/explanation, date/time-zone labels and honest future Guest integration copy. No stock event counts or fake cover photos. Use 44px controls, visible keyboard focus, responsive wrapping and clear save/error feedback. Guest venue privacy is explained without implying an anonymous public event page.

## Approved wedding creation celebration

The user approved the isolated celebration prototype and authorized transfer of its reusable visual component to local `dev` on 15 October 2026. Preserve the compact ivory rounded card, plum Bree Serif congratulatory heading, champagne accents, circular interlocking metallic rings with outward-aligned diamonds, sculpted heart, fuller botanical bouquet and date panel. Motion includes synchronized text/ring assembly, botanical reveal, diamond twinkles and organic full-viewport confetti rain. Maintain reduced-motion behavior and an accessible motion stop control. The illustration is code-native SVG; the additional heading font is locally hosted with its license. See [integration notes](CELEBRATION.md). This is approved visual design, not implementation of wedding creation or dashboard behavior.

## Protected welcome screen — Luxury Edition

Approved artwork motion: the arch draws in, rings approach from opposite sides, diamond tops settle into place, and decorative details fade in last. Fine mouse pointers produce a restrained tilt and a soft gold highlight; pointer exit restores the resting position. Touch devices retain only the entrance sequence. Reduced-motion preferences disable the entrance, tilt and highlight. No animation package is used.

Selected Stitch screen: `d9a632c212e643ae9cebce2ee307c3a9` in project `4921241033130565611`. Implemented on 15 October 2026 at the existing `/auth-check` destination. Preserve its warm ivory canvas, plum heading with gold italic emphasis, framed decorative arch and interlocking rings, signed-in header and quiet supporting highlights. Both rings have diamond tops to match the brand. Use existing Outfit/Jakarta fonts and local SVG artwork, with a single-column mobile layout and accessible existing coming-soon dialog. The account name is server-derived; Sign Out reuses real session revocation. Create Your Wedding is currently a UI preview only, not wedding onboarding. No perpetual motion or new design dependencies are required.

## Reference and scope

The approved visual reference is Stitch project `4921241033130565611`, screen `fcfdefb8fedf43d6ba3376768ae0000a`, titled **BandhanHQ — Where Every Wedding Comes Together (V1 Verified Final)**. This records the landing-page implementation choices approved by the user on 12 October 2026. Product behavior remains governed by [the PRD](01-PRD.md) and the canonical engineering documents. The page is a public marketing preview, not an implementation of organizer or guest workflows.

The StitchDesign workflow's generic taste rules are subordinate to the user's approved existing design. Retain its plum/gold palette, feature-card grid, centered setup heading, and restrained movement rather than replacing them with a new aesthetic.

## 1. Visual theme and atmosphere

Warm, calm, precise wedding coordination. An asymmetric hero pairs a left-aligned headline with a sample workspace. Alternate warm canvas and white sections, using generous whitespace and orderly software previews. Keep the final Stitch section order; allow an improved footer. Example couple: Palak & Rishav.

## 2. Color palette and roles

- Canvas: `#FFF8F8`, warm near-white.
- Surfaces: `#FFFFFF`, elevated panels and cards.
- Royal plum: `#6B2D5C`, primary buttons, icons, and brand.
- Deep plum: `#501644`, headings, selected filters, and closing section.
- Champagne: `#F5EADB`, quiet highlights and status backgrounds.
- Gold ink: `#795824`, legible accents on light surfaces.
- Body ink: `#302629`; muted text: `#6F6266`; dividers: `#EADFE3`.
- Success: `#286633` on `#EAF4E9`. Color accompanies text, not the sole indication of state.

## 3. Typography

Self-host Outfit variable for headings and Plus Jakarta Sans variable for body/controls through `next/font/local`, with font-display swap. Bundled SIL Open Font Licenses accompany the files. Fluid hero type spans approximately 36–55px; section headings approximately 29–38px. Use tabular numeric figures for financial amounts. Mobile explanatory body copy is at least 14px; smaller labels are reserved for illustrative preview metadata.

## 4. Component styling

Panels have 12–16px corners, thin warm borders, and diffuse plum-tinted shadows. Buttons use 8px corners, visible focus rings, and 44px minimum height. Badges include text. Sample controls must not simulate successful product writes. Unbuilt account/legal/contact destinations open a native, accessible Coming soon dialog with focus containment, Escape dismissal, and focus restoration.

## 5. Layout and responsive behavior

Content max-width is 1184px with 32px desktop outer margins and 18px mobile margins. The hero and collaboration sections use two columns on desktop, one below 768px. Four-column feature/setup grids collapse to two on tablet and one on mobile. Photos collapse to one column on mobile. Financial tables scroll inside a labeled focusable region; the document itself must not overflow. Navigation collapses to a toggled mobile menu.

## 6. Motion and interaction

Short CSS transitions for button feedback, modest card elevation, and photo hover scale. No perpetual movement, animation framework, or real-time collaboration claim. Respect prefers-reduced-motion. Section links navigate to actual anchors. Gallery filters operate only on three local sample photos and show accurate counts and an empty state.

## Organizer login — approved direction, 2026-10-13

**Signup extension, 2026-10-14:** `/signup` uses the same shared auth shell, brand panel/rings, local logo/fonts, white form card, palette, spacing, buttons and mobile collapse. Heading: “Start your wedding journey.” Fields: name, email, password and confirmation, with separate visibility toggles, password guidance, Create Account, and Sign in link. Start Your Wedding links now reach signup. Password recovery remains a coming-soon control. No additional UI library/assets are introduced.

Retain the Stitch login split layout, warm canvas and white form card, but replace the crowded sample workspace with a quiet tinted brand panel: interlocking-ring motif, a short heading, and restrained supporting copy. No tabs, metrics or module preview. On mobile hide the decorative panel and prioritize logo/form. Reuse local logo/fonts, plum CTA, visible field labels, keyboard focus and 44px controls. Password visibility is user-controlled; no prototype quick-test buttons or simulated successful authentication. Recovery/signup are explicit coming-soon controls. The temporary protected test page is a minimal centered logo, authentication confirmation and logout button, not a dashboard design.

## 7. Content and asset boundaries

- Label wedding and finance previews as illustrative; keep event-level RSVP.
- No fixed budget, transfers, accommodation, Manager permission scopes, QR feature promises, invented testimonials, pricing, or trial claims.
- Describe Guest Uploads without selecting Deferred event eligibility or original-download policy.
- Keep locally downloaded Stitch logo/photo assets. They are marketing assets, not user-uploaded private media; this does not implement or change the private S3 architecture.
- Fonts originate from Google Fonts' Outfit and Plus Jakarta Sans distributions. Photos originate from the selected Stitch screen; the logo originates from its supplied logo asset. No stock customer identities or photographer endorsements are added.
- Do not publish fabricated legal copy or contact addresses. Those footer destinations remain clear Coming soon placeholders.

## Organizer Dashboard — Phase A, approved 2026-10-16

**Your Team Phase 1, 2026-10-19:** extend the existing Dashboard frame at `/settings/team`; retain sidebar/header, typography and ivory/plum/gold palette. Your Team is the active shortcut under Your Workspace. Use a Settings breadcrumb, quiet read-only/availability note, paired Bride/Groom panels that stack on mobile, a Manager roster/empty state and an Admin-only unavailable Pending Invitations introduction. Distinguish wedding names from joined organizer identities. No sample invitation records, pending/expired status claims, functional-looking dead controls, Dashboard partner reminder or celebration changes. Disabled Partner/Manager invitation and removal controls have clear Coming soon copy. Current roster state is real; invitation state is explicitly unavailable.

**Combined Phase C completion:** the approved keepsake placement is retained and its Replay Celebration button is functional. Full-screen replay uses the compact approved card and one Back to Dashboard CTA, plus visible Close and Escape. Initial creators retain Start Planning. Move only the central approved SVG between full-screen artwork and the visible keepsake with a brief 650ms transform/fade; never scale the whole text/card/confetti. Use immediate reveal for reduced motion or offscreen targets, retaining scrolling on small screens. Focus starts on the modal container, returns to Replay on voluntary dismissal, and keyboard control outlines remain intact. Earlier Phase A descriptions below document that milestone, not the current replay availability.

**Celebration sizing refinement — 2026-10-16:** the full-screen Dashboard celebration/review uses a compact card capped at 680px, height-aware SVG sizing capped at 460px, a 26–32px heading and readable supporting text. The single fixed Start Planning control uses 16px text and a minimum 44px touch target. Adjust presentation within the modal only; preserve SVG paths, animation timing and the small Dashboard keepsake. Fit the complete composition above the footer on typical desktop screens at normal zoom; allow vertical scrolling on phones, short windows and long dynamic content rather than shrinking text indefinitely.

Use Stitch's Organizer Dashboard (`efd9471f8b4c42c08d51cb3e1cb8e760`) as the visual reference: white desktop sidebar/header, ivory content canvas, a warm wedding-identity banner, and primary/supporting content columns. Retain Royal Plum (`#6b2d5c`, deeper `#501644`) for identity/current navigation; Champagne Gold (`#795824` text, muted gold borders) for restrained accents; Outfit headings and Plus Jakarta Sans body. Do not apply generic skill palette/font substitutions to the approved brand.

Use a balanced daily-workspace density, approximately 232px sidebar and 32px desktop content gutters, softly bordered 10–14px cards, and restrained shadows. Desktop header shows actual signed-in organizer context and Sign Out, without pretend search, notifications, or Quick Add. Below 1000px use a native expandable Wedding menu; below 768px use a single content column. Mobile content prioritizes events/tasks, then the static keepsake. Maintain visible keyboard focus and 44px mobile controls.

Saved wedding identity/date/location and current membership role are real. Unimplemented sections explicitly say Coming soon; no sample counts, fake zeroes, invented transactions/tasks/events, functional-looking dead links, or budget caps. Finances labels have unavailable states rather than numeric values.

The compact Your Beautiful Beginning keepsake sits above Guest RSVP in the desktop supporting column and after events/tasks on mobile. Reuse `CelebrationArtwork` with motion disabled, never a replacement generic icon. Replay is visibly unavailable. No full-screen celebration, confetti, perpetual motion, eligibility or acknowledgement behavior is part of this phase. Artwork/animation source remains unchanged.
