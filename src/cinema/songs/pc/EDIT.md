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

**Files.** `sections/def.ts` (DEF: shots in `build()`, chosen by frame time in `shotAt()`, tweakables at the top), `sections/hook.ts` and `sections/final.ts` (thin: both run the shared shot kit), `sections/hook-shots.ts` (the HOOK's and FINAL's shots, cameras, grade, HUD and lyric looks; tweakables at the top), `sections/hook-set.ts` (`buildSet(ctx)`: A's room + THE GAUGE in `room.slots.gauge` + the AI MIND twin in `room.slots.gaugeAI` + the operating manual on the desk, and the ONE film-wide timeline for the gauges and the manual: `schedule()` / `scheduleManual()`; pc-d's build and pc-e's v3/outro use it too), `sections/hook-time.ts` (every word time, by line text: `defTimes`, `hookTimes(ctx, 'hook' | 'final')`), `sections/def-manual.ts` (`PcManual`: the binder spread, marks, the slide rule). The hero is `heroes/pc-gauge.ts`.

**Words.** `copy.ts` › `PC_GAUGE` (the gauge's plates and dial print), `MANUAL` (every word on the manual spread and the slide rule), `HOOK` (the HAIR flag names), `FINAL` (the NO RED LINE callout). Shared: `SHARED.gauge` (titles, SAFE/GONE, CALCULATED IN ADVANCE), `SHARED.define`, `SHARED.sparks.hair` (59 IN 10,000), `SHARED.curses`.

**THE GAUGE** `heroes/pc-gauge.ts` (shared; full API in the header). Centimetre model, origin at the housing's back centre, +z out; mount with `{ scale: ROOM_SCALE }` (0.015: 0.48 × 0.81 m) on `room.slots.gauge`.
- `PcGauge.create(cin, { ai?, spill?, scale? })`: `ai` = the AI MIND twin (blue plate, never a red line).
- Timeline (call in setup, any order; `update(t)` is pure): `power(t0, dur, tOff)`, `set(t, v)`, `count(t0, t1, from, to, ease?)`, `slam(t, to, dur)`, `kick(t, amp)`, `hum(t0, t1, amp)`, `lamp('safe'|'gone', t0, t1)`, `paint(t0, t1)` (the red line at 10,065), `pointers(t0, [{ v, color }], t1)` (set-point flags), `backlight(t0, level, t1)` (the dial's own lamp).
- Reads: `value(t)`, `needle(t)`, `angleOf(v)`, `dialPoint(v, r)`, `anchor('center'|'top'|'title'|'nixies'|'dial'|'hub'|'needleTip'|'redLine'|'safe'|'gone')`, `light`.
- The dial: 9,000 – 11,000 over 270°, 10,000 at 12 o'clock (`GAUGE.dial`); so 10,006 and 10,065 are ≈8° apart (the hair).

| time | shot | what | copy | constants |
|---|---|---|---|---|
| ≈80.1 → "That's" | DEF PAGE-IN | out of v1's whiteout onto the open manual | `MANUAL` | `WHITE_IN` (def.ts) |
| "That's called prompt critical." | DEF TERM | push onto § 4.2 PROMPT CRITICAL | `SHARED.define.term`, `MANUAL.section/lead` | `READ_DIST` |
| "Prompt, as in right now." | DEF PROMPT | row 1; red china marker under RIGHT NOW on "right now" | `SHARED.define.prompt`, `MANUAL.promptNote` | `MOVE_DUR`; marks: `MARK_LEAD`/`MARK_LAG` (hook-set.ts) |
| "Critical, as in it won't stop." | DEF CRIT | row 2; marker under IT WON'T STOP on "won't stop" | `SHARED.define.critical`, `MANUAL.criticalNote` | same |
| "Curse two." / "Narrow margins." | DEF LAMP | A's REACTOR panel: NARROW MARGINS strikes on "Narrow" | `SHARED.curses.lamps` | `LAMP_LAG`, `LAMP_FRAME_H`, `LAMP_PLACE_P` |
| "How close is safe to gone?" | DEF GAUGE | push onto THE GAUGE; its tubes strike before "safe" | `PC_GAUGE` | `POWER_LEAD`, `POWER_DUR` (hook-set.ts) |
| "Ten thousand sparks make ten thousand and six." | HOOK NIXIES / FINAL F-OPEN + F-NIXIES | the tubes tick 10,000 → 10,006 from "make", landing on "six" | — | `SIX_LAG`, `AP_NIXIE` |
| "Safe." | HOOK SAFE / FINAL F-SAFE | the whole gauge (hook) or the lamp close (final): SAFE lights green | `SHARED.gauge.safe` | `WHOLE_H`, `F_SAFE_H`, `LOW_UNDER` |
| "…ten thousand sixty-five." | HOOK RUN / FINAL F-RUN | the run up to 10,065, landing on "five"; SAFE goes out | — | `SIXTY_FIVE_LAG` |
| "Gone." | GONE | two frames of white; GONE strikes; the needle is kicked off the scale and rings back | `SHARED.gauge.gone` | `GONE_FLASH_FRAMES`, `GONE_FLASH_FALL`, `GONE_SHAKE`, `GONE_KICK` |
| "Prompt critical…" / "A hair between safe and gone." | HAIR | dial macro: the SAFE flag (10,006) on "Prompt", the GONE flag (10,065) on the second "prompt"; the bracket `59 IN 10,000` on "hair"; flag names on "safe"/"gone" | `SHARED.sparks.hair`, `HOOK.safeFlag/goneFlag` | `AP_DIAL`, `BRACKET_DUR` |
| "For a reactor, the math tells you where that line is." | HOOK MATH | TABLE 4-1 and the slide rule (slide runs, cursor settles, 10,065 circled on "math") → crane up: the red line brushed on at 10,065 from "where" to "line"; `CALCULATED IN ADVANCE` | `MANUAL.table/rows/redLine`, `SHARED.gauge.inAdvance` | `PAINT_LEAD`, `PAINT_LAG`, `BACK_DUR`, `MATH_END_H` |
| same line (final) | FINAL F-LINE | along the painted line in macro, then the whole dial | — | — |
| "But nobody knows the line for an AI mind." | HOOK BLANK | truck right onto the dark second dial, soft, its plate out of frame | — | — |
| same line (final) → 261.7 | FINAL F-PULL | back and across: both gauges, then the AI MIND twin creeping (no line, no lamp); `NO RED LINE · NOBODY KNOWS WHERE IT GOES` | `SHARED.gauge.aiTitle`, `FINAL` | `PULL_LEAD`, `AI_CREEP_TO`, `FINAL_BACKLIGHT` |

**Recipes.**
- Change a gauge reading or when it moves: `schedule()` in `hook-set.ts` (every call keyed to a word in `hook-time.ts`; the leads/lags are named at the top).
- The red line's place: `GAUGE.redLine` in `heroes/pc-gauge.ts` (the dial's range: `GAUGE.dial`); its brush timing: `PAINT_LEAD` / `PAINT_LAG`; width/length in `buildDial` (the stroke).
- The whiteout on "Gone.": `GONE_FLASH_FRAMES` / `GONE_FLASH_FALL` (hook-shots.ts).
- A camera: each shot's `cam()` in `hook-shots.ts` (hook/final) or `def.ts`; whole-gauge frames come from `wholeGauge()` / `wholeGaugeAt()` (`WHOLE_H`), the tubes from `nixieCam()`. Every shot has 16:9 and 9:16 branches.
- Where the lyric sits: each shot's `look` / `lookP` in `hook-shots.ts`; def's in its `lyrics()` hook (over the manual the spoken line uses the printout strip so it never prints into the page).
- The final's room: `roomState()` in `hook-shots.ts` (it must match the end of v3: ask pc-e / see `docs/progress/14-notes/pc-b.md`).
- The manual's layout: `rightPage()` / `leftPage()` in `def-manual.ts` (canvas px on a 1400 × 1980 page); its marks: `scheduleManual()` in `hook-set.ts`; where it lies: `MANUAL_AT`.

**Re-render** (dev server at 127.0.0.1:5178; Node 22):
```bash
npx tsx render/frames.ts --video pc-3d --at 80.8,83.0,86.0,88.2,89.5,91.5 --out /tmp/def --sheet
npx tsx render/frames.ts --video pc-3d --at 93.2,95.5,97.3,99.5,102.6,103.8,106.0,108.5,110.5,112.5,114.8 --out /tmp/hook --sheet
npx tsx render/frames.ts --video pc-3d --at 236.0,239.0,241.0,243.5,246.7,248.0,250.0,252.5,255.5,257.5,260.0,261.4 --out /tmp/final --sheet
# the same with --w 1080 --h 1920
npx tsx render/qa-fit.ts --video pc-3d --from 79 --to 117     # and --from 235 --to 262; both aspects
```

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
