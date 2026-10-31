# Sweep 7 · scout B: Nos. 06, 07, 08, 09 (lens A contact, lens B plain shots)

Read-only review, 2026-10-31. Material, newest 1080p masters:
- No. 06: both aspects from `out/release/mv/cadf359a/`.
- No. 07: 16:9 from `eda55fa3/` (`done`), 9:16 from `cadf359a/`.
- No. 08: 16:9 from `eda55fa3/` (`done`), 9:16 from `09dee62f/`.
- No. 09: both aspects from `09dee62f/`.

Method: 2 fps contact sheets of every film in 16:9 and 1 fps in 9:16 to map the shots, then 4-12 fps strips over every moment where something moves near something else, and full-res crops (960x540) of each suspect frame. "Notice" is how likely a viewer is to see it at normal speed (5 = everyone, 1 = only frame by frame).

Columns: `# | aspect | time (s) | lens | what a viewer sees | notice 1-5 | likely file / constant (from EDIT.md)`.

## No. 06 Correct Nest (`nest-3d`, `src/cinema/songs/nest/`)

The space, instrument and datacenter shots hold up. The film's weak point is the bullfinch model whenever the camera gets close: faceted flat planes on the breast and wings, a black cap with no eye detail on her, and two heads that pass into each other in the outro's nuzzle. The plain shots are the floating nests of v1 C and the flock's ledge.

| # | aspect | time (s) | lens | what a viewer sees | notice | likely file / constant |
|---|---|---|---|---|---|---|
| 1 | both (9:16 bigger) | 23.6-28.2 | B / A | **She settles on the seven-stone nest as a low-poly bird (the known item, still there).** Her wings are flat cream facets, like folded card. Her head is a black blob with only a pin of eye highlight. Her belly sinks below the rim and into the glowing stones, so in 9:16 (25.0) the stones show in front of her belly instead of under it. | 4 | `heroes/cn-birds.ts` (`'her'` shading, `FEMALE`, wing pose); `sections/intro.ts` `E_NEST_TOP` 0.028, `E_SIT`, `NESTLE` 0.022 |
| 2 | both | 234.9-235.9 | A | **Outro C nuzzle: his beak goes into her cheek.** As she rests her head on his, his beak tip disappears into the side of her face and her beak touches his crown. The bodies stop `CONTACT` apart as designed, but the heads pass through each other. Close-up, so it reads. Same shot: a ragged white fringe at the bottom of both bellies (mesh edge) and his breast ends in a straight vertical edge, like a card. | 3 | `sections/outro.ts` `solveNestle()`, `CONTACT` 0.004, `NESTLE` 0.075 (solve the heads, not only the bodies), `C_CAM` |
| 3 | both | 223.3-225.2 | A | **ch3 HERE: the instrument's SMART quadrant stands inside the male's tail and legs.** The brass lever card is pressed against his back, his foot right behind its edge, as if the quadrant passes through him. His breast also shows a grey seam line by the wing. | 3 | `sections/ch-shots.ts` `BIRDS_INST` {at -0.56, 0, 0.42}, `BIRDS_INST_SHIFT` (move the instrument clear, or turn the quadrant away from him) |
| 4 | both | 186.0-187.4, 198.0-199.6 | B | **Bridge E1 / G two-shots: the birds are the weakest-built things in the bridge.** Faceted orange breast planes, a motion-blurred male, flat grass. Next to the datacenter and the town, these read as placeholder models. | 3 | `heroes/cn-birds.ts` (model `dove` re-skinned); `sections/bridge.ts` `shotE1` / `shotG` → `twoShot`, `E1_CAM`, `G_CAM` |
| 5 | both | 43.4-47.1 | B / A | **v1 C: the nests on the arc are blurred flat discs on near-black.** Face-on ovals with a blurry glow and no rim depth. The camera cruises past huge out-of-focus ones. Neighbours touch or overlap rim to rim the whole way (44.9-47.1). It's the plainest shot in the film. | 3 | `sections/v1.ts` `C_NESTS` (the arc's spacing), `C_CAM_OFF`, `C_APERTURE`, `C_GLOW` |
| 6 | both (9:16 worst) | 132.5-137.0 | B | **v3 F: the flock's ledge is a flat slab over black.** A hard-edged grey plane, with the lower half of the frame pure black in 9:16. The birds are in pure profile at low detail. Under-lit next to the festival shots. | 3 | `sections/v3.ts` `FLOCK_LEDGE` 0.46, `flockSpot()`, `CAM_FILL` |
| 7 | both | 90.5-96.0, 156.0-161.6 | B | **ch1 / ch2 ARROWS: two thin white lines on a star field**, with the instruments cut in half at the bottom edge. Graphic and clear, but the sparest frames of the choruses. | 2-3 | `sections/ch-shots.ts` `poseArrows`, `ARROWS_STAGE`, `ARROWS_PULL` |
| 8 | both | 24.0-28.2 | A | **Intro E: the six-stone and seven-stone nests interpenetrate.** Their rims cross by a few strands at the left of frame (crop at 26.4). | 2 | `sections/intro.ts` `ROW_X` (nest spacing), `C_NEST` |
| 9 | both | 200.0-204.4 | B | **Bridge H: a small Earth on black.** It's intentional (alone in the dark), but it's a stock-looking globe and the only content in the frame. | 2 | `sections/bridge.ts` `shotH` → `bridge-flight.ts` `poseAlone`, `ALONE_DIST` |

Checked and fine: the male laying the fifth stone (11.6-15.4: the stone sits in his beak and the nest lights after it's placed); the festival peck and the 7 × 13 grid (109-114: the stones arc over the cairn and land flat, his shadow meets his feet); the lift-off from the boulder (121-126); the HERE pair standing in the grass (96.5-98).

**Plainest shots, ranked:** v1 C floating nests (43.4) < v3 F ledge (132.5) < the bird two-shots (186, 198) < ch1/ch2 ARROWS (90.5, 156) < bridge H (200). **Weakest section, rubric guess:**
- **v3 D-F (120-137), both aspects:** Form 3, Light 3, Depth 3, Camera 4, Type 4, Sync 4, Idea 4, Lyrics 4, Clarity 4, Style 3 (low-poly birds, a dark boulder and a flat ledge).
- **Outro C and the bridge two-shots:** Form 3 (the model at close range) and the nuzzle's heads (Lens A).

## No. 07 Hopes and Copes (`hopes-3d`, `src/cinema/songs/hopes/`)

The desk, the cards, the stamps and the cabinet are finished and solid; the paper-on-paper contacts (letters landing, stamps on cards, the deed) all sit right. The problems are the props that should be mechanical (the team's harness, the last letter in the tube) and the young man, who is still a flat black cut-out with bar legs next to a richly made desk.

| # | aspect | time (s) | lens | what a viewer sees | notice | likely file / constant |
|---|---|---|---|---|---|---|
| 1 | both | 20.6-25.9 | A / B | **v1 B: the team isn't hitched to the carriage.** No shafts or traces run from the horses to the coach: the coach just glides on behind the horses' rumps, which overlap its front wheel. The harness reins hang over the near horse's back as loose black wires that end in the air. The horse itself is a smooth, untextured brown body with flat straw-yellow mane and feathering, the plainest model in the film. | 3 | `sections/v1-stage.ts` `Team` / `Carriage` (the shafts' `drop`, the coach's `pos` against the team's); `sections/v1.ts` shot B |
| 2 | both (16:9 clearer) | 114.6-115.3 | A | **Patter H: the last letter is wider than the tube it comes out of.** Letter No. 251 slides straight through the brass mouth ring, with its edges well outside the ring and the ring's lower arc passing under and through the card. | 3 | `sections/patter.ts` shot H (`PATTER.last`), the tube's mouth in `heroes/hc-office.ts` (curl or roll the letter, or show it inside a carrier) |
| 3 | both (16:9 bigger) | 181.1-181.9 | B | **Coda NO close-up: the young man's legs are two black bars (the known item, still there).** Two flat black slats on a wooden foot, cut by the top of frame. In 9:16 only one bar shows at the edge. | 3 | `sections/coda.ts` (the close-up after "NO!"), `heroes/hc-puppet.ts` `PaperPuppet` (legs, "stouter trousers") |
| 4 | both | 147.3-151.0 | B | **Final A / coda A: the young man is a flat black silhouette** beside the candle: no paper edge, no joints that read, no light on him. Every other paper figure in the film has more finish than him, and the shot is the film's quiet emotional beat ("a meaningful death"). | 3 | `heroes/hc-puppet.ts` `PaperPuppet`; `sections/coda.ts` `YOUTH_ACT`, `YOUTH_CLEAR` |
| 5 | both | 63.0-64.6 | A / B | **v3 D: the paper man "holds out his ticket on a string", but there is no string or arm.** The HUMAN · not placed card stands on the floor in front of his flat black silhouette. Plain set: a striped backdrop, grey blocks and floating blue trophies. | 2-3 | `sections/v3.ts` shot D (`D_LIFT_P`); the silhouette is `Silhouette({ kind: 'man', mode: 'cutout' })` |
| 6 | both | 45.0-51.5 | B | **v2 E/F: dial, bulb and balance on a bare beige wall.** Sparse, and the machine's "goods" are a pile of untextured translucent blue cubes. It's the plainest stretch of the film next to the ledger and the map. | 3 | `sections/v2.ts` E/F, `sections/v2-watts.ts` (`E_WOMAN_X`, `E_DIAL_*`, the goods' geometry) |
| 7 | both | 56.0-56.3 | A | **v3 B: the wolf's muzzle goes into the padding cat's rump** as they cross by the cushion, for about 0.3 s. | 2 | `sections/v3.ts` shot B (the cat's exit path against the wolf's entrance) |
| 8 | both | 112.3-113.7 | A | **Patter G: the flood's letters fly through the hovering stamp's frame and bars.** It's busy enough that only frame-by-frame shows it. | 1-2 | `sections/patter.ts` G1-G3 (`PATTER.flood`) |

Checked and fine: the Labrador on the cushion and on the couch (57-61: the paws sit on the seat, the backrest is behind him); the ants on the boards (77: legs and shadows meet the floor); the stamps on the five hope cards (92.9); the balance's pan landing on the stage (51.4); the locket (161); the pencil on the form (167).

**Plainest shots, ranked:** the young man in coda A and the NO close-up (147, 181) < v2 E/F's bare wall and blue cubes (45-51) < v3 D's show (63) < v1 B's horse (20.6). **Weakest section, rubric guess:**
- **coda (147.5-184), both aspects:** Form 3, Light 3, Depth 4, Camera 4, Type 4, Sync 5, Idea 4, Lyrics 4, Clarity 4, Style 3 (the flat cut-out man).
- **v2 E/F (45-51.5):** Form 3, Depth 3, Style 3.
