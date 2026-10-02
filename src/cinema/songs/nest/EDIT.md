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

## Re-render a single moment
```bash
npx tsx render/frames.ts --video nest-3d --at 20,80 --out /tmp/cn
npx tsx render/frames.ts --video nest-3d --at 20,80 --w 1080 --h 1920 --out /tmp/cn-p
```

## Gotchas
- **Video-wide:** three r186 `scene.environment` overrides `envMapIntensity` on materials without their own envMap; assign `cin.envMap` explicitly. Anything inside a `transmission` shell vanishes (use additive glass, `addGlass()` in `heroes/ic-saucer.ts`). Real models load with `loadModel` (a missing model fails the strict release render); credit them on the end card.
- *(builders add as they find them)*
