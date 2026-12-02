# HUD and pause-screen visual direction

Purpose: replace the prototype's large generic overlay panels with one compact original-arcade
instrument and action language. Reference the [HUD guide](../ui-hud.md), source `Huds/HudRound`
color roles, existing `extended-play.png`, `checkpoint-lap.png`, route-tree family and the
project's original-style DisposableDroid pixel face. Preserve all imported pixels and pivots.

Shared material: square dark ink `#101820` (translucent on standalone HUD panels, opaque inside colored frames), thin hard-edged rules, white live values, source
orange TIME, magenta SCORE, teal LAP and source yellow gear/reward/primary emphasis. Text has
one consistent pixel family and black outline. No glass, rounded app cards, gradients, bloom,
new texture atlas, camera effect or replacement source artwork. Pause adopts the same ink,
pixel type, restrained framing and yellow primary-action hierarchy; its compact volume rows
remain secondary to RESUME. Driving controls retain their original hit-target semantics.

HUD layout is authored at the existing1920×1080 landscape reference. TIME210×126 is the hero
with84px live digits. SCORE340×100 and LAP260×100 use44px digits. Separate backings cover only
the instruments, leaving the rest of the sky clear. Speed260×100 and status300×100 sit above
pedals/steering; the original route tree sits beside status. The separately owned manual-shift
row stays above these lower instruments. Anchors remain safe-area aware.

Feedback has a common42px vertical rhythm: draft/boost occupy the upper-left lane, combo and
near-miss the upper-right lane. The original checkpoint title, EXTEND PLAY sprite, bonus and
completed lap retain the center sky, tightened into520×250. Existing count-up, blink, pause,
reset and cue timings remain model-owned. No score, clock, grip or route decision is changed.

Urgent actual race time takes priority over reward yellow. Source art keeps native aspect;
labels and values remain live text. Pause primary, secondary and settings treatments are
specified in its document implementation rather than altering the global menu button family.

Coordinator acceptance: inspect racing, urgent/reward, combined feedback, checkpoint and pause
at1280×720 and852×393, plus the manual controls arrangement. Confirm instrument text fits,
manual shifts/status/route art have separate space, and the car/road corridor stays clear.
This brief records authoring intent, not completed native validation.
