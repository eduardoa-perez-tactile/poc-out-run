# Rankings and controls/help consistency

Extend the completed [HUD/pause](hud-pause-redesign.md) and
[pre-race menus](pre-race-menu-consistency.md) style to the local ranking board and controls/help.
Keep the imported source backgrounds, the BEST OUTRUNNERS title and original control artwork.
Do not change imported pixels, score records, storage behavior, keyboard bindings or input flow.

Use the existing DisposableDroid pixel face, white live text, opaque `#101820` backing and
thin square `#00C594` frames. Yellow marks the selected action or the primary confirmation;
pressed controls use the existing white-edged ink treatment. Reuse `pre-race-choice` for
visible action buttons without changing that shared widget. Avoid rounded cards, glow,
gradients, additional artwork or continuous effects.

The ranking board has a centered content width of84% capped at1640 reference pixels. Its
58px title and32px bucket subtitle lead a seven-row table. Header and rows share weighted
columns after their gaps, keeping score/name/time aligned without percentage overflow.
Each row is54px high with a subtle hard-edged rule; rank is source yellow and live values
are white. Filters and initials-entry controls use112px-high actions. SAVE is the yellow
primary; the entry deadline remains visible in the upper-right, and status/storage feedback
has its own full-width line. BACK uses the common280×112 safe-area bottom-left anchor32px
from the edges. Existing entry/filter visibility and every action key remain unchanged.

Controls/help follows the same material, typography, selected-state and Back conventions,
with legible binding rows, a distinct capture prompt, and the original help illustration.
The screen continues to explain keyboard and touch driving; rebinding and persistence remain
owned by the existing controller and settings store.

Acceptance is deliberately bounded: representative1280×720 and852×393 captures of browsing,
initials entry, help and key capture; official UI-document checks and generation/type checks;
one short changed-flow smoke and independent review. This brief records the visual intent,
not completed validation. Reuse unchanged race/save/audio evidence. No optimization pass.
