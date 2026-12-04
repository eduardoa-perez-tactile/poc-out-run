# Corner-entry feedback

Issue #192 adds advisory driving feedback using existing source art and sound. No new artwork,
physics assist, camera motion or particle family is introduced.

Use the original Map5 red/white double-chevron signs: object011 (right) and object012 (left),
45×42 source pixels. The standalone imported texture keys are
`art/environments/map05/objects/object-011` and `object-012`. Preserve their source pixels,
orientation and proportions; place them in a48-point HUD box with their base intact.

The static upper-center strip uses the existing dark `#101820e6` HUD panel and source yellow
`#F7F700` arcade lettering: EASY/MEDIUM/SHARP LEFT/RIGHT, with LIFT or BRAKE only when advised
by the route observer. Reference box520×74 at y168, same band as route choice. Checkpoint,
race countdown/GO/finish and route-choice feedback have priority; a corner sign yields to
those notices. Rival and corner-exit rewards retain their separate bands. Keep the horizon,
car and touch controls unobstructed. No flashing or repeating arrow animation.

Pre-slide load gently raises the existing original skid tire voice at gain0.06–0.14 before
master SFX preferences, then the same held voice rises into the existing full slide feedback.
No extra tire voice, sound asset or warning beep is added. Grip return, crash, off-road, pause,
mute and backgrounding stop the early cue through the normal race audio lifecycle. The
separate body load feedback stays subtle, uses existing sprites and preserves wheel contacts.

Advice observes current route/car selection only; UI and sound cannot brake, steer, award
points or prolong a slide. Compact landscape preview and focused read-only logic/audio checks
are sufficient for this addition; unchanged original asset/platform evidence is reused.
