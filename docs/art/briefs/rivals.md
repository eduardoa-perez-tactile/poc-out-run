# Rival encounters

Keep the original traffic car sprites, animation, UVs and collision silhouette intact.
The opponent is one existing traffic lifetime; replacing that slot must remove its marker.

Use a small static downward chevron just above the projected car roof: original HUD yellow
(#f7f700) inset into dark navy (#101820). Two solid quads share the car's painter slot,
source projection, clipping visibility and speed/corner-camera transform. Keep a small
minimum projected size for distant cars: half-width 0.018, height 0.024, roof gap 0.006 and
outline inset 0.003 in the existing Y-up world projection; larger sprites retain source scale. Foreground road
objects can occlude it normally. Do not add a glow, pulse or motion; reduced motion uses
the same static marker. Both original Map1 and destination renderer paths use it.

The HUD uses the existing pixel font and palette in a compact y316–384 strip, between route
choice and clean-exit feedback. Show time headway from native distance/speed units, the next
checkpoint/finish goal, and a short RIVAL BEATEN +50,000 or RIVAL GOT AWAY notice. Countdown,
goal and checkpoint feedback take priority. No extra driving buttons or boost.

Reward audio reuses the original score-bonus sound quietly once per new win. Muting,
pausing, backgrounding and first/historical observation consume the event without delayed
playback. Do not add voice speech or new audio assets.
