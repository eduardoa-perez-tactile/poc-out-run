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

Smoke contact correction: the four source60×20 smoke frames have visible alpha feet at
(30.5,19), (30.5,19), (38,19), (38,19) in pixel-edge coordinates. The frame bottom at20
includes one transparent row. Pin that visible foot directly to the rear tyre contact:
`left=contactX-footX*spriteUnit`, `top=contactY+footY*spriteUnit` in the Y-up mesh.

The nominal contact lies at sourcex15/79, y43 edge, relative to the94×44 body's anchor47/44.
It follows the drawn wheel's lean/kick laterally and downward acceleration compression,
while `min(roadContactY,drawnContactY)` prevents upward chassis lift from lifting the plume.
Remove age drift only from the smoke emitter root. Keep the plume upright and preserve
source art/UVs, scale growth, frame timing, lifetime, body placement and other dust/snow effects.


Camera feedback extends the same optical world transform, without new art or moving the HUD.
Anticipation samples current/12/24-row road curves (25/45/30% weighting), respecting mirrored
carriageways. At full speed, bend anticipation is bounded to0.25% of viewport width and slide
sway to0.1%, with slower smooth settling (rates2.5/3.5). The original road projection
already conveys the bend; these smaller offsets keep steering visually stable. A side hit supplies a strength-scaled horizontal recoil;
a front/rear hit supplies the corresponding vertical recoil, with one small springback over
0.24seconds. Total lateral movement is capped at1.9% of viewport width, vertical at0.6% of
viewport height. No random continuous shake is added.

Every world layer, car, wheel effect and impact marker shares that transform. A small centred
coverage scale equal to the needed offset margin prevents exposed viewport edges even during
boost zoom1. The source sky stays full-bleed; UI remains fixed. Pauses/resume countdowns freeze
movement, and new race/map ownership resets transient contacts. The saved REDUCED MOTION option
immediately disables these offsets, speed zoom and boost streaks, including when changed while
paused; it does not change driving physics, audio, HUD or source sprite feedback.
