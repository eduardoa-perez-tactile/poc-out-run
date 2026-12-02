# Race-results consistency

Bring race results into the completed [HUD/pause](hud-pause-redesign.md),
[pre-race](pre-race-menu-consistency.md) and [rankings/help](rankings-help-consistency.md)
visual family. Preserve the existing live outcome, score and summary; presentation does
not change race outcomes, restart, rankings admission, keyboard shortcuts or scoring.
The separately requested shared menu backdrop is integrated by the coordinator.

Use the existing DisposableDroid face, white live text, opaque `#101820` backing and thin
square `#00C594` frame. The compact1040×704 reference-pixel panel has a restrained yellow
accent,58px outcome title,88px final score and quieter26px score label/32px summary.
No imported artwork, sprite pixels or pivots are changed by this results document.

RACE AGAIN is the sole yellow primary action, full width and112px high. RANKINGS and
MAIN MENU form a secondary96px-high pair below it. Reuse `pre-race-choice` unchanged so
normal, selected, pressed and disabled treatments belong to the same menu family.
The footer states the existing Enter/R/Escape shortcuts. Keep the dialog's dimming,
safe-area and input-blocking behavior, all title/score/summary properties and the exact
restart/rankings/home event keys. No rounded app cards, gradients, glow or new animations.

Coordinator acceptance is bounded: representative win/timeout results at1280×720 and
852×393, official UI-document validation/generation/type checks, one short affected
restart/rankings/home interaction smoke and independent review. This brief records
intent rather than completed validation. Reuse unchanged race/audio/save evidence;
no full race, optimization pass or new test family is needed for this layout change.
