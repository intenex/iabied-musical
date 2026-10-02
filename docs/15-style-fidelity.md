# Style fidelity: the second reference

**The user's direction (2026-10-02):** match the quality of the art styles in [this post](https://x.com/cherry_mx_reds/status/2105816670896009224), record it for future video styles, and check that the films get better. The post holds two short code-made animations (about 17 s each).
- **The main one:** a deadpan kid in a bobble hat sits on a stool with a mug ("STILL, P.", the still point) while the world around him changes medium about every second. Each medium is rendered so convincingly that it reads as a real piece made in that medium.
- **A reply:** a cat at a table does the same.

This page is the second reference, beside the No. 03 bar in [08-quality-bar.md](08-quality-bar.md):
- **No. 03 sets the bar for cinematography:** form, light, optics and camera.
- **This post sets the bar for style fidelity:** a medium carried through its material, its details, its typography and its wit.

Every new video is judged against both.

**Reference frames:** `ref/styles/2026-10-02-still-point/` (22 frames). They're gitignored and local only, because they are someone else's work. If they're missing, open the post again and capture frames in the browser.

## What makes each one read as real

The world isn't the same drawing run through a filter. **Each medium re-authors the whole scene**: new props, new composition, new type, and new jokes, all native to that medium. Only the character stays.

| frame | medium | what sells it |
|---|---|---|
| 01 | X-ray film | Inverted density: bone bright, flesh faint. A skeleton inside the kid. Keys, a boot, an umbrella and a bottle X-rayed on the conveyor. Film edge marks, an `L` marker, the patient label `STILL, P. · SEATED AP ERECT · 4 mAs`, and `DO NOT BEND` |
| 02 | ukiyo-e woodblock | A keyblock outline over flat colour, bokashi gradients in the sky, the Great Wave and Fuji quoted, a vertical cartouche `静止点` ("still point"), a red seal, maple leaves on the boards, paper fibre |
| 03 | neon signs | Glass tubes with a hot core and coloured halo, a brick wall, a script `Coffee` that flickers like a failing transformer, chasing chevrons, and the whole sign reflected in a wet floor |
| 04 | needle felt and clay | Fibre fuzz on every surface, soft rounded forms, a sunflower-petal sun, fuzzy clouds, contact shadows |
| 05 | blueprint | A cyan ground with white line work, dimension lines and radii, `N.T.S.`, and a title block (`THE STILL P…`, `REV. C`, `ALL DIMENSIONS IN PIXELS`) |
| 06 | stained glass | Irregular glass cells with lead came between them, light transmitted through the colour, Gothic tracery, the halo as a rose window |
| 07 | children's crayon | Wax strokes with paper tooth showing through, a scribbled zigzag sky, a lollipop tree, a rainbow, a tiny house, m-shaped birds |
| 08 | Van Gogh impasto | Thick directional strokes that follow a swirling flow field; the sky is *Starry Night*, the field is wheat |
| 09 | cave painting | Ochre and charcoal on a rough rock surface, a spiral, hand stencils, stick hunters with spears, a bison, tally marks |
| 10 | chalkboard | Chalk with dust and broken strokes, erased smudges ghosting behind, coloured chalk, physics scrawl (`E = mc²`, a sine wave, a rocket), chalk sticks on the ledge, a half-erased `do not erase` |
| 11 | newspaper | A masthead (`The Daily Still`), a deadpan headline (`LOCAL MAN SIPS COFFEE`), a halftone photo, justified columns, and a ticker (`COFFEE "STILL WARM," SOURCE SAYS`) |
| 12 | Greek black-figure vase | Black slip silhouettes with incised details on terracotta, meander borders, a hoplite and a horseman, a rim of tongues and rays |
| 13 | Soviet constructivist poster | Red, black and cream diagonals, sunburst rays, Cyrillic type (`ТОЧКА ПОКОЯ`, "point of rest"; `КОФЕ`; `ТИХО!`), halftone crowds, `№ 5.5 — 1924` |
| 14 | Risograph | A few spot colours, halftone grain, misregistered layers, and a colophon (`STILL POINT PRESS — 3 COLOUR RISOGRAPH — ED. 55`) |
| 15 | watercolour | Layered translucent washes with pigment pooling at the edges, a deckled sheet held by masking-tape corners |
| 16 | pencil line | The plain starting drawing, one weight of line on cream paper |
| 17 | Roman mosaic (reply) | Tesserae laid along the forms' contours, a fresco panel, `CAVE CATTVM` (a pun on *cave canem*, "beware of the dog") |
| 18 | illuminated manuscript (reply) | A gold diapered ground, Gothic arches, a vine border with leaves, Latin text (`et bibit, Cattus`) |
| 19 | metaphysical painting (reply) | A de Chirico room: long shadows, an arched window onto a dreamlike landscape, a checker floor |
| 20 | ukiyo-e interior (reply) | The Great Wave in a round window, a hanging scroll, a cartouche `猫と茶` ("cat and tea"), a seal |
| 21–22 | Impressionist and Van Gogh rooms (reply) | Visible brush texture in each painter's own touch; Van Gogh's bedroom colours and lamp |

## The principles (apply them to every video)

1. **Render the medium's material, not a tint.** Every medium has a material signature: tesserae, lead came, wax on tooth, chalk dust and erasure ghosts, halftone dots, misregistration, slip and incision, pigment pooling, impasto strokes, a glass tube's core and halo. Simulate it in the shader or the canvas, so a person who knows the medium would believe it was made that way. A colour grade is never a medium.
2. **Re-author the scene in the medium.** Props, composition and framing come from the medium's own tradition: the vase's meander border, the blueprint's title block, the newspaper's columns, the cave's bison. The frame is designed *as* that object.
3. **Medium-native wit.** Text and jokes are written in the medium's own voice: a deadpan headline, an X-ray label, `ALL DIMENSIONS IN PIXELS`, a pun in Latin, a seal. This is where the smile comes from. Our films carry the book's argument the same way: the caption is a real-looking label that makes the point.
4. **Authentic typography for each medium.** Cyrillic poster type, a blackletter masthead, a brush cartouche, chalk handwriting, stencilled drafting letters. Never the house font dropped onto a medium that wouldn't use it. (Lay it out with `kit/fit.ts`.)
5. **One constant, deadpan anchor.** The kid never changes; the world does. The anchor makes every change legible, and the contrast is funny. Our films can do this with a hero or a recurring device.
6. **Strong, simple composition.** A centred, symmetrical figure, a halo behind the head that each medium reinterprets (sun, neon ring, rose window, chalk circle), a horizon, a framed border. Silhouettes read at thumbnail size.
7. **Restrained palette, rich detail.** Few colours per medium, true to it. Lots of small authentic details (leaves on the boards, tally marks, chalk on the ledge), but never clutter.
8. **Deliberate transitions.** A change of medium is an event, timed to the beat or the word.

## How this changes our process

- **Pick the film's medium (or media) at storyboard time** and write its material signature into the storyboard's "The look": what physical process made it, what its marks are, what its type is, and which jokes are native to it. The 3D Cinema renderer still applies: the medium lives in the world, in real light and optics.
- **A section may switch medium when the story moves in time, place or point of view.** That has to be motivated, never random. Examples:
  - No. 09's 2008 bridge is a halftone newspaper page.
  - The skeptic's imagined factory is a blueprint.
  - A cell is a textbook colour plate.
- **Rubric row (added to `docs/07-cinema.md`):** **Style** — 1: generic CG with a tint; 5: it reads as a real piece made in its medium, with that medium's material, details, type and wit. Every section must score 4 or more here too.
- **Builders** get this page in their "Read first" list (`docs/14-builder-brief.md`).

## Media we can build in code (starting notes)

| medium | how |
|---|---|
| halftone print (newspaper, comics, Risograph) | screen-space or UV dot screens per ink at real screen angles; paper texture; slight misregistration offset per ink for riso; ink spread |
| woodblock (ukiyo-e) | flat fills, a keyblock outline with brush-pressure width, bokashi gradients, wood grain in the fills, paper fibre, slight registration slip |
| stained glass | Voronoi cells clipped to shapes, lead came as thick dark borders with a bevel, transmitted light with uneven glass density and seeds (bubbles) |
| mosaic | tesserae placed along a contour flow field (offset rows following edges), grout lines, per-tile colour jitter and tilt for glints |
| chalk and crayon | stroke textures stamped along paths with tooth masking (high-frequency noise threshold), dust, smudged erasures as faint offset copies |
| blueprint | a cyan ground with paper fibre, white line work at constant width, dimension lines with arrowheads, a stencilled title block |
| X-ray | inverted density from thickness (raymarch or depth peeling), soft scatter, film grain, edge markers |
| neon | tubes as SDF strokes with a hot core and a wide coloured halo into the glow pass, flicker per tube, a wet-floor reflection |
| black-figure ceramic | silhouette fills with incised lines (thin light strokes cut through), a terracotta ground with burnish, painted borders |
| watercolour | wet edges (darker pigment at shape borders), granulation noise, layered translucent glazes, a deckled sheet |
| impasto | strokes along a flow field, each with height for real lighting (normal map), visible bristle tracks |
| felt and clay | fibre fuzz (shell texture or noise normals), fingerprints and tool marks, soft subsurface |

Already in the repo: engraving (`kit/engrave.ts`), codex paper (No. 08), Victorian silhouettes (No. 07), cut paper (No. 04), split-flap boards (No. 01), candy chrome (No. 05).

## Check that the films get better

At every director review, put the section's frames beside the No. 03 bar *and* these reference frames, and score both the cinematography rows and the Style row. Record each film's Style scores in its progress file. That lets later films be compared against earlier ones. No. 09 is the first film reviewed this way.
