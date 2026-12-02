# Checkpoint time payoff

Purpose: make the existing immediate checkpoint time award readable without changing race
rules or obscuring the road. Use the existing race HUD's original EXTEND PLAY and LAP
sprites, route-tree art and pixel font. Reference [HUD guide](../ui-hud.md) and original
`Huds/HudRound` family, not a new floating panel or generated texture.

New convention: show a live `+N SEC` label in source yellow `#f7f700`, below EXTEND PLAY,
using the existing pixel font/black outline. Retain the completed lap and checkpoint title.
For48 active race ticks, the displayed TIME counts from its pre-award value into the actual
remaining time; the SIM already owns the entire bonus immediately. Keep the original banner
steady during these48 ticks plus18 settle ticks, with a matching yellow TIME highlight, then
resume the existing21-tick blink up to315 active ticks. The remaining road and car stay clear.

No new art canvas, atlas, sprite pivot, texture or sound is created. Original timer/art anchors
remain; only the existing checkpoint stack gains the short bonus line. A zero/missing award
keeps checkpoint/lap information without EXTEND PLAY or a misleading `+0 SEC`.

Pause freezes the fixed-step payoff and hides the checkpoint stack like the existing HUD.
A new race resets it. Attaching/reloading the HUD midway through a race does not invent a
checkpoint celebration. A delayed render uses elapsed active stage ticks rather than replaying
the award. Existing original checkpoint alarm/voice ownership remains in race audio.

Coordinator acceptance: inspect the crossing, a mid-tally and settled timer in landscape,
including the compact viewport. Confirm the label/lap fit, no road obstruction and one
original cue at the actual crossing. This brief alone does not claim rendered approval.
