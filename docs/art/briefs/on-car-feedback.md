# On-car driving signals

Issue #201 moves direction, speed-preparation and boost feedback from notification cards
onto the original car and road. Keep original vehicle frames, color variants, road geometry,
wheel sprites and ground anchors. Do not use the generated concept image as a runtime asset.

Use the source rear-lamp spans for each driving pose/elevation. Upcoming direction illuminates
only that side's existing amber lamp. Actual braking fills the original red brake-lamp cores;
recommended braking must never impersonate actual brake input. A separate small source-palette
accent in the rear center housing conveys amber LIFT and paired red BRAKE preparation without
covering the numberplate or badge. It clears when speed becomes appropriate. One quiet original
warning cue marks new urgent advice, yielding to immediate collision danger.

A quiet steady cyan rear accent signals armed slipstream boost when no higher-priority
advice or braking is present; pulling out turns readiness into real exhaust feedback.
Short stepped orange/yellow exhaust clusters attach to the original exhaust outlets only during
actual slipstream/corner-exit boost. All lamp/exhaust geometry follows the same body pose,
lean/lift/kick and optical camera transform. No glow, blur, new tire emitter or chassis shake.
Hidden/placeholder/crash/arrival poses do not show driving signals. Reduced motion uses steady
lights and a fixed exhaust frame; pause freezes clocks, and map/race ownership clears old cues.

Keep additional guidance chevrons and road-surface arrows out of the race track. Original
source environment props remain authored. Rival identity is a small static source-yellow/navy
diamond tied to the actual NPC lifetime, replacing its persistent chase card. Core race HUD
and unrelated checkpoint/route/results screens stay intact.

## Spatial driving feedback (#207)

Use the approved automotive-style spatial concept in the original coastal/biome road palette,
with crisp geometry rather than a new texture family. Logical geometry anchors to each source
road strip and its hill clip; the presentation follows the existing optical camera transform.
Thin cyan corridor edges prepare a bend and continue through its apex and exit, including at a
safe speed. Three spaced, flat amber/orange/red braking bands appear only while the existing
corner advice calls for slowing, with their forward anchor following the remaining bend.
Blend their colors over the local asphalt so its alternating surface and original lane marks
remain readable. On snow, use actual translucent color above the original ground patches and
below upright scenery/traffic, keeping the snow detail visible through the guidance. The bands lie on
the road, never upright. No arrowheads, chevrons, labels, glow, flashing or camera changes.

At a real ORIGINAL fork, quiet guides follow both actual paved arms, without crossing the
median or recommending a destination. Fork guidance replaces the route-choice text card and
takes priority over braking bands. Sequential modes and the shared goal do not invent a fork.
Small amber/red lower-rear corner brackets identify only the existing closing-traffic threat;
they do not box in every vehicle or cover the player. Original car art and actual brake lamps
remain intact. Pause freezes guidance and map/owner changes clear its presentation cache.
Reduced motion needs no extra animation: the geometry is attached to the existing road view.

Review a native bend/traffic and fork frame at landscape gameplay scale. This approval concept
defines shape and placement; it is not a runtime asset or proof of readability at full speed.

Design adaptations from official driver-assistance HMI guidance: spatially align direction,
keep routine states quiet, escalate only actionable advice, and distinguish requested action
from actual vehicle state. These are arcade feedback conventions, not autonomous controls.
References: [Chevrolet Super Cruise](https://www.chevrolet.com/support/vehicle/driving-safety/driver-assistance/how-to-use-super-cruise),
[Mercedes DRIVE PILOT](https://www.mbusa.com/en/owners/manuals/drive-pilot/steering-wheel-light),
and [Tesla Lane Assist](https://www.tesla.com/ownersmanual/model3/en_us/GUID-ADA05DFF-963D-477D-9A51-FA8C8F6429F1.html). No autonomy engagement colors, attention nags or automatic braking.

Bounded delivery: twelve extra player signal quads (at most eleven used together).
No new material, texture pin or draw pipeline. Map1 traffic retains354 quads; destination
environments reserve1698 quads, including600 for translucent guidance over snow.
