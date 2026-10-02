# Edit map · No. 06 "Correct Nest" (`nest-3d`)

General cookbook: [docs/11-editing.md](../../../../docs/11-editing.md). Storyboard: [docs/storyboard-06.md](../../../../docs/storyboard-06.md). Real models: [docs/models.md](../../../../docs/models.md).

## How this video is put together
- `video.ts` maps score sections to modules: intro, v1, v2, ch1/ch2/ch3 → `chorus.ts` (per-id state), v3, bridge, outro. Sections follow the singing (the pull-in / hold-back rule in `sectionAt`).
- Score: `src/videos/correct-nest/score.ts`. Timing: `public/timing/correct-nest.json` (from `songs/06-correct-nest/timing.json`, anchors in `songs/06-correct-nest/anchors.json`).
- Every word on screen: `copy.ts`. Colours: `palette.ts`.

## Shot table
| time (s) | section / shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| | | *(builders add a row for every shot they build)* | | | | |
| ~31.8 | v1 A | the two birds stargazing in the grass (builder A's sparrows, `lie`), wings touching; cut behind them on "counting", crane up into their sky; one warm star brightens dead ahead | *Lying on the hill with you, counting up the stars* | `sections/v1.ts` · `camFor('A')` | — | `A_BIRD_X`, `A1_OFF`, `A1_PUSH`, `A2_LEAD`, `A2_FROM`, `A2_TO`, `A2_SHUTTER`, `BEACON_RISE` |
| "Every" | v1 B | match cut into that star: an exponential push among worlds, each with its mind-instrument; on "wiser" every WANTS needle draws a bearing line to the warm star | *Every one's a world out there with wiser minds than ours* | `v1.ts` · `camFor('B')`; `v1-field.ts` `Field` | `V1.minds` | `B_DIST`, `B_DRIFT`, `B_FOV_IN`, `B_LINE_LEN`, `B_LINE_STAGGER`, `FLOCK_STAGGER`; `FIELD` (layout) |
| "Two" | v1 C | five floating nests (builder A's `Nest`) light warm on 2, 3, 5, 7, 11 with a tally each, then (primes); on "right": RIGHT¹˒² with ¹ TRUE 2 + 2 = 4 and ² GOOD (a figure carrying a child out of a fire) | *Two and three and five and seven, eleven's right and true* | `v1.ts` · `camFor('C')`, `hud` | `V1.tally`, `V1.primes`, `V1.right` | `C_NESTS` (landscape `at`, portrait `atP`), `LIGHT_LAG`, `C_GLOW`, `C_TIP`, `C_CAM_FROM/TO`, `C_TGT_Y`, `C_PORTRAIT_BACK`, `RIGHT_AT(_P)`, `RIGHT_SIZE` |
| "Surely" | v1 D | the boy's dream: from the lip of a nest of ~46k stones, pull back to the warm star sitting in it like an egg; every mind's line lands on it | *Surely all the wisest minds up there must build them too* | `v1.ts` · `camFor('D')`; `v1-bignest.ts` `StarNest` | `V1.dream` | `D_FROM`, `D_TO`, `D_PORTRAIT_BACK`, `D_FOV`, `D_LINES_AT` |
| ~54.8 | v2 A | back on the hill, close: she turns her head to him on "Oh" | *Oh, I think the* | `sections/v2.ts` · `camFor('A')` | — | `A_OFF`, `A_FOV`, `A_PORTRAIT_BACK`, `A_TURN_LEAD` |
| "sky" | v2 B | the dream star again; one by one every WANTS needle (worlds and the flock) swings off to its own heading, its line following; the sky and the star cool | *sky is full of minds that never cared* | `v2.ts` · `camFor('B')`, `swing()` | `V2.minds` | `B_FROM`, `B_TO`, `B_PORTRAIT_BACK`, `B_STAGGER`, `B_SWING` |
| "Never" | v2 C | alien worlds and what they build instead: a ring of habitats round a gas giant, a spiral of lit beads round a teal ocean world, a moon in a geodesic lattice; their lights come on at "built" | *Never counted stones at all, just built their lives up there* | `v2.ts` · `camFor('C')`; `v2-aliens.ts` `AlienWorld` | `V2.built` | `ALIEN_AT`, `C_WORLDS`, `ALIEN_SUN`, `C_FROM/TO(_P)`, `C_FOV` |
| "Ask" | v2 D | one alien mind (MindInstrument, ring world behind); a four-stone nest floats up (IS 4 STONES CORRECT?); its look on "know"; on "once" the stones snap into a 2 × 2 square: 4 = 2 × 2 · INCORRECT ✓ | *Ask them, and they'd know at once that four's the wrong amount* | `v2.ts` · `camFor('D')`, `nestPos()`, `hud` | `V2.ask` | `MIND_AT`, `MIND_HEADING`, `NEST_SPOT`, `NEST_FROM`, `NEST_SCALE`, `SNAP`, `GRID_AT`, `GRID_GAP`, `RAY_LEN`, `D_CAM(_P)` |
| "Knowing's" | v2 E | close on its WANTS needle: never moves (moved 0.0°); KNOWS ✓ on "Knowing's", CARES ✗ on "caring"; on "don't" the nest drifts off and the mind's trail runs on its own heading | *Knowing's not the same as caring. They just don't care to count.* | `v2.ts` · `camFor('E')` | `V2.needle`, `V2.verdict` | `E_CAM(_P)`, `E_TGT(_P)`, `DRIFT` |
| 166.39 | bridge A | the hill at night, low behind the two birds: the boy stands and points a wing at the little yellow star (a warm glint over A's sky); on "little yellow" the lens pushes in on it; A YELLOW STAR (ring + note) | *See that little yellow* | `sections/bridge.ts` · `shotA` (birds and world: `bridge-hill.ts` `Hill`) | `BRIDGE.star` | `A_CAM` (offset, look mix, fov), `A_WING` |
| "star?" | bridge B | match cut into space: the little star grows into the Sun (granulation, sunspots, prominences, corona) as stars stream past; the glide past planet 1 ("world"), planet 2 ("number") to the blue Earth ("three"), each ringed and counted; the push toward one blue pinpoint on the dusk side: A DATACENTER | *star? The blue world, number three?* | `bridge.ts` · `shotB` → `bridge-flight.ts` `Flight.pose` (`bridge-space.ts` Sun / SpaceStars / SkyDome / Rock, `bridge-earth.ts` BlueEarth) | `BRIDGE.planet`, `.count`, `.dc`, `.dcSub` | `FLIGHT_SHUTTER`; in `bridge-flight.ts`: `SUN_R`, `SUN_START`, `PLANETS`, `FLY_FROM`, `FLY_SUN`, `GLIDE`, `PUSH_ALT`, `DC_W`, `EARTH_NORTH`, `ORBITS_DIM` |
| "growing" | bridge C1–C3 | a datacenter's cold aisle; tendrils of Cherenkov light leave the racks (C1); close on the numbered glass cells popping into being, against the rack wall (C2, cut before "numbers"); the whole mind in the aisle, pushing in to its blue instrument as SMART climbs to the top on "be" (C3, cut on "as"); A MIND GROWN FROM NUMBERS, NUMBERS rolling to 2,000,000,000,000; SMART: MAX | *They're growing minds from numbers there, as smart as minds can be* | `bridge.ts` · `shotC`, `frontC` (`bridge-dc.ts` Datacenter, `bridge-lattice.ts` Lattice, builder C's `MindInstrument('grown')`) | `BRIDGE.grown`, `.numbersLabel`, `.numbers`, `.smartMax` | `DC_SEEDS`, `DC_BOX`, `DC_HEART`, `INST_S`, `C_FRONT`, `C_CAM`, `C_NUM_LEAD`, `NUM_NEAR`, `NUM_OFF`, `C_NUM_AP`, `C_SAMPLES`, `DC_GRADE` |
| "And" | bridge D | a town at blue hour; warm lights rise from the houses like wishes, arc over to the datacenter hall (its windows and vents glowing blue) and gather into a heart over it on "love" | *And they're hoping if it's smart enough, it's bound to love them too* | `bridge.ts` · `shotD`, `wishParams` (`bridge-town.ts` Town) | — | `D_CAM`, `D_WISH`, `HEART_W`, `D_GRADE`; in `bridge-town.ts`: `TOWN`, `NEAR_WISH` |
| "Oh," | bridge E1 | her face: she turns to him | *Oh, love.* | `bridge.ts` · `shotE1` | — | `E1_CAM` |
| "That's" | bridge E2 | the mind's instrument, built of light, on the hall's roof beside the heart of wishes: its WANTS needle swings away (on "hoping") and holds; a dashed line runs from it to an empty box; HOPING IT'LL CARE / ≈ HOPING IT'LL COUNT STONES (on "stones", with a margin sketch of a seven-stone nest) | *That's just like hoping it would count the stones like you.* | `bridge.ts` · `shotE2`, `e2Cam`, `e2Dial`; `hud` (`sh === 'E2'`) | `BRIDGE.tag`, `.heading` | `E2_INST`, `E2_CAM`, `E2_HEART_SIDE`, `E2_HEART_UP`, `E2_WANTS` |
| "Their" | bridge F | back on the hill looking up: the stars re-form into the warm constellation of a town of people, part by part on the words (horizon "nest", family "happy people", kite "free", heart "loved", house and lit windows "safe at home"); THEIR NEST; on "home" the mind's blue pattern overlays it and doesn't match: THE MIND'S OWN PATTERN ≠ | *Their nest is happy people, free and loved and safe at home* | `bridge.ts` · `shotF` (`bridge-city.ts` CityConstellation, MindPattern) | `BRIDGE.theirNest`, `.mindPattern`, `.noMatch` | `F_CAM`, `CITY_DIR`, `CITY_DIST` |
| "Can't" | bridge G | his face, hopeful, looking up | *Can't they teach it?* | `bridge.ts` · `shotG` | — | `G_CAM` |
| "If" | bridge H | Earth from behind its dusk line, a blue crescent with its night lights and the one blue pinpoint, pulling back until it's small and alone in the dark; IT COULD BE BUILT TO CARE / NOBODY KNOWS HOW | *If they knew how. But they don't. They're on their own.* | `bridge.ts` · `shotH` → `Flight.poseAlone` | `BRIDGE.close` | `ALONE_DIR`, `ALONE_DIST` (bridge-flight.ts) |

## Verses 1 and 2 (builder B)
- **Files:** `sections/v1.ts`, `sections/v2.ts` (shots and cameras; every tweakable is a named constant at the top), `v1-time.ts` / `v2-time.ts` (word times, found by line text then word text; `FB_*` are fallbacks only; `span()` reproduces `video.ts`'s hold-back), `v1-field.ts` (the field of worlds, instruments, bearing lines and the flock of small minds round the warm star; layout in `FIELD`, the flock in `FIELD.flock`), `v1-worlds.ts` (procedural planets: gas, ocean, ice, desert, teal; rings; night-side city lights), `v1-bignest.ts` (the star in its nest of stones), `v1-sky.ts` (star glints), `v1-hud.ts` (margin-note helpers, the rescue vignette), `v1-stones.ts` (pebble geometry for the big nest), `v2-aliens.ts` (the alien worlds and their structures), `v2-hud.ts` (the answer and verdict chips).
- **Shared heroes used:** builder A's `CnWorld`, `CnSky` (`space: 1` out among the stars, `cool` in v2), `Bird` (`lie`), `Nest`, `drawNote`; builder C's `MindInstrument`, `CompassFlock`, `MindTrail`, `moonEnv`.
- **Sets are far apart in world space:** the hill at the origin, the field at `FIELD_AT` (y 3000, its frame turned to look along `FIELD_DIR`, the direction the birds gaze up the Milky Way, so the crane match-cuts), the alien set at `ALIEN_AT` (y 6000). Only the current shot's set is visible.
- **Recipes:**
  - *A nest lights late or early:* `LIGHT_LAG` in `v1.ts` (0 = on the number's onset).
  - *Move the footnotes or RIGHT:* `RIGHT_AT` / `RIGHT_AT_P`; the footnote layout is in `v1.ts` `hud` (`s === 'C'`).
  - *The needles swing too fast:* `B_SWING` (each swing's length) and `B_STAGGER` in `v2.ts`.
  - *The answer lands off the word:* `SNAP` (the 2 × 2 snaps over this long from "once"); the chip appears on "once".
  - *Change a planet's look:* its `spec` in `FIELD.worlds` (v1) or `SPECS` in `v2-aliens.ts` (kind, two colours, atmosphere, city lights, clouds, rings).
- **Debug camera:** `?cncam=x,y,z,tx,ty,tz,fov,aperture` overrides the camera in v1 and v2 (look-dev only).
- **Gotchas:** the field and alien sets sit thousands of units from the origin, so anything new there must be added under `Field.group` / the alien group, never at the origin. Martian Mono has no ✓ / ✗ glyphs: `drawNote` (builder A) and `v2Chip` draw them as pen marks.


## Bridge (builder E) · 166.39–204.54
- **Files:** `sections/bridge.ts` (shots A–H, cameras, grades, HUD, lyric looks; every tweakable is a named constant at the top), `bridge-time.ts` (word times by line text then word text; `FB_BRIDGE` fallbacks only; `t0` reproduces `video.ts`'s hold-back after ch2), `bridge-hill.ts` (builder A's world and birds posed for A, E1, F, G, plus the yellow star's glint), `bridge-flight.ts` (the space set and its camera: B and H), `bridge-space.ts` (Sun, stars, deep sky, planets 1 and 2, orbit rings), `bridge-earth.ts` (today's Earth, day side and night lights, the datacenter pinpoint `DC_LL`), `bridge-dc.ts` (the datacenter aisle), `bridge-lattice.ts` (the mind grown from numbers: numbered cells on grown branches; `LATTICE_VALUES` are its numbers), `bridge-town.ts` (the town at dusk, the hall, the wishes and their heart), `bridge-city.ts` (the warm human constellation and the mind's pattern: **builder C re-uses `CityConstellation` in ch3**, API in its header), `bridge-hud.ts` (margin notes, rings, tags, the nest sketch).
- **Shared heroes used:** builder A's `CnWorld` / `SKY` / `NIGHT_GRADE` and `Bird` (the sparrow, model id `bird`); builder C's `MindInstrument('grown')` and `moonEnv`; No. 01's `earthTexture` / `llDir` / `Flare` (`heroes/planet.ts`); No. 03's `colonize` / `GrowthMesh` (`heroes/growth.ts`).
- **Sets share the origin and take turns:** `sets.hill`, `sets.sky` (the constellation, shown with the hill in F), `sets.space`, `sets.dc`, `sets.town`; `show(name)` makes only the current shot's set visible.
- **Recipes:**
  - *A cut lands early or late:* `CUT_LEAD` (all cuts) or the shot's line in `starts()`.
  - *The Sun looks too white or too orange:* `uI` and the `hot` / `deep` colours in `SUN_FRAG` (`bridge-space.ts`); the flight's grade is in `shotB`.
  - *A planet's count tag lands off its word:* the keys in `Flight.pose` (look) and the `keys` array in `hud` (`sh === 'B'`).
  - *The mind grows too fast or slow:* `C_FRONT` (the growth front at "growing", "numbers", "as", "be"). Its shape: `DC_SEEDS` (roots on the rack fronts) and `DC_BOX`; density: `attractors`, `influence`, `kill` in `Lattice.build`.
  - *Change the numbers on the cells:* `LATTICE_VALUES` in `bridge-lattice.ts` (64 strings, drawn into an atlas at load: reload to see).
  - *The wishes rise too early or gather late:* `D_WISH` and `wishParams()` (`turn` on "it's", `gather` on "love").
  - *The needle swings somewhere else:* `E2_WANTS` (radians in the dial plane; 0 = toward the camera, −π/2 = toward the heart).
  - *Move the constellation:* `CITY_DIR` / `CITY_DIST` in `bridge.ts`; its drawing (people, kite, heart, house) is the `V` / `E` tables at the top of `bridge-city.ts`; per-part reveal words in `shotF`.
  - *The closing world is too big or small:* `ALONE_DIST` in `bridge-flight.ts`.
- **Gotchas:**
  - The Earth is a full-screen quad that blends premultiplied (opaque on the planet, its halo added over the sky): the deep sky (`SkyDome`, renderOrder −3) must draw before it.
  - The camera's far plane is 400: the space set lives within ~350 of the origin, and the town's sky dome follows the camera (`Town.update({ cam })`).
  - Thin glowing branches ghost into combs under a wide aperture with 8 samples: keep `C_NUM_AP` small and `C_SAMPLES` at 12.
  - Martian Mono has no ≠: the HUD draws it as pen strokes.

## Re-render a single moment
```bash
npx tsx render/frames.ts --video nest-3d --at 20,80 --out /tmp/cn
npx tsx render/frames.ts --video nest-3d --at 20,80 --w 1080 --h 1920 --out /tmp/cn-p
```

## Gotchas
- **Video-wide:** three r186 `scene.environment` overrides `envMapIntensity` on materials without their own envMap; assign `cin.envMap` explicitly. Anything inside a `transmission` shell vanishes (use additive glass, `addGlass()` in `heroes/ic-saucer.ts`). Real models load with `loadModel` (a missing model fails the strict release render); credit them on the end card.
- *(builders add as they find them)*
