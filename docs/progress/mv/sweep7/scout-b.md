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
