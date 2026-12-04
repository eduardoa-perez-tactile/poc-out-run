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

Roadside chevrons reuse the original Map5 object011/right and012/left pixel silhouette and
palette, projected beside the actual bend with normal hill clipping/painter order. Suppress
nearby authored duplicates. Rival identity is a small static source-yellow/navy diamond tied
to the actual NPC lifetime, replacing its persistent chase card. Core race HUD and unrelated
checkpoint/route/results screens stay intact.

Design adaptations from official driver-assistance HMI guidance: spatially align direction,
keep routine states quiet, escalate only actionable advice, and distinguish requested action
from actual vehicle state. These are arcade feedback conventions, not autonomous controls.
References: [Chevrolet Super Cruise](https://www.chevrolet.com/support/vehicle/driving-safety/driver-assistance/how-to-use-super-cruise),
[Mercedes DRIVE PILOT](https://www.mbusa.com/en/owners/manuals/drive-pilot/steering-wheel-light),
and [Tesla Lane Assist](https://www.tesla.com/ownersmanual/model3/en_us/GUID-ADA05DFF-963D-477D-9A51-FA8C8F6429F1.html). No autonomy engagement colors, attention nags or automatic braking.

Bounded delivery: twelve extra player signal quads (at most eleven used together),
plus three signs of218 exact source-pixel rectangles in the existing road/world compositor.
No new material, texture pin or draw pipeline. Signs add654 reserved quads/164808 bytes
to either active world compositor; existing fixed-capacity assertions reflect that feature cost.
