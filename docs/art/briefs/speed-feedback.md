# Speed feedback

Extend the existing car feedback and slipstream boost with restrained optical speed cues.
All source sprites, road geometry inputs, collision bounds, race timing and difficulty remain
unchanged. This is a presentation-only package, with no imported replacement artwork.

The first orthographic race camera is driven by sim WorldView. Keep that authority untouched:
apply the same bottom-centred optical transform to projected road, traffic, scenery, background
panoramas, player, tyre effects and collision-warning corners. At low speed the view is1.055×,
easing to1.02× at200 legacy speed; boost adds a small kick toward1×. Staying at or above1×
keeps full-bleed geometry covered, and the bottom anchor retains the car/tyre feet in view.
Changes ease over several frames, with a quicker return under braking. Actual camera transform,
WorldView, road sampling and hitboxes are never written.

During automatic boost,16 small pixel dashes use the existing solid-colour player-material
channel and source-family pale cyan/yellow. They stay in the outer18% at either side, leaving
the central road, traffic and car clear. No texture, glow, bloom, blur or full-screen overlay.
They stop for braking, pause/countdown, results and race exit. Optical state freezes over
pause/resume preparation; race epochs and ownerless menus/proof scenes reset it.

Validation is bounded to focused presentation math/geometry cases, TypeScript, a native
low/high-speed/boost/brake/pause observation and representative compact/desktop captures.
No optimization, profiling, phone run, new simulation fields or baseline updates belong here.

Audio reuses byte-identical copies of the original wind/drift and tire/off-road recordings
under dedicated `audio/race/sfx/speed-wind` and `speed-road` identities, avoiding voice/cooldown
collisions with existing boost, near-miss and surface cues. Both are banked mono SFX voices
at low priority. Base wind gain is capped at0.12 (boost0.18), road at0.055 before settings;
180ms attack/280ms release follows speed, with speech ducking. Mute, SFX gain, pause/resume
preparation, backgrounding, race ownership changes and disposal stop/reset the beds.
No music-volume change or replacement source recording is introduced.

Wheel attachment follow-up: source smoke canvas60×20 has its visible alpha foot at row18
while its anchor is row20; the94×44 body has rear tyre pixels through row43 and anchor44.
Move both wheel canvas anchors from y−3 to y+1 relative to the body ground anchor, a4-source-
pixel drop. This compensates the smoke padding and places its visible base at the tyre/road
contact. Keep body placement, upright effect art, lateral anchors, scale and lifetime unchanged.
