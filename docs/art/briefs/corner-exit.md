# Corner-exit rewards

Reuse the original HUD's compact bonus strip, pixel font, white lettering,
outline and dark backing. Display `CLEAN EXIT` or `GREAT EXIT` with the nominal
speed reward for one second of active race time. Keep countdown/GO, checkpoint,
ending and pause cues in charge of their existing slots. Combo and drafting
stay in their own existing positions; this adds no moving artwork or particles.
Reduced motion therefore needs no separate animation variant.

Reuse the original `score-bonus` recording for a quiet 0.22-second reward tick
at SFX gain0.18–0.26 before player volume. No new speech, sound bank or replacement
artwork is needed. Observe the durable completed reward counter, once per
increment; first observation, expired/cancelled rewards and counts consumed while
paused, muted or backgrounded stay silent. Checkpoint cues take priority.

Quality selects clean/great wording and the simulator's short acceleration
reward. Displayed speed uses the stronger of corner-exit and slipstream bonuses,
capped at20 legacy speed; those bonuses never sum. The strip describes the
corner reward's nominal amount, not an additional stacked speed increase.
