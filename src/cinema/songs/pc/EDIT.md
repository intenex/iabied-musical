# Edit map · No. 14 "Prompt Critical" (video id `pc-3d`)

Storyboard: `docs/storyboard-14.md` · brief: `docs/book/14-prompt-critical.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/pc-*.ts` · live progress: `docs/progress/14-prompt-critical.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section. Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–35.7 | intro | A | `sections/intro.ts` |
| 35.7–79.1 | v1 | A | `sections/v1.ts` |
| 79.1–92.8 | def | B | `sections/def.ts` |
| 92.8–115.7 | hook | B | `sections/hook.ts` |
| 115.7–145.3 | v2 | C | `sections/v2.ts` |
| 145.3–190.8 | build (the drop ≈178–191 at its end) | D | `sections/build.ts` |
| 190.8–234.2 | v3 | E | `sections/v3.ts` |
| 234.2–261.7 | final | B | `sections/final.ts` |
| 261.7–292 | outro | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are approximate.

## Shared words (director)
`copy.ts` › `SHARED`: the room (unit, date, "everybody wanted it safe"), the four curse lamps and the AI twin (with WORSE and the fifth tags), the sparks' counts (10,000 · 65 · 10,006 / 9,941 · 10,065 / 10,000 · 59 in 10,000), THE GAUGE's labels, prompt critical defined, the night (attempt 4, rods in, the rule of 15, 8, 18 s), the teakettle caption (the book's role, no name) and the end card.

## A · INTRO + V1 (builder A)

## B · DEF + HOOK + FINAL (builder B)

## C · V2 (builder C)

**Files.** `sections/v2.ts` (the section: `shotAt()` picks the shot from the FRAME's time; `coreState()` and `roomState()` are the core's and the room's poses as pure functions of t; `camera()` holds every camera; `hud()` the tags; `lyrics()` the per-shot lyric place), `v2-time.ts` (every hit keyed by line text + word; FB seconds only as fallbacks), `v2-art.ts` (`drawTag`: the engraved museum tags with a wire and a brass pin), `v2-manual.ts` (`Manual`: the ring binder open on the desk; FIG. 3 and FIG. 7 printed in two colours, black and red, the red a hair out of register; `PAGE_REGION` boxes for cameras; the APPROVED ON PAPER stamp). Words: `copy.ts` › `V2` (tags, the manual's plates) and `PC_CORE` (the plinth's brass plate). Built on A's `PcRoom` (room = world, metres) and the core `PcCore` (mine, below), stood at `CORE_AT`.

| time (word) | shot | what | copy | constants |
|---|---|---|---|---|
| start → "In this reactor" | S1 LAMP3 | the curse panel → push to FEEDS ITSELF; it lights on "feeds" | SHARED.curses | `LAMP_WARM` |
| "In this reactor" → "like" | S2 WATER | the case on its stand in the room → the face by "water" (tag COOLING WATER from "cooling") → close on the boiling ("boils": TOO HOT) → BRAKE: GONE (red) on "gone" → back out as it runs hotter | V2.water, V2.boils, V2.gone | `WATER_LOW`, `S2_HOT`, `TAG_FUEL`, `CLOSE_GLASS` |
| "like" → "Curse four" | S3 FIRE | the manual, FIG. 3: panel 3a (sprinklers ON) → tilt to 3b on "switches off" (the fire has turned the valve OFF); 9:16 shows the page | V2.fire | `S3_FRAMES`, `MANUAL_AT` |
| "Curse four" → "To stop it" | S4 LAMP4 | the curse panel → push to COMPLICATIONS; it lights on "Complications" | SHARED.curses | `LAMP_WARM` |
| "To stop it" → "But each rod" | S5 RODS | the rods come down from "lower" (tag BRAKE RODS on "rods"), all the way in by "in", dark by "dark" | V2.rods | `RODS_HALF` |
| "But each rod" → "Clever" | S6 TIP | one rod close: lifted to show the BRAKE ("rod") and the red SPEED-UP TIP ("tip"); flares on "speeds it up" | V2.absorber, V2.tip | `TIP_SHOW` |
| "Clever" → "But slam" | S7 PAPER | the manual, FIG. 7: PULLED OUT beside ALL THE WAY DOWN; the stamp on "paper"; in to ALL THE WAY DOWN on "all the way" | V2.paper | `S7_FRAMES` |
| "But slam" → end | S8 SLAM | the rods slammed on "slam" (a kick), the red tips go down first and the sparks round them flare; tag on "first" | V2.first | `SLAM_A`, `SLAM_B`, `SLAM_FLARE` |

**The core cutaway (`heroes/pc-core.ts`, shared: D's build and drop use it).** cm; origin on the floor under the model; +z out of the cut face (z = 0). `const core = await PcCore.create(cin, { stand: CORE_AT.stand })`, then `core.group.position.set(CORE_AT.x, CORE_AT.y, CORE_AT.z)`, `scale.setScalar(CORE_AT.scale)`. Every sub-frame: `core.pose(t, state)` with any of `power` (0 cold · 1 running · 6+ runaway), `bias` (−1 = pooled at the bottom), `glow`, `whiteHot` (0..1 front from the bottom), `water` / `boil` (per fuel channel or one number), `rods` (0 OUT: the brake above, the red tip in the top of the core … ≈0.7 the tip in the bottom … 1 IN; per face rod or one number), `rodsBack`, `flare` (the tips' speed-up), `xenon` (a grey blanket on TOP), `plate` {lift, tilt, roll}, `pop`, `steam`, `shake`, `sparks`, `glass`, `lit`. Read it with `anchor(name, i)`, `tip(i, u)`, `rodY(u)`, `reaction(x, v)`, `view(name, aspect, i)`. Dimensions: `CORE`. Tweakables at the top of the file (`WATER_BRAKE`, `ABSORB`, `TIP_BOOST`, `XE_DEPTH`, `HEAT_SHOWN`, spark counts).

**Recipes.** Move a hit: change the word in `v2-time.ts` or the lead in the constant named in the table. Change a tag's words: `copy.ts` › `V2`. Change the manual's art: `v2-manual.ts` (`drawFire`, `panel`, `flame`, `loop`, `drawRod`, `rodPanel`, `drawStamp`); its words are `V2.fire` / `V2.paper`. Re-render: `npx tsx render/frames.ts --video pc-3d --at 117.3,121.8,124.0,126.2,129.0,133.0,135.5,139.0,142.2,144.6 --out /tmp/v2` (+ `--w 1080 --h 1920`). Fit QA: `npx tsx render/qa-fit.ts --video pc-3d --from 115.7 --to 146.3` (both aspects).


## D · BUILD + DROP (builder D)

**Files.** `sections/build.ts` (the section: `shotAt()` picks the shot from the FRAME's time, the night's state as pure functions of t — `powerAt`, `chartAt`, `rodsAt`, `countAt` — the room and core poses, every camera in `update()`'s switch, the HUD placards, the lyric looks), `build-time.ts` (every hit keyed by line text + word; FB seconds only as fallbacks; the drop found from the loudness envelope: `DROP_LEVEL`, `DROP_HOLD`), `build-art.ts` (canvases: the test sheet `SheetArt`, the manual plate `PlateArt`, the strip-chart ink `chartDraw`, museum placards, engraved plates, the timer's dial and digit wheels), `build-timer.ts` (the split timer `SplitTimer`: rod clock + millisecond counter, mounted in A's `room.slots.timer`). Words: `copy.ts` › `BUILD` (+ `SHARED.night`, `SHARED.room`, `SHARED.curses`). Built on A's `PcRoom` (room = world, metres) and C's `PcCore` (stood at `CORE_AT`, scale 0.01).

| time (word) | shot | what | copy | constants |
|---|---|---|---|---|
| start → "The reactor's" | S1 CLIPBOARD | the test sheet on the desk; push onto SAFETY TEST | `BUILD.sheet`, `SHARED.night.test`, `SHARED.room.date` | `SHEET` (build-art) |
| "The reactor's" → "The test has" | S2 STALL | the core: xenon blanket on TOP, glow pooled low; placards 1, 2, STALLING | `BUILD.stall`, `SHARED.night.stalling` | `RODS_BEFORE`, `CORE_AT` |
| "The test has" → "So" | S3 ATTEMPTS | strikes on "failed", "three", "times"; ATTEMPT 4 stamp on "fourth" | `BUILD.sheet.attempts`, `SHARED.night.attempt` | `STAMP_KICK`, `SHEET.stamp` |
| "So" → "The rules" | S4a RODS | the rod board: dials flick out one by one | – | `RODS_FROM` |
| "The rules" → "The power's" | S4b COUNTER | RODS IN rolls past 15 on "fifteen" (rule plate glows), stops at 8 on "eight" | `SHARED.night.rule`, `rodsIn` | `countAt()` |
| "The power's" → "Climbing" 2 | S5 CHART | the strip-chart pen climbs; alarms start | `BUILD.chart` | `CHART_FEED`, `PEN2`, `chartAt()` |
| "Climbing" 2 → 3 | S6 LAMPS | all four curse lamps overdriven; ALL FOUR CURSES AT ONCE | `BUILD.chart.allFour` | – |
| "Climbing" 3 → "Press" | S7 HALL | down the hall at speed, red beacons | – | `SHUTTER_FAST` |
| "Press" → "The brake rods" | S8 STOP | guard up on "Press", pressed on "stop!", the gauge's "Stop!" flash | `SHARED.room.emergencyStop` | – |
| "The brake rods" → "And" | S9 RACE | rod clock (1 turn = 18 s) beside the millisecond counter | `BUILD.timer`, `SHARED.night.rodClock` | `ROD_TRAVEL` |
| "And" → "A brake" | S10 TIPS | rods coming down, red tips into the hot bottom on "first", flare on "hottest" | `BUILD.tips` | `ROD_TRAVEL` |
| "A brake" → drop | S11 PLATE | the manual plate: BRAKE pedal pressed, GAS needle into the red on "gas" | `BUILD.plate` | `PLATE_ON_DESK` |
| drop → downbeats | D1–D6 | white-hot, steam, the plate lifts and turns over, the hall's lights fail, black | – | `build-time.ts` `DROP_LEVEL` |

(Work in progress: round 1. The table grows as the shots settle.)

**Re-render** (dev server at 127.0.0.1:5178; Node 22):
```bash
npx tsx render/frames.ts --video pc-3d --at 147.6,150.2,152.5,154.6,156.0,158.5,160.6,162.0,163.5,164.2,165.0,167.0,168.5,170.5,172.5,175.0,175.6,177.5,178.4,180.0,182.5,185.0,187.5,190.5 --out /tmp/build --sheet
```
Add `--w 1080 --h 1920` for 9:16. Fit QA: `npx tsx render/qa-fit.ts --video pc-3d --from 146 --to 191.2` (and `--w 1080 --h 1920`).

## E · V3 + OUTRO (builder E)

## Release (director)
