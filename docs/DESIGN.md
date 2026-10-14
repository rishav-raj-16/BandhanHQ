# BandhanHQ visual design system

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
