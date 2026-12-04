# Road-surface feedback

Purpose: make edge contact, rough surfaces and return to asphalt legible while preserving
original vehicle artwork. Reference: original Ferrari1/c1.png rear body and PlayerCar/Wheels
c1–c28, as catalogued by the [vehicle guide](../vehicles-animation.md).

Reuse original full wheel-effect canvases, palettes, atlas rectangles and ground anchors:
smoke c1–c4, sand c5–c10, grass c11–c16, snow c17–c22 and mud c23–c28. No new texture,
recolor, glow, camera shake or sprite rotation. Keep the existing two wheel slots and rear
wheel anchors (-32,1)/(32,1) source pixels. The lower baseline accounts for transparent
padding below the visible smoke, keeping its foot at the tire/road contact. Material roughness changes puff cadence. Continuous body rumble requires actual
off-road depth or road-edge contact; driveable sand/mud roads stay calm after the
short transition settles. The source effects remain attached to their own road contact.

New convention: short, subtle suspension settle on surface change and asphalt re-entry.
Body motion stays below a few source pixels and never changes controls, route state or
collision bounds. Pause freezes the visual phase; crashes and new race lifetimes clear it.

Shadow inspection: gameplay renders camera-facing XY quads. Dark underbody/contact-shadow
pixels are already embedded in original car frames, not a separate rotatable ground plane.
Do not rotate that source canvas or flatten the car to change its baked shadow. The separate
vehicle-selection shadow is UI artwork and outside this gameplay geometry.

Coordinator acceptance: inspect one-wheel rough contact, both-wheel rough contact and return
to asphalt in landscape. Confirm original effect UVs, anchored wheels and upright sprites;
this brief itself does not claim native visual acceptance.

The original smoke/dust frames are inherently broad (smoke60×20, sand69×26),
so their full texture remains camera-facing with its original aspect rather than
rotated90°. Their base stays at the rear-wheel contact throughout the entire
lifetime. Original frames and modest expansion form the upper plume; no vertical
anchor translation lifts smoke or dust away from the tire. Outward drift stays
below one source pixel, and puffs shrink to zero at expiry. Preserve the original
pixels, two-slot bound and body anchors.
