# Shared menu background

User-directed replacement of the five mixed menu backdrops with one new scenery asset.
Reference family: coastal arcade road, clustered palms, broad sky/sea color bands and crisp
stepped edges from the original main-menu/gameplay art. This is newly created scenery, not
an original imported source image. Keep the existing source logos, cars, garage, gear cards,
radio title/dial/hand as separate foreground layers; no original asset pixels are overwritten.

Asset: `textures/menus/shared/background`, opaque landscape PNG. Actual generated canvas
1672×941; the original generated master is retained unchanged. UI uses cover
cropping, center pivot, with no important scene details at crop edges. Single still, no physics,
collision, animation, parallax or new effect. Runtime group: existing base/UI content, not road
or vehicle groups. Texture import: nearest, untrimmed, no atlas/compression/mipmaps.

Direction: evening coastal road sweeping toward a distant headland, turquoise ocean,
blue/teal sky with restrained warm horizon, dark palm silhouettes concentrated at the sides.
Keep the middle broad and quiet for centered panels and the logo. Deliberate pixel clusters,
limited coherent shade ramps and clean edges; no photographic texture, purple-neon synthwave,
bloom, scanlines, logos, lettering, UI, borders, cars or people baked into the background.

Generation uses the built-in image tool. The coordinator records final prompt and actual
canvas after inspecting the output. Review as a backdrop behind representative menus at
1280×720 and852×393, including the radio foreground layout and results panel. Pause is an
intentional exception: its panel overlays frozen gameplay, with no menu scenery. This
brief states intent; generation alone does not establish in-game approval.

Final generation prompt (built-in image tool):

> Create one finished game-menu BACKGROUND ASSET, landscape 16:9 composition, opaque PNG. Coastal arcade racing game, deliberate crisp pixel art like classic OutRun scenery: chunky pixel clusters, clean stepped silhouettes, flat shade ramps, no photographic texture. A beautiful winding coastal asphalt road leads toward a distant blue headland and calm turquoise sea, restrained golden-peach evening light on the horizon, deep blue/teal sky. Dark navy palm silhouettes frame the far left and right edges, low green coastal vegetation in the lower corners. Broad quiet blue/teal negative space in the middle and upper middle for game menus and an existing foreground logo; scenic detail concentrated on the outer edges and bottom quarter. Elegant, colorful, coherent with original pixel-art convertible racing sprites; no purple-neon synthwave. Full-bleed scenery only. NO cars, NO people, NO lettering, NO numbers, NO logo, NO UI, NO buttons, NO border, NO watermark, NO scanlines, NO glow, NO blur or depth-of-field. Keep important scenic details away from crop edges so center cover cropping for wide landscape mobile and 4:3 tablet remains attractive. This is a new image, not a screenshot or a mockup.
