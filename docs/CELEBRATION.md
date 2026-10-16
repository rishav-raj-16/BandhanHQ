# Wedding creation celebration

The approved celebration is integrated inside `/dashboard`. It remains a presentation experience after committed wedding creation, not a separate onboarding form or database transaction. The prototype in `codex/celebration-prototype` remains untouched for comparison.

## Component contract

`CelebrationCard` accepts real `coupleNames`, a `YYYY-MM-DD` wedding date, and `onStartPlanning`. Optional `animateArtwork` defaults to true; false shows static artwork without confetti or motion controls. `showStartPlanning` defaults to true; the Dashboard sets false because it supplies one fixed bottom action. Optional `artworkRef` exposes the central SVG container for geometry measurement only.

Original layered SVG paths, ring/diamond/botanical timing, heading choreography, confetti and Pause/Play behavior are preserved. Reduced-motion CSS disables decorative animation. Bree Serif remains locally hosted with its SIL Open Font License; existing Outfit/Jakarta fonts support the composition. Modal-scoped compact sizing does not resize the original standalone prototype or Dashboard keepsake.

## Initial creator experience

New initial creator memberships explicitly receive version 1 eligibility inside the existing creation transaction. No default/backfill enrolls legacy weddings. The server additionally checks current ACTIVE Admin membership, creator identity and missing acknowledgement. Actual names/date come from the committed wedding.

Start Planning (or Escape as Skip) independently saves the idempotent membership acknowledgement, then reveals Dashboard with the artwork handoff. It never waits for the full celebration sequence or the save response. Failed saves allow Dashboard access with Retry saving and an optional local user/wedding-scoped pending hint. Server persistence remains authoritative across devices; unavailable browser storage cannot preserve a failed-save hint across reloads.

## Keepsake and voluntary replay

Replay Celebration works for current authorized wedding members, including legacy weddings. It opens the approved sequence again from the keepsake. Close, Escape and Back to Dashboard return without acknowledging, resetting or writing first-visit state. Each replay mounts a fresh animation sequence; no new API, collection, index or dependency is used.

The native modal contains focus and blocks background interaction. Initial focus is on the container without automatically outlining an action. Keyboard focus remains visible. Dismissal restores Replay focus without forced scroll; initial entry restores main-content focus. Pause and reduced motion remain supported.

## Artwork handoff and fallbacks

Only a static instance of the central approved SVG moves between measured artwork rectangles. Text, card borders, controls and confetti do not shrink into the tile. Web Animations uses transforms for 650ms, with a 1000ms safety deadline. Missing/offscreen geometry, reduced motion, unsupported/failed/cancelled animation, resize, scroll and backgrounding complete safely. An offscreen mobile target does not force page scrolling. Creation, acknowledgement and authentication never depend on animation success.

Completion and cleanup hide the temporary SVG before cancelling its animation. Cancellation removes the filled transform immediately; hiding first prevents a full-size flash at the source rectangle while React removes the layer.

The Dashboard reserves a stable root scrollbar gutter, keeping its layout and measured keepsake position unchanged when the modal locks and restores body scrolling.

The temporary development review UI is retired. `/dashboard/celebration-preview` redirects to the independently protected `/dashboard`; use the actual Replay button for repeated inspection.

## Verification and limits

See `outputs/dashboard-celebration-final-qa-2026-10-16/REPORT.md` for automated/database/browser checks and remaining device-audit limits. No commit, push, merge or deployment is included. Dashboard planning features remain a separate implementation track.
