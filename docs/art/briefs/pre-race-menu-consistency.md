# Pre-race menu consistency

Bring home, options, mode, transmission, vehicle and radio selection into the completed
[HUD/pause material language](hud-pause-redesign.md). Keep the original menu background,
animated logo, transmission images, garage, shadow, rotating car and radio layers intact.
No imported pixels, animation timing, selection order or game settings are changed.

Use the existing DisposableDroid face, white live labels with a small black outline, opaque
`#101820` action faces and thin square `#00C594` edges. The dedicated `pre-race-choice` widget
keeps this pass scoped to pre-race pages: other menu families retain their existing component.
Selected rows use yellow edges and a left marker as well as yellow text. The primary bottom
confirmation uses a yellow face and dark lettering; a pressed action has white edges and a
brighter ink face. Disabled actions fade without altering their event or hit-target semantics.

At the1920×1080 reference, main/mode rows are720×104, spaced below the original logo.
Home START/OPTIONS remain the keyboard focus choices; RANKINGS(R) and HELP(H) form a smaller
secondary pair underneath and retain their explicit shortcuts. Options uses two centered
setting rows under a consistent heading; its primary action says ADJUST because it changes
the selected setting. Transmission and vehicle pages leave the central original illustrations
clear. Preserve the source vehicle frame's yellow outline and black/ink interior; other
selection frames use teal. Keep source texture on the options panel.

Navigation uses112-high controls32 from the safe-area bottom: BACK280 wide on the left,
confirmation340 on the right, and previous/next controls144 wide in the center where used.
Radio uses the same component and outer navigation alignment, with track controls at the
sides so the original central dial and hand remain visible. White hints sit on restrained
ink backing. No rounded app cards, gradients, glow, new artwork or continuous effects.

Coordinator acceptance is limited to representative1280×720 and852×393 landscape previews,
a brief forward/back/selection smoke through the changed flow, official document checks,
generation/type checks and independent review. This brief records authoring intent, not
completed validation. Reuse unchanged race/audio/settings evidence; no optimization pass.
