# Trail braking and brake feel

Issue #195 reuses the existing original Ferrari brake/turn poses and original brake/skid
recordings. No new texture, puff family, HUD strip or camera motion is added.

Read the current fixed-step brake pressure and turn-in state only after race/map/tick/contact
ownership matches the completed route. Pressure smoothly loads the nose up to1.6 original
sprite pixels, with the existing body settling envelope carrying release back toward neutral.
A maximum0.004-radian extra load into the actual steering direction communicates turn-in.
Existing slide roll has priority. Keep the same body ground anchor, wheel contact mapping,
smoke alpha-foot anchors, source sizes/UVs and the two existing wheel effect slots.
Pause freezes the current body pose; impact/crash/scene ownership uses the existing reset path.

Reuse one held original brake voice: initial pressure produces a quieter lower-pitched bite,
full pressure rises toward gain0.4, and released pressure carries a brief fading tail. Existing
engine audio blends back normally during release. Trail turn-in can feed the existing quiet
pre-slide skid voice; full skidding/sliding retains priority in that same voice. All gains
remain before saved SFX preferences. Mute, pause/resume, background and disposal stop the
normal audio owners. No repeating warning cue or separate overlapping copy is introduced.

Physics remains deterministic and manual. Feedback cannot alter braking, grip, controls,
collision response or score. Validate pressure/release pose and audio behavior with focused
checks and one representative native frame; unchanged original asset evidence is reused.
