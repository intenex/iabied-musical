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

## No. 02 And Yet (`andyet-3d`, `src/cinema/songs/andyet/`)

The hands are clean. The ape-god's pinch and carry (13.4-19.0), the taps on "game" and "bag", the porcelain hands dealing the objection cards, the stamp slams, the card flips and the wheel all hold up at 10-12 fps and in crops, in both aspects (`qa-contact.ts` has done its job). What's left is mostly lens B: the cold scenes (ch3's swap, the outro) and the middle of verse 2 are much plainer than the candlelit table.

| # | aspect | time (s) | lens | what a viewer sees | notice | likely file / constant |
|---|---|---|---|---|---|---|
| 1 | both | 154.0-155.5 | B | **ch3 swap: "Now we're the gods who laugh".** One flat blue-grey human mask hangs in black between the scorpion and the whale. It's dim and nearly empty, the mask reads as a stock face, and the laugh doesn't land. It's the weakest frame of the choruses. | 3 | `sections/ch-three.ts` 'swap' |
| 2 | both | 184.1-207.4 | B | **Outro peer and crane.** About 20 s of the same grey human masks floating over a dim ring board around a glowing cube. It's the plainest long hold in the film; the intro's mirror shot has warm candles, gods and brass. | 3 | `outro.ts` `humanPoses`, `camera` (orbit / crane), `ai.update({ light })` |
| 3 | both | 95.3-97.8 (and 92.7-95.3) | B | **v2 human.** A generic CG man stands alone on a bare white board under a black sky, the beaver and a stick pile small at the left. It's flat high-key light with no depth, the thinnest set in the film. | 3 | `v2.ts` `poseRiver` (beaver / human); `v2-river.ts` |
| 4 | 16:9 | 165.3-171.0 | A | **ch3 last: the light stamp swallows the AI's cube.** The held blue AND YET stamp comes down over NOW and engulfs the glowing AI cube and its piece. At 169.06 the cube sits inside the stamp's body, and the overlapping translucent boxes read as a muddle rather than a stamp landing. | 2-3 | `ch-three.ts` 'last' (the stamp's landing point, or the cube stepping aside) |
| 5 | both | 105.1-107.1, 110.65-113.2 | B | **Routes and the special power read as flat infographics.** Routes is a grey grid of blocks from straight above. The special power is labelled discs and lines on bone. | 2 | `v2.ts` `poseTown` (routes) / `v2-town.ts` `makeRoutes`; `posePower` / `v2-power.ts` |
| 6 | both (9:16 clearer) | 54.4-55.0 | A / B | **The tap on the crown ("For now").** The gold-ringed hand comes down as an unlit navy silhouette, and in 9:16 at 54.51 its fingertip stops about 130 px above the ape's head. It reads as a shadow pointing, not a knock. | 2 | `v1.ts` `tapHand`, `tapFrame`, hand block |
| 7 | both | 55.3-56.9 | A | **The brain sits on the ape's head.** "The brain behind their eyes" is a glittering ball bigger than the skull, perched on the head like a sequined cap rather than inside it. | 2 | `v1.ts` H (the brain block) |
| 8 | both | 36.4-38.5, 62.9-64.3 | B | **The redwood is a stick.** "The whole towering redwood" is a thin red pole with a small cone on top, in a black sky. It reads as a placeholder next to the bronze tiger and the obsidian scorpion. | 2 | `v1-stage.ts` `treeFrame`, `redwoodTop`; `pre.ts` `poseCamera` (redwood beat) |
| 9 | 16:9 | 93.0-94.2 | A | **The beaver's stick and the helix.** The beaver tosses its stick onto the dam (it flies like a dart rather than being laid), and the brass helix rises straight up through the beaver's body. | 1-2 | `v2.ts` `poseRiver` (beaver), `riverState` |

**Plainest shots, ranked:** ch3 swap (154.0) < outro peer and crane (184-207) < v2 human and beaver (92.7-97.8) < routes and power (105-113) < the redwood (62.9). **Weakest section, rubric guess:**
- **v2's middle (92.7-113.2), both aspects:** Form 3, Light 3 (flat high-key bone), Depth 3, Camera 4, Type 4, Sync 5, Idea 4, Lyrics 4, Clarity 5, Style 3.
- **The outro's long hold** would score Light 3 and Style 3 for the same reasons.

## No. 03 Grown, Not Crafted (`grown-3d`, `src/cinema/songs/grown/`)

The bar holds up. Nothing a viewer would call a collision turned up in either aspect. I checked:
- the typebar strikes (intro, outro)
- the O N C cards standing and their digits slamming out (meant to break the card face)
- the bead on the loss surface
- the tunnel's lockups (the camera punches through them by design)
- the ship, the plane and the waves
- the theatre's masks snapping on and flying off
- the smiley mask (a tentacle meets its back, so it reads as held)
- the creature behind the recipe glass (it stays behind the glass)
- the tower

The only contact nit is in the tower, and the lens-B items are relative to the film's own best shots.

| # | aspect | time (s) | lens | what a viewer sees | notice | likely file / constant |
|---|---|---|---|---|---|---|
| 1 | 9:16 (16:9 milder) | 205-212 | A | **drop3 tower: rings clip into each other.** Adjacent rings of WE DON'T KNOW WHAT WE MADE interpenetrate: at 206.56 the upper ring's "'T K" letters sit inside the lower ring's letters. It reads as busy more than wrong at speed. | 2 | `drop-tower.ts` `Tower.update` (ring pitch / spacing per repetition) |
| 2 | both | 62.9-66.5 (ch1 only) | B | **ch1 panel.** The recipe is a flat UI card on black with the creature barely visible behind. ch2 and ch3 put the creature right behind the glass and look much richer; ch1 is the plainest version. | 2 | `chorus.ts` `shotPanel`; `chorus-panel.ts` |
| 3 | both | 57.9-59.6 | B | **ch1 write.** `function intelligence() {}` as one code line on black before it crumbles. It's deliberately bare, but it's the thinnest beat in the chorus. | 1-2 | `chorus.ts` `shotWrite`; `chorus-code.ts` |
| 4 | both | 166.0-169.7 | B | **Bridge theatre.** A grey wooden mannequin in one spotlight on a black stage. The masks are good; the figure and stage are the least textured set in the film. | 1-2 | `bridge-theatre.ts` `TheatreShot`; `heroes/theatre.ts` |
| 5 | both | 48.3-53.6 (and ch2 / ch3 repeats) | B | **The city of activations.** A glittering blue branch network on black for about 5 s, three times in the film. It's well made but the same idea each time, and the least dimensional of the chorus shots. | 1 | `chorus.ts` `shotCity` |

**Plainest shots, ranked:** ch1 panel < ch1 write < theatre < city (all mild). **Weakest section, rubric guess:**
- **ch1's back half (57.9-66.5), both aspects:** Form 4, Light 4, Depth 3, Camera 4, Type 5, Sync 5, Idea 5, Lyrics 5, Clarity 5, Style 4.
- Everything else reads 5 on most rows.
