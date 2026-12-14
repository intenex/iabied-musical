# EDIT MAP · No. 01 "Easy Call" (Cinema, video id `easy-3d`)

A practical guide for changing this film later. You don't need to have seen the code. Start with the shot table, find the moment you want to change, then follow a recipe. The general cookbook for every video is [docs/11-editing.md](../../../../docs/11-editing.md). The plan behind the film is [docs/storyboard-01.md](../../../../docs/storyboard-01.md), and what every line means in the book is [docs/book/01-easy-call.md](../../../../docs/book/01-easy-call.md).

- **Every word on screen** is in [`copy.ts`](copy.ts). This doesn't include the read-along lyrics, which come from the score.
- **Every tweakable time, lead, fallback and grade** is a named constant at the top of the section file that owns the shot.
- **Every hit** is keyed to an aligned lyric word, looked up by its text.

## 1. How this video is put together

- **[`video.ts`](video.ts)** declares the film:
  - the score
  - the audio (`/audio/easy-call.m4a`) and its timing (`/timing/easy-call.json`)
  - 8 sub-frames per frame by default
  - one module per section id
  - `sectionAt()`: when a section's first sung word comes before its downbeat (a pickup: "It's an…", the first whispered "Normality"), the section takes over 0.12 s before that word.
- **Sections** (each is a `CinemaSection` with `setup / prepare / update / hud / lyrics / samples / shutter`). All paths are under `sections/`:

  | section id | time (s) | module | helpers it owns |
  |---|---|---|---|
  | `intro` | 0.18–16.30 | `intro.ts` | `ch-world.ts` (the hall and THE BOARD, shared with the choruses), `ch-chip.ts` (verdict chips placed beside the board) |
  | `v1` | 16.30–32.41 | `v1.ts` | `v1-time.ts` (word times), `v1-ice.ts` (shots A, D), `v1-molecules.ts` (B), `v1-lottery.ts` (E–H) |
  | `pre1`, `pre2` | 32.41–42.47, 96.48–106.45 | `pre.ts` (one module, by `ctx.id`: pre1 dawn, pre2 night) | `pre-map.ts` (the map / roadmap paper and its stamp) |
  | `ch1`, `ch2`, `ch3` | 42.47–78.52, 106.45–138.28, 182.05–217.98 | `chorus.ts` (one module, by `ctx.id`) | `ch-world.ts`, `ch-chip.ts`, `ch-sand.ts` (ch1's sand tag), plus the delegated shots `ch-fall.ts` (+ `ch-fall-physics.ts` the motion and its clock, `ch-fall-water.ts` + `ch-fall-water.data.ts` the water, `ch-fall-glass.ts` the shader, `ch-fall-shatter.ts` ch3's break) and `ch-planet.ts` (+ `ch-planet-rig.ts`) |
  | `v2` | 78.52–96.48 | `v2.ts` | `v2-dunes.ts`, `v2-wreck.ts` (the 1901 glider's rest on the dune, its furrows and heaps, its sun shadow), `v2-paper.ts` (tape, cards, blueprints, stamp), `v2-desk.ts` (the prints' walnut table, lamp, shadows, steel rule), `v2-build.ts` (the datacenter) |
  | `bridge` | 138.28–174.08 | `bridge.ts` | `bridge-time.ts` (word times and page TURNS), `bridge-book.ts`, `bridge-art.ts` (all page art and text), `bridge-hud.ts`, `bridge-shore.ts`, `bridge-forest.ts`, `bridge-barley.ts`, `bridge-lattice.ts` (the chip, the mind's height and firing clock), `bridge-mind.ts` (the paper mind) |
  | `break` | 174.08–182.05 | `break.ts` | uses `v1-time.ts` and `v1-ice.ts` helpers |
  | `outro` | 217.98–227.21 | `outro.ts` | uses `ch-planet-rig.ts` (the same Earth) and `COLLAPSE_AT` from `ch-planet.ts` |

- **Shared state.** `chorus.ts` and `pre.ts` serve three and two section ids. They keep per-id state (`states` / `worlds` / `times` maps keyed by `ctx.id`), so each chorus has its own schedule and span table. Some things are built once and shared:
  - the hall and THE BOARD (`getWorld()` in `ch-world.ts`, shared by the intro and the three choruses; each section re-parents it under its own group)
  - the fall and planet shots (built once by the first chorus to set up)
  - the planet rig, which is shared with the outro.
- **ChorusShot delegation.** `chorus.ts` owns every chorus timeline. `timesFor()` builds a span table: each span starts `CUT_LEAD` (0.08 s) before its line's first word. For the spans in the table below, it hands the whole frame (objects, camera, grade, HUD, lyric look) to a shot from another file through the contract in [`shots.ts`](shots.ts) (`update / hud / lyrics(ctx, …, span)`).

  | span | lines | file | mode |
  |---|---|---|---|
  | C | "It's an easy call", the echoes, "I can't tell you when…", the 1st "If anyone…", "Not a metaphor…", "And I thought you should know" (ch1/ch2), "We can still decide" (ch3) | `chorus.ts` | the board |
  | E | "Don't have to see it coming to see the fall" (all three) | `ch-fall.ts` | `fall` |
  | E | ch1/ch2 2nd "If anyone…" | `ch-planet.ts` | `builders` |
  | E | ch1/ch2 3rd, ch3 2nd "If anyone…" | `ch-planet.ts` | `lightsOut` |
  | E | ch3 "But nobody's built it yet (not yet)" | `ch-planet.ts` | `notYet` |
  | E | ch3 "And I thought you should know" | `ch-planet.ts` | `collapse` |

- **Where the timing comes from.**
  - The lyric text and song structure: [`src/videos/easy-call/score.ts`](../../../videos/easy-call/score.ts).
  - Word times: the aligner's output, `songs/01-easy-call/timing.json`, copied to [`public/timing/easy-call.json`](../../../../public/timing/easy-call.json). The film reads the public copy.
  - Words the models can't hear are pinned by hand in [`songs/01-easy-call/anchors.json`](../../../../songs/01-easy-call/anchors.json) (see [docs/06-sync.md](../../../../docs/06-sync.md)).
  - Sections find lines with `clock.linesIn(id)`, matched by their text (never by index), then words by text (`wordT`, `wt`, `wAt`). The seconds written in the code are only fallbacks (`FB…` constants), used if the aligner loses a word.

## 2. Shot table (film order)

Times are seconds in the aligned take (landscape and portrait share them). "Key constants" are named at the top of the file. Camera poses live in the function named.

### Intro · the board of the future (`intro.ts`)

| time | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 0.18–3.26 | point | the lit header wakes first: a slow wide that holds DEPARTURES · THE FUTURE whole (9:16 too), lit from black: glowing letters, a blue hinge flare on each flap as it turns, the rows black until they wake (`INTRO_LIGHT`; `&introlight=0` = the flat hood-lit wide), letters in by about 1.7 s; the rows wake under it on the clock ticks (`HEAD_FIRST`; `&introhead=0` = the old close hold on one glowing split line) | (ticks) | `intro.ts` `camera()` 'point', `glowFn()` (the header's flare: `headFlare()`), `lampsAt()`, `update()` (the pool lamps: `poolPose()`), `headTimes()` | `INTRO.header` (lands on the opening's ticks; ja / zh-Hans in `public/i18n/films/<lang>/easy-call.json`), `INTRO.slate`, `timecode` | `POINT_LEAD`, `HEAD_FIRST` (`&introhead=0`), `INTRO_LIGHT` (`&introlight=0`), `HEAD_FIT` (ja / zh-Hans framing, `&headfit=0`), `LEAD_AT_CUT` (`&leadcut=0`), `GRADE` |
| 3.26–7.20 | when | DEPARTS riffles forever; 1000 YRS nearly lands and re-riffles; HARD CALL · WHEN: UNKNOWABLE on "know" (6.80) | "Some things about the future, you can't know." | `build()`, `camera()` 'when', `hud()` | `almostForecast`, `forecastCallout`, `whenChip` | `FB`, `FORECAST_START`, `FORECAST_STOP`, `WHEN_END`, `LINE1_LEFT` (16:9: the line in two rows on the black left of the board), `WHEN_EDGE_P` (9:16: the frame's right edge in the DEPARTS / FROM gap, no cut FROM letters; `&whenedge=0` = before) |
| 7.20–9.91 | drift | track along fogged ROUTE to STATUS; the hard rows stamp HARD CALL | (breath) | `build()`, `camera()` 'drift' | `INTRO.detailsChip`, `SHARED.board.status` | `HARD_STAMP_AT`, `HARD_STAMP_STEP`, `DETAILS_SHOW`, `DETAILS_CHIP_AT` |
| 9.91–12.38 | slam | every destination riffles; MELTED / LOSES / BUILT slam on "you" (11.94), "can" (12.08) and just after; SUPERINTELLIGENCE keeps riffling; header flips to EASY CALL | "Some things…" / "…you can." | `build()`, `slamPose()` | `SHARED.board.rows`, `dest`, `header`, `subOverture` | `SLAM3_AFTER_CAN`, `STATUS_AFTER_SLAM`, `HEADER_EASY_AT`, `SUB_AT`, `PUSH_AFTER_CAN` |
| 12.38–16.30 | push | the lens lines up on row 1's STATUS column (a truck that starts as BUILT's STATUS lands), then pushes into its first flap; it turns to blank bone (the match cut to the ice) | (music) | `camera()` 'push' | none | `PUSH_AFTER_CAN` (its start after "can": as the last STATUS lands; 9:16 peak 59 -> 42 px/frame, 16:9 40 -> 26), `PUSH_ZOOM_LAG` (the distance starts closing this long after the truck), `PUSH_END_Z` (the push closes the distance in equal ratios, so the flap grows evenly), `PUSH_EASE` (its glide: a long ease-in, a short settle), `PUSH_LINEUP` / `PUSH_LINEUP_EASE` (the truck onto the flap's axis, done early while the lens is far) |
| 3.3–7.2 | when (lyrics) | the first line ("Some things about the future, you can't know") is gone by the cut to the drift shot, still finishing "know" | "Some things about the future…" | `lyrics()` | none | `LINE1_GONE_BY` (= `WHEN_END`: every intro look returns the kit's `goneBy`; lines that arrive after it are untouched) |

### Verse 1 · Plate I the ice cube, Plate II the ticket (`v1.ts`; shots start on the verse's downbeats `T.db[k]`)

| time | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 16.30–18.31 | A drop | the cube falls into steaming water (short shutter), PLATE I, ICE / WATER tags; the lens pulls back fast and up over the glass's rim, then cranes down to eye level about 6 units outside it (the rim's ellipse flattens and rises through the frame at a distance); splash on "water" (17.64) | "Drop an ice cube in the water" | `v1-ice.ts` `poseIce()` (shot A camera), `hudDrop()` | `V1.plateI`, `dropTags` | `v1.ts` `CUT_FLASH`, `FLASH_OUT`; `v1-ice.ts` `ICE_S`, `FALL_V`, `AIM_FLOOR_SOFT`, `PULL` (the pull-back's `lead`: leaves fast, lands slow; `lag`: the share of the move before it drops toward eye level, so it crosses the rim's level far outside the glass); `shutter` 0.2 |
| 18.31–22.34 | B molecules | dive into the swarm; the count; the swarm gusts on "storm"; one molecule locked on "single", 40 predicted paths fail; HARD CALL on "goes" (21.82) | "Every molecule's a storm" / "Couldn't tell you where a single one goes" | `v1-molecules.ts` `poseMolecules()`, `camB()`, `hudMolecules()` | `V1.zoom`, `count`, `lock`, `pathChip`, `facts` | `N_MOL`, `GUST_CAM_ATTACK`, `GUST_CAM_TAU` (the camera's zoom on "storm"), `GUST_FRONT`, `GUST_FLOW` (the swarm's own gust: streaks that build and fade); `v1.ts` `GUST_LOOK` (24 samples and a shorter shutter while it blows), `MOL_ROW_BAND` (`v1-molecules.ts`: a soft dark band in the swarm under the read-along's row, the whole shot; `y` per aspect, `h`, `k`; `&rowband=0` = before) |
| 22.34–24.36 | D melt | time-lapse melt; THERMAL VIEW beside NAKED EYE; the graph meets at 74 °C on "warm"; EASY CALL (23.84) | "I can tell you it gets warm" | `v1-ice.ts` `camD()`, `hudThermFrame()`, `hudMelt()`, `temps()` | `V1.thermFrame`, `graph`, `meltChip`, `facts` | `MELT_FROM`, `MELT_DONE_AFTER_WARM`; 9:16: `v1-ice.ts` `THERM_FOOT_P` (where the THERMAL VIEW card stops, a share of the frame's height) and `v1.ts` `WARM_LYRIC_P` (the line's height, under the card's foot: it lay across the card's magenta; `&warmp=0` shows that) |
| 24.36–26.37 | E prints | the terminal prints the ticket, one number per word; PLATE II | "Buy a ticket for the lottery" | `v1-lottery.ts` `poseLottery('E')`, `feedAt()` | `V1.plateII`, `ticket` | `CURL`, `SLOT`, `E_CAM_WIN`, `E_CAM_TAPS` (the camera follows the paper smoothed over this window) |
| 26.37–28.39 | F wish | five numbers circled with whim tags; a star glints on "wish" (27.74) | "Pick your numbers, make a wish" | `poseLottery('F')`, `hudLottery()` | `V1.whims`, `method` | `v1.ts` `F_LYRIC` (16:9: the lyric beside the ticket), `F_LYRIC_P` (9:16: the lyric in the blue above the ticket); `v1-lottery.ts` `FEED_TAIL` (the ticket's tail feeds out slowly), `F_AIM_END`, `F_DIST` (where the aim ends and how far the push goes: 9:16 holds row 0.4 and barely pushes, so the fed ticket's top stops at ~0.18, under the line), `METHOD_Y` (the NUMBER-PICKING METHOD label's height; 9:16 sits between the line and the ticket's corner); the push is on `ease5` (glide.ts) |
| 28.39–30.40 | G drum | 69 "?" balls tumbling; HARD CALL on "say" (29.86) | "Couldn't tell you what the balls will say" | `poseLottery('G')`, `hudLottery()` | `V1.draw`, `ballMark`, `drawChip` | `v1.ts` `G_LYRIC` (16:9: the lyric on the dark left of the globe, under the counter; 9:16 'low'); `heroes/lottery.ts` `BALL_GAP`, `BALL_RELAX` (`Drum.pose()`: the balls knock each other aside; a stateless relaxation on each instant's positions) |
| 30.40–32.41 | H stamp | the stamp slams WILL NOT WIN on "this" (31.38); odds; EASY CALL | "I can tell you this:" | `poseLottery('H')`, `hudLottery()` | `V1.stamp`, `odds`, `ticketChip` | `STAMP_ROW` (where the mark lands on the ticket's length: in the gap between the 23 and the 41, so no number runs through NOT), `STAMP_SLAM_LEAD`, `STAMP_DROP`, `STAMP_SQUASH`, `STAMP_GONE`, `TICKET_CHIP_AFTER`, `ODDS_IN`, `STAMP_PUSH`; `COUNTER` (the dark walnut counter under the ticket: its pool of the key light, colour, grain, clear coat, the brass edge's place and width, the paper's contact shade) and `STAMP_SHADOW` (the stamp's soft shadow: blur and darkness by height, its lean along the key, the block's footprint), round 11, `&ecounter=0` = before |

### Pre-chorus 1 · the watershed by dawn (`pre.ts`, `ctx.id` 'pre1')

| time | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 32.41–34.62 | ridge | inside a cloud on a ridge: banks of cloud drift slowly across the crest, some between the lens and the hill; dashed route guesses die; a drop hits on "path" (34.14) and splits; HARD CALL | "I can't see the path" | `pre.ts` `pose()` 'ridge', `hudDraw()`; `pre-wisps.ts` (the cloud banks; also pre2's ridge at 96.36, in the night fog) | `PRE.slate`, `guess`, `forecast`, `dropTag`, `routeChip`, `streamMark` | `DROP_FALL`; `pre-wisps.ts` `WISPS` (how many banks, where along the view, size, drift, opacity, lift; they thin away over the crane's first 0.8 s) |
| 34.62–36.40 | crane | crane up out of the cloud: every rivulet runs to the sea, which flares on "go" (35.94); EASY CALL; tally | "But I know where the paths all go" | `pose()` 'crane' | `PRE.destChip`, `tally`, `sea` | `CRANE_RISE_AFTER` (the crane starts to rise on the drop's landing on "path", inside the ridge shot, from the ridge's own pose and aim, `camRidge()` / `ridgeAim()`), `CRANE_LAND` (it lands a frame before the map's cut), `CRANE_TURN_LEAD` (its lens holds the crest, then reaches the sea this long before it lands), `CRANE_EASE` (its glide's ramps); `CUT_LEAD_CRANE` is the cut on "But"; `DAWN_INK` (pre1: this line and 16:9's map line in dark ink on the pale sky like the lines around them, not white on the kit's dark pad; `&dawnink=0` shows the pad) |
| 36.40–38.54 | map | an engraved ROUTE MAP tumbles in, stamped NOT REQUIRED on "map" (38.08), and blows away | "You don't need a map" | `pose()` 'map', `paperState()`, `posePaper()`; `pre-map.ts` `drawMap()` | `PRE.mapStamp`, `map` | `CUT_LEAD_MAP`, `MAP_STAMP` (`hold`: how long the stamped map stays square to the lens before the wind takes it; `dawn` / `night`: where the mark lands and how wide), `pre-map.ts` `MAP_STAMP_INK` (how far the print pales under the mark, how much the ink covers) |
| 38.54–41.90 | dive | dive down a river into the sea's light; on "know" (40.42) the river dissolves into a warm paper glow (fully blown only for the last ~0.4 s, at ~89 %, never #FFF); the lyric turns to dark ink as it whitens | "When every road runs downhill, you know" | `pose()` 'dive', `whiteK()` | none | `CUT_LEAD_DIVE`, `END_LEAD`, `DIVE_GLIDE`, `DIVE_BRAKE` (the glide into the whiteout); `WHITEOUT` (`lead`/`ramp`: the fog's turn to glow around "know"; `gain`: the grade's cap on the blown frame, `dawn` pre1 / `night` pre2; `tone`: what that reads as on screen, shared with chorus.ts's call1 flash; `cap`: the cap comes on ahead of the fog; `inkAt`: the lyric's switch to dark ink; `signOut`: pre2's SUPERINTELLIGENCE sign fades into the light) |

Look (day/night fog, sky, light): `look()`. Grade: `GRADE`, `LIFT_DAY`, `LIFT_NIGHT`.

### Chorus 1 · the board (`chorus.ts`, 'ch1'; spans from `timesFor()`)

| time | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 41.90–43.98 | call1 | out of the whiteout: a wide board from low emerges from the pre's paper tone; STATUS cascades to EASY CALL, the last on "call"; the pickup arrives in dark ink on the paper, white once the board shows | "It's an easy call" | `buildProgs()`, `camFor()` 'call1'; `lyrics()` `paperPickup` | `SHARED.board.*` | `OPEN_LEAD`, `WHITE` (its flash colour is `pre.ts` `WHITEOUT.tone`; `WHITE.ch3` scales ch3's, which comes out of the dark break, not a whiteout: 0.33 reads as haze clearing, 1 was a milky veil; `&ch3veil=1` = before), `FB_START.easy1/call1` ; ch2's carry-over over the dark board at 105.93 is `CH2_WHITE` (0.8 of the peak, decay 0.2 s, so the white clears as ch1's does; `&ch2white=0` = the old 0.6 / 0.1 s) |
| 43.98–46.14 | echo1 | macro: the SUPERINTELLIGENCE row's STATUS flaps E-A-S-Y, E-A-S-Y, CALL | "(Easy, easy call)" | `buildProgs()`, `camFor()` 'echo1' | `CHORUS.echo` | `CUT_LEAD`, `ECHO_LYRIC_SCALE` (the backing echo's size, also while it pre-rolls and leaves), `ECHO1_RIFFLE_STYLE`, `ECHO1_CH3_RATE` (ch3's macro riffles at the frame rate; slower strobes the frame: photosensitivity) |
| 46.14–49.98 | **fall** | a crystal tumbler balanced on the table's edge is going over as we cut in (7°) and on "Don't"; it tips, slips, slides off (just before "coming") and tumbles in 6x slow motion, real physics on one clock: its water floats and is slung out of the mouth as a sheet that pulls into a stream and beads; the HUD's arc is its real parabola; IMPACT: CERTAIN · TIME: —; on "fall" time all but stops an inch above the floor (the spill already splashing), EASY CALL, cut (ch1 and ch2; ch3's glass lands and breaks, below) | "Don't have to see it coming to see the fall" | `ch-fall.ts` `buildFallShot()` (`camFor()` inside), `ch-fall-physics.ts` (`FallMotion`: the clock; `poseAt()`: the glass), `ch-fall-water.ts` (`spillAt()`), `ch-fall-glass.ts` (`glassState()`, the shader) | `FALL.*` | `ch-fall.ts` `CHIP_LEAD`, `ARC_LEAD`, `RETICLE_AFTER`, `GRADE`, per-angle `LAMP`, `AIM`, `CONE`, `BACK_I`, `STRIPS`; `SHATTERS` (which choruses break it); `ch-fall-physics.ts` `SLOWMO`, `HOLD_*` (the stop on "fall"), `MU`, `FILL`, `TWIST`, `DRIFT_Z`; `ch-fall-water.ts` `SPILL` (see "Change the fall's physics"); `PLACE_L` (16:9, ch1 and ch2: the table's top, edge face, underside and the floor held dimly round the lamp, `fill` per chorus, and ch2's softer pool edge, `outer`; drawn by `ch-fall-glass.ts` `FRAG_PLACE`; round 11, `&eplace=0` = before) |
| 49.98–52.26 | call2 | overhead down the STATUS column; slams again | "It's an easy call" | `camFor()` 'call2' | none | `FB_START.easy2/call2` |
| 52.26–54.00 | echo2 | the header's big flaps: EASY, EASY, CALL; the column labels are off and the frame's foot falls to dark, so the line never sits on the sub row or ROUTE (all three choruses, both aspects) | "(Easy, easy call)" | `camFor()` 'echo2', `hud()` | `CHORUS.echo` | `FB_START.echo2`, `ECHO2_FOOT` (where the dark foot starts, where it's full, how dark) |
| 54.00–58.26 | when | DEPARTS riffles (HARD CALL · WHEN on "when"); whip to DESTINATION, EVERYONE lands on "all" (EASY CALL · WHO: EVERYONE) | "I can't tell you when, but I can tell you all" | `buildProgs()`, `camFor()` 'when', `hud()` | `CHORUS.everyone`, `dies`, `whenChip`, `allChip` | `FB_START.when/but/all`, `FB_LINE.but/all`, `WALL_UNDER_LYRIC` (9:16: the lit stone under the line), `WHEN_CH2_L` (ch2 16:9: row 8's BUILT stays right of the line's last word); 9:16: `WHEN_P_DEPARTS` (before the whip: the aim's offset `dx` from the middle of DEPARTS and the lens's distance `z`, so the frame's right edge lies in the gap before FROM and no row ends in a cut word; `&whenp1=0` shows "HE / TH / SU / BU"), `WHEN_P_VERDICT` (after the whip: DESTINATION + STATUS) |
| 58.26–60.38 | mono | the monumental board spells IF ANYONE / BUILDS IT / EVERYONE / DIES, each word on its sung start; red lamps. As its floods slam on (on "IF") the departure board under it gives up its light (pendants 0-2, row hoods, painted labels, the flaps themselves), so the read-along under the monument sits on dark flaps, not the EASY CALL header and the lit rows (all three choruses, both aspects) | "If anyone builds it, everyone dies" (1st) | `buildProgs()`, `camFor()` 'mono', `update()` (status lamps, hoods, `W.board.dim`), `lampPowers()` | `CHORUS.monoWords` | `MONO_RIFFLE_AFTER_ALL`, `MONO_DIES_EARLY` (DIES lands this far ahead of the sung "dies", so it reads whole and still on the word; `&diesearly=0` = before), `ch-world.ts` `MONO_FLOOD` (the monument's two floods: aim and cone, wide enough to light the DIES row like the three above; `&flood=0` = before), `MONO_BLANKS`, `FB_START.if…dies`, `MONO_LYRIC_PLACE`, `MONO_HALL_DIM` (`monoOnAt()`; intro.ts resets `W.board.dim` to 1), `MONO_P_DROP` (9:16, ch1 and ch3: the lens aims lower so BUILT BY ANYONE rides above the line); `ch-world.ts` `MONO_FLOOD` (the monument's two floods: `aimY`, the cone's `outer` / `inner` half angles; `outer` 0.8 takes in the D of DIES, the row's first cell, which sat outside both cones at 0.62 and read "_IES"; `&floodwide=0` shows 0.62, `&flood=0` the first rig) |
| 60.38–62.42 | **builders** | the night Earth; sites ignite on "anyone" (ANY LAB…); a core on "builds"; a ring on "everyone" | (2nd) | `ch-planet.ts` `views()` 'builders', `update()`, `hud()` | `PLANET.count`, `tags`, `core`, `everyone` | `CORE_AT`, `GRADE`, `TAGS_DIM_ON_BUILDS` (how far ANY LAB, ANY COUNTRY... fall on "builds") |
| 62.42–65.94 | **lightsOut** | a dark wave sweeps the city lights, the last out on "dies"; PROJECTION · IF BUILT; EVERYONE · EVERYWHERE | (3rd) | `ch-planet.ts` `waveTimes()`, `views()` 'lightsOut' | `PLANET.projection`, `builders`, `everywhere` | `CORE_AT` |
| 65.94–69.76 | not | A METAPHOR / A SCARE / SOMEDAY, MAYBE-SO each land CANCELLED + NO with a red strike (9:16, here and in ch2: the FROM column whole, `NOT_P`; it cut every row's first letters, mv-sweep-3) | "Not a metaphor, not a scare, not a someday maybe-so" | `buildProgs()`, `camFor()` 'not', `update()` (strikes) | `CHORUS.nots`, `cancelled`, `no` | `FB_LINE.metaphor/scare/maybeso`, 9:16 `NOT_P`, `WALL_UNDER_LYRIC` (16:9: the stone wall's washers and uplight, which the line sits on; also 'when' and 'decide' in 9:16; `HallPose.wallUp` in ch-world.ts) |
| 69.76–73.18 | call3 | LITERAL lands; whip to its STATUS, EASY CALL on "easy"; pull back to the whole board | "It's an easy call" | `camFor()` 'call3' | `CHORUS.literal` | `LITERAL_AFTER_MID`, `LITERAL_AIM` (16:9: the lens aims lower so LITERAL rides above the leaving "Not a metaphor..." line; `ch2L` the same in ch2) |
| 73.18–78.38 | know + tag | the hall darkens to one lamp; YOU SHOULD KNOW turns softly; dusk and sand come in (Kitty Hawk next) | "And I thought you should know" | `camFor()` 'know', `lampPowers()`, `update()` (sand) | `CHORUS.knowParts` | `FB_LINE.know`, `KNOW_LYRIC_ROW` / `KNOW_LYRIC_DROP` (the line sits on the empty row above YOU SHOULD KNOW, `knowLyricPlace()`) |

### Verse 2 · Kitty Hawk (`v2.ts`)

| time | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 78.38–80.45 | glider | dusk dunes; the 1901 glider crashed nose-down: it rests on its skids and its uphill wingtip, which has ploughed into a heap of sand with a furrow behind it (grooves under the skids, trampled sand in stipple, a soft sun shadow, the sky its lower wing hides); nobody on it; WILBUR on the skyline on "Wilbur" (79.50) | "Nineteen-oh-one, Wilbur Wright" | `pose()` 'glider', `gliderPose()`, `duskLook()`, `hudDraw()`; `v2-wreck.ts` `restGlider()`, `SunShadow`; `v2-dunes.ts` `WRECK` (the marks, in both height twins), `WRECK_MAX` (the most grooves and heaps the wreck cuts into the dune: 3 / 4), `wreckAO()`, `gliderSh()` | `V2.stamp1901`, `glider`, `wilbur` | `CUT_LEAD.tape`; `v2.ts` `figureGeometry()` (Wilbur's silhouette: hands on his hips, flat cap); `v2-wreck.ts` `WRECK_POSE` (pitch, how deep the skids and the wingtip dig in; roll and height are solved), `WRECK_MARKS` (grooves, furrow, heaps), `SUN_SHADOW` (softness, map size); `v2.ts` `WRECK_PATCH` (the fine sand patch's half-size); look-dev: `?v2dbg=w&v2a=<deg>&v2r=<m>&v2h=<m>` circles the wreck |
| 80.45–82.36 | tape | a typed strip: FROM WILBUR · TO ORVILLE — (SIGH); the wreck behind it far out of focus | "Told his brother with a sigh" | `pose()` 'tape'; `v2-paper.ts` `tapeTexture()` | `V2.tape` | `CUT_LEAD.quote`, `TAPE_SAMPLES` (aperture samples for its shallow focus: 12 drew the wreck as stepped copies), `TAPE_LYRIC_PLACE` (the lyric's height per aspect: 16:9 low on the dark sand, clear of the strip and the wings; 9:16 in the sky), `TAPE_LYRIC_THEME_P` (9:16: dark ink on the pale sky; white words needed a dark pad that read as a grey smudge; `&tapeink=0` = before) |
| 82.36–86.46 | quote | "Man won't fly for a thousand years" rises word by word in the sky; the gauge swings to 1000 on "thousand"; the camera pushes in toward the wreck, level, the glider riding above the lyric band (it used to sink into the sung line as it grew) | the quote | `pose()` 'quote', `gauge()` | `V2.quote`, `gauge` | `CUT_LEAD.flyer`, `QUOTE_TYPE` (the sky quote's brightness and its soft dark edge, so "thousand" holds on the sun's haze), `QUOTE_CAM` (`rise`/`tilt`: the push-in's climb and tilt-up, 0; `drop`: how far below the sky the aim sits, 16:9 / 9:16: raise it to lift the glider, the sun and the quote in the frame), `QUOTE_GAUGE_Y` (the gauge's height per aspect: in 9:16 its label must stay above the glider's right wingtip) |
| 86.46–88.47 | flyer | 17 Dec 1903; the Flyer lifts off its rail; 1000 YEARS struck, a blue 2 on "sky" (87.92) | "Nineteen-oh-three, they're in the sky" | `pose()` 'flyer', `flyerState()`, `morningLook()`, `gauge()` | `V2.stamp1903`, `correction` | `CUT_LEAD.corridor`, `FLYER_GAUGE` (the dial's place per aspect, 9:16 in the deep blue top right, and the soft shade behind it), `FLYER_LYRIC_THEME_P` (9:16: dark ink on the pale sand; the night theme's unsung words were pale grey on it; `&flyink=0` = before), `FLYER_LYRIC_THEME_L` (the same in 16:9, round 9; `&flyinkl=0` = before) |
| 88.47–92.17 | corridor | the wall of wrong forecasts over a dark engraved plate (white-line hatching along the timeline, thicker under the rail and under each lit year: `floorMat` in `build()`, `uLit` set in `pose()`); an AI jump flares per word, and its beam lights the plate at its foot (a pool of its blue, the engraved lines catching it, spilling toward us); the line runs into fog; HARD CALL on "fog" (90.82) | "Nobody ever calls the when" / "The when is fog, it always was" | `pose()` 'corridor' | `V2.corridorTitle`, `milestones`, `floorYears`, `cards`, `card`, `whenChip` | `CUT_LEAD.prints`, `CORR_CAM_WIN`, `CORR_CAM_TAPS` (the track's word-keyed stops, smoothed), `CORR_POOL` (each lit beam's pool on the plate: radius `r`, a lit line's brightness `i`, the share between the lines `fill`, the `spill` toward the viewer; `uPool` in `floorMat`) |
| 92.17–94.41 | prints | blueprints dealt (flight, nuclear, moon, brain) onto a walnut drafting table in a lamp's pool, each casting a soft shadow while it flies in and a contact shade once down; a steel rule along the far edge; stamped CALLED IN ADVANCE; EXISTENCE PROOF on "possible" | "But if physics says it's possible" | `pose()` 'prints' (feeds each sheet's rectangle to `setOcc()`); `v2-desk.ts`; `v2-paper.ts` `blueprintTexture()`, `Sheet` (`occ: true`) | `V2.printsTitle`, `printStamp`, `blueprints`, `proof` | `CUT_LEAD.build`; `v2.ts` `PRINTS_LIGHT`, `PRINTS_RULE`; `v2-desk.ts` `DESK_LAMP` (position, aim, cone, intensity), `DESK_SHADOW` (darkness, softness at contact and per unit of height), `DESK_OCC` (the desk's contact-occlusion slots); `v2.ts` `PRINT_STAMP` (CALLED IN ADVANCE's place on a sheet, clear of the title block) |
| 94.41–96.36 | build | the brain's lines rise into a datacenter; RACKS ONLINE; EASY CALL slams on "does" (95.94) | "Somebody builds it. Somebody does." | `pose()` 'build'; `v2-build.ts` | `V2.racks`, `buildChip` | `BUILD_CHIP_LEAD`, `GRADE` |

### Pre-chorus 2 · the same land by night (`pre.ts`, 'pre2')

| time | shot | on screen | lyric | copy.ts |
|---|---|---|---|---|
| 96.36–98.66 | ridge | NEXT BREAKTHROUGH falls; the route names fan into the fog; HARD CALL · WHICH ROUTE: ??? on "path" (98.18) | "I can't see the path" | `PRE.routes`, `dropTag.pre2`, `routeChip.pre2` |
| 98.66–100.38 | crane | six labelled routes, one basin: SUPERINTELLIGENCE (3D type) on "go" (99.96); EASY CALL · DESTINATION: SAME | "But I know where the paths all go" | `PRE.basin`, `tally.pre2`, `destChip.pre2` |
| 100.38–102.54 | map | the AI ROADMAP · WHEN: TBD, stamped NOT REQUIRED on "map" (102.16) | "You don't need a map" | `PRE.roadmap` |
| 102.54–105.92 | dive | dive into the basin's light (9:16: the SUPERINTELLIGENCE sign shrinks so it never runs past the frame's edges, `SIGN_FIT_P`, `&signfit=0` = before); on "know" (104.40) it dissolves into a cool fog glow (`WHITEOUT.gain.night`, ~86 %); ch2's pickup arrives in dark ink on it, white from the cut | "When every road runs downhill, you know" | none |

The functions and constants are the same as pre1. Night-only code branches on `W.night`.

### Chorus 2 (`chorus.ts`, 'ch2')

The shots are the same as ch1, with new camera angles (`camFor()` branches on `v === 1`). The rows are the builders (`CHORUS.builders`, `subCh2`, `departsCh2`), and the "all" chip is SAME DESTINATION.

| span | time |
|---|---|
| call1 | 105.92 |
| echo1 | 108.20 |
| fall | 110.08–113.88 (16:9: `PLACE_L` holds the table and the floor dimly, as in ch1) |
| call2 | 113.88 (9:16: `CALL2_CH2_P_OFFSET` keeps the lens on the board's side of the hall's first column) |
| echo2 | 116.16 |
| when | 117.90 |
| mono | 122.14 |
| builders | 124.02 |
| lightsOut | 126.02 |
| not | 129.78 |
| call3 | 133.78 (the pull-back to the front: `CALL3_CH2_LEAD`, `CALL3_CH2_EASE`, `CALL3_CH2_RATIO` (the share of the distance grown in equal ratios), `CALL3_CH2_TURN_EASE` (the lens's slerp)) |
| know | 136.96–138.28 |

There is no tag: "know" runs straight into the bridge. "know" is still sung over the bridge's cover (to 138.54): from ch2's end the held line leaves the know shot's mid-frame place (it sat on the cover's ONCE UPON) for `COVER_HANDOFF_PLACE` (chorus.ts: 16:9 the cover's own lyric place, lifted above "Once upon a time…" onto the dark table under the cover; 9:16 the dark above the book).

### Bridge · the pop-up book of deep time (`bridge.ts`)

| time | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 138.28–139.12 | cover | the closed book; the embossed title is read as it's sung, then flies open on "time" (139.24); in 16:9 the cover rides in the upper ~3/4 while ch2's held "…should know" is up, so it and "Once upon a time…" sit on the dark table under it; the swing back to the shore is one slow `ease5` move from `COVER_SWING.lead` before "time" to the cut on "air", and the lift eases off on the same curve | "Once upon a time…" (ch2's "…know" held over the cut) | `Bridge.cam()` s1a/s1b; `bridge-art.ts` `coverArt()` | `BRIDGE.cover` | `OPEN`, `COVER_LIFT_L` (16:9 aim and lens), `COVER_SWING` (when the swing starts), `COVER_LYRIC` (the quiet read-along under the cover grows to the page's size and place as the book opens, in dark ink once it's over the page); chorus.ts `COVER_HANDOFF_PLACE` |
| 139.12–144.45 | page 1 | the shore; O₂ bubbles on "air" (140.36); the sky turns blue from "poison" (141.22); stamp ① on "same" (143.96) | "…the air turned to poison" / "And the world was never the same" | `cam()` s1c/s2a–s2d/wide1; `bridge-shore.ts`; `hud()` | `BRIDGE.pages[0]`, `pageText[0]`, `oxygen`, `oldLife`, `stamp`, `counter`, `ruler` | `P1_CALLOUTS`, `HUD_SCRIM_P` (9:16: a soft dark scrim behind the page counter and the ruler, which all but vanished on the pale pages, 153-166), `CALLOUT_SUB` (dark ink for a callout's sub-line on the printed pages), `P_OFF_PAGE` (9:16: when the pull back has carried the page's edge past the read-along and the words go from dark ink to white, and when the rising page reaches them again; pages 1 and 2) |
| 144.20–149.06 | turn 1 | the page swings over; the shore folds forward and lies flat before it meets the sky page; page 2's mountains rise as the leaf lifts off them. The camera makes one slow move (`path`, on `glide`) from the wide up over the leaf (through the overhead turnA, never stopping on it) and down across the bare rock, landing on s4b at the cut on "forest" | (music) / "Once upon a time the stone…" | `bridge-book.ts` `pose()`; `bridge-fold.ts`; `cam()` wide1 → turnA → s4b | none | `TURNS[0]` (bridge-time.ts), `TURN1` (`craneFrom`, `knotsL`/`knotsP`, `ramp`), `FOLD_CLEAR` |
| 146.26–152.40 | page 2 | bare rock (turn 1's move lands across it); a green wave on "forest" (149.14); stamp ② | "…the stone turned to forest" / "…never the same" | `cam()` s4b–s4c; `bridge-forest.ts` | `BRIDGE.pages[1]`, `pageText[1]`, `plants` | `P2_CALLOUTS` |
| 152.05–156.78 | turn 2 | faster; the forest folds flat (layers, trees and ferns lean forward together), page 3's hills rise. The camera makes one slow move (`path`, on `glide`) from the wide up over the leaf (through the overhead turnB) and down over the furrows, landing on a6 (s6a crept) at barley - 0.3 as the rows are sown | (music) / "Once upon a time we planted…" | `cam()` s4c → turnB → a6; `bridge-fold.ts` | none | `TURNS[1]`, `TURN2` (`craneFrom`, `knotsL`/`knotsP`, `ramp`), `FOLD_CLEAR` |
| 154.20–160.40 | page 3 | barley sown front to back; on "barley" (157.08) it stands up and the village pops; towns → cities; stamp ③. 9:16 sits and aims page 3's cameras `P3_SHIFT_P` left, so the page's 10,000 / years ago is whole (it read "0,000 / ears ago"; in s6b's low pass it is the blurred foreground). 16:9's pull back (s6c) aims `P3_PULL_DROP_L` lower, so the grown city's base rides above "…never the same", which sits on the barley in front; the pull back ("And" to "same" + 0.25) is on `ease5`. 9:16's read-along sits at `P3_LYRIC_P` (0.79, from the end of turn 2 to the blank page), on the barley above the page's blurred print (at 'low' it touched it, 159.3-160.0) | "…we planted the barley" / "…never the same" | `cam()` s6a–s6c; `bridge-barley.ts` | `BRIDGE.pages[2]`, `pageText[2]`, `farms` | `P3_CALLOUTS`, `P3_SHIFT_P`, `P3_PULL_DROP_L` |
| 160.12–162.35 | turn 3 | one slow eased crane (`ease5`) from the pull back straight up and over the turning leaf onto the blank page, landing as "Once upon a time" begins; the hills, skyline, towers, village and barley fold forward flat before the leaf meets the sun page | (music) | `cam()` s6c → s8a; `bridge-fold.ts` | none | `TURNS[2]`, `TURN3` (`craneFrom`/`craneTo`), `FOLD_CLEAR` |
| 162.16–166.26 | page 4 | the page, NOW: three pleated paper pads folded flat behind the chip (the mind, not yet built); the chip's die lights on "time" | "Once upon a time" | `cam()` s8a/s8b; `bridge-lattice.ts` (the chip); `bridge-mind.ts` | `BRIDGE.pages[3]`, `pageText[3]` | `BLANK_PAGE_AT` |
| 166.26–170.67 | the mind | the paper mind unfolds upward pleat by pleat: three concertina strips, each a tapering column under a two-halved crown (a brain from the front), printed with an engraved neural tree growing out of circuit traces, lit from inside (the light shines through the paper; signals climb the crisp printed wiring from the chip out into the branches); front strip first, the back one tallest; over the brink on "brink" (168.06); past the ghost of the city on "smarter"; stops on "itself" (170.04) with its last pleats still folded on top (unfinished), its top pleats flickering | "Humanity was on the brink of building a mind smarter than itself." | `cam()` s9a–s9c; `bridge-mind.ts` `PaperMind.update()`, `mindArt()` (the print); the height over time: `bridge-lattice.ts` `heightAt()`; `hud()` `heightLine` | `BRIDGE.city`, `mind` | `bridge-mind.ts` `MIND` (pleat size, open/folded lean, each strip's place `s`, pleats `n`, foot width, `follow`, wash; `taper`, `crown`, hatch `tone`/`freq`, `knots`; `foldInk`: how strongly the print shows on the folded pads, in its colour and its shadow in the light through the paper, so the pads on top read as soft grey print, not black scribbles on the lit column), `MIND_LIGHT` (signals: `sigGain`, `sigSpace`, `sigSpeed`, `halo`; light through the paper: `through`, `trans`, `inkBlock`), `MIND_CLEAR`, `WIRE0` (the glow mask's start value for wired texels); `bridge.ts` `MIND_GHOST_S`, `MIND_GLOW_S`; `GRADE` (bloom rises) |
| 170.67–173.70 | close | the book begins to close; each strip folds down just under the closing leaf; fade to the breakdown's void | (music) | `cam()` s10; `PaperMind.update()` (`under()`); `GRADE`/fade in `update()` | none | `MIND_CLEAR` |

**How the pop-ups fold on a page turn (`bridge-fold.ts`).** Like a real pop-up book: every piece is hinged on its own page and folds *forward* (away from the spine) as its page rises, lying flat before it meets the facing page; the next spread's pieces rise as the leaf lifts off them. Each frame, `foldLeans()` takes each piece's designed rise (`rise()` + `lockKick()` in its section file), lowers it so its top edge keeps `FOLD_CLEAR` inside the facing page (the leaf before, passed as `face` from `bridge.ts` `update()`), and never lets a piece stand steeper than an overlapping piece behind it, so the layers stay parallel. The shader-folded groups (trees, ferns, barley, the village and towers) lean forward with them through `forwardOpen()` (uOpen 1 upright → 2 flat forward). The cards print on both sides (`back: 'print'`), so a piece lying forward still shows its art.
While a leaf turns, its own pieces also fold down as it lifts (`liftCap()`: upright when it lies flat, flat when it is edge-on to the camera) and stay inside its outline as the camera sees it (`viewPhi()`, `VIEW_CLEAR`), so nothing on its front shows past its free edge once its back is to the lens; the instanced groups do the same through an envelope piece each (`TREES_ENV` in bridge-forest.ts; `TOWERS_ENV`, `VILLAGE_ENV`, `FIELD_ENV` in bridge-barley.ts) and `viewUp()`. `bridge.ts` `update()` computes the camera first and passes it as `cam`. A lying piece rests on the page's printed face (`restLift()`, `REST`; `uRest` on the instanced groups), never inside the board, so it can't show through the page's back. A card seen edge-on is a plain paper line: `heroes/popup.ts` (Card shader, `gz`) fades its rim and cut-edge hairline at grazing angles.
- More room between the pieces and the facing page: raise `FOLD_CLEAR`.
- Pieces show past a lifting leaf's edge (a new camera on a turn): raise `VIEW_CLEAR`; to fold earlier on every turn, scale `ground.a0` up in `liftCap()`.
- A piece that folds too late or too early: its section's `rise(o, d0)` (d0 = the open fraction it waits for) or the instanced groups' `clamp01((o - a) / b)` in `update()`.

### Breakdown · the ice city (`break.ts`)

| time | shot | on screen | lyric | copy.ts | key constants |
|---|---|---|---|---|---|
| 173.70–177.90 | one slow orbit | the ice cube with a frozen town inside starts to melt; NORMALITY gauge; EASY CALL · NORMALITY: ALWAYS ENDS on "ends" (175.08); no labels on the town | "Normality always ends" | `BREAK.normality`, `endsChip` | `FB`, `OPEN_LEAD`, `ENDS_CHIP_AFTER`, `LYRIC_HIGH_LEAD` (the read-along moves to the top of frame in the empty gap before the second line); the melt: `MELT_IN`, `MELT_QUICKEN`, `MELT_GONE_LEAD` (`meltAt()`), `SHAPE` (`iceShape()`) |
| 177.90–179.64 | (same) | the ice comes down evenly through the town (the wheel comes out on the 2nd "always"), meltwater runs, a streetlight flickers | "Normality always ends" | none | `meltAt()`, `iceShape()`, `drops()` |
| 179.64–181.48 | (same) | the spire and the roofs come out; the last thin film breaks into patches all over the town and is gone on "ends" (181.16); HARD CALL · WHAT COMES NEXT: NOT WRITTEN on "always" (180.13) | "(It always ends)" | `BREAK.nextChip` | `MELT_GONE_LEAD`, `END_LEAD`, `GRADE` |

The camera and ice are posed in `update()`, the HUD in `hud()`. The melt is one curve (`meltAt()`: it eases in, then its rate only rises, so it never pauses) driving one shape (`iceShape()`: the top comes down evenly to just under the town's ground, the sides recede to just inside the plinth, the edges round, and the top roughens at the very end so the last film goes everywhere at once). heroes/ice.ts draws that shape (CITY `iceUnit`, from `cityIce`). Until 2026-10-29 the melt was three eased ramps added together, which stalled around the second "ends", and a fixed slab (the "sliver") floated at roof height while the rest melted below it; both are gone.

### Chorus 3 · full power, then the turn (`chorus.ts`, 'ch3')

| time | shot | on screen | lyric | file · function | copy.ts | key constants |
|---|---|---|---|---|---|---|
| 181.48–197.76 | call1 … when | as ch1, with the biggest camera energy; a fast push from the nave. 9:16: the push ends square on DESTINATION + STATUS, both whole (it cut MELTED / LOSES / BUILT to "TED / ES / T"; `&call1p=0` shows that) | as ch1 | `camFor()` (`v === 2` branches) | as ch1 | as ch1; 9:16 `CALL1_CH3_P` (`posX`, `tgtX`: the lens's and the aim's x where the push ends; `z`: its distance from the board) |
| 185.70–189.56 | **fall: it breaks** | the same fall (the camera falls alongside it); the spill reaches the floor a few frames before the glass; on "fall" (188.78) it lands mouth-down at 3.7 m/s, still accelerating, and from that instant the slow motion deepens from 6x to 22x: a crack web, the rim crushes into the floor, the base cracks in two and falls open, pieces are thrown out with the impact's speed, bounce and skid with friction, chips glint, the water still in it slams out into a sheet with a crown of fingers and beads; the predicted arc fades and the reticle rings once as it lands | "Don't have to see it coming to see the fall" | `ch-fall.ts` (`motionFor()`, `aimAt()`), `ch-fall-physics.ts` (`FallMotion` with `breaks`), `ch-fall-shatter.ts` (`touchdown()`, `fracture()`, `ShatterRig`, `chipsAt()`, `splashAt()`) | `FALL.*` | `ch-fall.ts` `SHATTERS`, `IMPACT_AFTER_FALL`, `CAM_AIM_FLOOR`, `ARC_FADE`, `RING_OUT`; `ch-fall-physics.ts` `SHATTER_SLOWMO`, `SHATTER_RAMP`; `ch-fall-shatter.ts` `SHATTER`, `CHIPS`, `SPLASH` (real units), the fracture sites (`RINGS`, `FAR` in `fracture()`), `BASE_WEIGHT`, `BASE_OFF`, `BASE_TURN` |
| 197.76–200.08 | mono | the monumental spell-out; the departure board dims under the line (`MONO_HALL_DIM`, as ch1) | 1st "If anyone…" | `camFor()` 'mono' | `CHORUS.monoWords` | `MONO_BLANKS`, `MONO_HALL_DIM`, `MONO_P_DROP` (9:16) |
| 200.08–201.88 | **lightsOut** | the dark wave | 2nd "If anyone…" | `ch-planet.ts` | `PLANET.*` | none |
| 201.88–203.90 | **notYet** | the lights come back continent by continent; PROJECTION struck; NOT BUILT chip on "built" (202.47) | "But nobody's built it yet (not yet)" | `ch-planet.ts` 'notYet' | `PLANET.projection`, `notBuiltChip` | none |
| 203.90–209.32 | decide | STATUS flips to NOT BUILT on "still" (204.64); DECISION: STILL OURS on "decide" (205.22); its DEPARTS lands NOW on "(decide)" (206.25). 9:16 (mv-sweep-3): the STATUS close holds the whole row, EVERYONE DIES \| NOT BUILT, and the echo's whip lands on NOW \| DECISION: whole (they read "ES" and "DE…") | "We can still decide (decide)" | `buildProgs()` (v === 2), `camFor()` 'decide', `hud()` | `CHORUS.notBuilt`, `decision`, `stillOurs`, `now`, `subCh3`, `monoIf`, `decideChip` | `FB_START.we`, `FB_NEXT.still/decide/decideEcho`, 9:16 `STATUS_P`, `NOW_P` |
| 209.32–214.23 | call3 | every cell riffles and lands; the decision's EASY CALL lands on "call" (211.46); the widest pull-back. 9:16: the near framing holds DESTINATION and STATUS whole (it cut "VERYONE DIES", "EASY CAL") | "It's an easy call" | `camFor()` 'call3' | `CHORUS.everyoneDies`, `monoRows` | `FB_NEXT.its3Ch3/call3Ch3`, `LOOK_AHEAD` (the next line pre-rolls in the Earth's look), 9:16 `CALL3_P` |
| 214.23–217.98 | **collapse** (the film's last shot) | a slow push in on the lit night side of the Earth: the city lights stay where they are, as points, and one light on the Nile warms; it holds there into the outro (`&endhold=0` shows the shot as it was: every light flew into one point as streaks and the planet dimmed to a dark disc around a blue glow) | "And I thought you should know" | `ch-planet.ts` 'collapse' | none | `END_HOLD` (`push`: the push's length; `warm`: the one light's rise after "And"; `i`, `core`, `halo`, `streak`, `col`: the light; `vis`, `moon`, `lights`: the planet at the hold; outro.ts opens on these), `COLLAPSE_AT` (where the light is); `NIGHT_AIR` (the planet shots' sun and air); `chorus.ts` `COLLAPSE_CUT_LEAD` (the cut comes 0.45 s before "And", so the line's pre-roll arrives on the Earth, not the hall floor); `COLLAPSE_HOLD` is the old look's hold, used only with `&endhold=0` |

### Outro · where there's life (`outro.ts`)

| time | shot | on screen | lyric | copy.ts | key constants |
|---|---|---|---|---|---|
| 217.98–222.72 | pull back | the warm light holds on the lit night Earth, then the lens pulls back and it settles into one city light among the rest; STATUS · NOT BUILT | (music) | `SHARED.slate`, `OUTRO.status` | `FB`, `STATUS_IN`, `POINT_SETTLE` (how far the one light settles); it opens on `ch-planet.ts` `END_HOLD` and `NIGHT_AIR` through `HOLD` (`hold` eases the sun and air to the outro's own over T0+0.9..T0+3.4) |
| 222.72–224.70 | (same) | the lights breathe, the air glows; the line sits ~20 px under the globe's rim (16:9) | "Where there's life…" | none | `camAt()`, `OUTRO_LYRIC_PLACE` (the closing line's height per aspect: 16:9 0.81, at 0.79 its ascenders touched the rim; keep the end card clear below) |
| 224.70–227.21 | (same) | a thin pale dawn on the limb; the end card; fade | "…there's hope." | `OUTRO.endCard` | `STATUS_OUT`, `CARD_IN`, `FADE` |

**Small HUD words:** `sections/label-ink.ts` (`LABEL_INK`, `LABEL_SMALL`): hud.ts's dim and faint are for lines and ticks. The chorus and planet slates and pre2's labels on dark grounds still use the faint ones.

## 3. Common edits

Edit, save (the dev server hot-reloads), then re-render the moment at both aspects (section 4). Run `npx tsc --noEmit -p .` before you commit.

**Change a label, chip line or board row.**
1. Search `copy.ts` for the visible text, for example `WILL NOT WIN`, `ROUTE MAP` or `ICE CUBE, HOT WATER`. Change it there.
2. Board strings (marked BOARD n) must fit their cell count and use only the flap drum's characters (see Gotchas). Pad with spaces to centre the header or sub-header.
3. Chips: `sub` is the reason line. The label (EASY CALL / HARD CALL / NO) is `SHARED.chip`, or a chip's own `label`. A chip grows with its text, and beside the board it is dropped if it doesn't fit the clean space.
4. Text marked SETUP is drawn into a texture or built as 3D type. Reload the page before you judge it.

**Add or remove a label (the user's standard, 2026-10-29).** A label earns its place only if it tells a lay viewer something they need: a number that matters, the board's words, a verdict chip, real-event context, or what an analogy stands for. Never label an object everyone can see for themselves, and never repeat the sung word. The review of 2026-10-29 removed, film-wide:
- the town's tags in the breakdown (SCHOOL, FERRIS WHEEL, STREETLIGHT), its ORDINARY LIFE · FROZEN AS IT IS line and LIGHTS: ON (break.ts);
- the Flyer's part tags ELEVATOR, TWIN PROPELLERS, RUDDERS (v2.ts, shot flyer);
- the BALL #nn · ? tags in the drum (v1-lottery.ts, shot G) and the STORM flash on "storm" (v1-molecules.ts, shot B);
- the dive's ELEVATION counter (invented numbers) and GRADIENT ↓ DOWNHILL readout (pre.ts), and pre2's FLOW RULE · GRADIENT DESCENT formula (pre.ts).

Each spot keeps a one-line comment in its section file and in copy.ts, so nobody adds it back by accident. Everything else on screen passed the review; the list with reasons is in docs/progress/easy-call-fix.md.

**Change the film's last shot (the Earth on "And I thought you should know", into the outro).** `ch-planet.ts` `END_HOLD` (sweep 10 round 4; `&endhold=0` on the studio URL shows the old shot).
- The push in: `push` (seconds from the cut; shorter is faster). Its start and end framings are `views()`'s default case (`a`, `b`); the outro's `camAt()` `A` must match `b`.
- The one light: `warm` (when it starts and is full, seconds after "And"), `i` (brightness), `core` / `halo` / `streak` (size, design px), `col` (its glow). It sits at `COLLAPSE_AT` (lon, lat). `pool` lights the ground around it, but the planet draws that pool blue, so it is 0 with a warm light.
- The planet at the hold: `vis`, `moon`, `lights` (1, 1, 1.25 = fully there). The outro reads the same values through its `HOLD`, so the cut between the two files stays invisible; `outro.ts` `POINT_SETTLE` is how far the light settles as the lens pulls back.
- After a change, look at 215.2, 217.9 (the last frame before the outro), 218.1 and 219.6 in both aspects, and a clip across 217.98.

**Change the glass breaking (ch3's fall).** The user's note of 2026-10-29: "The glass should shatter in the end as it falls". The first two falls stop an inch from the floor and cut away (you don't need to see it land); the third lands on "fall" and breaks.
- When: `IMPACT_AFTER_FALL` (ch-fall.ts) is how long after "fall" starts it lands. The fall itself is never eased to get there: its start is solved (see "Change the fall's physics").
- How slow the break plays: `SHATTER_SLOWMO` (ch-fall-physics.ts, 22, the pace the break was approved at: from the instant it lands the camera's slow motion deepens from `SLOWMO` to this over `SHATTER_RAMP` film seconds). Higher shows less of the break, slower; at 16 the pieces fly about a third further by the cut.
- Which choruses: `SHATTERS` ([ch1, ch2, ch3]). Turning one on gives that chorus the same break from its own landing (check the angle: each chorus has its own camera).
- How violent: `SHATTER` in ch-fall-shatter.ts (how fast the pieces skid out and lift, as shares of the landing speed; the bounce, the spin, the cracks opening, the base's kick and how its halves open, the friction they skid with), `CHIPS` (count, sizes, speeds, spread), `SPLASH` (how far and fast the sheet spreads, the crown's height and lean, fingers, beads). All in real units: speeds in units/s (10 units/s = 1 m/s), times in real seconds, real gravity. (Until 2026-10-29 they were tuned in film seconds at an effective 22x; they were converted, not changed.)
- The fracture pattern: `fracture()` places points on the glass wall in rings around where the rim strikes (`RINGS`: distance and count), a few big far-wall pieces (`FAR`) and the cracked base (`BASE_*`); each piece is the tumbler's own glass cut by flat planes, so it refracts and glows like the whole glass. Pieces and planes per piece are capped by `NSHARD` / `KPLANES` (the shader is compiled with them). After a fracture change run `npx tsx tools/dev/easy-fracture-check.ts`: no glass may fall in no piece (it exits 1), and almost none in two.
- Everything is a pure function of σ, the real seconds since the landing. The rig (the fracture and each piece's flight) is built once per page, on the first frame after the landing.

**Change the fall's physics (all three choruses).** The user's note of 2026-10-29: the fall and the water "a bit unnatural", "stilted"; make the whole fall natural in the film and the trailer. Since then everything in the shot (the glass, its water, the spill, the droplets, the splats, the pieces, the splash, the dust, the HUD's height readout and arc) runs on one clock, σ = real seconds since the glass reaches the floor; `FallMotion.sigma(t)` (ch-fall-physics.ts) maps the film's time to it.
- The camera: `SLOWMO` (6: 180 fps played at 30) from "Don't" to the landing. The start is solved so it lands on "fall" (ch1/ch2: so it is `HOLD_HEIGHT`, an inch, above the floor on "fall"), which sets how far it already leans on "Don't" (8° at 6x, 2.4° at 5x, 13° at 6.5x). Raise `SLOWMO` and it leans further on "Don't" and falls slower; lower it and it starts closer to balance and its tip shows later (at 5x it hardly moved until "see"). ch1/ch2's stop: time slows to `HOLD_SLOWMO` (600x) over `HOLD_LEAD` before "fall" to `HOLD_TAIL` after it (a deliberate speed ramp: everything slows together).
- The glass: `GLASS` (its size), `RHO_GLASS`, `FILL` (the water's level, which sets the mass, the centre of mass and the inertia), `MU` (glass on the table's edge: it pivots until it slips at about 28°, slides off and leaves the edge at 55°, spinning 8.3 rad/s, and lands mouth-down at 213°; higher `MU` spins it faster), `BASE_OFFSET` (where it sits on the edge: 0 = balanced), `TWIST` and `DRIFT_Z` (per chorus: the small twist about its own axis and drift along the edge it picks up as it slides off). The tip and slide are a rigid-body simulation (contact with the table's corner and faces, Coulomb friction) run once per page; the flight is analytic: its centre of mass on a parabola under `GRAVITY`, constant spin.
- The water: after changing `GLASS`, `FILL`, `MU`, `BASE_OFFSET`, `RHO_*` or `GRAVITY`, run `npx tsx tools/dev/easy-fall-water.ts` (about a minute; `--plot out/fall/water` also writes snapshots) and commit the regenerated `ch-fall-water.data.ts`. It is a 2D fluid simulation of the water in the glass's own frame through this exact motion: how much stays in the glass and which way its surface faces (the water stays level on the table, leans as the glass accelerates off the edge, then floats while the glass tumbles round it), and when, where and how fast it leaves the mouth (from about 72° of tilt in flight; a third of it by the landing). The page warns in the console if the table is stale.
- The spill's look (`SPILL` in ch-fall-water.ts): each 10 ms of outflow is a parcel that flies ballistically from the lip it left (so relative to the falling glass it drifts in a straight line). They are drawn as one stream: a sheet as wide as the lip (`widthShare`, at most `SHEET_ASPECT` x its round radius) whose edges pull in at the Taylor–Culick speed until it is round, then ripples and beads at the Plateau–Rayleigh rate (`ripple0`, `beadAt`; water's `surfaceTension` and `density`). Droplets leave the sheets' edges (`dropR`, `dropKick`, `dropScatter`). A parcel that reaches the floor splats into a spreading film (`splatFilm`, `splatTau`).
- The water in the glass floats with a slightly concave surface (`FLOAT_CURVE`, ch-fall-glass.ts). Its look: the lamp's soft sheen (`SHEEN`) and its mirrored opening (`BULB`) are what make the water read; ch3's strips (`STRIP_SPREAD`, ch-fall.ts) ride with its orbiting camera so the water and the crystal are always rim-lit.
- Check the motion after any change: `npx tsx tools/dev/easy-fall-check.ts` prints each chorus every 0.2 s (height, drop, tilt, spin) and exits 1 unless the height readout drops by more every frame all the way down, the spin is constant in flight, ch3 lands on "fall" and ch1/ch2 are an inch up on "fall". Then render the strip at 10 fps (section 4) and step through a clip of each aspect.

**Retime a hit relative to a word.**
1. Find the shot in the table, then its constant at the top of the file. For example:
   - `STAMP_SLAM_LEAD` (v1-lottery.ts): the stamp hits this long before "this".
   - `TICKET_CHIP_AFTER`
   - `CHIP_LEAD` (ch-fall.ts)
   - `BUILD_CHIP_LEAD` (v2.ts)
   - `CUT_LEAD` (chorus.ts, every chorus cut)
   - `CUT_LEAD_*` (pre.ts)
   - `CUT_LEAD.<shot>` (v2.ts)
   - `SLAM3_AFTER_CAN` (intro.ts)
2. Leads are subtracted from the word time and "after" values are added.
3. If a hit has no named constant, it is an inline offset on a word lookup, for example `seg(t, T.warm, T.warm + 0.15)`. Change it in place, or lift it into a named constant.
4. Never replace a word lookup with a bare time.

**Change a colour or grade for a shot.** Each section's base grade is `GRADE` at the top of the file. Shot-specific tweaks are set in `update()` right after it:
- `intro.ts`: the flash on "you"
- 9:16, the 'when' shot after the whip on "but" (all three choruses): `WHEN_P_VERDICT` (chorus.ts `camFor()` 'when') frames DESTINATION and STATUS together (MELTED / LOSES / BUILT beside EASY CALL); `z` is the distance (15.6; it was 8.8 on DESTINATION alone, and STATUS was out of frame), `dx` a sideways nudge. `&whenp=0` = before.
- 9:16 ch3, the fall and the call after it: `CLEAR_FIRST_P` / `CLEAR_FIRST_SHOTS` (chorus.ts `lyrics()`) set the kit's `clearFirst`, so the next line waits until the current one starts to leave instead of pre-rolling under it (189.3-189.6). `&clearfirst=0` = before. The echo's backing line at 191.4-191.8 still pre-rolls under IT'S AN EASY CALL (backing lines are the kit's).
- `chorus.ts`: `WHITE`, the echoes' bloom, and the know shot's vignette and lift
- `pre.ts`: the dive's whiteout (`WHITEOUT`: its timing, the paper tone it peaks at, the lyric's switch to ink)
- `v2.ts`: the build's flash on "does"

The world's light lives here:
- the hall's lamps: `lampsAt()` (intro), `lampPowers()` and the light block in `update()` (chorus); the rig itself is `baseLamps()` in ch-world.ts
- `look()` (pre)
- `duskLook()` / `morningLook()` (v2)
- the lamp uniforms in `Bridge.update()`
- the `ice.update` key/rim colours (break; the ice's shape is `iceShape()`)

**Change a camera move.** Each shot's pose is in the function named in the table:
- intro: `camera()` and `slamPose()`
- chorus: `camFor()`, one `case` per shot and a branch per chorus (`v === 0/1/2`, `P` = portrait)
- fall: `camFor()` inside `buildFallShot()`
- planet: `views()` for framings, `camAt()` for their timing
- v1: `poseIce()`, `camD()`, `camB()`, `poseLottery()`
- pre and v2: `pose()`
- bridge: `Bridge.cam()`, with named poses s1a…s10
- break: `update()`
- outro: `camAt()`

Each pose sets position, target, fov, aperture and focus. Portrait usually has its own numbers (`P ? … : …`), so check both aspects.

No camera is kicked by a word any more (the 2026-10-23 polish removed every `shake(t, … * hit(t, word))`: each one jumped the lens a frame on its word; the faint constant `shake(t, small)` drifts stay). Give a hit a light flash, a riffle or a slam on the board instead; if a move must start on a word, ease it in (see `GUST_CAM_ATTACK`). Check any camera change with the probe: `npx tsx tools/mvqa/campath.mts --video easy-3d --base <dev server> [--w 216 --h 384] > cam.jsonl && python3 tools/mvqa/camana.py cam.jsonl`.

The long slow moves (the pre crane, the intro push, ch2's pull-back) run on `glide()` (`sections/glide.ts`): the speed eases up, holds and eases down, so the peak is lower than a smoothstep's for the same move in the same time. A move that changes distance a lot closes it in equal ratios (log distance) so the picture grows evenly, and a lens that turns a long way slerps its direction instead of easing an aim point (an eased point bunches the turn where it passes close to the lens). To calm such a move: start it earlier (on its motivating word or beat), shorten its path, or lengthen its ramps; never shorten it.

**Adjust lyric placement or theme for a shot.**
1. Each section's `lyrics(ctx, t)` returns the look for its lines: `place` ('low' / 'high' / 0..1 from the top), `x`, `width`, `theme` ('night' / 'paper' / 'red'), `font` ('serif' / 'mono' / default display), `scale`, `mode: 'quiet'` (when hero type already says the words) and `pulse`.
2. Delegated chorus shots style their own lines: `lyrics()` in ch-fall.ts and ch-planet.ts. chorus.ts's `lyrics()` wraps them all (`chorusLook()`) and adds the kit's `repeatInPlace` to every look, so the back-to-back identical "If anyone builds it, everyone dies" (58.3/60.5, 122.2/124.1/126.1, 197.8/200.2) cross-fade in place instead of stacking a copy under the new line. Keep it on every look the chorus returns: a flag that flips between frames mid-repeat makes the old line's exit jump.
3. A pickup line wears the look of the section that owns it.
4. Never let a line sit on the flap board's letters: put it on an empty row (the know shot projects `KNOW_LYRIC_ROW` through the shot's camera, `knowLyricPlace()` in chorus.ts) or on clear black (the intro's `LINE1_LEFT`). Change a look only when no line is on screen, or the words jump (the intro keeps `LINE1_LEFT` until `until` s after "know"; chorus `LOOK_AHEAD` switches to the next shot's look before its line pre-rolls).

**Change samples or shutter.**
- `samples` is sub-frames per frame. It's set in `video.ts` (default 8) and overridden per section and per shot with the `samples:` function in each section:
  - the chorus: 20 on echoes, when and call3; 12 on delegated shots
  - v1: 24 while the swarm's gust blows on "storm" (`GUST_LOOK`, which also eases the shutter to 0.35), and 24 while shot A's pull-back brings the glass rim up through the frame (`RIM_PASS`, seconds before "water"), so the rim's blur is smooth. If you change shot A's camera (`PULL` in `v1-ice.ts`), keep the lens above the rim's level until it's well outside the glass: a lens that crosses the rim's level close to the rim sees it whip past as a dark band (check with campath: the near rim should never be in frame closer than ~5 units)
  - the bridge: 20–24 on turns
- `shutter` is a fraction of the frame (0.5 = 180°):
  - `v1.ts` uses 0.2 on the drop
  - `bridge.ts` uses 0.3 on the cover swing, 0.22 on turns 1–2 and 0.14 on turn 3, using `TURN*.fastFrom/fastTo`
- More samples means smoother blur but a slower render. Stay within ~1.2 s/frame at 1080p.

**Fix a lyric word's timing.** Don't hand-edit the timing JSON.
1. Zoom the sync sheet on the stretch:
   ```bash
   python3 tools/align/syncsheet.py --song easy-call --from 56 --to 61 --bars 2 --out /tmp/x.png
   ```
2. Add or adjust the word in `songs/01-easy-call/anchors.json`:
   - match the line by `section` + `text`, and use `nth` for a repeated line
   - `null` keeps the model's time
   - write the reason in `why`
3. Re-run the aligner:
   ```bash
   python3 tools/align/analyze.py --song easy-call --audio songs/01-easy-call/audio/take1.wav --asr-prompt
   ```
4. Check it: `npx tsx tools/align/check-timing.ts easy-call`. Then open `songs/01-easy-call/work/syncsheet.png`. Every tick should sit on the left edge of its syllable (docs/06-sync.md, "The QA gate").
5. Copy it in: `cp songs/01-easy-call/timing.json public/timing/easy-call.json`.

Every hit keyed to that word moves with it. Re-render the shots around it.

**Swap a fact or number.**
1. Check it against the brief, `docs/book/01-easy-call.md` "Facts for the screen". Add an outside fact (with its source) to the brief first.
2. Change it in `copy.ts` and update its `src:` comment.
3. Watch these:
   - `V1.facts` (water 80 °C, equilibrium 74 °C, cold sheet 4 °C, 10 minutes, 3.3 × 10²³ molecules) drives the shot-D graph and the count, not only labels. If you change `waterC` or `oneTempC`, also update the strings that spell them out: `dropTags.waterValue`, `count.sub`, and `graph.scaleMax` (the thermal palette's top is fixed at 80 °C in v1-ice.ts `thermalCss`).
   - `BRIDGE.pages[i].num` places the tick on the deep-time ruler; `label` is what's printed.
   - `V2.milestones[i].y` is also the label's position on the timeline.

**Change the pre2 routes or the monumental words.**
- `PRE.routes` feeds the river tags, the ridge's question marks and the AI ROADMAP lanes. Keep six.
- `CHORUS.monoWords` gives each word with its [row, first cell] on the 4×9 monumental board. If a word moves or changes length, update `MONO_BLANKS` in chorus.ts so the leftover cells land blank.
- In ja / zh-Hans (`solidScript()`) a word stands at most one blank flap after the word before it on its row (only ever moved left: zh 造出 + 它 left five blank flaps at IT's English column 7), and a `MONO_BLANKS` cell never lands on a cell a moved word holds. English and ja keep copy.ts's columns (sweep 10 round 10).
- `CHORUS.monoRows` is the same text as whole rows, re-landed in ch3's widest shot.
- The departure board under the monument too dark or too bright in the mono shots (58.3, 122.1, 197.8): `MONO_HALL_DIM` in chorus.ts (`pend` the pendants 0-2, `hood` the row hoods, `labels` the painted labels, `board` the flaps and their glyphs; each a fraction taken away as the monument's floods come on, `monoOnAt()`). 0 everywhere brings back the lit rows (the read-along then sits on them). In 9:16 (ch1, ch3) the rows ride above the line because the lens aims `MONO_P_DROP` m lower; more drop lifts them further (the monument's top has room).
- Chorus 3's cut into the monument (197.9): the crane starts at full speed on the cut, and the cut frame's motion-blur samples that fall before the cut carry the move back along its first slope, so that frame blurs like the ones after it (clamped, it was one sharp frame before two blurred ones: a flicker on "If", sweep 10 round 8). The switch: chorus.ts `MONO3_LEAD_IN` (`&monolead=0` on the studio URL shows the before). To calm the crane itself, change `easeOutExpo` in `camFor()` 'mono' (the `v === 2` branch).
- Chorus 3's "(not yet)" (203.28-204.33) is the echo of "But nobody's built it yet" and is sung over the start of "We can still decide": it stays under the line it echoes, which holds dimmed until "yet" ends, and the two rise together as the next line takes the anchor (the kit's `echoWithLead`; before, the tiny echo sat under the big dim next line before that line had started). The switch: chorus.ts `NOTYET_WITH_LEAD` (`on`; `after`: how long past "yet" the decide shot keeps the option, so the later "(decide)" echo is untouched). `&notyet=0` on the studio URL shows the before.
- 9:16, the fall's IMPACT: CERTAIN label on the read-along (chorus 1 49.1-50.0, chorus 2 111.7-112.1): ch-fall.ts `IMPACT_LABEL_P` (`band`: the top of the read-along's rows as a share of the frame's height; `foot`: the label's foot stays above this while the impact point is above the rows; `ease`: how far into the rows the point must be before the label hangs under it again). `&impactp=0` shows the before. 16:9 is untouched. The label's two sub-lines (TIME and the small print) fade over the shot's last 0.25 s in 9:16, so the leaving line never rises into them (49.8-50.0; `IMPACT_SUB_OUT_P`, round 9; `&impactsub=0` = before).
- 16:9, the chorus line across the departure board in the mono shots (58.5-60.4, 122.4-124.2, 198.0-199.9): chorus.ts `MONO_HALL_DIM_L` (`labels`, `board`: how much of their light the painted column labels and the flaps give up in 16:9 when the monument's floods are on; 9:16 keeps `MONO_HALL_DIM`'s values, its line sits on the dark sill). `&monodiml=0` shows the before.
- The opening (0-3.26), the header's wake: intro.ts `HEAD_FIRST` (`depAfter`: DEPARTURES lands on the first clock tick at or after this, `depFb` if the take has none; · THE FUTURE on the next tick, or `gap` later; `hoodFrom`/`hoodTo`/`hood`: when the row hoods come on and how bright they are in this shot (from the cut on they are at their usual 1); `camL`/`camP`: the slow wide's start and end in 16:9 / 9:16, keep the header's 23 cells (14.7 wide at y 12.05) inside the frame). Brighter header: raise `hood` (it also lifts the blank cells' frames above the header a little). `&introhead=0` on the studio URL shows the old opening (the close hold on the point cell; the header landing on "Some" and "future", out of frame). In both aspects the first line's read-ahead waits for the cut on "Some" (intro.ts `LEAD_AT_CUT`: the 'point' shot wears a 'quiet' look, so the kit's PLACE_HOLD holds the line off the waking rows until 3.26); `&leadcut=0` = the old pre-roll over the rows. The opening wide frames the lit header in every language (intro.ts `HEAD_FIT`: ja and zh-Hans headers are shorter than the 23 cells and left-aligned, so the wide aims at the lit cells and comes in by their share of the row, `minK` at most; English is unchanged); `&headfit=0` = the English framing in every language.
- The opening's light (0-3.26): intro.ts `INTRO_LIGHT`. The wide starts from black; the header's letters carry their own light (`ink`) and glow (`bloom`, `bloomThr`: lower = more of the frame glows, `bloomFalloff`: 1 = a wide veil, lower hugs the letters); each header flap's blue hinge flares as it turns (`flare`, `flareUp`, `flareDown`) and stays lit at `flareHold` (0 = no blue line through the letters); the rows stay black until they wake (`hood`: raise it and the blank cells' grid comes back); two lamps rake the header's tiles (`poolPower`, 0 = letters and glow only; `poolCone` wider = the light reaches the rows below). `&introlight=0` = the flat wide before it, `&introhead=0` = the old close-up.
- ch2's held "And I thought you should know" over the bridge's cover (138.28-138.8): where it sits after the cut is chorus.ts `COVER_HANDOFF_PLACE` (16:9 the cover's lyric place, the kit lifts it above "Once upon a time…"; 9:16 the dark above the book). If it or "Once upon a time…" touches the cover's lower edge in 16:9, raise bridge.ts `COVER_LIFT_L.lookZ` (the cover rides higher; `fov` opens the lens). The lift eases off on the swing's own curve (`COVER_SWING`), so the two stay one move; campath 137.5-141.0 after any change.
- 9:16, the intro's 'when' shot (3.26-7.2): where its right edge falls is intro.ts `WHEN_EDGE_P.gap` (0 = DEPARTS's last cell edge, 1 = FROM's first; the camera only slides sideways, computed per frame by `rightEdgeX()`). `&whenedge=0` = before (FROM cut to three letters). Round 10, critic10 row 4.
- 9:16, pre2's dive: the SUPERINTELLIGENCE sign never wider than the frame less `SIGN_FIT_P.margin` (share of the width) each side (pre.ts `fitSign()`, after the camera is set; it scales the sign about its foot, the sub-line untouched). `&signfit=0` = before (cut at 104.5). Round 10, critic10 row 2.
- 16:9, pre2: the route tags fade while they cross the read-along's rows, the rect `TAG_CLEAR_LYRIC_L` (`x`, `y` as frame shares; the margin is `TAG_CLEAR_TITLE`'s). If the lyric's place in `lyrics()` moves, move `y` with it. Off by default: reads as a blink (critic10/01-review.md); the right fix is to route the tag clear of the lyric's band, not to fade it. `&taglyric=1` = on (JUST MAKE IT BIGGER crosses "paths" at 99.4-99.7 with it off). Round 10, critic10 row 1.
- ch2's dip to black into the bridge (the last 0.5 s of "know", to 138.28) darkens the picture under the HUD (the grade's `flashUnder`, black), so the sung line keeps full strength through it; only the last frame before the cut is black words and all (the kit lifts the held line toward the cover's place there). chorus.ts `DIP_UNDER_LYRIC`, `DIP_LAST_FRAME` (round 9, critic9 defect 6); `&dipunder=0` = before (the whole frame, words too, dipped).
- The read-along on pages 1-3 (from the hard cut on "air" to the blank page, 140.3-161.3) is printed on a cream laid-paper slip with printer's rules (the kit's `'print'` ground, rubric red at the sweep): bare, it lay on the striped hills, the engraved stone and, in 16:9, on the page's own printed verse and year (sweep 10 round 3, critic3 #1, #2, #7). The switch: bridge.ts `PAGE_LYRIC_THEME` (`'paper'` = bare dark ink as before; `&bslip=0` on the studio URL shows it). The slip is its own ground, so in 9:16 the words stay on it through the pull backs (`P_OFF_PAGE` only applies with `'paper'`). Since sweep 10 round 8 the slip is under the first line from the frame it turns to page ink as the cover flies open (139.35; it came at the cut on "air", and for a second the bare line lay on the page's printed year).
- The page's own print in its front margin (the verse that inks in as it is sung, the year, its rules) is gone wherever the slip lies on that margin: in 16:9 on pages 1-3 the whole time, in 9:16 on page 1 until the cut on "air" (after it 9:16's slip sits on the desk or above the print, so the print stays). The slip cut the year in half and the verse's first words poked out at its left (critic8 defects 1 and 2). Controls: bridge.ts `MARGIN_PRINT` (`l`: the print's strength per page in 16:9, 0 = bare paper, 1 = as printed; `pOpen`: 9:16 page 1 during the cover's open; `top` / `band`: where the margin begins), and `SLIP_FROM_OPEN`; `&bmargin=0` on the studio URL shows the before (the slip from the cut, the print everywhere). The fade itself is the leaf shader's `uMargin` (heroes/popup.ts); the page's stamp is not print and stays. In 9:16 after "air" the print also fades (`MARGIN_PRINT_P`: over `fade` s, ending `outBy` s after "poison" on page 1 and on "forest" on page 2) while the pull back sweeps the slip across it, and comes back once the words leave the page (`P_OFF_PAGE.p1` / `p2` after "And"): the slip cut the printed year at 142.5 and a "47" at 149.5 (critic9 defect 1, round 9); `&bmarginp=0` = before.
- pre1's read-along ink (pre.ts `lyrics()`): dark ink ('paper') on the ridge and the dive, and in 9:16 on the map shot too (`PALE_INK`, where the line sits on pale dawn sky; white words there needed a dark pad that read as a grey oval smudge; `&paleink=0` = before); white words where the mountain band is behind the line.
- Turn 1 or 2 too quick, or one leg of it faster than the other: bridge.ts `TURN1`/`TURN2`. Each is one move through three poses (`path`: the wide, the overhead turnA / turnB, the landing s4b / a6) timed on `glide` from `craneFrom` to the next beat (the cut on "forest" / barley - 0.3). `knotsL` / `knotsP` (16:9 / 9:16) place the overhead along the move: raise the middle number if the climb to the overhead is the faster hump in camana's speed chart, lower it if the drop to the page is; `ramp` is the ease in/out share. Moving the overhead pose nearer its aim makes the drop push in less but the climb more. Check with campath + camana (143.5-149.1 and 151.5-156.9, both aspects; `--speed` shows the two humps) (2026-11-04: turn 1 14 / 23, turn 2 14 / 24, no kink; they were a crane, a hold and a 0.8 s drop: 89-99 / up to 183).
- The cover swing or turn 3 too quick or too slow: bridge.ts `COVER_SWING.lead` (the swing starts this long before "time" and always ends at the cut on "air"), `TURN3.craneFrom`/`craneTo` (the crane from the pull back to the blank page; keep `craneTo` before `T.once4 + 0.3`, where the push down to the point of light starts). Both run on `ease5` (glide.ts). Check with campath + camana (137.5-141.0 and 157.5-162.6, both aspects): calm is a peak under ~25 px/frame and no kink (2026-11-04: cover 24 / 21, turn 3 14 / 25).

**Change how the 1901 glider lies in the sand (v2-wreck.ts).** The glider is posed on the undisturbed dunes (`duneBaseH`), then its marks are laid into the dunes from that pose, so it always rests on the sand drawn.
1. More or less nose-down: `WRECK_POSE.pitch`. Deeper in the sand: `skidDig` (the skids) and `tipDig` (the low wingtip); `tipSide` picks which wingtip is down. The roll and height are solved (a three-point rest on the slope), never set by hand.
2. Bigger or smaller furrows and heaps: `WRECK_MARKS` (metres). The marks are in both height twins (`v2-dunes.ts` `wreckH()` and `WRECK_GLSL`); change both if you change the shape of a groove or heap.
3. A softer or harder sun shadow: `SUN_SHADOW.pen`. Look at it close with `?v2dbg=w&v2a=-40&v2r=5&v2h=1.4` (the shot's side, 5 m away).

**Change page 4's paper mind (bridge-mind.ts).** It follows the lattice's height curve (`bridge-lattice.ts` `heightAt()`: keyed to "Humanity", "brink", "mind", "smarter", "itself"); change the timing there.
1. Taller, more strips, wider: `MIND.strips` (`s` its foot's distance from the spine, keep each `s` at least `pleat` + a margin apart and behind the chip at 1.18; `n` pleats; `follow` how fast it keeps up with the height curve; `wash`).
2. The print (silhouette, the neural tree, the circuit traces at the foot): `mindArt()`. The cut must never get wider higher up (`MIND.taper` >= 0, no outward bumps on the sides), or the folded pleats stick out sideways as flanges while a strip rises (check 167.3 from the grazing camera). Crown shape: `crown()` in `mindArt()` (`MIND.crown` its height). Every wire in `segs` also goes into the signal mask (the wash's alpha) with its distance along the wiring, so a signal climbs it from the chip.
3. Calmer or busier signals: `MIND_LIGHT.sigSpace` (pulses per page unit of wire), `sigSpeed`, `sigGain`, `halo` (0 = only the printed line lights); fewer beads at the tips: `MIND.knots`. Finer or lighter hatching: `MIND.tone`, `MIND.freq`.
4. Brighter or calmer light: `MIND_LIGHT.through` (inside light through the paper), `sigGain` (signals), `bridge.ts` `MIND_GLOW_S` (where the inner light sits, between the strips).

## 4. Re-render a single moment (both aspects)

The dev server is at http://127.0.0.1:5178. `frames.ts` deletes its target PNGs first, retries if a hot reload interrupts it, and exits non-zero on failure. Add `--sheet` for a contact sheet. Open the PNGs at full size.

```bash
# landscape and portrait of one moment (here: the stamp on "this")
npx tsx render/frames.ts --video easy-3d --at 31.42 --out /tmp/easy/land
npx tsx render/frames.ts --video easy-3d --at 31.42 --w 1080 --h 1920 --out /tmp/easy/port
```

One worked moment per section. Pass these times to `--at` (comma-separated is fine), once with the default 1920×1080 and once with `--w 1080 --h 1920`:

| section | `--at` | what you should see |
|---|---|---|
| intro | `6.9,12.2,15.8` | HARD CALL · WHEN on DEPARTS; the destination slams; the push into the white flap |
| v1 | `17.7,21.9,23.9,27.8,29.9,31.42` | the splash; PATH: UNKNOWABLE; ONE TEMPERATURE · 74 °C; the wish glint; the drum chip; the stamp |
| pre1 | `34.2,36.0,38.1,40.6` | the drop on "path"; the sea flares on "go"; the map stamped; the whiteout |
| ch1 (board) | `43.2,45.5,57.6,58.9,67.4,74.3` | the cascade; the echo; EVERYONE on "all"; the monumental board; CANCELLED; YOU SHOULD KNOW |
| ch1 (fall, planet) | `47.5,49.25,61.5,63.9` | the arc and reticle; EASY CALL on "fall"; the builders; lights out |
| v2 | `79.6,81.9,84.9,87.95,90.9,93.8,95.95` | WILBUR; the tape; the gauge at 1000; struck to 2; WHEN: ???; EXISTENCE PROOF; SOMEBODY BUILDS IT |
| pre2 | `98.2,100.0,102.2` | WHICH ROUTE: ???; the SUPERINTELLIGENCE basin; the AI ROADMAP |
| ch2 | `107.2,112.0,119.4,121.6,127.5` | the builder rows; the top-down fall; WHEN; SAME DESTINATION; the lights out over Asia |
| bridge | `139.0,141.5,143.98,149.3,157.2,163.0,169.5,170.3` | the cover; the shore and O₂; stamp ①; the green wave; the barley; the blank page; the mind outgrowing the city; UNFINISHED |
| break | `175.2,177.0,180.2,181.3` | NORMALITY: ALWAYS ENDS; the town, unlabelled; WHAT COMES NEXT; the town bare, lights on |
| ch3 | `183.0,198.9,202.6,204.7,205.3,206.3,211.5,215.0` | the push; the spell-out; NOT BUILT on the planet; STATUS → NOT BUILT; STILL OURS; NOW; the widest board; the last shot's push |
| outro | `221.0,223.0,225.5,226.6` | the lit Earth; the shimmer; the end card; the fade |

To check a hit's timing, render a strip around the word at 12 fps and contact-sheet it, for example the stamp on "this" (31.38):

```bash
npx tsx render/frames.ts --video easy-3d --at 31.21,31.29,31.38,31.46,31.54,31.63 --out /tmp/easy/strip --sheet
```

## 5. Release after an edit

These are documented steps. Run them only when the edit is approved. Releases are versioned folders, so the live film never breaks in the middle of an update.

- **Release (current):** `ONLY="01" nohup bash tools/mvqa/releasesome.sh <sha> 3 > /dev/null 2>&1 &` from ~/code/iabied-musical. It renders 1920x1080 and 1080x1920 at --crf 20 --maxrate 16M from that commit in its own worktree (out/wt-release2, :5292), checks them, packages HLS into the next out/films-site/easy-call/rN, makes the 720p fallbacks, deploys with wrangler, then the catalog and the site. Watch `tail -f out/release/mv/<sha8>/release.log`; rerun the same command to resume. One render by hand: `npx tsx render/render.ts --video easy-3d --w 1920 --h 1080 --workers 4 --base http://127.0.0.1:<port> --crf 20 --maxrate 16M --audio public/audio/easy-call.m4a --out <file>.mp4` (and `--w 1080 --h 1920`). The manual recipe below is the older path (and the 10-29 releaseall.sh note is history).

**The 2026-10-29 changes** (the user's notes: the labels, the glass breaking in ch3, the ice melt) are released with the other 18 films from one commit by `tools/mvqa/releaseall.sh` (the coordinator's call, 2026-10-29), not on their own; the clean cuts (`tools/i18n/clean.sh`) are rendered after that release.

1. **Final render from an isolated worktree** at the committed HEAD, so a half-finished edit can't leak in.
   ```bash
   git worktree add --detach out/wt HEAD
   ln -s "$PWD/node_modules" out/wt/node_modules
   cd out/wt && npx vite build --outDir ../dist-rc --emptyOutDir
   npx vite preview --outDir ../dist-rc --port 5180 --strictPort --host 127.0.0.1   # leave running
   ```
   Then, from `out/wt` in a second shell, render both aspects (10–20 min each):
   ```bash
   npx tsx render/render.ts --video easy-3d --workers 2 --w 1920 --h 1080 --base http://127.0.0.1:5180 --crf 20 --maxrate 16M --audio public/audio/easy-call.m4a --out ../easy-3d_final_1920x1080.mp4
   npx tsx render/render.ts --video easy-3d --workers 2 --w 1080 --h 1920 --base http://127.0.0.1:5180 --crf 20 --maxrate 16M --audio public/audio/easy-call.m4a --out ../easy-3d_final_1080x1920.mp4
   ```
2. **Phone cuts** (under 30 MB each, to send to the user). The third and fourth arguments are the highlight start and length in seconds (here, from the first chorus):
   ```bash
   bash render/phone.sh out/easy-3d_final_1920x1080.mp4 42 45
   bash render/phone.sh out/easy-3d_final_1080x1920.mp4 42 45
   ```
3. **HLS as a new versioned folder.** r1 is live, so the next is r2. Never overwrite a live folder: segments are cached as immutable.
   ```bash
   bash render/hls.sh out/easy-3d_final_1920x1080.mp4 out/easy-3d_final_1080x1920.mp4 out/films-site/easy-call/r2
   ```
   For later releases, name the folder for the change, e.g. `r3-label-fix`.
4. **Fallback MP4s** (720p, ~39 MB, two-pass 1250k) replace `public/films/easy-call-720p.mp4` and `public/films/easy-call-720x1280.mp4`. See docs/05-production.md.
5. **Deploy the films to Cloudflare Pages.**
   - `out/films-site` must still contain every live release folder, because a Pages deploy replaces the whole site. Today that means `grown-not-crafted/r2-lyrics` and `easy-call/r1` (keep r1 until the site points at r2).
   - Never pass `--force`.
   ```bash
   ls out/films-site/grown-not-crafted/r2-lyrics out/films-site/easy-call/r1 out/films-site/easy-call/r2
   npx wrangler pages deploy out/films-site --project-name iabied-films --branch main
   ```
6. **Point the catalog at the new folder.** In `src/content/catalog.ts`, the `easy-call` entry's film URLs become:
   ```ts
   landscape: 'https://iabied-films.pages.dev/easy-call/r2/landscape/master.m3u8',
   portrait: 'https://iabied-films.pages.dev/easy-call/r2/portrait/master.m3u8',
   ```
   Commit and push, then deploy the site to Vercel:
   ```bash
   bash scripts/build-vercel.sh && npx vercel deploy --prebuilt --prod --yes
   ```
7. **Verify** both master playlists return 200:
   ```bash
   curl -sI https://iabied-films.pages.dev/easy-call/r2/landscape/master.m3u8 | head -1
   ```
   Check the live site (https://iabied-musical.vercel.app) plays the new version in both orientations. Then remove the worktree with `git worktree remove out/wt`.

## 6. Gotchas

- **Per-id shared state.** `chorus.ts` (ch1, ch2, ch3) and `pre.ts` (pre1, pre2) are one module each. Anything you change there changes every chorus or both pre-choruses unless you branch:
  - chorus: on `T.v` (0 = ch1, 1 = ch2, 2 = ch3) or `ctx.id`
  - pre: on `W.night`

  Their per-id state lives in maps keyed by `ctx.id`. Some things are built once and shared: THE BOARD (`getWorld()`), the fall and planet shots, and the planet rig (also used by the outro). So a change to `ch-world.ts` shows up in the intro and in all three choruses. A change to `ch-planet-rig.ts` shows up in the outro too.
- **One shader draws all three falls.** `FallScene` (ch-fall-glass.ts) draws the whole glass as piece `WHOLE` (with its own shadow and caustic) in every chorus; only ch3, once it lands, switches to the pieces (`pieces()`). A change to the room or the glass shows in all three. `glassStateAt()` memoizes states (the HUD's arc asks for 40 a frame): it hands out copies, so mutate what it returns freely.
- **The 30 s setup timeout.** Every section's `setup()` must finish within 30 s (`song.ts`). Otherwise that section draws an error line instead of the film. The heavy ones are pre1/pre2 (~8 s each, the watershed), v2 (~7 s) and the bridge's page art. Making the map texture or the terrain much bigger can push a section over.
- **Canvas-texture text only refreshes on setup.** Text drawn into textures or built as 3D type is made once, when the section loads:
  - the ticket, stamp and balls (heroes/lottery.ts)
  - the map and roadmap (pre-map.ts)
  - the tape, cards and blueprints (v2-paper.ts)
  - the cover, page numbers, storybook text and stamps (bridge-art.ts)
  - the board's painted labels (ch-world.ts)
  - the SUPERINTELLIGENCE basin label (pre.ts)
  - the timeline years and milestones (v2.ts)

  It's marked SETUP in copy.ts. Hot reload usually re-runs setup, but if a still looks stale, reload the page. Also, a card's paper grain and a blueprint's mottling are seeded by the length of its text, so changing their words slightly changes that texture.
- **HUD labels that track 3D points stay inside the frame.** The pre2 route tags and ridge guesses clamp to the HUD margin `M` and fade over `TAG_EDGE_FADE` px once their point leaves the frame (pre.ts), and fade out while they cross the sea's title block, SUPERINTELLIGENCE / EVERY ROUTE ENDS HERE (`TAG_CLEAR_TITLE`, the margin in px; `&tagclear=0` = before: SCALING sat on the sub-line at 102.6-104.8); the bridge's height label keeps its box and its sub line clear of the right edge (`heightLine()`, bridge-hud.ts). In 9:16 these used to run off the edge.
- **Board strings must fit fixed cell counts.** THE BOARD is split-flap cells:

  | part | cells |
  |---|---|
  | DEPARTS | 8 |
  | FROM | 23 |
  | ROUTE | 6 |
  | DESTINATION | 13 |
  | STATUS | 9 |
  | header row | 23 |
  | sub-header | 28 |
  | monumental board | 4 rows × 9 |

  - Longer text is cut off. Shorter text is padded with blanks.
  - Only the flap drum's characters exist: `A–Z 0–9 space . , : - · ? ! / ' & + % ( ) #`. Lowercase is upper-cased, and anything else lands blank.
- **Nothing may sit in front of the flaps' letters.** The monumental board's frame (its bottom rail and side rails) stops `MONO_FRAME_GAP` above `BOARD_TOP` (ch-world.ts), resting on the main board's top frame. Until 2026-10-30 its bottom rail hung 0.31 below `BOARD_TOP`, in front of the header row, and cut off the top of the EASY CALL letters in every wide shot (intro, all three choruses). If you move the header row (`y: 12.05`, `HS`), the monumental board (`MONO_Y`, `MPY`, `MS`) or any frame, rail or hood near the cells, run the check: `npx tsx tools/mvqa/textfit.mts --base <dev server> --flaps --video easy-3d` (it steps through the film and lists any lit cell with something opaque in front of its letters' top or bottom edge; the strike-through bars across the middle of a row are on purpose and not counted).
  - Some strings are split across slices of one field:
    - `CHORUS.everyone` + `dies` = 9 + 4 of DESTINATION's 13
    - `CHORUS.echo` = STATUS cells 1–4 and 6–9, and header cells 8–11 and 13–16
    - `INTRO.header` = 10 + 13 of the header's 23
    - `CHORUS.knowParts` fill FROM in order
  - The verdict chips use their own charset for the riffle, but print any label.
- **Quote marks and apostrophes are straight (`'` `"`) everywhere in this film's English (round 9).** Why: the flap drum above has only the straight apostrophe and no quote marks at all (ONE MOLECULE'S PATH, NEXT WEEK'S NUMBERS on the board), and the read-along prints the aligner's words as they are in `public/timing/easy-call.json`, which are straight (can't, molecule's, won't; changing them is a timing and `kit/lyrics.ts` matter, both shared). The sky quote's face (`serifItalic`, v2.ts) does have curly glyphs, and the quote was curly until round 9; it was made straight so that it matches the sung line drawn under it (the same words, "Man won't fly...") and the board. No other English string in `copy.ts` carries a mark. If the film ever goes curly, it can only do so in the faces that have the glyphs (the sky quote, HUD labels), never on the board, and the read-along would still be straight: keep it one convention. zh-Hans uses its own “ ” (the language's own marks, in its table), which is right.
- **Frame purity (round 9 audit).** This film never changes the camera's `near`/`far` (0.05 / 400, the Cinema default), `scene.fog`, `renderer.shadowMap` or `scene.environment`; its bridge shore is its own (`bridge-shore.ts`), not the shared `heroes/ps-shore.ts` that raises `far` to 2600. Every section sets `scene.background` in each sub-frame (intro, v1, pre, chorus and its fall and planet shots, v2, bridge, break, outro), and `heroes/popup.ts` saves and restores it. Keep it so: a section that changes any of these must set it in every sub-frame, or the release's parallel pieces draw it differently from a straight run.
- **Fallbacks never run today.** The `FB…` constants and the third argument of `wt()` / `wordT()` are used only if the aligner loses a word. Pixel tests won't catch a wrong fallback, so double-check them by eye.
- **Pixel comparisons need the same render order.** Two renders of the same code are not always bit-identical:
  - the fall glass, the planet and the bridge's barley vary by a few levels in a few hundred to a few thousand pixels
  - the canvas letter-spacing of the read-along lyrics (set in `kit/lyrics.ts` outside save/restore) leaks into the next frame's HUD, so a still rendered alone can differ slightly from the same moment inside a run

  To prove an edit changed nothing else, render the same list of times, in the same order, before and after.

## Sweep 10 (2026-11-10): the flaps as real objects

Every flap on the board (intro, the three choruses, the outro) is patched at runtime by `realFlaps()` in `src/cinema/heroes/ec-flapreal.ts` (called for `board` and `mono` in `sections/ch-world.ts`; `heroes/flapboard.ts` is shared with No. 09 and is not edited).

- The before: add `?flapreal=0` to the URL (or `--q '&flapreal=0'` to `render/frames.ts` and `render/render.ts`).
- Constants: `FLAP_LOOK` at the top of `ec-flapreal.ts`. `amount` (0 = off), `key`/`keyCol` (the side key), `fall` (falloff across the board; keep `near` about 1 so flaps under a lyric never brighten), `sheen`/`glint` (per-flap highlight), `tilt`/`bow`, `shadow`/`recess`/`step`/`pen`/`leafShadow` (the wall, lip, split and falling-leaf shadows), `edgeW`/`rub`/`scratch`/`tone` (wear), `notch` (hinge notches).
- Per shot: `setFlapLook(amount)` scales the whole look.

## Sweep 10, round 3 (2026-11-21): the board's light and the hall behind it

The board used to be evenly dim in a black void (critic 3, AAA gap 2). Now one key from the upper left falls off across it, and the stone behind the boards is lit a little. Everything is in the `BOARD_KEY` block at the top of `src/cinema/heroes/ec-flapreal.ts`; the wall's part is applied in `poseHall()` in `sections/ch-world.ts` (so it covers the intro, the three choruses and the outro).

- The before: add `?boardkey=0` to the URL (or `--q '&boardkey=0'` to `render/frames.ts` and `render/render.ts`). The shader is the same, the uniforms go to 0, so the picture is the old one exactly.
- The key's falloff: `near` (the gain at the key's corner, the top left of the monument) and `far` (the far lower corner). It scales the light the cells reflect (flaps, printed ink, bezels) and never what glows by itself (the red EVERYONE DIES ink, the split's blue leak, a click's flash). Stronger shape: lower `far`. Keep the gain along the bottom edge under 1: the read-along sits there.
- Where the key sits: `from` (x, y across the board's face; `[-0.42, 0.9]` = up and to the left). `span` is the lit face in world units (the departure board and the monument).
- The cool fill on the far side: `fill` (HDR, times the flap's own colour).
- The hall behind: `hall.halo` (the glow on the stone behind the boards), `hall.wash` (the washers' scallops down the wall), `hall.stone` (the stone's own tone: leave at 1, it also brightens the stone under a read-along). Keep it dim: halo 12 turned the stone beside the board tan at 6 s and 122 s; halo 4 showed nothing in the wides. Where a shot dims the wall under its read-along (`WALL_UNDER_LYRIC` in chorus.ts, `wallUp`), these gains dim with it.
- Per shot: `setBoardKey(amount)` (ec-flapreal.ts) scales the key on the cells; nothing calls it yet.
- Check after a change: off/on pairs at 6, 12.2, 122, 209.5 (the wall beside the board must stay a dim stone, never a tan panel), 133 (the red ink's glow must be unchanged), and the homepage's lights-out take 126.29-129.78 must be pixel-identical (the board is not in it).

## Sweep 10, round 3 (2026-11-21): the mechanism in the flap close-ups

Where a cell is big on screen (the EASY close-ups at 44.2-46.2, 108.2-110.1, 183.8-185.6 and the monument's row shots), the split shows what holds the leaves (critic 3, AAA gap 1): a brass axle with a highlight, the upper leaf's cut edge, its contact shadow on the card below, brass pin heads. Everything is in the `FLAP_MECH` block at the top of `src/cinema/heroes/ec-flapreal.ts`.

- The before: add `?flapmech=0` to the URL (or `--q '&flapmech=0'`).
- The axle: `axleR` (its radius; the gap's half height is 0.0045 of a cell, so keep it under that), `brass` (its colour, also the pin heads'), `axleSpec` (the highlight along it), `axleHide` (how much of the split's blue leak it hides: 0 gives back the glowing hairline). It takes the hall's light, so it is dark where the hoods are off (the monument's black flaps at 52.6).
- The leaf: `edgeH` (the cut edge's height), `edge` (how strongly it is drawn), `contact` (the shadow under it on the lower card).
- The pins: `pinBrass` (0 = turned steel again).
- Where it shows: `small` = [a, b]: full where one screen pixel is under `a` of a cell's height, gone by `b`. In the wides it is gone (the frame at 12.2 is pixel-identical on and off). Raise both to show the mechanism on smaller cells; check a 2 s clip for shimmer if you do.
- The film's opening split (the hot leak, 0-3 s) is never covered: the axle fades where the leak is hot.

## Sweep 10, round 2 (2026-11-11): the lacquer mirrors the hall (parked, off)

`src/cinema/heroes/ec-lacquer.ts` can make the board's black lacquer (body, frame, rails, pylons, bezels) mirror the hall's lamps and floor. **It is off by default: the film renders exactly as before.** It was not clearly better at full size (the findings are at the top of the file and in `docs/progress/mv/sweep10/01.md`).

- To look at it: add `?lacquer=1` to the URL (or `--q '&lacquer=1'` to `render/frames.ts`).
- Constants: `LACQUER_LOOK` at the top of `ec-lacquer.ts`. `amount`, `f0` (how mirror-like), `bulb`/`core`/`glare`/`glareW` (the mirrored lamps), `floor` (the mirrored floor), `air` and `dust` (both 0: they read wrong), `wave`/`waveFreq` (the bend of the mirror image), `wipe`, `bevel`/`bevelTurn` (the rounded box edges), `bezel` (the flap bezels' share).
- To switch it on for the film once it is tuned: in `ec-lacquer.ts`, change the `ON` line to the `OFF` pattern `ec-flapreal.ts` uses (`get('lacquer') === '0'`, `if (OFF) return`), then gate every board shot (0-16, 42-78, 106-138, 182-227) in both aspects.
- Where it is called: `realLacquer([lac, lacM, hood, hoodM], [board, mono])` in `sections/ch-world.ts`. Pass it only lacquer materials used on axis-aligned boxes; the lamp cans use `canLac` for that reason.

