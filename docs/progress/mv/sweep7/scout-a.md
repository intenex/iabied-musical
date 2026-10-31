# Sweep 7 · scout A: Nos. 01, 02, 03, 05 (lens A contact, lens B plain shots)

Read-only review, 2026-10-31. Material: 16:9 from `out/release/mv/eda55fa3/` (all four `done`), 9:16 from `out/release/mv/cadf359a/` (02 from `09dee62f/`). Method: 2 fps contact sheets of every film in both aspects, then 10-14 fps strips over every moment where something moves near something else, and full-res crops of each suspect frame. "Notice" is how likely a viewer is to see it at normal speed (5 = everyone).

Columns: `# | aspect | time (s) | lens | what a viewer sees | notice 1-5 | likely file / constant (from EDIT.md)`.

## No. 01 Easy Call (`easy-3d`, `src/cinema/songs/easy/`)

Nearly everything holds up at full size: the ice, the molecules, the ticket and stamp, the fall (the glass hangs 2 cm over its spill in ch1/ch2 by design, and the HUD says so), the Earth and the board. The one real contact problem is the pop-up book's page turns.

| # | aspect | time (s) | lens | what a viewer sees | notice | likely file / constant |
|---|---|---|---|---|---|---|
| 1 | both (9:16 closer) | 160.9-161.4 | A | **Turn 3: the city doesn't fold.** The city leaf swings up toward the sun page with every skyscraper still standing full height; the towers have to go through the sun page as it closes. It's the tallest pop-up, so it's the clearest case. | 3 | `sections/bridge-book.ts` (each spread's `open` power as a leaf turns) → `bridge.ts` ~l.312-314 (`barley.update(t, open[3], …)`); `bridge-barley.ts` (the city); turn timing `bridge-time.ts` `TURNS` |
| 2 | both | 152.8-153.1 | A | **Turn 2: the forest pierces the sky page.** The forest leaf rises with its trees upright. At 152.9 a fringe of trees sticks out past the closing leaf and into the sky page. | 3 | as #1, `forest.update(t, open[2], …)`; `bridge-forest.ts` |
| 3 | both (9:16 worst) | 145.0-145.2 | A | **Turn 1: the shore stays popped.** The shore leaf lifts with its rocks and volcano at full height. At 145.16 the rocks are squeezed between the leaf and the sky page it's closing on. The code comment says "the shore folds flat on it", but the fold comes too late. | 3 | as #1, `shore.update(t, open[1], …)`; `bridge-shore.ts` |
| 4 | both | 92.2-94.4 | B | **Prints: four blueprints dealt onto nothing.** There's no table, no shadow and no light falloff, just flat black. It's the plainest frame in the film, next to the Kitty Hawk shots either side. | 3 | `sections/v2.ts` `pose()` 'prints'; `v2-paper.ts` `blueprintTexture()` |
| 5 | 16:9 | 88.5-92.2 | B | **Corridor: stock-CG grid.** A glowing blue "Tron" grid floor under a fog wall of forecast cards. It reads as generic CG next to the engraved and paper media around it. The cards themselves are good. | 2 | `v2.ts` `pose()` 'corridor' |
| 6 | both | 162.2-170.7 | B | **Page 4 and the mind.** First about 4 s of a blank page with a tiny chip, then the "mind" is a scribbly wire lattice. The climax ("a mind smarter than itself") is the thinnest object in the bridge, next to three richly made paper spreads. | 2 | `bridge-lattice.ts`; `bridge.ts` `cam()` s8a-s9c |
| 7 | 16:9 | 16.80-16.90 | A / other | **Shot A: the camera whips through the glass rim.** One frame shows a dark band with stepped sub-frame "saw-teeth" at the left edge. | 2 | `v1-ice.ts` `poseIce()` (shot A camera); `v1.ts` `CUT_FLASH` |
| 8 | 16:9 | 78.4-80.4 | A | **Glider: clipped into the dune.** The 1901 glider's right lower wing is sunk in the dune, its struts go into the sand with no sand piled up and no contact shade, so it reads as clipped rather than crashed. | 1-2 | `v2.ts` `pose()` 'glider' |
| 9 | 16:9 | 32.4-34.6 | B | **Ridge: sparse.** A smooth engraved cone in grey cloud with three dashed routes. Elegant but sparse; the weakest of the four watershed shots. | 1-2 | `pre.ts` `pose()` 'ridge' |

**Plainest shots, ranked:** prints (92.2) < corridor (88.5) < page 4 / the mind (162-171) < ridge (32.4). **Weakest section, rubric guess:**
- **bridge (138-174), both aspects:** Form 4, Light 4, Depth 4, Camera 4, Type 4, Sync 5, Idea 5, Lyrics 4, Clarity 5, Style 3 (the pop-ups don't fold on the turns, and page 4 is thin).
- **v2's back half (88-96):** Depth 3 and Style 3 (the void and the grid).
