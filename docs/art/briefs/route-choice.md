# Route-choice anticipation

Use the original resident `textures/hud/route-1` through `route-15` sprites as small
route-tree previews. Destinations retain their source map numbers (`ROUTE 2`, for
example); do not invent place names or imply a choice in the sequential modes or
on a shared goal link.

The static two-branch strip sits below the main instruments and between the side
combo/draft indicators. Each branch pairs its original sprite with LEFT/RIGHT and
the destination number. The occupied branch has a yellow frame and arrow text;
ROUTE LOCKED retains the authoritative selected branch until handoff. Keep the
original DisposableDroid face, square navy panels, muted turquoise borders and
yellow emphasis already used by the race HUD.

Do not animate, pulse, slide or zoom this feedback. It stays static with reduced
motion enabled and disabled. Countdown, goal, pause and checkpoint feedback take
priority; the separate clean-exit bonus strip can remain visible. Route previews
observe race state only and do not accept presses or change the selected route.
