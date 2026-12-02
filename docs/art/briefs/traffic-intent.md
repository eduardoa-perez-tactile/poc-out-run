# Traffic lane-change intent lamps

Purpose: show which way an NPC plans to move before it changes lateral position, then retain
that cue during its committed move. This is a new gameplay convention, not a claim that the
original game has indicators.

Reference family: the original traffic atlas, especially Car1/c1.png (58×43) and Car6/c1.png
(44×55), and the [vehicle guide](../vehicles-animation.md). Preserve their full source canvases,
SCALE, rear silhouettes, lamps and source perspective/elevation frames. No atlas pixels change.

Proposed cue: a crisp amber 4×3 source-pixel cluster on a 6×5 dark backing, at the intended
rear body flank. Amber RGB255/184/32 and dark RGB48/30/16 echo the original warm lamp ramps.
There is no glow, gradient or smooth fade. Two opaque flat-color quads share the car material,
projection, clip plane and painter slot; other cars and terrain can occlude them normally.

Anchor: relative to the full untrimmed projected body, X=center±0.38×width and Y=full bottom
+0.21×height. Per-frame source pixels scale through the existing car projection. The lamp does
not move upward when a hill clips the car's lower body. Transparent surroundings remain clear;
no baked road, label, HUD arrow or silhouette enlargement is introduced.

States: idle off; announced and committed intent blinks eight fixed steps on/eight off using
SIM-owned elapsed intent ticks. The first36 steps announce before lateral movement. Pause
freezes that phase; completion, impact, reset and parked/recycled lifetimes clear intent in SIM.
Left and right use the same anchored cluster, on the corresponding flank.

Review: inspect a nearby left/right intent on original traffic in landscape, the announced
hold followed by the move, and a clipped lamp below a hill crest. At distant scales the cluster
shrinks with its vehicle instead of becoming a large floating HUD symbol. It adds no collision
geometry, texture, asset group or separate draw call. Native observation belongs to coordinator
validation; this brief alone does not claim visual acceptance.
