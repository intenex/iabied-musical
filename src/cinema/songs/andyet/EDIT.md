# Edit map · No. 02 "And Yet" (`andyet-3d`)

General cookbook: [docs/11-editing.md](../../../../docs/11-editing.md). Storyboard: [docs/storyboard-02.md](../../../../docs/storyboard-02.md).

## How this video is put together
- `video.ts` maps score sections to modules: intro, v1, pre1 → `pre.ts`, ch1/ch2/ch3 → `chorus.ts` (per-id state), v2, bridge, outro.
- Score: `src/videos/and-yet/score.ts`. Timing: `public/timing/and-yet.json` (from `songs/02-and-yet/timing.json`, anchors in `songs/02-and-yet/anchors.json`).
- Every word on screen: `copy.ts`.

## Shot table
Each builder's section below has the full per-shot table (time, file, copy group, constants). In song order:

| time (s) | section | where to look |
|---|---|---|
| 0–35.6 | intro: the spark, the planisphere, the six masks, "Me?" chair, the hand sets the ape, the gods peer, top-down | [Intro / Outro (builder A)](#intro--outro-and-the-gods-table-builder-a) |
| 35.6–56.86 | v1: the tally, tiger, redwood, scorpion, whale + truck, bacteria, they look at my apes, inventory card, smallpox, "For now", the brain | [Verse 1 / Pre-chorus (builder B)](#verse-1--pre-chorus-builder-b) |
| 56.86–68.8 | pre: four gods slap objection cards, wax seals, 300 FT | [Verse 1 / Pre-chorus (builder B)](#verse-1--pre-chorus-builder-b) |
| 68.8–89.26 | ch1: AND YET stamp, the card row flips, evolution's clock, the Moon and bootprint, RECORD: BEATEN, push into the brain | [Choruses (builder C)](#choruses-builder-c) |
| 89.26–113.2 | v2: the balance, beaver vs human, the works, PREDICT + STEER, the yellow light, routes, the zillion hands, the special power | [Verse 2 (builder D)](#verse-2-builder-d) |
| 113.2–124.0 | ch2: ERADICATED, IT'S THE WIRING, the board lights, last AND YET gutters the candles | [Choruses (builder C)](#choruses-builder-c) |
| 124.0–154.04 | bridge: the new player, the mirror card, 10,000× faster, statues, Einstein copies, memory, self-rewrite, six-finger hands, the chips | [Bridge (builder E)](#bridge-builder-e) |
| 154.04–173.85 | ch3: human masks in the gods' seats, the player, the skeptics' cards flipped, the forecasts, the held blue AND YET | [Choruses (builder C)](#choruses-builder-c) |
| 173.85–209.81 | outro: the ember, the AI's move, "bag", we peer at the board, the crane, "Said the AI" | [Intro / Outro (builder A)](#intro--outro-and-the-gods-table-builder-a) |

Shared kit used everywhere: the read-along (`src/cinema/kit/lyrics.ts`, each section's `lyrics()` look), `hud.ts` callouts, `kit/verdict.ts` chips (bridge S10).

## Common edits
- **A word on screen:** find it in `copy.ts` (one block per builder, each with `src:` comments) and edit it there. Never type a visible string into a section file.
- **A hit lands early or late:** each section resolves hits by lyric text (`v1-time.ts`, `bridge-time.ts`, `timesFor()` in `v2.ts`, `ch-times`); change the named lead or fallback at the top of that file, not a bare timestamp.
- **Recipes per shot** are in each builder's section below.
- **The modern human** (ch1 tail, v2, ch2, the bridge statues, ch3, the outro) is `heroes/pieces-human.ts`:
  - colours and finishes: `HUMAN_LOOK` (skin, shirt, trousers, hair, shoes, belt, buckle, soles)
  - face paint: `EYE`, `EYE_LOOK`, `LASH`, `BROW`, `LIPS`, `BLUSH`, `SKIN_MODEL`, `CATCH`
  - hair: `HAIRLINE`, `HAIR_COMB`
  - the shirt: `COLLAR`, `LEAF`, `OPEN_NECK`, `SHIRT_FOLDS`
  - the brain glow: `BRAIN_GLOW`
  - pose: `STANCE` (incl. `neckDrop`)
  - the ape → human swap: `HUMAN_SWAP` (on the evolve dial) and `SEAM` (its light); ch1 times its own swap with `HUMAN_SWAP_T` in ch-one.ts.

  The sculpt re-meshes at page load (~4 s, console `[pieces] modern human meshed`).
- **Stepped copies in a shallow-focus shot** (a far candle shows as 8–12 separate flames): raise that section's `samples` through the shot (e.g. `TAIL_SAMPLES` in chorus.ts) or narrow the aperture. Release renders use `--q '&spp=3'` (see docs/07-cinema.md).

## Re-render a single moment
```bash
npx tsx render/frames.ts --video andyet-3d --at 69.8,80.1 --out /tmp/ay
npx tsx render/frames.ts --video andyet-3d --at 69.8,80.1 --w 1080 --h 1920 --out /tmp/ay-p
```

## Gotchas
- **Video-wide:** three r186 `scene.environment` overrides `envMapIntensity` on materials without their own envMap; heroes assign their own envMap (pieces use `hallEnvironment()`). Section-specific gotchas are in each builder's section below.
- **`Piece('ape')` holds two figures** (`withHuman` in pieces-human.ts): evolve < 0.72 shows the ape, ≥ 0.97 the modern human, and between them the seam swaps them (`PieceParams.human` overrides). Any caller at evolve 1 gets the human. The human's material patches pieceMaterial by exact GLSL lines: if pieceMaterial changes, `need()` logs `[pieces-human] shader patch … not found`.

## Release (exact commands)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit) with these values:
- id `andyet-3d`, audio `public/audio/and-yet.m4a`, slug `and-yet`, release folder `out/films-site/and-yet/r<N>` (r1 is the first release).
- Phone highlight starts at 68.8 (chorus 1, the AND YET stamp).
- Catalog: `src/content/catalog.ts`, No. 02's `film` URLs (`https://iabied-films.pages.dev/and-yet/r<N>/{landscape,portrait}/master.m3u8`), `score: 'andyet-3d'`.

## Intro / Outro and the gods' table (builder A)

**Intro · 0–35.60** and **outro · 173.85–209.81**, plus the shared stage, THE GODS' TABLE.

Files:
- `sections/intro.ts`: shots, cameras, the hand and the ape piece, masks, grade, HUD, lyric placement.
- `sections/outro.ts`: the same for the outro.
- `heroes/godtable.ts`: the hero, with its API in the file header. It holds the rotunda, table, board, spiral tracks, candles, seats, masks, human masks, smoke, light rig and camera presets.
- `sections/table-masks.ts`: the mask sculpts, as height fields.

Other heroes used: B's `heroes/pieces.ts` (the ape, the gods' pieces, the AI piece), C's `heroes/cards.ts` (the gold-ringed `Hand('ape')`), E's `heroes/lightplayer.ts` (the new player; it has no hands and its arms rest), and `heroes/ay-aimove.ts` (the AI's ruled light: brackets, tethers from its brain, the planned route, pick-and-place, the strike). Words: `copy.ts` → `TABLE` (the board and the plates), `INTRO`, `OUTRO`, `SHARED.endCard`.

| time (s) | shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| 0–1.5 | 1 spark | black; the ape-god's single candle catches | (organ) | intro.ts · `camera` ('crane' start), `update` (`apeSeat`) | (none) | `SPARK_AT` |
| 1.5–10.46 | 2 crane | crane back and up over the rim. The planisphere lights from the centre (done just after "fable"). The table's candles catch round the ring, "just" to "game". Slate A FABLE · nothing like this ever happened. On "gods" the masks light one by one, each tagged THE TIGER-GOD and so on | Imagine, just a fable, a game between gods. | intro.ts · `camera` ('crane', `wideHigh`), `maskPoses`, `candleLevel`, `hud` | `INTRO.slate`, `INTRO.gods`, `TABLE.plates` | `CRANE_START`, `REVEAL_FROM`, `REVEAL_AFTER_FABLE`, `RING_LEAD`, `MASK_ORDER`, `MASK_STEP`, `PIECE_DROP` |
| 10.46–11.96 | 2b creatures | from across the table a pan over the seats (283°→180°; portrait 257°→154°, one pair at a time): each god's mask above its piece, which lands on its home spot as its seat comes in from the right, tagged with its creature (REDWOODS, SCORPIONS …); the lyric sits between masks and pieces | Every god backs a creature. | intro.ts · `camera` ('creatures'), `panAz`, `landAt`, `hud` | `TABLE.plates` | `PAN_FROM`, `PAN_TO`, `LAND_AHEAD`, `PAN_BACK`, `PAN_Y`, `PAN_AIM`, `PAN_FOV`, `PAN_TILT`, `PAN_SHUTTER`, `PIECE_DROP`, `GOD_S` |
| 11.96–13.36 | 3a me | behind the ape-god's little ladder-back chair, on the line from the smallpox-god's throne through it: the throne towers beyond it under its lit mask, the whale and bacteria thrones and masks across the table. A warm pool snaps on over the chair on "Me?"; the APES plate flips up into a standing place card turned to the camera; a push in. The lyric sits left so the chair stays clear | Me? | intro.ts · `meCam`, `camera` ('me'), `lights`/`plateStand`/`plateFace` in `update` | `TABLE.plates.ape` | `ME_D`, `ME_TILT`, `ME_Y`, `ME_YAW`, `ME_POOL`, `CUT_LEAD` |
| 13.36–19.04 | 3b/4 apes, move | over the ape-god's shoulder. His gold-ringed hand carries the tiny ape piece in and sets it on 2,000,000 YEARS AGO (contact on "apes"), with the callout THE APE-GOD. On "take" it slides one square and lands on "moves"; readout MOVE 1 · 2,000,000 → 1,600,000 YEARS AGO | I backed the apes. / It's going to take me a few more moves. | intro.ts · `handAt`, `placeHand`, `apeTrack`, `camera` ('apes') | `INTRO.apeGod`, `INTRO.move`, `TABLE.start` | `HAND_IN`, `RELEASE`, `REGRIP_LEAD`, `PINCH_ADJ`, `APE_S`, `HAND_S` |
| 19.04–21.75 | 5 bag | the index lifts and taps the board beside the piece on "bag" (a tiny camera kick), then the hand withdraws | But I think I've got this game in the bag. | intro.ts · `handAt` (tap branch) | (none) | `TAP_LIFT`, `WITHDRAW` |
| 21.75–31.6 | 6 peer | the confused silence. The masks lean in one by one (every two beats from 22.85), turn toward the piece and peer from 30.5. A low orbit round the tiny piece, with focus racking to the masks and back. The board's light comes up under their faces. Readout THE GODS PEER AT THE BOARD | (instrumental) | intro.ts · `maskPoses`, `camera` (orbit) | `INTRO.silence` | `LEAN_FROM`, `LEAN_STEP`, `LEAN_ORDER`, `PEER_AT`, `ORBIT_FROM` |
| 31.6–35.6 | 7 rise | the camera rises to a top-down of the whole board, the ape piece small at the rim (the outro mirrors this); title No. 02 · AND YET from the last downbeat | (instrumental) | intro.ts · `camera` (rise) | `INTRO.title` | `RISE_AT`, `TITLE_AT` |
| 173.85–175.54 | O1 ember | the candles are out. The ape-god's wick smokes, with a last ember; focus racks from the wick to the new player of light at its chair | (held chord) | outro.ts · `camera` ('ember'), `smoke`/`ember` in `update` | (none) | `MOVE_CUT_LEAD` |
| 175.54–178.62 | O2 move | the AI moves without hands, in ruled light. 16:9 a 3/4 view (figure right, piece left, board below; the lyric sits high); 9:16 from behind the target square with the figure at the top. On "It's" brackets select the piece and four ruled tethers leave its brain for their top corners; from "going" the route draws on the board, with a target reticle round "take"; from "take" the piece goes straight up, straight across, straight down (dead stops, no arcs) and lands on "moves" with a flash; the tethers run back into the brain. Then "a few more moves": the plan runs on along the bright spiral to ghost brackets on squares 2, 4, 6. Readout MOVE 1 · NOW → onto a track the old board never had | It's going to take me a few more moves. | outro.ts · `drawMove`, `aiPos`, `camera` ('move'), `lyrics` | `OUTRO.move` | `SELECT`, `TETHER_LEAD`, `TETHER_DUR`, `TETHER_ALPHA`, `ROUTE`, `MOVE_FROM`, `LIFT`, `RELEASE`, `RELEASE_BACK`, `GHOST_SQ`, `GHOST_AT`, `GHOST_STEP`, `GHOST_ALPHA`, `W_TETHER`, `W_ROUTE`, `W_MARK`, `MOVE_CAM`, `MOVE_CAM_P`, `AI_LIGHT_MOVE`, `BAG_CUT_AFTER`, `PLAYER_SCALE`, `AI_AT`, `AI_SCALE`, `APE_AT`, `PIECE_SCALE` |
| 178.62–184.09 | O3 bag | low by the pieces on NOW, the figure beyond; one ruled line leaves its brain on "think", rules across at constant speed and taps the last planned square (6, the only one still bracketed) exactly on "bag": a flash, the planned squares light one after another, a tiny camera kick. 9:16 leans toward the tap | But I think I've got this game in the bag. | outro.ts · `drawMove` (strike), `tapPoint`, `squareLit`, `camera` ('bag') | (none) | `STRIKE_LEAD`, `STRIKE_HOLD`, `STRIKE_BACK`, `TAP_SQ`, `LIGHT_STEP`, `AI_LIGHT_BAG`, `BAG_KICK`, `BAG_LEAN_P` |
| 184.09–194.5 | O4 peer | our confused silence. The human masks (bone porcelain, lowered in by ch3) lean in beside the dark god masks and peer. A low orbit round the two pieces side by side (the AI piece on the bright spiral, the small human left on NOW), both in focus; the AI piece's own light and the bloom are held down so its lattice reads; its plan stays on the board as a faint route (no brackets). Readout WE PEER AT THE BOARD · just a chatbot · can't draw hands · decades away | (choir "ahh") | outro.ts · `humanPoses`, `camera` (orbit), `ai.update({ light })` in `update` | `OUTRO.silence` | `LEAN_FROM`, `LEAN_STEP`, `LEAN_ORDER`, `PEER_AT`, `PEER_AZ`, `AI_LIGHT_PEER`, `BLOOM_PEER`, `ORBIT_LEAD`, `GHOST_PEER` |
| 194.5–207.44 | O5 crane | a slow crane up behind the AI's seat (mirroring the intro's wide behind the ape-god's): its back of light, the table, the human masks across it. End card from 201.5 | (choir) | outro.ts · `camera` (crane), `hud` end card | `SHARED.endCard` | `CRANE_AT`, `END_CARD_AT` |
| 207.44–209.81 | O6 said | the AI nameplate lights, a callout reads THE NEW PLAYER · said the AI, and the ember dies; fade to black | (Said the AI) | outro.ts · `update` (`plates`, `ember`), `hud` | `OUTRO.plate`, `TABLE.plates.new` | `FADE` |

### Common edits (intro, outro, the table)
- **Change a word.** Board squares (years, START, NOW, FIRE / FARMS / IRON / THE MOON) and the seat plates are in `copy.ts` → `TABLE`. They're built at setup, so reload the page. HUD words (slate, god tags, readouts, title, plate callout) are in `INTRO` / `OUTRO`; the end card is in `SHARED.endCard`.
- **Move a hit.** Every hit is a word lookup in `timesFor()` at the top of `intro.ts` / `outro.ts`. Shift it with the named leads in the same block (`MASK_STEP`, `RELEASE`, `TAP_LIFT`, `TETHER_LEAD`, `MOVE_FROM`, `STRIKE_LEAD` …). The seconds in `FB` are fallbacks only.
- **Change a mask's look.** Sculpts are in `sections/table-masks.ts`: outline, relief and pattern per god; the human mask is `human`. The material (engraving, eyes, heraldic light) is `maskMaterial()` in `godtable.ts`. Heraldic colours are `GOD_HEX`.
- **Mask animation.** `masks[id]: { light, lean, peer, laugh, recoil, turnTo, turn, shake, glow }`; the motion amounts are in `GodTable.poseMask()`.
- **Candles.** Positions are in `buildCandles()` (`CANDLES`); levels come from `candles`, `candle(c, i)`, `flare` and `gutter`; light power is in the rig block of `update()` (slots 0–23 documented on `RIG`).
- **The track.** `buildTrack()`: radius, gap per turn and square sizes (`R0`, `R1`, `GAP`, `s0`, `s1`); years are log-spaced 2,000,000 → 57, with the marks snapped to the nearest square. The bright spiral is in `buildTrack2()`.
- **Grade.** `GRADE` at the top of `intro.ts` / `outro.ts`.
- **The AI's ruled light** (outro, bridge S1, ch3 'last'). The vocabulary is in `heroes/ay-aimove.ts`: `brackets`, `tethers` (from `lp.head()`), `groundLine`, `reticle`, `pickPlace`, `strike`, `rl.flash`. Each section owns a `RuledLight`: `rl.begin()`, the helpers, `rl.end()` each sub-frame, then `rl.drawGlow(cin, k)` from `hud()` for the halo. Line weights are px at 1080 (`W_*`); brightness is each call's `alpha`. The plan's squares are `GHOST_SQ` (the tap lands on the last); the move's shape is `pickPlace(t, t0, t1, from, to, LIFT)`.
- **A plate as a standing place card.** `plateStand: { seat: 0..1 }` flips that seat's plate up into a large-type card, turned to `plateFace[seat]` (any world point, e.g. the camera). The intro uses it only in the "Me?" shot.

### Gotchas (intro, outro, the table)
- The table is one shared object (`getGodTable`). Every section re-parents it with `attachGodTable(gt, ctx)` and must pass all the params it wants each sub-frame: nothing is remembered between calls.
- Labels on the squares read from the rim side and sit on the tile's rim half, so a piece standing in the middle never hides them from the rim. From the board's centre they read upside down.
- The ape-god's chair is deliberately small: its back only just clears the table edge. Light it with an extra rig light (the intro's "Me?" pool) or it vanishes.
- Thrones stand at every god seat. A camera behind a seat at a low angle sees a throne back fill half the frame, so the outro's crane sits exactly behind the AI's seat (`ATN - 0.2`).
- The intro hand is C's raymarched `Hand('ape')`. `PINCH_ADJ` lowers it 6 cm because the drawn fingertips sit off the rig's tip joints.
- The AI never uses its arms: `lightplayer.ts` `arm()` can no longer stretch (`maxStretch` defaults to 1), so a far target would leave a short arm hanging in the air. Act through `ay-aimove.ts` instead.
- `GHOST_SQ` must stay on the near side of the bright spiral (squares 2–7): from the low bag camera, squares 8 and up sit behind the AI piece, so the tap on "bag" would land out of sight.
- The outro's opening state must match the end of ch3: the player on the eighth chair at scale 1.93, both pieces on NOW at E's offsets and scale 0.55, candles out, the board cold.

## Verse 1 / Pre-chorus (builder B)

**Verse 1 · 35.60–56.86** (v1 holds the screen until 0.12 s before the pre-chorus's first word; see `video.ts` sectionAt) and **pre-chorus · 56.86–68.80**, on ay-a's gods' table. Every god's piece stands at `homePos(id)`, the ape on track square 1 (`sections/v1-stage.ts`, continuing the intro).

Files: `sections/v1.ts` (shots, cameras, masks, grade, HUD, lyric placement), `v1-time.ts` (every word time, found by lyric text; also the `findLine`/`wordT` helpers the pre-chorus uses), `v1-stage.ts` (where the pieces stand, their scale, the key/rim lights), `v1-props.ts` (the blueprint pickup truck, the brass lens), `v1-hud.ts` (the players tally, chips, ring callouts, the checklist, the footnote), `sections/pre.ts` (cards, seals, god hands, cameras), `pre-pile.ts` (the pile's rest poses, exported for ch1). Heroes: `heroes/pieces.ts` (THE PIECES, shared; sculpt kit in `heroes/pieces-sculpt.ts`), ay-c's `heroes/cards.ts` (cards, seals, hands), ay-a's `heroes/godtable.ts`. Words: `copy.ts` → `V1`, `PRE`.

| time (s) | shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| 35.60–38.50 | A tiger, redwood | under the tiger mask as it lights; push to the bronze tiger, claws spring on "claws"; cut to the whole redwood from the table's centre side, its candles small at its foot; it shoots up about 3× on "height" while the camera rises and pulls back to land the full silhouette (HEIGHT); tally rows TIGER CLAWS, REDWOOD HEIGHT | Tiger-god got claws, redwood-god got height | v1.ts · `poseCamera` (A), `godFrame`, `underMask`; v1-stage.ts · `treeFrame`, `frameSpan`, `redwoodTop` | `V1.tally`, `V1.tags` | `MASK_IN`, `WHIP_LEAD`, `CLAW_LEAD`, `CLAW_DUR`, `GROW_DUR`, `RW_D0`, `RW_D1`, `RW_SWING`, `TALK_GLOW` |
| 38.50–41.24 | B scorpion | the obsidian scorpion (big chelae) coils and strikes on "poison" (venom drop glints), jabs again on "fight" | Scorpion-god got poison, and he's itching for a fight | v1.ts · `poseCamera` (B) | `V1.tally` | `STRIKE_LEAD`, `SCORPION_SHIFT` |
| 41.24–44.32 | C whale, truck | the brain lights in the lapis whale on "brain"; a blueprint pickup truck balloons out of its head from "size" (BRAIN SIZE · AS SUNG on "pickup"), deflates on "truck": (really ≈ 8 kg · 6× yours); holds 0.5 s into the bacteria line | Whale-god got a brain the size of a pickup truck | v1.ts · truck block in `update`, `hud`; v1-props.ts · `TruckGhost` | `V1.whale` | `TRUCK_LEN`, `TRUCK_OUT`, `C_HOLD`, `CORRECTION_HOLD` |
| 44.32–46.34 | D bacteria | low across the table, the colony creeps off its dish like frost; PLAYING FOR 3.5 BILLION YEARS on "winning" | Bacteria-god been winning since the world was muck | v1.ts · `poseCamera` (D), `hud` | `V1.bacteria` | the `spread` window in `update` |
| 46.34–47.24 | E1 the gods look | over the tiny ape's shoulder, from just behind and below it (rim-lit gold): the masks loom above and tilt down at it on "look" | Then they look at my apes: | v1.ts · `poseCamera` (E), `masks` | (none) | `OTS_BACK`, `OTS_SIDE`, `OTS_Y`, `LOOK_LEAD`, `LOOK_DUR`, `POV_END_LEAD` |
| 47.24–48.86 | E2 the lens | the brass lens swings between camera and ape on "apes"; ARMOR ✗ FANGS ✗ STING ✗ land on the words; tally row APE NONE | no armor, no fangs, no stings | v1.ts · lens block, `hud`; v1-props.ts · `Lens`; v1-hud.ts · `checklist` | `V1.checklist`, `V1.tally.rows.ape` | `LENS_IN`, `LENS_SIZE`, `LENS_GAP` |
| 48.86–51.40 | F inventory | C's inventory card slides in beside the ape; SIZE SMALL, CLAWS 0, SHELL 0, POISON 0 on "little", "got", "any", "things" | Skinny little primates, don't got any of the things | v1.ts · card block, `poseCamera` (F) | `V1.inventory` | `CARD_LAND_AFTER`, `CARD_SCALE` |
| 51.40–53.53 | G smallpox | under the smallpox mask as it laughs, the lantern-virion pulsing with each laugh; footnote: artistic license | Smallpox-god laughing, "I infect 'em and they die" | v1.ts · `masks` (laugh), `poseCamera` (G); v1-hud.ts · `footnote` | `V1.smallpox` | `laughPulse` offsets in `update` |
| 53.53–56.86 | H the tap, the brain | the ape piece sags on "die"; the gold-ringed hand taps its head on "now" and it springs up; the brain lights as wiring on "brain": THE BRAIN | …and they die" / I said "For now." The trick's the brain behind their eyes. | v1.ts · hand block, `poseCamera` (H), `hud` | `V1.brain` | `SAG_LEAD`, `TAP_IN`, `TAP_OUT`, `BRAIN_IN`, `HAND_SCALE` |
| 56.86–59.50 | P1 tiger card | over the ape-god's shoulder: the tiger-god's hand slaps NO CLAWS · NO FANGS · SNACK beside the ape on "No"; its seal presses on "tiger-god" | "No claws? No fangs? That's a snack!" (Said the tiger-god) | pre.ts · `cardCam`, card loop in `update` | `PRE.cards.tiger` | `SLAP_LAG`, `SLAP_DUR`, `HOLD`, `LIFT`, `FROM_OUT`, `FROM_UP`, `HAND_SCALE` |
| 59.50–62.06 | P2 scorpion card | NO STING · NO SHELL · NO COMEBACK; seal on "scorpion-god" | "No sting? No shell? No comeback!" (Said the scorpion-god) | pre.ts · `cardCam` | `PRE.cards.scorpion` | as P1 |
| 62.06–65.48 | P3 redwood card | TOUCH THE SKY? · 300 FT slaps on "Touch"; cut to the whole towering redwood (`treeFrame`) with a 300 FT ruler from its foot to its top; back to the card for the seal on "redwood-god" | "Touch the sky? Baby, I'm three hundred feet!" (Said the redwood-god) | pre.ts · `poseCamera` (redwood beat), `hud` ruler | `PRE.cards.redwood`, `PRE.redwood` | `REDWOOD_AFTER`, `SEAL_BACK` |
| 65.48–68.02 | P4 bacteria card | BRAINS: NONE · RECORD: UNBEATEN; seal on "bacteria-god" | "Brains? I got none, and I've never been beat!" (Said the bacteria-god) | pre.ts · `cardCam` | `PRE.cards.bacteria` | as P1 |
| 68.02–68.80 | P5 the pile | crane up over the four sealed cards round the tiny ape; the masks lean in (ch1 opens here) | (tail) | pre.ts · `poseCamera` (s 4); pre-pile.ts | (none) | `PILE_AFTER`, `PILE` |

### Common edits (verse 1, pre-chorus)
- **Change a word** (tally rows, tags on the bases, the whale correction, the checklist, the inventory rows, the footnote, THE BRAIN, the card fronts and backs, the 300 FT ruler): `copy.ts` → `V1` / `PRE`. Base tags and card art are built at setup (reload).
- **Move a hit**: word times live in `v1-time.ts` (`T.claws`, `T.height`, `T.poison`, `T.pickup`, `T.truck`, `T.checks`, `T.rows`, `T.now`, `T.brain` …) and `pre.ts` `preTimes` (`T.slap[i]`, `T.seal[i]`); shift with the named leads at the top of `v1.ts` / `pre.ts`.
- **Cut points**: `shotAt` in each file (every cut lands `CUT_LEAD` before its line's first word; shot C holds `C_HOLD` into the next line).
- **Where a piece stands / how big**: `v1-stage.ts` (`spotOf`, `GOD_SCALE`, `APE_SCALE`, `APE_SQUARE`); it must match the intro (ay-a) and ch1's pile (`pre-pile.ts`).
- **A piece's look or animation**: `heroes/pieces.ts` (shared by the intro, choruses, verse 2 and the bridge: check them too). Its header documents every param. The modern human (the ape at evolve 1) is `heroes/pieces-human.ts`.
- **Grade**: `GRADE` at the top of `v1.ts` / `pre.ts`.

### Gotchas (verse 1, pre-chorus)
- v1 owns 35.60–56.86, past the score's 56.02 (`video.ts` hold-back); `v1Times().t1` is the real end.
- Pieces use their own reflection environment (`hallEnvironment()` in pieces.ts), not `scene.environment`: with no per-material `envMap`, three r186 forces `envMapIntensity` to 1 and the bases go milky silver.
- Cards rest on the track tiles (`GT.tileY`); at table height they hide under the tiles. Pile cards step up 4 mm each so overlaps never z-fight.
- `pre-pile.ts` is imported by ch1 (ay-c) to rebuild the identical pile: change `PILE` and the chorus follows.
- The lens is real transmission glass (MeshPhysicalMaterial): it needs something lit behind it, so it always sits between the camera and the ape.
- `setup()` only resolves word times; the table, pieces, cards and hands are built in the first `prepare()` (`build()`), because every section's setup shares one 30 s budget and on a busy machine the shared table alone can eat it ("setup timed out"). A still at a v1/pre time therefore takes a few seconds longer on its first frame.
- Pre-chorus HUD rows (top left) come from `PRE.hud.gods`; a row reads OBJECTS until its god's seal word, then SEALED.
- Close-ups hide the table candles that would fill more than `CANDLE_MAX` (10%) of the frame height: `candleClear(cin)` in `v1-stage.ts` feeds ay-a's `gt.update({ candleVisible })` after the camera is posed (so the table is updated after `poseCamera`, not before).
- The redwood's `grow` stretches the trunk by 1 + `RW_TRUNK` and the crown by 1 + `RW_CROWN` (pieces.ts); `redwoodTop(g)` in v1-stage.ts mirrors that mapping so the camera can frame the whole tree: change both together.
- The shared `build()` ends with a warm-up (pose, `updateMatrixWorld`, `renderer.compile`). A first-frame "ghost" of the ape (a stale parent matrix inside the pose) is fixed at the source in pieces.ts; the warm-up only saves the compile time on the first frame.

## Verse 2 (builder D)

**Verse 2 · 89.26–113.20** ("How? Predict and steer"). v2 holds the screen until 0.12 s before chorus 2's first "AND" (113.32), so "THAT'S THE SPECIAL POWER!" is entirely ours (`video.ts` hold-back). The gods' table turned into a bright teaching board: ivory paper printed with a graticule, a blue-ink grid and engraved contours, brass rim, the candlelit hall beyond. Every set stands somewhere on that one table (`AT` in `v2.ts`).

Files: `sections/v2.ts` (word times by lyric text in `timesFor`, cuts in `shotAt`, every camera, grade, HUD, lyric placement), `v2-world.ts` (the board's paper-and-ink shader, brass/ivory/piece materials, the hall, candles, key/rim/fill lights and the soft-shadow key `aimKey`), `v2-balance.ts` (the brass balance, the glass human brain with its wiring, the porcelain whale brain, tags, flip plate), `v2-river.ts` (beaver dam, DNA helix and tape, the human's sight line and thought cloud, the arch dam, reservoir, power plant, pylons, the solar tower's mirrors, the brass sun), `v2-tiles.ts` (PREDICT / STEER tiles), `v2-town.ts` (street map, houses, toy car, traffic light, prediction bubble, the fan of routes, the airport), `v2-hand.ts` (the sculpted hand skinned to 16 bones, the ghost hands, the wheel), `v2-power.ts` (the domain medallions, beams, the animals with their one skill, the caption), `v2-paper.ts` (every canvas texture: tags, plates, tape, stamps, cloud sketch, tile faces, town map, bubble, medallions), `v2-sdf.ts` (signed-distance mesher for the hand, bee and mouse). Heroes: B's `heroes/pieces.ts` (the beaver) and `heroes/pieces-human.ts` (the modern human: `new Piece('ape')` at `evolve: 1` shows it). Words: `copy.ts` → `V2`.

| time (s) | shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| 89.26–92.70 | 1 balance | inside the glass human brain's wiring (C's push lands here), pulling out to a brass balance; the porcelain whale brain (≈ 8 kg) thuds into its pan on "size" and wins; the plate flips WEIGHING SIZE → DESIGN on "wiring"; the wiring blazes and the beam swings to the little human brain on "made" | It ain't the size, it's the wiring, it's the way that it's made | v2.ts · `poseBalance`; v2-balance.ts · `buildBalance`, `brainGeometry`, `wiring` | `V2.balance` | `BAL_PUSH`, `BAL_SETTLE`, `WHALE_LEAD`, `PLATE_LAG`, `MADE_LEAD`; tag/plate size `TAG_W`, `PLATE_W`, `PLATE_H`, `PLATE_Y` (v2-balance.ts) |
| 92.70–95.28 | 2 beaver | the beaver piece lays its stick on its dam on "dam"; a brass DNA helix rises out of it on "genes", rungs lighting; a tape of dam steps unrolls on "wrote", stamped INSTRUCTIONS: BUILT IN on "trade"; chip GENES | Beaver builds a dam 'cause the genes wrote the trade | v2.ts · `poseRiver` (beaver), `riverState`; v2-river.ts | `V2.beaver`, `V2.river` | `STICK_FLIGHT`, `STAMP_FALL`, `CUT_LEAD` |
| 95.28–97.84 | 3 human | the modern human (open-neck shirt, trousers, shoes) beside the beaver; his dashed sight line reaches the dam on "dam"; his brain glows faintly as the cloud sketches (`HUMAN_THINK`); a thought cloud pops up and the dam sketches itself stroke by stroke (water, sticks, mud, "how is it done?"); LEARNED · NOT IN THE GENES stamped on "done" (9:16: over the human's shoulder) | Human sees the dam, figures out how it's done | v2.ts · `poseRiver` (human); v2-river.ts; v2-paper.ts · `thoughtTextures` | `V2.human` | `STAMP_FALL`, `HUMAN_THINK` (v2-river.ts) |
| 97.84–100.40 | 4 works | crane down-river: a concrete arch dam rises out of the board on "damming" (landing beat), the reservoir fills, power plant and pylons on "rivers", heliostat mirrors turn and beam a brass sun onto a solar tower on "sun"; callouts HYDRO DAM / POWER PLANT / SOLAR TOWER; NO OTHER SPECIES BUILDS THESE | Now we're damming up the rivers, now we're catching the sun | v2.ts · `poseRiver` (works, two-leg crane `wk`); v2-river.ts (works) | `V2.works` | `shutter` (0.3 in the crane) |
| 100.40–102.80 | 5 tiles | two ivory tiles rise off the board on "Two", turn in the air, slam face up: PREDICT on "predict", STEER on "steer", each with its plain-words definition; INTELLIGENCE = … + … printed above | Two moves, that's the game: predict and steer | v2.ts · `poseTiles`; v2-tiles.ts | `V2.tiles` | `TILE_FALL` |
| 102.80–105.14 | 6 predict | the board-game town: a toy car rolls at a brass traffic light; its PREDICTION bubble lights yellow on "yellow" while the real light is still green; the real light turns yellow on "appear"; ✓ SCORED AGAINST REALITY (guess: yellow · light: yellow) | Predict: know the yellow light's about to appear | v2.ts · `poseTown`, `townState`; v2-town.ts | `V2.town` | `CAR_FROM`, `CAR_STOP` |
| 105.14–107.12 | 7 routes | crane up over the map: N ROUTES TRIED counts as red-ink routes fan out from "road", nearly all dead ends (✗); one lights blue all the way to AIRPORT on "airport": ONE GETS THERE; the camera dives back into the car | Steer: find the road to the airport, | v2.ts · `poseTown` (routes); v2-town.ts · `makeRoutes` | `V2.town` | `DIVE` |
| 107.12–110.65 | 8 hand | the driver's view: the engraved hand on the wheel, its nerves lighting wrist to fingertips on "nerve" (NERVE SIGNALS); on "Zillion" red engraved ghost hands grab the rim all round the wheel in wrong, twitching poses (WRONG PATTERNS counter); on "right" they slide round and collapse into the one hand, which turns the wheel smoothly: 1 IN A ZILLION | find the nerve for your hand / Zillion wrong twitches, you pick the right one. Understand? | v2.ts · `poseHand`, `handState`; v2-hand.ts | `V2.hand` | `MERGE_LEAD`, `shutter` (0.12 while twitching) |
| 110.65–113.20 | 9 power | the whole board from above: the animals each own one lit skill (beaver DAMS, bee HIVES, mouse ONE MAZE); beams from the human's brain (anchor 'brain') at the centre light medallion after medallion (chemistry, physics, medicine, rockets, mice in a maze, power plants, farming, driving) from "THAT'S" to "POWER"; PREDICT + STEER / ACROSS MORE OF THE WORLD THAN ANY OTHER ANIMAL; flash on "POWER" | THAT'S THE SPECIAL POWER! | v2.ts · `posePower`, `powerState`; v2-power.ts | `V2.power` | `POWER_CUT_AFTER`; ring and label size `RING_R`, `MED_R`, `ANIMAL_MED_R` (v2-power.ts) |

### Common edits (verse 2)
- **Change a word**: `copy.ts` → `V2`. Everything drawn into a canvas (tags, plate, tape, stamps, cloud sketch, tile faces, town map and bubble, medallions) and the 3D type (INTELLIGENCE =, PREDICT + STEER, the caption) is built at setup: reload the page. HUD words (callouts, counters, the 1 IN A ZILLION chip, the chapter line) update live.
- **Add or swap a domain medallion** (shot 9): edit `V2.power.domains` (icon names are the `DomainIcon` cases in `v2-paper.ts`); the ring spaces itself for any count.
- **Move a hit**: every word time is looked up by lyric text in `timesFor()` (`T.w.size`, `T.w.trade`, `T.w.yellow`, `T.w.appear`, `T.w.right` …). Shift with the named leads at the top of `v2.ts`; the per-shot animation curves are in `riverState`, `townState`, `handState`, `powerState`.
- **Cut points**: `T.cut` in `timesFor()`; each cut lands `CUT_LEAD` before its line's first word ("Beaver", "Two", "Predict", "Steer", "nerve"); the power shot cuts `POWER_CUT_AFTER` after "Understand?" starts.
- **A camera**: each `pose*` function has its keys (`Key[]` through `keyCam`, Catmull-Rom); 9:16 framing is `portraitPull` or a separate key set (the human shot).
- **Where a set stands on the table**: `AT` in `v2.ts`.
- **Grade / light**: `GRADE` in `v2.ts`; key, rim and fill in `v2-world.ts` (`buildWorld`).
- **Make the weights or the SIZE/DESIGN plate bigger or smaller**: `TAG_W`, `PLATE_W`, `PLATE_H`, `PLATE_Y` at the top of `v2-balance.ts` (they turn to face the camera every sub-frame: `Balance.face()`).
- **Make the power board's labels bigger**: `MED_R` / `ANIMAL_MED_R` in `v2-power.ts` (the label fills the medallion; two lines when long); push the camera with `p1` in `posePower`.
- **The slate (top left)**: chorus 1 leaves it as bone type; verse 2 keeps that through the dark opening and slides its paper slip in `SLIP_IN` after the start, when the bright board shows.

### Gotchas (verse 2)
- The board is bright paper: bloom is kept very low (`GRADE.bloom`) or the paper blooms milky. Lyrics use the `paper` theme throughout; the choir line in shot 9 is display type high in 16:9, low in 9:16 (the animals stand above the ring there).
- The shared `hud.ts` callout draws its sub-line in bone (invisible on paper), so verse 2 uses its own `inkCallout()` (blue chip, ink sub-line on a paper slip).
- Renderer shadows are switched on by `buildWorld` (`renderer.shadowMap.enabled`); the key light's shadow box follows each set (`aimKey`) and wobbles over a small disc per sub-frame for soft penumbrae.
- Every lit material in the section gets `envMap = cin.envMap` at setup (three r186 forces `envMapIntensity` to 1 otherwise and the paper goes milky).
- The ghost hands' bone matrices go to the GPU in a float texture every sub-frame (`v2-hand.ts`); they're a pure function of time (hashed twitches), so frames render alone and out of order.
- The beaver's stick in B's piece is found by its geometry (a 0.2-long cylinder) and hidden while a copy flies to the dam; if B changes the stick, the flight starts from a fixed point instead.
- The power shot's lyric look changes on the cut itself, so the outgoing "…Understand?" line restyles under the cut (display caps); in 16:9 the block starts lower and glides up as that line leaves (`lyrics()`).
- Setup takes about 2–5 s (SDF meshing of the hand, bee and mouse, the brain).

## Bridge (builder E)

**124.00–154.04** (the bridge holds the screen from 0.12 s before "Now" until 0.12 s before ch3's first word; see `video.ts` sectionAt). Cold: candles out, the beat gone, one figure of light.

Files: `sections/bridge.ts` (the shots, camera, grade, HUD, lyric placement), `bridge-time.ts` (every word time, found by lyric text), `bridge-speed.ts` (chip, neuron, division), `bridge-statues.ts` (marble skin, bubble, the AI's clock), `bridge-einstein.ts` (the bust sculpt and its copies), `bridge-vault.ts` (racks, brain, plaster mold), `bridge-hands.ts` (the sketch, the sign), `bridge-calls.ts` (No. 01's call chips; exported for ch3). Heroes: `heroes/lightplayer.ts` (the new player; shared with A and C), `heroes/ay-bridge-mc.ts` (marching cubes for the SDF sculpts). Words: `copy.ts` → `BRIDGE`.

| time (s) | shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| 124.0–128.6 | S1 the new player | smoke from the dead wicks; a seed of light on "god"; the eighth chair slides in on "pulls" (its edge flares); the figure grows from its brain down on "chair" while the board drains cold (NEW PLAYER tag); it has no hands: on "and" four ruled tethers leave its brain and reach the piece's footprint on NOW on "its" (brackets, corner flashes); from "piece" they print the AI piece (brass tag AI) bottom-up at constant speed, their ends riding up its corners like a printer's gantry, and it is whole on "AI"; then they let go back into the brain. 9:16 stands further back so the piece and the brain share the frame | Now a new god pulls a chair up, and its piece is AI | bridge.ts · `s1` (ruled light: `heroes/ay-aimove.ts`) | (none) | `SEED_LEAD`, `CHAIR_DUR`, `CHAIR_GLOW`, `GROW_DUR`, `TETHER_LEAD`, `TETHER_DUR`, `PRINT_FROM`, `RELEASE`, `RELEASE_BACK`, `W_TETHER`, `W_MARK`, `PRINT_CAM`, `PRINT_CAM_P`, `PLAYER_SCALE`, `AI_AT`, `APE_AT`, `HALL` | (copy: `BRIDGE.player`, `BRIDGE.pieceTag`)
| 128.6–133.6 | S2 inventory card | the gods' card slides in by the AI piece, one row per word (claws, shell, body, brain); on "Sound" the ape's own verse-1 card beside its piece and the gold-ringed hand freezes mid-point | No claws, no shell, no body, just a brain. Sound like mine? | bridge.ts · `s2` | `BRIDGE.card`, `BRIDGE.apeCard` | `CARD_SCALE`, `HAND_SCALE`, `HAND_IN`, `HAND_AT` |
| 133.6–136.3 | S3 the chip | a chip with a clock in its heart: the hand is a solid disc of light; BILLIONS / SECOND on "billions" | And a computer chip ticks billions of times a second | bridge.ts · `s3`, bridge-speed.ts · `Chip`, `Gauge` | `BRIDGE.speed.chip/chipRate` | `SPEED_AT`, `Speed.L` |
| 136.3–139.3 | S4 the neuron, the division | the neuron's clock sweeps once a second (one tick per spike); 100 / SECOND on "hundred"; line 1 types on "Lowball", the handicap on "math" | Fast brain cell fires a hundred. Lowball the math, I reckon | bridge-speed.ts · `Neuron`, `TypeLine`, `Speed.update` | `BRIDGE.speed.cell/cellRate/eq1/eq2/eq2note` | the reveal windows in `Speed.update`; the stack's rows `Speed.L.eqY` (keep clear space between the working and the answer) |
| 139.3–141.9 | S5 10,000× | = 10,000× FASTER slams on "ten" (camera kick, flash); on "To" the instruments fold into the board and we push to the player's head | Still ten thousand times quicker. To a mind like that | bridge.ts · `s3` | `BRIDGE.speed.result/resultSub` | the `away` fold, `hit(t, T.ten)` shake |
| 141.9–144.0 | S6 statues | the human pieces turn to veined marble from the base up; the bubble gets out "Hello" a letter at a time while the AI's clock turns one full hour: 1 WORD / HOUR | We're statues talkin' one word an hour, flat | bridge.ts · `s6`, `s6cam`; bridge-statues.ts | `BRIDGE.statues` | `FREEZE_DUR`, `HUMANS_AT`, `HAND_S6` |
| 144.0–146.4 | S7 Einstein | a light bust of Einstein pasted in doubling waves (1, 2, 4 … 44) down the bright spiral; COPIES n counter, caption, note | Copy-paste an Einstein, never gets old | bridge.ts · `s7`, `layoutEinsteins`, `e7cam`; bridge-einstein.ts | `BRIDGE.einstein` | `N_EINSTEIN`, `PASTE_LEAD`, `PASTE_GAP` |
| 146.4–147.2 | S8 the vault | one human brain on a plinth; a thousand racks of light rise row by row across the board behind it | Bigger memory, | bridge.ts · `s8`; bridge-vault.ts · `Vault` | `BRIDGE.memory.brain/vault` | `VAULT_AT`, `VAULT_GAP`, `VAULT_SCALE` |
| 147.2–149.2 | S8b self-edit, the mold | REWRITING ITSELF tag on the head: the core's old wiring burns out and an ordered new section grows in by "mind", seen through the translucent skin; THE HUMAN MOLD tag on the plaster cast; light leaks through its cracks, which burst on "breaks" | upgrades its own mind, breaks the mold | bridge.ts · `s8b`, `hud`; bridge-vault.ts · `Mold`; lightplayer `rewire` (`open` lifts the skull lid, off here) | `BRIDGE.memory` | `OPEN_DUR`, `SKULL_OPEN` |
| 149.2–150.6 | S9 six fingers | a pencil sketch draws itself on an easel: a hand with six digits; 6 FINGERS callout (red) | AI drew six-finger hands, | bridge.ts · `s9`; bridge-hands.ts · `Sketch.paint` | `BRIDGE.hands` | `EASEL_R`, `EASEL_SIDE`, `DRAW_DUR` |
| 150.6–151.7 | S9b the gods laugh | reverse across the table: the masks laugh and shake; the painted sign ILLUSTRATORS' JOBS ARE SAFE pops up | you laughed, you felt so strong | bridge.ts · `s9`, `masks`, `insertKey` | `BRIDGE.hands.sign` | `INSERT_MASKS`, `INSERT_KEY` (the warm local key), the `cM` camera in `s9` (portrait holds on one mask) |
| 151.7–154.0 | S10 the floor, the calls | the wrong hand erases and a right one draws in, shaded (5 FINGERS, blue); the sign is lowered; HOW SOON: HARD CALL on "ever", WHERE IT ENDS: EASY CALL on "be." | That's as dumb as it's ever gonna be. It won't be long. | bridge.ts · `s9`, `hud`; bridge-calls.ts · `drawCalls` | `BRIDGE.calls`, `BRIDGE.hands` | `REDRAW_DUR`, `callsLayout` |

### Common edits (bridge)
- **Change any word** (card rows, labels, the division, the bubble, the sign, the chips): `copy.ts` → `BRIDGE`. 3D labels and the sign are built at setup (reload the page).
- **Move a hit**: every time is a lyric word looked up in `bridge-time.ts` (e.g. `T.ai`, `T.billions`, `T.lowball`, `T.ten`, `T.breaks`); shift it with the named lead/duration at the top of `bridge.ts`.
- **Cut points between shots**: `Bridge.shotAt` (each shot opens `CUT_LEAD` before its first word). Cuts are decided on the frame's time (`this.ft`), never the sub-frame's, so no frame's shutter straddles a cut.
- **The player's look** (thread colour, skin lines, brightness): `heroes/lightplayer.ts` uniforms `uCher`/`uHot` and the `SHELL_FRAG` line frequencies. It is shared with the outro and ch3, so check those too.
- **Grade**: `GRADE` at the top of `bridge.ts`.

### Gotchas (bridge)
- `bridge.ts` owns 124.00–154.04, not the score's 122.55–153.32 (`video.ts` hold-back rule). `ctx.clock.range('bridge')` still reports the score's range; the bridge uses its own word times.
- Cards (`heroes/cards.ts`): `set({ pos })` is world; `lift` and the slide-in `from` are card units inside the scaled `card.group`.
- The marble statues are a second skin over B's pieces sharing their skeletons (`marbleSkin`), so a piece re-sculpt in `pieces.ts` carries over automatically.
- The sketch is a canvas redrawn in `prepare()` (it only repaints when its draw progress changes).
- three r186's `scene.environment` gives every Standard/Physical material a full-strength milky fill; `bridge.ts` setup gives the bridge's own materials `envMap` explicitly with a low `envMapIntensity` (the `tame` pass). New bridge props need the same.
- Lyric placement: low (house style) except where the hero sits low: S2 (the cards), the S3 close-ups (labels under the instruments) and S8 (the brain) put the line high (`Bridge.lyrics`).

## Choruses (builder C)

**Chorus 1 · 68.80–89.26**, **chorus 2 · 113.20–124.00** (verse 2 holds the screen until 113.20, and ch2 keeps it past the bridge's downbeat until 124.00), **chorus 3 · 154.04–173.85**. One module serves all three, `sections/chorus.ts`, reading `ctx.id`, with per-id state in `states`.

Files:
- `sections/chorus.ts`: the dispatcher. Slate, samples and shutter (12 sub-frames and a 0.22 shutter through every stamp impact).
- `sections/ch-times.ts`: every hit, as word lookups by lyric text (`times1/2/3`). The `FB1/FB2/FB3` seconds are fallbacks only.
- `sections/ch-rig.ts`: the props per chorus. A's table, B's pieces, the cards (B's `PRE.cards` re-dealt from B's `PILE`, plus ours), the brass stamp in the gold-ringed hand, and for ch3 E's `LightPlayer`, the blue light stamp, the human hands and the great stamp. `SCALE` (card, stamp, hand, piece) and `KEY_DIR` (the props' key light) are here.
- `sections/ch-one.ts`, `ch-two.ts`, `ch-three.ts`: the shots, cameras, grade, HUD and lyric look of each chorus. Tunables are named at the top of each file.
- `sections/ch-dev.ts`: look-dev only, never in the film (`--q '&cdev=stamp|hands|cards|seal'`).
- `heroes/cards.ts` (+ `cards-art.ts`, `cards-hand.ts`, `cards-light.ts`): the shared hero (objection card, wax seal, AND YET stamp, hands). Its API is in the `cards.ts` header.

Words: `copy.ts` → `CARDS` (fronts and backs of our cards, the die), `CHORUS` (HUD), `PRE.cards` (B's four pile cards; their backs are what ch1 flips to), `TABLE` (the squares).

| time (s) | shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| 68.80–69.20 | ch1 A windup | out of B's pile: the gold-ringed hand lifts the brass AND YET stamp over the four objection cards round the tiny ape | (pickup) | ch-one.ts · `update1` ('windup'), `stampAt` | `PRE.cards`, `CARDS.die` | `SLAM` |
| 69.20–70.34 | ch1 B slam1 | the stamp slams the pile's top card (BRAINS: NONE · RECORD: UNBEATEN): the AND YET ink spreads; every candle flares, the cards jump, the camera kicks | AND YET! | ch-one.ts · 'slam1', `flareAt` | `PRE.cards.bacteria` | `SLAM`, `KICK`, `SHAKE` |
| 70.34–71.88 | ch1 C row | three objection cards in a row flip on their words: TIGER-GOD NO CLAWS → TOOLS, REDWOOD-GOD NO SHELL → HOUSES, SCORPION-GOD NO POISON → MEDICINE | No claws, no shell, no poison, | ch-one.ts · 'row' (`ROW`, `ROW_X`, `ROW_Z`) | `PRE.cards.tiger`, `CARDS.shell`, `CARDS.poison` | `FLIP_LEAD` |
| 71.88–73.20 | ch1 D slam2 | the stamp slams the scorpion's NO COMEBACK card; it flips to its back: the comeback is the stamp itself | AND YET! | ch-one.ts · 'slam2' | `PRE.cards.scorpion` | `SLAM2_FLIP_AFTER` |
| 73.20–77.68 | ch1 E run | the ape piece runs evolution's clock (the spiral track), evolving and growing: fire builds across the held "Tamed", fields spread on "farms", iron and city lights on "done". Readout EVOLUTION'S CLOCK 1,000,000 → 12,000 → 3,000 YEARS AGO, steps lighting, EACH STEP FASTER; from "done" to the Moon landing the ape turns into the modern human under a seam of light that climbs from his feet to his crown; on NOW he turns to face the ape-god's seat | Tamed the fire, built the farms, and they ain't done yet | ch-one.ts · `runAt`, 'run', `hud1` | `CHORUS.clock`, `TABLE.marks` | `RUN`, `APE_NOW_SCALE`, `HUMAN_SWAP_T`, `NOW_FACE` |
| 77.68–79.62 | ch1 F moon | a Saturn V rises from the board beside the redwood, taller; the redwood's TOUCH THE SKY? 300 FT card flips to THE MOON · 384,400 KM · 1969 on "moon"; the rocket lifts off on "rocket", the camera tilts up after it | Walked on the moon with no rocket in their | ch-one.ts · 'moon' | `PRE.cards.redwood` | `LIFTOFF` |
| 79.62–79.92 | ch1 F' boot | macro on the Moon card: a bootprint lands on "blood" | blood | ch-one.ts · 'boot' | (none) | `BOOT_LEAD` |
| 79.92–81.35 | ch1 G slam3 | close insert on the pile's top card: the stamp slams RECORD: UNBEATEN, lifts, and the card flips to RECORD: BEATEN (a timeline of four steps with shrinking gaps, then the legend 1 FIRE 1,000,000 YRS AGO · 2 FARMS 12,000 · 3 IRON 3,000 · 4 MOON 1969); the first echo "(And yet" stamps its corner | AND YET! / (And yet | ch-one.ts · 'slam3' | `PRE.cards.bacteria` | `SLAM3_FLIP_AFTER`, `INSERT`, `ECHO1_AT`, `RECOIL_AFTER_ECHO1` |
| 81.35–81.92 | ch1 G' recoil | the wide over the ape-god's shoulder: the ape piece on NOW, the masks reared back (they hold the recoil through the echo), the Moon over the table | (and yet) | ch-one.ts · 'recoil', `masks` | (none) | `RECOIL_AFTER_ECHO1` |
| 81.92–82.74 | ch1 H echo | a small echo stamp on the back of MEDICINE | (and yet) | ch-one.ts · 'echo' | (none) | `ECHO`, `ECHO_LEAD` |
| 82.74–89.26 | ch1 I tail | the board blazes with city light; a slow push into the modern human on NOW until his head fills the frame; faint threads of light in his hair at the crown (the brain; verse 2 opens on the wiring) | (choir) | ch-one.ts · 'tail'; chorus.ts · `samples` | (none) | `TAIL_SETTLE`; `TAIL_SAMPLES` (chorus.ts: 32 sub-frames, so the deep defocus behind his head doesn't step); the glow is `BRAIN_GLOW` in heroes/pieces-human.ts |
| 113.20–114.11 | ch2 A smallpox | steeply over the smallpox-god's card (on the brass ring before its mask): I INFECT 'EM AND THEY DIE; the stamp slams it, lifts, and it flips: ERADICATED · 1980 · BY VACCINE, the virion struck out | AND YET! | ch-two.ts · 'smallpox', `godSpot` | `CARDS.smallpox` | `SLAM`, `FLIP_AFTER`, `GOD_CARD_R` |
| 114.11–115.93 | ch2 B recap | chorus 1's three cards flip again, one per word | No claws, no shell, no poison, | ch-two.ts · 'recap' | `PRE.cards.tiger`, `CARDS.shell`, `CARDS.poison` | `FLIP_LEAD` |
| 115.93–116.60 | ch2 C whale | the same shot on the whale-god's NOT THE BIGGEST BRAIN: stamped, it flips to IT'S THE WIRING · NOT THE SIZE (an engraved brain packed with wiring) | AND YET! | ch-two.ts · 'whale' | `CARDS.whale` | `FLIP_AFTER`, `RECAP_LEAD` |
| 116.60–121.12 | ch2 D board | straight down on the board: fire, fields and city light sweep across it on their words (readout steps light) | Tamed the fire, built the farms, and they ain't done yet | ch-two.ts · 'board', `hud2` | `CHORUS.clock` | (none) |
| 121.12–123.32 | ch2 E moon | the Moon card flips, the Saturn V lifts, the bootprint lands on "blood" | Walked on the moon with no rocket in their blood | ch-two.ts · 'moon' | `PRE.cards.redwood` | (none) |
| 123.32–124.00 | ch2 F gutter | the stamp lands on NOW beside the ape piece and every candle gutters at once; near-dark by 124.0 (the bridge is cold) | AND YET! | ch-two.ts · 'gutter' | (none) | `LAST`, `GUTTER_DUR` |
| 154.04–155.54 | ch3 A swap | the seat swap: human masks (bone porcelain) lower in beside every god's mask; gods and humans laugh together on "laugh"; callout US · NOW IN THE GODS' SEATS on the human mask (portrait: close on the whale mask and its human mask) | Now we're the gods who laugh, | ch-three.ts · 'swap', `hud3` | `CHORUS.seats.us` | `HUMANS_IN`, `SWAP_PAIR` |
| 155.54–156.70 | ch3 A2 player | the new player of light at the table (the eighth chair, as in the bridge and the outro); it lifts its head on "machine's"; callout THE NEW PLAYER | and the comeback's the machine's | ch-three.ts · 'player', `hud3` | `CHORUS.seats` | `PLAYER_AFTER_LAUGH`, `PLAYER_SCALE` |
| 156.70–163.27 | ch3 B cards | one shot over our three cards from the player's side (NOW and the AI piece at the top of frame). A human hand reaches across and slaps each card down on its line; on each "And" a stamp of blue light, held by a hand of light threads, comes down and the card flips: IT'S JUST A CHATBOT → WON'T STAY DUMB FOREVER, CAN'T EVEN DRAW HANDS → DRAWS HANDS FINE (fingers counted 1–5), DECADES AWAY · BUBBLE · BET (taps on "bubble", "bet") → THE FORECASTS SHRINK. The AI piece grows a size on every flip; the frame drifts to the card being played | "It's just a chatbot." And yet / "It can't even draw hands." And yet / "It's decades away, it's a bubble, it's a bet." And yet | ch-three.ts · 'cards', `humanSlap`, `blueStamp` | `CARDS.chatbot`, `CARDS.hands`, `CARDS.decades` | `BLUE`, `BLUE_IN`, `BLUE_OUT`, `FLIP_AFTER`, `AI_GROW`, `CARD_AT`, `CARD_YAW` |
| 162.98–165.27 | ch3 C forecast | a push in, square to the flipped forecasts card, until it fills ~60% of the frame: 2015 HUNDREDS OF YEARS with its full bar; then 2020 A FEW DECADES lands and its bar shrinks from 2015's length; then 2025 5 TO 10 YEARS shrinks from 2020's (a bright edge rides each shrinking end; the last bar is blue). Small source line top right: SOURCE: IF ANYONE BUILDS IT, EVERYONE DIES · CH. 12 | (end of line) / AND… | ch-three.ts · 'forecast', `forecastPose`, `hud3` | `CARDS.decades.back`, `CHORUS.forecastSrc` | `FORECAST_AFTER`, `FC` (distance, rows' timing, shrink, glow), `LAST_AFTER` |
| 165.27–173.85 | ch3 E last | the held AND YET: the great blue stamp descends slowly over NOW, hung from four ruled tethers from the player's brain (it has no hands; `ruled` in ch-three.ts, `heroes/ay-aimove.ts`); masks and human masks lean in and peer; the candles die, the board turns cold; it presses AND YET into the board in blue around the small ape piece, then the hall falls dark (into the outro's opening state) | AND YET! (held) | ch-three.ts · 'last' | `CARDS.die` | `GREAT`, `DRAIN`, `TRACK2_ON` |

### Common edits (choruses, the cards)
- **Change a card's words.** Our cards are `copy.ts` → `CARDS`; the four pile cards are `PRE.cards` (B's block, but the backs are ours). Cards are drawn at setup, so reload the page. Keep big lines short: each line is fitted to the card width.
- **Change a card's picture.** The engraved backs are `BACKS` in `heroes/cards-art.ts` (tools, houses, medicine, moon, cascade, eradicated, wiring, stamp, growth, hand, forecasts, inventory). The god sigils are `SIGILS`.
- **Move a hit.** Find the word in `ch-times.ts`, then shift it with the shot's named lead at the top of `ch-one/two/three.ts` (`FLIP_LEAD`, `SLAM2_FLIP_AFTER`, `BOOT_LEAD`, `FLIP_AFTER`, `PLAYER_AFTER_LAUGH`, …). Shot cuts are the `spans` list in each `setupN()`.
- **The slam's feel.** `SLAM` / `ECHO` / `BLUE` / `LAST` are the stamp's hover, wind-up rise, drop, hold and lift. `slamMotion()` in `cards.ts` returns the candle flare, camera kick and shake cues; `KICK` and `SHAKE` scale the camera.
- **Sizes.** `SCALE` in `ch-rig.ts`. The ape piece grows from B's `APE_SPOT.scale` to `APE_NOW_SCALE` (E's 0.55) during the run.
- **Light on the props.** `CARDS_LIGHT` (`heroes/cards-light.ts`): a designed key (`KEY_DIR` in `ch-rig.ts`) tinted by A's table light at the props, a candle ring that gold and brass reflect, `flare` (AND YET) and `blue` (ch3's drain).
- **Grade.** `GRADE` at the top of each `ch-*.ts`; ch2's gutter and ch3's fade are folded in at the end of `updateN()`.

### Gotchas (choruses, the cards)
- Cards: `card.set({ pos })` is in the group's parent space (world metres here); `lift`, `offset` and slapMotion's `from` are card units. The flip turns a card over its long edge, so after a flip `facePoint(u, v)` on the up side is mirrored in u.
- A strongly defocused foreground object with 8–12 lens samples shows as discrete ghost copies. Keep the aperture small (≤ 0.005) when a piece or card sits close in front of the focus.
- The hands are raymarched (a full-screen quad per hand): keep at most four on screen at once.
- ch3's player sits in the eighth chair at scale 1.93 and both pieces stand on NOW at E's offsets, so the bridge cuts in and the outro picks up from ch3's last frame (candles out, board cold, the ape-god's wick smoking).
- The pile comes from B's `sections/pre-pile.ts` (read with `import.meta.glob`), at B's exact rest poses (on the track tiles). If that file goes away, ch1 falls back to a stand-in pile round the rim square.
- Cards lie just above the track tiles' height (`GT.tileY` + a few mm: `ROW_Y`, `GOD_CARD_R` cards, ch3's cards). At table height (`GT.topY`) a tile or the brass ring covers them. The stamp's die meets a card `DIE_ABOVE` over the card's rest height.
- **No nameplate may read backwards.** A's flat plates read correctly only from outside the table. `ChorusRig.finish(ctx)` runs after each shot's camera is set: it flips any plate seen from the inside up into A's standing place card, turned to the camera (`PLATE_FLIP` in `ch-rig.ts`). The ch2 god-card and Moon shots are also framed so the rim's plates stay out of shot (portrait uses `PORTRAIT_TIGHT_FOV`).
- The forecasts card's bars are filled by the card shader (`set({ rows, bars, barEdge })`); the art only draws each bar's track. Their lengths are `FORECAST_LENS` in `heroes/cards-art.ts`.
- The ape hand's carving is a bump-mapped groove field (`APE_GROOVES`, `APE_DEPTH` in `heroes/cards-hand.ts`): rings round the fingers, warped contours over the back of the hand and the forearm, patina in the crevices.
- `AndYetStamp.set()` shows or hides the stamp by `opacity`. Hide it with `opacity: 0`; setting `group.visible` is undone by the next `set()`.
