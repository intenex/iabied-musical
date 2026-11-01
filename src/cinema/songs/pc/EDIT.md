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

## The printout strip on a phone (mv-small, 2026-10-26)
- `look.ts` `PHONE_PRINTOUT` { scale 1.1, width 0.88 }: in 9:16 the engineer's spoken lines (`spoken`, the typed printout strip) are 1.1x, on a strip up to 0.88 of the frame's width unless a shot sets its own `width`. `phonePrintout(look, portrait)` applies it; `intro.ts`, `def.ts` and `build.ts` wrap their `lyrics()` hooks with it at the foot of the file (`shotLyrics`). 16:9 is unchanged.
- **Recipe:** bigger on a phone: raise `scale`, and `width` with it so the two-line cards keep their breaks ("THE TEST HAS FAILED THREE TIMES. / NOBODY WANTS A FOURTH." is the longest first row); at 1.3 that card went to three rows with a lone "FOURTH.", and at width 0.92 the strip's paper touched the frame's sides. Check `npx tsx render/qa-fit.ts --video pc-3d --from 146 --to 179 --w 1080 --h 1920` and frames at 152.5, 169, 173 (9:16).

## A · INTRO + V1 (builder A)

**Files.** `sections/intro.ts` (the intro: `shots` built in `setup()` from word times, `shotAt()` picks the shot from the FRAME's time, `state(t)` = the room as a pure function of t, every camera in `update()`'s switch, `lyrics()` placement per shot), `sections/v1.ts` (verse 1, same layout; the hand plan in `setup()`), `a-time.ts` (every hit keyed by line text + word; FB seconds only as fallbacks), `a-crt.ts` (everything the SPARK DISPLAY CRT shows in v1, as pure functions of t: `screenAt()`, `drawV1Crt()`, the ledger macro's window `macroWindow()`/`macroRect()`), `a-art.ts` (the tear-off `Calendar` on the far wall; the operator's log `drawLog()` typed on the clipboard and the `Pencil` beside it; the hall's `HallDust`; the `Stopwatch` hung by the CRT in v1), `a-cam.ts` (`fitDist()` for portrait framings; `mountDarkGauge()` bolts builder B's gauge in, unpowered; `ShotLight`, each shot's pool of light from the panel light over its subject). Words: `copy.ts` › `PC_ROOM`, `PC_INTRO`, `PC_V1` (+ `SHARED.room`, `SHARED.curses`, `SHARED.sparks`).

### Shared hero: THE CONTROL ROOM (`heroes/pc-room.ts`)
Full API in the file header. Metres, y up, the instrument face is the plane z = 0 (facing +z). `const room = await PcRoom.create(cin)`; `ctx.group.add(room.group)`; `room.update(sub.t, state)` every sub-frame (a pure function of `RoomState`: lights, tubes, emergency, alarm, needles/needleGain, lamps/lampGain, reactor { lamps, extra, extraPhrases, power }, ai { slide, lamps, worse, extra, extraPhrases, power, stamp }, rods { out, counter, rule, ruleGlow }, levers, estop { guard, press, lit }, off, crt, chart { pens, scroll, light, inks }, specimen, gaugeLight, annunciator, clock, chairs, curseSign). Light (opt-in, defaults unchanged): `pools`, `fill`, `ceilingGlow` (the tiles round each fixture lit), `roomEnv` (reflections from a probe of the hall instead of the studio env; stops white blooms on chrome and lamp lenses), `chart.key` (lux at the pens' row from a warm lamp over the strip-chart recorder, `CHART_KEY` at the top of the file: it models the paper and casts the rail's and pens' shadows; v3 S4b uses it). Intro and v1 use `roomEnv: true, ceilingGlow: 1` and `fill` ≈ 0.5 with a `ShotLight`. Canvases: `room.crt` (1024×768; v1 swaps in a 2048×1536 canvas with `setCanvas` and draws scaled), `room.clipboard` (1024×1448), `room.chart` (768×1024): `.draw((c, w, h) => …)` in `prepare()`. Slots (metres; scale cm heroes by 0.01 or pc-gauge's `ROOM_SCALE`): `slots.gauge`, `slots.gaugeAI`, `slots.specimen`, `slots.timer`. `room.anchor(name)` / `room.framing(name, aspect)` (lists in the header). `room.materials`, `room.rodCount`, `room.deskPoint(x, s, lift)`, `bezelGeometry()`. Tweak the light at the top of the file (`LIGHT`: area fill, overhead key, shadow map, env), the painted enamel (`PAINT`), the layout (`ROOM`), the shimmering tube (`TIRED_TUBE`).

**The curse panels' rail (sweep 7):** both panels hang `CURSE_STANDOFF` (0.025 m) off the face, so the AI twin rolling in clears what is on the wall (it slid flush through the inspection window's 16 mm chrome frame at 30.8-31.4); their trolleys' wheels ride ON the rail (`CURSE_RAIL`: they sat half inside it), on straps down its front side, and the rail's brackets stop under its running top. Every curse anchor (`curses`, `cursesAI`, `cursesBoth`, `curseLamp*`, `aiLamp*`, plates) includes the standoff, so cameras keyed to them follow. The rail runs `CURSE_RAIL.y` over the panels' tops on `CURSE_RAIL.wheel` wheels so the wheels pass 1.5 cm under the curse sign's housing (set on the rail, they had risen into it). The empty bay the twin rolls into is painted ready for it (`AI_BAY`, `paintAiBay()`: all paint, all inside the twin's outline, so the installed twin hides it). The OFF lever's base has a slot along its throw (the shaft's foot dips into it).

### Shared hero: THE SPARKS (`heroes/pc-sparks.ts`)
Numbers: `SPARKS` (10,000 · 65 · 10,006 · 10,065, `withoutSlow`), `population`, `fmt`. 2D on any canvas: `drawChain` (one spark splitting; `layout: 'down'` = a family tree; `yScale` stretches a young tree's rows to fill the screen, `treeRowY()` gives a row's height), `drawGrid` (the 100×100 ledger: fill, blue, lift, extra, refill), `drawBurst` (fast fly, slow hang), `drawTrack`, `CRT_INK`, `SLOW_CELLS`. 3D: `new SparkCloud(cin, { count, origin, … })`, `cloud.update(t, { tau, alive, gain, intensity })`.

### INTRO (0–36.4)
| time (word) | shot | what | copy | constants |
|---|---|---|---|---|
| 0 → "April" | S1 HALL | dark hall; the tubes strike one by one from the right end down the hall; lamps, then needles come alive; slow dolly | – | `TUBE_START`, `TUBE_STEP`, `BOARD_ON`, `BOARD_RISE` |
| "April" → "Chernobyl" | S2 DATE | the tear-off calendar on the far wall; page 25 flips away just before "twenty-sixth" | `PC_INTRO.calendar` | `TEAR_LEAD`, `CAL_POS` (a-art) |
| "Chernobyl" → "Everybody" | S3 UNIT 4 | crane up the middle of the board to the UNIT 4 plate and the wall clock | `SHARED.room.unit` | – |
| "Everybody" → "It" | S4 LOG | the operator's log: LEADERS / ENGINEERS / CREW typed on, one per word ("Everybody", "wanted", "safe") | `PC_INTRO.log`, `SHARED.room.wantedSafe` | `TYPE_CPS` (a-art) |
| "It" → "Four curses" | S5 NEEDLES | two cabinets of meters: every needle in the room falls to zero on "blew", the lamps die, the tubes stutter | `PC_ROOM.meters` | `NEEDLE_FALL` |
| "Four curses" → "AI" | S6 CURSES | the REACTOR panel: lamp test on "Four"; up to the sign FOUR THINGS … which lights on "Four things". 16:9's right half is the AI twin's bay, painted ready for it (pc-room `AI_BAY`: the old meters' holes blanked under a fresh coat masked to the twin's outline, the fitters' grease-pencil corners and centre cross; the read-along sits in it) | `SHARED.curses` | `LAMP_TEST_STEP`, `CURSE_CRANE` (`durP`: 9:16's longer crane) |
| "AI" → "Worse" | S7 AI | the AI twin rolls in on its rail (enters frame on "AI", one smooth deceleration into place by "four"); the camera eases left with it from AI_PAN right of the both-panels framing | `SHARED.curses.aiPanel` | `AI_CUT_LEAD` (the cut comes before "AI HAS ALL FOUR." appears, 0.4 s before its first word, so it never prints at S6's place and hops), `AI_RUN_IN`, `AI_ENTER_X`, `AI_PAN`, `AI_PAN_LEAD`, `AI_PAN_DUR` |
| "Worse" → end | S8 WORSE | the red WORSE stamp slams onto the AI panel beside its name plate (the camera holds still: no kick) | `SHARED.curses.worse` | – |

Light per shot: `SHOT_LIGHT` at the top of `intro.ts` (each shot's even fill, the pool's lux and cone, and its fixture if not straight above); `subject()` says where each pool lands. The hall: `HALL_POOLS`, `HALL_FILL`, `HALL_CONTRAST`, `HALL_DUST`; the ceiling's glow `CEILING_GLOW`. The pencil by the log: `PENCIL_AT`, `PENCIL_TURN`, `PENCIL_SINK` (sweep 7: it lies on the desk clear of the clipboard; at 0.165 its back end lay over the board, through its 6 mm edge, 1.5 mm above the desk). The lamp test's brightness: `LAMP_TEST_LEVEL`.

### V1 (36.4–80.1)
| time (word) | shot | what | copy | constants |
|---|---|---|---|---|
| start → "Curse" | S1 PANELS | both curse panels held, then ONE slow eased push in to the SPEED row (lamp and plate), still for the last 0.4 s before the cut | `SHARED.curses.lamps` | `PANELS_PUSH` |
| "Curse" → "Split" | S1b NAME | "Curse one." / "Speed." large over the soft SPEED lamp in a dimmed room; it strikes on "Speed.": one soft catch, then a swell (photosensitivity: never a blinking strike when a lamp fills the frame; pc-room `softStrike`) | – | `NAME_LEAD`, `NAME_SCALE`, `NAME_DIST`, `NAME_APERTURE`, `NAME_SAMPLES`, `NAME_LIGHTS`, `NAME_FILL`, `SPEED_LAG`, `SPEED_STRIKE` |
| "Split" → "every" | S2a ATOM | the operator's view of the CRT in its panel (RODS IN, the gauge beside): one atom splits into sparks | – | `chainGen()` keys, `CHAIN_MAX`, `CHAIN_STRETCH` (a-crt) |
| "every" → "millionth" | S2b CHAIN | square on, closer: each spark splits another atom | – | – |
| "millionth" → "one" | S2c STEPS | angled along the board: n MILLIONTHS OF A SECOND | `PC_V1.chain.elapsed` | – |
| "one" → "So" | S2d DEEP | pushing into the tube as the tree fills it | – | – |
| "So" → "Out" | S3 STEER | the operator's hand hovers over brake-rod lever 4, hesitating once: it eases back, holds, creeps in again (no contact: fingertips 7.5 cm above the knob; sweep 7: at 5 cm the 9:16 camera lined the index fingertip up on the knob's top, so it read as touching; `contactCheck('v1 steer')` against every lever and the desk, qa-contact 53.2–55.3); the lens focuses on the hand | – | `STEER_LEVER`, `STEER_HOVER`, `HAND_ARRIVE`, `HESITATE`, `HESITATE_BACK`, `HESITATE_DUR`, `HESITATE_RETURN`, `STEER_FOCUS_PULL`, `STEER_APERTURE`, `STEER_SKIN` |
| "Out" → "sixty-five" + 0.5 | S4a LEDGER | the 100×100 grid counts up to 10,000 SPARKS; 65 turn blue on "sixty-five" | `PC_V1.ledger`, `SHARED.sparks.slowLabel` | `BLUE_DUR` (a-crt) |
| → "They" | S4b MACRO | into the phosphor: one slow (blue) spark ringed among the fast; 65 IN 10,000 ARE SLOW on a black band | `SHARED.sparks.slowLabel` | `MACRO_AFTER`, `MACRO_APERTURE`; `MACRO` (a-crt: the window in cells per aspect, the band, the label size) |
| "They" → "seconds" | S5a HANG | the CRT from the right, the stopwatch hanging beside it; fast fly, slow hang | `SHARED.sparks.fastLabel/slowWait` | `WATCH_HOOK`, `WATCH_LEAD` |
| "seconds" → "fly" | S5b WATCH | the stopwatch close (a-art `Stopwatch`): the sweep hand starts on "They" and jumps in fifths of a second | – (dial numerals only) | `WATCH_LEAD` |
| "fly" → "Ten" | S5c BURST | the CRT: the slow ones fly; THAT WAIT IS OUR TIME TO STEER | `PC_V1.burst` | – |
| "Ten" → "Make" (L12) | S6a ROUNDS | opens exactly on BURST's last frame (`burstEnd()`: no jump cut, the screen changes under a still camera); THIS ROUND → NEXT ROUND; on "make" the push onto the counts: 10,000 → 10,000 STEADY | `PC_V1.rounds`, `SHARED.sparks` | `PUSH`; `COUNTS` (the screen rect pushed onto) |
| → "Make" (L13) | S6b SIX | from the right: the push on "six" onto 10,006 SAFE; without the slow 9,941 IT DIES OUT; back (WITH THEM BACK · WAITS FOR THE SLOW ONES) | `PC_V1.rounds` | `LIFT_DUR`, `BACK_LAG` (a-crt) |
| → "Now" | S6c SIXTY-FIVE | the push on "sixty-five" onto 10,065; the slow lifted away, the extras fill the holes: still 10,000 · THE FAST ONES ALONE · IT KEEPS GOING (held still to "own") | `PC_V1.rounds`, `SHARED.sparks.gone` | `REFILL_DUR` (a-crt) |
| "Now" → end | S7 BLINK | into the tube as the chain doubles; on "blink" the middle of the tube fills the frame and whites out; the lyric turns to ink on the white | – | `BLINK_FLASH` |

Every v1 shot's camera is `camera(shot, t, aspect)` in `v1.ts`; CRT shots are built with `frameScreen(rect, …)` (a canvas rect of the tube, seen from a direction, fitted, lifted so the lyric sits under it). 9:16: `P_LIFT`, `P_LYRIC`, `P_DIR`. Light: `FILL`, `POOL_LUX`, `POOL_ANGLE`; `subject()` says where each pool lands. The CRT canvas resolution: `CRT_RES`.

All CRT shots keep the tube high in frame so the lyric sits on the bezel and panel under it (`lift` in each `frameScreen` call; 9:16 `P_LIFT`); the CRT's own captions stay inside its safe area (`SAFE` in a-crt).

**Recipes.**
- Change any word: `copy.ts` (`PC_ROOM` for the room's plates and poster, `PC_INTRO`, `PC_V1`; canvases built at setup refresh on reload).
- Move a hit: the named constant in the shot table (positive = later).
- A CRT screen's timing: the keys in `a-crt.ts` (each keyed to a `V1Times` word).
- The room looks too bright or too flat: per shot, `SHOT_LIGHT` (intro) or `FILL` / `POOL_LUX` (v1), then the grade block in `update()`; the whole room, `LIGHT` / `POOL` / `CEIL_GLOW` / `PROBE` at the top of `heroes/pc-room.ts` (those change every builder's shots that opt in).
- Reframe a CRT shot: its case in `camera()` (v1.ts): the screen rect (`FULL`, `COUNTS`, or your own canvas px), the direction it's seen from, `margin`, `lift`.
- Move the stopwatch: `WATCH_HOOK` (where its hook enters the panel).

**Re-render** (dev server at 127.0.0.1:5178; Node 22):
```bash
npx tsx render/frames.ts --video pc-3d --at 2.0,6.0,10.5,15.5,19.8,22.0,24.5,28.0,32.0,35.4 --out /tmp/intro --sheet
```
```bash
npx tsx render/frames.ts --video pc-3d --at 38.6,41.2,42.7,44.5,47.0,49.5,52.0,54.0,56.5,58.3,59.6,60.3,62.5,64.5,67.5,69.5,71.9,74.0,76.0,78.2,79.0,79.8 --out /tmp/v1 --sheet
```
Add `--w 1080 --h 1920` for 9:16. Fit QA: `npx tsx render/qa-fit.ts --video pc-3d --from 0 --to 80.2` (and `--w 1080 --h 1920`).

## B · DEF + HOOK + FINAL (builder B)

**Files.** `sections/def.ts` (DEF: shots in `build()`, chosen by frame time in `shotAt()`, tweakables at the top), `sections/hook.ts` and `sections/final.ts` (thin: both run the shared shot kit), `sections/hook-shots.ts` (the HOOK's and FINAL's shots, cameras, grade, HUD and lyric looks; tweakables at the top), `sections/hook-set.ts` (`buildSet(ctx)`: A's room + THE GAUGE in `room.slots.gauge` + the AI MIND twin in `room.slots.gaugeAI` + the operating manual on the desk + a warm desk lamp over it (`set.deskLamp(lux)`, off unless a section turns it on; `DESK_LAMP`), and the ONE film-wide timeline for the gauges and the manual: `schedule()` / `scheduleManual()`; pc-d's build and pc-e's v3/outro use it too), `sections/hook-time.ts` (every word time, by line text: `defTimes`, `hookTimes(ctx, 'hook' | 'final')`), `sections/def-manual.ts` (`PcManual`: the binder spread, marks, the slide rule). The hero is `heroes/pc-gauge.ts`.

**Words.** `copy.ts` › `PC_GAUGE` (the gauge's plates and dial print), `MANUAL` (every word on the manual spread and the slide rule), `HOOK` (the HAIR flag names), `FINAL` (F-PULL's tags: NO RED LINE on the AI MIND dial; in 9:16 also RED LINE · 10,065 over `SHARED.gauge.inAdvance` on the reactor's). Shared: `SHARED.gauge` (titles, SAFE/GONE, CALCULATED IN ADVANCE), `SHARED.define`, `SHARED.sparks.hair` (59 IN 10,000), `SHARED.curses`.

**THE GAUGE** `heroes/pc-gauge.ts` (shared; full API in the header). Centimetre model, origin at the housing's back centre, +z out; mount with `{ scale: ROOM_SCALE }` (0.015: 0.48 × 0.81 m) on `room.slots.gauge`.
- `PcGauge.create(cin, { ai?, spill?, scale? })`: `ai` = the AI MIND twin (blue plate, never a red line).
- Timeline (call in setup, any order; `update(t)` is pure): `power(t0, dur, tOff)`, `set(t, v)`, `count(t0, t1, from, to, ease?)`, `slam(t, to, dur)`, `kick(t, amp)`, `hum(t0, t1, amp)`, `lamp('safe'|'gone', t0, t1)`, `paint(t0, t1)` (the red line at 10,065), `pointers(t0, [{ v, color }], t1)` (set-point flags), `backlight(t0, level, t1)` (the dial's own lamp).
- Reads: `value(t)`, `needle(t)`, `angleOf(v)`, `dialPoint(v, r)`, `anchor('center'|'top'|'title'|'nixies'|'dial'|'hub'|'needleTip'|'redLine'|'safe'|'gone')`, `light`.
- The dial: 9,000 – 11,000 over 270°, 10,000 at 12 o'clock (`GAUGE.dial`); so 10,006 and 10,065 are ≈8° apart (the hair).

| time | shot | what | copy | constants |
|---|---|---|---|---|
| ≈80.1 → "That's" | DEF PAGE-IN | out of v1's whiteout onto the open manual | `MANUAL` | `WHITE_IN` (def.ts) |
| "That's called prompt critical." | DEF TERM | push onto § 4.2 PROMPT CRITICAL; the page lit by the warm desk lamp, the hall dimmed. PAGE-IN … CRIT are ONE camera path (`readCam` in def.ts: each leg starts where the last rests) | `SHARED.define.term`, `MANUAL.section/lead` | `READ_DIST`, `PAGE_IN_END`, `DESK_LAMP_LUX`, `MANUAL_HALL`, `MANUAL_PLACE_L` (16:9: the typed slip in the page's top margin, so the heading reads whole while it's defined; round 3) |
| "Prompt, as in right now." | DEF PROMPT | row 1; red china marker under RIGHT NOW on "right now" | `SHARED.define.prompt`, `MANUAL.promptNote` | `MOVE_LEAD`, `MOVE_DUR`; marks: `MARK_LEAD`/`MARK_LAG` (hook-set.ts) |
| "Critical, as in it won't stop." | DEF CRIT | row 2; marker under IT WON'T STOP on "won't stop"; after "stop" an eased lift off the page, at rest by the cut | `SHARED.define.critical`, `MANUAL.criticalNote` | same, `LIFT_OFF` |
| "Curse two." / "Narrow margins." | DEF LAMP | A's REACTOR panel: NARROW MARGINS strikes on "Narrow" | `SHARED.curses.lamps` | `LAMP_LAG`, `LAMP_FRAME_H`, `LAMP_PLACE_P`, `LAMP_AIM_X` (16:9: the plate's S inside the frame) |
| "How close is safe to gone?" | DEF GAUGE | push onto THE GAUGE; its tubes strike before "safe" | `PC_GAUGE` | `POWER_LEAD`, `POWER_DUR` (hook-set.ts) |
| "Ten thousand sparks make ten thousand and six." | HOOK NIXIES / FINAL F-OPEN + F-NIXIES | the tubes tick 10,000 → 10,006 from "make", landing on "six" | — | `SIX_LAG`, `AP_NIXIE`, `NIXIE_P` (9:16: the lens's distance and how much of the drift it keeps, so all five tubes fit the tall frame; the 6 was half off the right edge) |
| "Safe." | HOOK SAFE / FINAL F-SAFE | the whole gauge (hook) or the lamp close (final): SAFE lights green | `SHARED.gauge.safe` | `WHOLE_H`, `F_SAFE_H`, `LOW_UNDER` |
| "…ten thousand sixty-five." | HOOK RUN / FINAL F-RUN | the run up to 10,065, landing on "five"; SAFE goes out; the camera's one move onto the tubes rests RUN_LAND after "sixty-five" | — | `SIXTY_FIVE_LAG`, `RUN_LAND` |
| "Gone." | GONE | two frames of white; GONE strikes; the needle is kicked off the scale and rings back; the camera holds a slow push (no shake) | `SHARED.gauge.gone` | `GONE_FLASH_FRAMES`, `GONE_FLASH_FALL`, `GONE_PUSH`, `GONE_KICK` |
| "Prompt critical…" / "A hair between safe and gone." | HAIR | dial macro: the SAFE flag (10,006) on "Prompt", the GONE flag (10,065) on the second "prompt", each NAMED on a chip as it lands (each chip lifts on its word, "safe" / "gone"); the bracket `59 IN 10,000` on "hair" | `SHARED.sparks.hair`, `HOOK.safeFlag/goneFlag` | `AP_DIAL`, `BRACKET_DUR`, `FLAG_NAME_LAG` |
| "For a reactor, the math tells you where that line is." | HOOK MATH | TABLE 4-1 and the slide rule under the desk lamp (slide runs, cursor settles, 10,065 circled on "math"), a slow push | `MANUAL.table/rows/redLine` | `MATH_PUSH`, `MATH_DESK_LUX` |
| same line, from MATH_CUT_LEAD before "where" | HOOK LINE | a CUT (was a whip-crane) up to the whole dial framed high, the lyric on ONE row under its face (16:9; 9:16 the dial's upper half): the red line brushed on at 10,065 from "where" to "line"; `CALCULATED IN ADVANCE`; a slow creep in, at rest by "But" | `SHARED.gauge.inAdvance` | `MATH_CUT_LEAD`, `PAINT_LEAD`, `PAINT_LAG`, `LINE_CREEP`, `DIAL_HIGH_H/TOP/PLACE/WIDTH` |
| same line (final) | FINAL F-LINE → F-DIAL | the whole brushed stroke in close-up (16:9 high in frame, the lyric's row under it; 9:16 along the stroke in macro), drifting down it; a CUT (was a fast pull-back) F_LINE_CUT_LEAD before "where" to the whole dial, held still (F-PULL starts from exactly that pose) | — | `F_LINE_H`, `F_LINE_CUT_LEAD`, `DIAL_HIGH_*` |
| "But nobody knows the line for an AI mind." (111.5–116.9) | HOOK AI-MIND | a matched CUT on "But" from LINE's last pose to the same framing on the AI MIND twin: the same dial, dark, needle on its rest pin, and no red line; its tubes strike on "knows" and its needle swings up to 10,000 (then creeps to 10,022); ONE slow pull back (from AIM_PULL_FROM after "knows" to AIM_PULL_LAND before "AI") onto its blue AI MIND plate, tubes and dial (9:16 the whole twin; 16:9 can't hold all 0.81 m without the lit neighbours), sharp; a tiny creep to the end; the twin goes dark after the cut, back on 10,000 | `SHARED.gauge.aiTitle`, `PC_GAUGE.aiLow/aiHigh` | `AIM_PULL_FROM/LAND`, `AIM_CREEP`, `AIM_H`, `AIM_TOP(_P)`, `AIM_RIGHT`, `AIM_SIDE_P`, `AIM_UNDER(_P)` (hook-shots.ts); `TWIN_STRIKE_LAG/DUR`, `TWIN_WAKE`, `TWIN_HOOK_CREEP_TO`, `TWIN_HOOK_OFF` (hook-set.ts); `NEEDLE_WAKE_DAMP` (pc-gauge.ts) |
| same line (final) → 261.7 | FINAL F-PULL | back and across to a HOLD with both dials whole in one frame: the reactor's red-lined dial beside the AI MIND's blank one (the twin strikes on "knows" and creeps; no line, no lamp). On "line" (9:16) the reactor's tag `RED LINE · 10,065 / CALCULATED IN ADVANCE`; on "AI" the blue ring and `NO RED LINE` (16:9 right of the twin, 9:16 above it) | `SHARED.gauge.aiTitle`, `FINAL` | `PULL_LEAD`, `HOLD_H`, `HOLD_HP`, `HOLD_RIGHT(_P)`, `HOLD_TOP_P`, `PULL_PLACE_P`, `RED_TAG_LAG`, `AI_TAG_LAG`, `AI_CREEP_TO`, `FINAL_BACKLIGHT` |

**Recipes.**
- Change a gauge reading or when it moves: `schedule()` in `hook-set.ts` (every call keyed to a word in `hook-time.ts`; the leads/lags are named at the top).
- The red line's place: `GAUGE.redLine` in `heroes/pc-gauge.ts` (the dial's range: `GAUGE.dial`); its brush timing: `PAINT_LEAD` / `PAINT_LAG`; width/length in `buildDial` (the stroke).
- The whiteout on "Gone.": `GONE_FLASH_FRAMES` / `GONE_FLASH_FALL` (hook-shots.ts).
- "Safe." / "Gone." and the line after them: the hook's and final's looks set `clearFirst` (kit/lyrics.ts), so the next line waits until the short one has risen clear; keep it.
- A whole dial with the lyric under its face (16:9): `dialHigh()` and `DIAL_HIGH_H` (frame height) / `DIAL_HIGH_TOP` (its top above the dial centre) / `DIAL_HIGH_PLACE` (the lyric's row) / `DIAL_HIGH_WIDTH` (one row). Check the row sits between the face and the SAFE/GONE lamps.
- The hook's "Ten thousand sparks make…" rows (16:9): `TEN_K_WIDTH` in hook-shots.ts (0.485, on NIXIES, SAFE, RUN and the F- twins) breaks each line after MAKE, so "AND SIX." / "SIXTY-FIVE." never stand alone. Keep it over "TEN THOUSAND SPARKS MAKE" (0.46 of the frame) and under "…MAKE TEN" (0.51); 9:16 uses `lookP` (the kit default).
- The final's last image (both dials) and its tags: `holdFrame()` + `HOLD_*`; the tags' words in `FINAL`, their timing `RED_TAG_LAG` / `AI_TAG_LAG`, their layout in `pullTags()` (sizes per aspect at the top of it).
- The manual's warm light: `DESK_LAMP` (colour, where it hangs) in hook-set.ts; how strong per section: `DESK_LAMP_LUX` + `MANUAL_HALL` (def.ts), `MATH_DESK_LUX` (hook-shots.ts).
- Glare on the dial glass: `DIAL_GLASS` in heroes/pc-gauge.ts (spec 0 and a soft coat; raise them only with a macro frame to check).
- The room's reflections and ceiling: `ROOM_ENV` / `CEILING_GLOW` (def.ts, hook-shots.ts: pc-room's roomEnv / ceilingGlow); the final's dark room takes the hall's reflections only (`FINAL_ROOM_ENV`: they go dark with its tubes), no ceiling glow.
- A fast move that strobes bright lamps into rings: slow it or cut instead (the user's rule: no whips unless the music hits one); a short shutter for that stretch is the fallback, never more samples.
- A camera: each shot's `cam()` in `hook-shots.ts` (hook/final) or `def.ts`; whole-gauge frames come from `wholeGauge()` / `wholeGaugeAt()` (`WHOLE_H`), the tubes from `nixieCam()`. Every shot has 16:9 and 9:16 branches.
- Where the lyric sits: each shot's `look` / `lookP` in `hook-shots.ts`; def's in its `lyrics()` hook (over the manual the spoken line uses the printout strip so it never prints into the page; in 16:9 it hangs at `MANUAL_PLACE_L`, above the § 4.2 heading).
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
| start → "In this reactor" | S1 LAMP3 | the curse panel, most of the way in on FEEDS ITSELF: one slow push that rests just after "feeds" (it lights on the word), then focus racks to its label | SHARED.curses | `LAMP_WARM`, `LAMP_LIFT`, `LAMP_SHOT`, `LAMP_PUSH_FROM`, `LAMP_PUSH_REST` |
| "In this reactor" → "like" | S2 WATER | the case on its stand in the room → the face by "water" (tag COOLING WATER from "cooling") → a slow push close on the boiling ("boils") → BRAKE: GONE (red) on "gone" → back out as it runs hotter, from just before "gone"; three-quarters from the right throughout, the case's spot rising over the first move while the room's fill eases down (sweep 7: square-on under the even fill, flat strips). 9:16's close frame sits higher (`BOIL_NEAR_P.lift`), so the plinth's brass plate, wider than that frame, drops out below it on the push and comes back whole on the pull (it sat cut off at both sides under the lyric); its push and pull are longer to stay calm with the extra travel (`BOIL_NEAR_P.push`, `.pull`, `.backLift`) | V2.water, V2.gone | `WATER_LOW`, `S2_HOT`, `TAG_FUEL`, `CLOSE_GLASS`, `FACE_LAND`, `BOIL_PUSH`, `BOIL_NEAR_P`, `GONE_PULL`, `S2_VIEW`, `S2_KEY`, `CORE_KEY` |
| "like" → "Curse four" | S3 FIRE | the manual, FIG. 3: panel 3a (sprinklers ON) → a slow tilt to 3b round "switches off" (the fire has turned the valve OFF); 9:16 shows the page | V2.fire | `S3_FRAMES`, `S3_TILT`, `MANUAL_AT` |
| "Curse four" → "To stop it" | S4 LAMP4 | the curse panel, most of the way in on COMPLICATIONS: one slow push that rests just after the word (it lights on "Complications"), then focus racks to its label | SHARED.curses | `LAMP_WARM`, `LAMP_LIFT`, `LAMP_SHOT`, `LAMP_PUSH_FROM`, `LAMP_PUSH_REST` |
| "To stop it" → "But each rod" | S5 RODS | the rods come down from "lower", all the way in by "in", dark by "dark"; seen three-quarters from the right (sweep 7: it was square-on, flat bars), one slow push, the case's spot raking from the left | – | `RODS_HALF`, `RODS_VIEW`, `CORE_KEY` |
| "But each rod" → "Clever" | S6 TIP | one rod close: lifted to show the BRAKE ("rod") and the red SPEED-UP TIP ("tip"); flares on "speeds it up" | V2.absorber, V2.tip | `TIP_SHOW`, `TIP_FLARE`, `CORE_KEY` |
| "Clever" → "But slam" | S7 PAPER | the manual, FIG. 7: PULLED OUT beside ALL THE WAY DOWN; the stamp on "paper"; in to ALL THE WAY DOWN on "all the way" (one slow push round the words) | V2.paper | `S7_FRAMES`, `S7_PUSH` |
| "But slam" → end | S8 SLAM | the rods slammed on "slam", the red tips go down first and the sparks round them flare; the camera makes one slow move down to the bottom (no jolt), three-quarters from the right | – | `SLAM_A`, `SLAM_B`, `SLAM_FLARE`, `SLAM_VIEW`, `CORE_KEY` |

**The core cutaway (`heroes/pc-core.ts`, shared: D's build and drop use it).** cm; origin on the floor under the model; +z out of the cut face (z = 0). `const core = await PcCore.create(cin, { stand: CORE_AT.stand })`, then `core.group.position.set(CORE_AT.x, CORE_AT.y, CORE_AT.z)`, `scale.setScalar(CORE_AT.scale)`. Every sub-frame: `core.pose(t, state)` with any of `power` (0 cold · 1 running · 6+ runaway), `bias` (−1 = pooled at the bottom), `glow`, `whiteHot` (0..1 front from the bottom), `water` / `boil` (per fuel channel or one number), `rods` (0 OUT: the brake above, the red tip in the top of the core … ≈0.7 the tip in the bottom … 1 IN; per face rod or one number), `rodsBack`, `flare` (the tips' speed-up), `xenon` (a grey blanket on TOP), `plate` {lift, tilt, roll}, `pop`, `steam` (a raymarched cloud out of the top, lit from below by the core's own glow; the drop), `shake`, `sparks`, `glass`, `lit`, `frame`. Read it with `anchor(name, i)`, `tip(i, u)`, `rodY(u)`, `reaction(x, v)`, `view(name, aspect, i)`. Dimensions: `CORE`. Tweakables at the top of the file (`ROD_FINISH`: the absorber's satin steel and the tip's red enamel under clear lacquer, `tipShade` keeps the red from clipping flat in a key; `BLOCK_CHAMFER`: the blocks' edges and groove lips that catch a raking light; `WATER_BRAKE`, `ABSORB`, `TIP_BOOST`, `XE_DEPTH`, `HEAT_SHOWN`, spark counts; white-hot's dark block joints `HEAT_WHITE`, `HEAT_SEAM`; the steam's height, rise, density and light `STEAM_TOP`, `STEAM_RISE`, `STEAM_SIGMA`, `STEAM_LIGHT`, `STEAM_REACH`, `STEAM_MS`, `STEAM_AMB`, `STEAM_WHITE`; its shape lives in `STEAM_VOL_FRAG`'s `density()`).

**Lyrics and composition.** v2's lyrics sit low in every shot (so a line handed across a cut never jumps); every camera is composed to keep that band clear: the core shots raise their subject (`LYRIC_LIFT`, per-shot `lift` in `onCore`), the lamp shots use `LAMP_LIFT`, the manual's regions are `S3_FRAMES` / `S7_FRAMES`, and the tags never come below the band (`LYRIC_TOP` in v2-art.ts). 16:9's FIG. 7 puts the lyric low-left over the binder's open board (`lyrics()`).

**The rods shots' light (sweep 7).** S5, S6 and S8 light the core with `CORE_KEY` (v2.ts): the museum's spot on the exhibit, low and wide on the LEFT in front of the cut face (core cm from the face's centre), raking across it so each rod shows a gleam down its steel and its red enamel falls off to the right, with the room's even fill at `CORE_KEY.fill` (0.5) so the exhibit sits in its own light. The cameras look from the RIGHT (`RODS_VIEW`, `SLAM_VIEW`; S6 was already 26 → 18), across the light. Keep the lamp low and wide: higher or nearer the face, its mirror gleam lands on the face's left edge and the glass case and blooms (tried: [-90, 85, 70] and [-95, 30, 75]). The rods' finish and the blocks' chamfer are pc-core's `ROD_FINISH`, `BLOCK_CHAMFER` (every core shot). **S2 WATER** takes the same lamp (`S2_KEY`: lux 6, aimed 20 cm below the centre at the water, lamp a little higher at [-130, 70, 60], so the red tips parked in the top of the core sit in the cone's soft edge; aimed at the centre their lacquer's gleam blew out) and rises over the first move, the case in the room → the face, as the fill eases from 1 to `CORE_KEY.fill` (the wide keeps the hall's even light; under the full fill the key greyed the darks: tried and reverted in window 3). Its cameras are `S2_VIEW` (face 24°, near 22°, back 18°, all from the right; they were 14, 12, −10).

**The core's materials (sweep 7, pc-core.ts, every core shot).** The water (`WATER_LOOK`): the face of each column deepens from the surface down (`deep`, vertex colours), the bore's curve darkens its edges (`bore`), a thin bright line inside each edge is the liner's lip seen through it (`lip`), and its own glow is `glow` × the old (it read as flat saturated blue strips). The xenon (`XE_BODY`): five soft layers at `z` from 1.2 cm inside the face to 1.6 cm in front, so the rods sit IN the haze as in a gas; its sides and top feathered (`side`, `top`: it was one card with straight cut edges); its billows lit from the upper left (`relief`). The curved shell (`SHELL`, its own heat patch `heatPatch(…, shell = true)`): brick-bonded staves in courses of `CORE.block`, their joints dark in the albedo and glowing from within like the face's joints (`jointCool` where it runs cool), the blocks a mottled cooling crust with an ember glow (`ember`), warm patches (`patch`) and fine glowing cracks (`crack`, `crackScale`) where it runs warm. Its geometry sits in the model's cm so the heat map reads at each height (placed with the mesh, it read the bottom row's heat all the way up: the flat orange slab in D4).

**Recipes.** The room's light in v2 (as the rest of the film): `ROOM_ENV`, `CEILING_GLOW` at the top of v2.ts. The drop's steam taller or thinner: `STEAM_TOP` / `STEAM_SIGMA` in pc-core.ts (D's frames 181–190 to check; v2 never sets steam). Move a hit: change the word in `v2-time.ts` or the lead in the constant named in the table. Change a tag's words: `copy.ts` › `V2`. Change the manual's art: `v2-manual.ts` (`drawFire`, `panel`, `flame`, `loop`, `drawRod`, `rodPanel`, `drawStamp`); its words are `V2.fire` / `V2.paper`. FIG. 3's riser and valve stand `RISER_IN` px in from each panel's right edge so the valve's dial plate (`DIAL`) stays inside the panel's frame (it used to poke out, the frame line running through SPRINKLERS / ON / OFF); FIG. n and its title are laid by `figTitle` with `FIG_GAP` between them. Re-render: `npx tsx render/frames.ts --video pc-3d --at 117.3,121.8,124.0,126.2,129.0,133.0,135.5,139.0,142.2,144.6 --out /tmp/v2` (+ `--w 1080 --h 1920`). Fit QA: `npx tsx render/qa-fit.ts --video pc-3d --from 115.7 --to 146.3` (both aspects).


## D · BUILD + DROP (builder D)

**Files.** `sections/build.ts` (the section: `shotAt()` picks the shot from the FRAME's time; the night as pure functions of t: `powerAt`, `chartAt`, `rodsAt`, `countAt`, `guardAt`; the room, core and gauge poses; every camera in `update()`'s switch; `poseHand()`; the HUD placards; the lyric looks), `build-time.ts` (every hit keyed by line text + word, FB seconds only as fallbacks; the drop found from the loudness envelope: `DROP_LEVEL` 0.75, `DROP_HOLD` 0.08 → 178.23; the drop's phases on the recording's downbeats), `build-art.ts` (canvases: the test sheet `SheetArt`/`SHEET`, the manual's fold-out plate `PlateArt`/`PLATE`, the strip-chart ink `chartDraw`, museum `placard`s, `engravedPlate`, the timer's `dialFace` and `digitStrip`), `build-timer.ts` (`SplitTimer`: the rod clock + millisecond counter in A's `room.slots.timer`), `build-hand.ts` (`OperatorHand`: No. 02's hand in a sleeve, placed by CONTACT: pads on the guard's edge, then the heel on the cap). Words: `copy.ts` › `BUILD` (+ `SHARED.night`, `SHARED.room`, `SHARED.curses`). Built on B's `buildSet` (A's `PcRoom` = world in metres, THE GAUGE at ROOM_SCALE, its twin, B's manual) and C's `PcCore` at `CORE_AT` (60 cm stand, scale 0.01).

**The night's numbers on screen:** RODS IN rolls from `RODS_FROM` (23, never read while it spins) through 15 on "fifteen" to 8 on "eight" (no total rod count anywhere). The gauge (`GAUGE_NIGHT`): 9,988 stalling (SAFE lit) → 10,000 as the rods come out → 10,035 by the last "climbing" → creeping on after the stop → 10,063 when the drop hits → slammed to the stop pin, GONE lit (B powers it off at the v3 start). The wall clock reads 01:23:40 on "stop!" (outside fact: about 01:23 local). The rod clock runs 1 s per second from "stop!" (one turn = 18 s, `ROD_TRAVEL`); the core model's rods run on `ROD_MODEL_TRAVEL` (13.5 s, schematic) so the red tips reach the hot bottom on "hottest", and stick at `RODS_STUCK`.

| time (word) | shot | what | copy | constants |
|---|---|---|---|---|
| start 146.2 → "safety" | S0 CLOCK | the wall clock over UNIT 4 at night, a slow tilt | – | `clock` in the room state |
| start → "safety" (9:16) | S0 | 9:16: the clock over UNIT 4, both whole; the read-along strip on the dark wall above them (`place: 'high'`); v2's last line ("...the speed-up tip.") is gone by the cut into it (v2 `lyrics()` `goneBy`, `HANDOFF_HOLD`: it lingered low across UNIT 4's big letters, mv-sweep-5) | – | `S0_P_MID`, `S0_P_H` |
| "safety" → "The reactor's" | S1 CLIPBOARD | the test sheet; push onto SAFETY TEST | `BUILD.sheet`, `SHARED.night.test`, `SHARED.room.date` | `SHEET` |
| "The reactor's" → "The test has" | S2 STALL | the core: C's xenon haze in the top (soft layers round the rods, pc-core `XE_BODY`), embers pooled low; placards 1 XENON, 2 STILL BURNING; three-quarters from the right in one slow drift, under the case's spot (sweep 7: square-on, the xenon a flat grey card) | `BUILD.stall` | `RODS_BEFORE`, `STALL_GLOW`, `STALL_FLARE`, `CORE_RAISE_L/P`, `STALL_VIEW`, `TIPS_KEY` |
| "The test has" → "So" | S3 ATTEMPTS | strikes on "failed", "three", "times"; ATTEMPT 4 stamp on "fourth" (a flash; the camera holds) | `BUILD.sheet.attempts`, `SHARED.night.attempt` | `SHEET.stamp` |
| "So" → "The rules" | S4a RODS | the rod board: dials flick out one by one; placard ONE DIAL = ONE BRAKE ROD (16:9: pulled back and lifted so the strip sits under BRAKE ROD POSITIONS) | `BUILD.rods.key` | `RODS_FROM`, `countAt()`, `S4A_LIFT` |
| "The rules" → "The power's" | S4b COUNTER | RODS IN (its plate in frame) over the rule plate: past 15 on "fifteen" (plate glows red), 8 on "eight" | `SHARED.night.rule`, `rodsIn` | `countAt()`, `S4B_UP` |
| "The power's" → "Climbing" (2) | S5 CHART | the strip-chart pen climbs from the flat line; alarms start | `BUILD.chart` | `CHART_FEED`, `PEN2`, `INK_POWER`, `chartAt()` |
| "Climbing" (2) → (3) | S6 LAMPS | the four curse lamps overdriven under the lit curse sign; ALL FOUR CURSES AT ONCE | `BUILD.chart.allFour` | `SHUTTER_FAST` |
| "Climbing" (3) → "Press" | S7 HALL | down the hall from its left end at speed, red beacons, needles pegged | – | `HALL_LEFT` |
| "Press" → "Stop!" (gauge) | S8 STOP | low from the front-left across the desk (the board's lamps behind, the EMERGENCY STOP plate in front, one slow push): the hand is already reaching in at the cut and lands soft on the guard's lip right of the dome just after "Press"; the fingers flick the guard up and it flies open by itself (a damped swing, never through a finger); the hand comes up off the lip, cocks back over the dome, hangs a beat and strikes heel-first: the dome bottoms out on "stop!", the wrist squashes through, the weight leans in, the fingers trail and settle (r3: it used to swipe in, drag the fingers through the half-open guard onto the dome and lie flat on it for a second, seen from straight above) | `SHARED.room.emergencyStop` | `ESTOP_HAND` (reach, flick, clear, poise, strike, touch, lean, squash, recoil, trail), `S8_CAM`, `LIFT_DIR`, `PRESS_DIR`, `ESTOP_SHUT`; `PRESS_THUMB`, `PRESS_FINGERS`, `CURL_SHARE`, `WRIST_PIVOT` (build-hand.ts: the sleeve pivots at the wrist and keeps the forearm's line as the hand cocks back, poseHand's `wristBend`; it used to swing down through the desk), `ESTOP_DOME` |
| "Stop!" (gauge) → "The brake rods" | S8b GAUGE | THE GAUGE sings "Stop!" (its caps big; it arrives with the cut, never printed on the engineer's strip): the needle still creeping under the red line | – | `GAUGE_NIGHT`, `STOP_LOOK`, `STOP_HIDDEN` |
| "The brake rods" → "And" | S9 RACE | rod clock beside the millisecond counter (9:16: the clock, then across to the counter on "seconds") | `BUILD.timer`, `SHARED.night.rodClock` | `RACE_SLIP_W` (16:9 strip width: EIGHTEEN / SECONDS…), `RACE_PAN` (the one move across to the counter: from just before "eighteen" to just before "And", so it stays under 25 px a frame in 9:16 and the counter rests before the cut), `ROD_TRAVEL`, `TIMER` (build-timer) |
| "And" → "A brake" | S10 TIPS | rods coming down; red tips in the hot bottom on "first", flare on "hottest"; three-quarters from the right (sweep 7: it was square-on), easing round as it moves down to the bottom, the case's spot raking from the left; as the bottom turns white-hot ("first" → "hottest") the grade's bloom and halation ease down so the tips and the blocks' edges stay crisp (they haloed into a clipped haze) (the trailer's `c-hot` is cut from 173.5 in this shot) | – | `ROD_MODEL_TRAVEL`, `RODS_STUCK`, `TIPS_VIEW`, `TIPS_KEY`, `TIPS_GRADE` |
| "A brake" → drop | S11 PLATE | the manual's fold-out plate: BRAKE pedal pressed on "brake", the GAS needle into the red on "gas" | `BUILD.plate` | `PLATE_ON_DESK`, `PLATE_W`, `PLATE` |
| drop 178.23 → 179.41 | D0 GONE | THE GAUGE slammed past the red line to the stop pin; GONE strikes (flash) | – | `DROP_LEVEL`, `DROP_HOLD` |
| 179.41 → 181.69 | D1 WHITE | the core white-hot from the bottom up (blocks, dark seams, the red tips in the white); the water boiling to steam; the board behind dark; the model trembles, the camera holds (one slow pull back, no handheld shake anywhere in the build or the drop) | – | `DROP_GLOW`, `DROP_POWER`, `DROP_EXPOSURE`, `DROP_BLOOM`, `DROP_HALATION`, `DROP_SATURATION`, `DROP_SPARKS_HIT`, `DROP_SPARKS`, `LIGHTS_DROP`, `CORE_KEY`, `CORE_REACH`, `DROP_STEAM.flash`, `DROP_TREMBLE`; pc-core `WHITE_AMP`, `HEAT_SEAM` |
| 181.69 → 183.97 | D2 LIFT | the lid lifts 20 cm, the guide tubes jump, steam pours out | – | `lidAt()`, `UP_KEY`, `UP_REACH` |
| 183.97 → 186.25 | D3 OVER | three-quarter from low, the model's plinth and brass plate in frame: the lid thrown up (`LID_APEX`) and turning over, lit from below, against the dark board | – | `OVER_CAM`, `LID_APEX`, `DROP_STEAM.over`, `ALARM_DROP` |
| 186.25 → end − 0.7 | D4 DARK | the hall, every tube back on (dim; the supply catches with one soft eased sag, `HALL_CATCH`): the lid falls and lands upside down on the stuck rods (`LID_LAND` after the cut, a jolt; the tubes dip over a few frames, `LID_DIP`); the tubes fail one by one from the core outward, needles drop, lamps die; the core cools from white-hot to a burning red-orange from the cut (sweep 7: it stayed a small blown white blob in a snow of sparks), so its stuck rods and the upturned lid read in the dark; its curved shell cools as blocks: a dark mottled crust over glowing joints and cracks, hottest at the bottom (pc-core `SHELL`; it was a flat orange slab) | – | `LIGHTS_HALL`, `HALL_CATCH`, `LID_DIP`, `LID_LANDED`, `LID_LAND`, `failT()`, `HALL_COOL`; pc-core `SHELL` |
| last 0.7 s | D5 BLACK | black (v3 opens on the dark room) | – | `BLACK_HOLD` |

**Recipes.**
- Change any word: `copy.ts` › `BUILD` (canvases are SETUP: reload). The sheet's layout is `SHEET`, the plate's `PLATE` (build-art).
- Retime a hit: change the word it keys to in `build-time.ts` (e.g. `T.fourth`), never seconds. Shot cuts: `shotAt()` (frame time).
- The drop lands wrong: `DROP_LEVEL` / `DROP_HOLD` in build-time.ts (the first moment after "gas" the rms stays above the level).
- A camera: its `case` in `update()`'s switch; `fit(target, dir, w, h, fov, aspect, low)` fits a w × h subject (low = share of frame kept for the lyric); 9:16 variants are the `P ?` branches.
- The hand misses the guard or the cap: `poseHand()` (bottom of build.ts): the contact points are exact (`hand.solve` puts the pads/heel ON the target); tune `ESTOP_HAND` (its times are keyed to "Press" and "stop!") and the fingers/back directions `LIFT_DIR` / `PRESS_DIR`. The guard's swing is `guardAt()` (the flick to `liftTo`, then a damped swing with the flick's speed), the cap's push `capPressAt()`. Check with `npx tsx render/qa-contact.ts --video pc-3d --from 164.5 --to 166.65 --fps 30` (both aspects): while the guard is shut (`ESTOP_SHUT`) its whole inside counts as solid, so no finger can reach the dome through it.
- The room's light per shot: `SUBJECT_X` (which instrument the tube pool sits over), `POOL`, `LIGHTS_NIGHT/ALARM/DROP/HALL`; each close shot's own pool from the panel light: `SHOT_LIGHT` (pc-a's a-cam `ShotLight`, lux at the subject, cone half-angle); pc-room's hall reflection probe and ceiling glow: `ROOM_ENV`, `CEILING_GLOW`.
- The drop too bright, flat or busy (mv-14 r2: the bloom and halation were what washed the blocks away; keep `DROP_BLOOM` ≈ 0.14 and `DROP_HALATION` ≈ 0.08, the white bottom's brightness is pc-core `WHITE_AMP`, its joints `HEAT_SEAM`, the snow of sparks `DROP_SPARKS`): `DROP_GLOW` (1.0 shows the most blocks and seams, 1.8 the most heat), `DROP_EXPOSURE`, `DROP_BLOOM` (the halo round the white core); the core's key and the lid's uplight `CORE_KEY`/`UP_KEY` and their reach `CORE_REACH`/`UP_REACH` (short keeps the board behind and the ceiling dark); after the hit the board browns out (`ALARM_DROP`, the annunciator, curse sign and lamps in the `rs` block). The steam itself is pc-c's (pc-core `STEAM_*`); D sets only how much (`DROP_STEAM`).
- The lid: `lidAt()` (lift, turn, fall); where it lands is `LID_LANDED` (lift chosen so its lowest point rests on a stuck rod's top: re-derive with the arithmetic in the note `docs/progress/14-notes/pc-d.md` if the rods' `RODS_STUCK` or the plate's size changes).

**Re-render** (dev server at 127.0.0.1:5178; Node 22):
```bash
npx tsx render/frames.ts --video pc-3d --at 147.0,148.9,150.6,154.6,156.0,160.9,162.6,163.6,164.3,165.9,166.9,169.0 --out /tmp/build --sheet
npx tsx render/frames.ts --video pc-3d --at 173.2,175.4,177.9,178.5,180.4,183.0,185.2,186.0,187.6,189.5,190.5 --out /tmp/build-b --sheet
```
Add `--w 1080 --h 1920` for 9:16. Fit QA: `npx tsx render/qa-fit.ts --video pc-3d --from 146 --to 191.2` (and `--w 1080 --h 1920`). If other builders' saves keep reloading the dev server, build a snapshot (`npx vite build --outDir <scratch>/dist`, `npx vite preview --outDir <scratch>/dist --port 5191`) and pass `--base http://127.0.0.1:5191`.

## E · V3 + OUTRO (builder E)

**v3** (190.82–235.60 on screen; `video.ts` holds v3 until "Shut it down." ends) is in A's control room, dark after the drop (lights 0, emergency 1), built with B's `sections/hook-set.ts` `buildSet(ctx)` so both gauges read the same as everywhere else. **outro** (261.66–292.0) switches medium: a steel-engraved hardware-catalogue page under a warm kitchen lamp. Words: `copy.ts` › `V3`, `OUTRO` (+ `SHARED.curses`, `SHARED.teakettle`, `SHARED.endCard`). Word times: `sections/v3-time.ts`, `sections/outro-time.ts` (the outro's music events come from the loudness envelope).

### v3 shots (`sections/v3.ts`; shot = `shotAt()` by the frame's time; each cut is keyed to its line's first word)
| time | shot | what's on screen | files | copy | constants (top of v3.ts unless noted) |
|---|---|---|---|---|---|
| 190.8 | S1 DUMB | REACTOR panel, four amber lamps steady; its tile's CAN'T THINK / CAN'T PLAN / CAN'T LIE light on think / plan / lie; held, then ONE slow move in to the two typed slips taped in its empty column, held (no handheld) | v3.ts, v3-slips.ts | V3.dumb | EMERGENCY_AT, EMERGENCY_STRIKE (the emergency lamps catch once softly and swell: pc-room `softStrike`), PHRASE_RISE, SLIP_LAG, S1_MOVE; SLIP (v3-slips.ts; question and answer each on up to two lines) |
| 198.4 | S2 POWER | across to the AI twin: it powers up in AI blue; CAN THINK / CAN PLAN / CAN LIE on "AI could do both" | v3.ts | SHARED.curses | POWER_RISE |
| 200.9 / 204.5 / 217.6 / 223.6 | S3a / S4a / S5a / S6a | one row of the AI twin along its length: the lamp lights on the sung question, its WORSE tile clunks on (focus racks lamp → tile; the camera drifts once, no kick; a shot shorter than `LAMP_DRIFT_DUR` drifts less, so all four move at one speed) | v3.ts | SHARED.curses | LAMP_LAG, WORSE_LAG, LAMP_RISE, AI_LAMP, LAMP_SHOT, LAMP_LYRIC, LAMP_DRIFT_DUR |
| 201.5 | S3b RACE | the CRT: SPARKS (v1's chain, STEPS) against AI CHIP (a clock band, SWITCHES 1,000 per step); SHOWN ABOUT A MILLION TIMES SLOWER, then 1,000 SWITCHES FOR EVERY SPARK STEP on "reaction" | v3-race.ts | V3.race | RACE (step, lead, ratio) |
| 205.4 | S4b CHART | the strip-chart: tilt up the long flat lines (3/2/1 MILLION YEARS AGO, APES GET BY), A LITTLE SMARTER (blue step), FARMS · WRITING · SCIENCE · SKIES (red jumps), fast feed, then grease pencil on the glass: AI: HANDY HELPER / TAKES OFF ON ITS OWN, THAT SMALL A STEP, ghost brackets with ?, WHERE? NOBODY KNOWS. 9:16's framing on the pens is wide enough that A LITTLE SMARTER and the years stay whole (`PENS_P`; at 0.26 m they ran off the right edge, sweep 2026-10-30) | v3-chart.ts | V3.chart | CHART (speed, blue/red pens, servo, yearsAt, apesAt, aiMark, ghosts, fastFeed; fastFeedP: 9:16's longer feed, so SKIES rolls out under "From handy helper"), MARKS_LAYOUT; CHART_LIGHT, CHART_KEY (sweep 7: a real warm key over the recorder pools on the pens' row, the paper falls off down the window and the pens throw soft shadows on it; the paper's own glow drops to `glow`; it glowed evenly, flat), CHART_FAR_PAD, CHART_FAR_P, PENS_P (9:16) (v3.ts); the lamp's place, cone and falloff: pc-room `CHART_KEY` |
| 218.6 | S5b PLANS | (sweep 7: rebuilt as a real drafting set: a dark-green self-healing mat with a printed cm grid, each cyanotype sheet a thin paper board with a white core, its tooth in the bump, masking tape across its corners; satin brass linkage bars with round ends and bevels, slotted steel pivot screws and washers, black crinkle-enamel brain boxes with a chrome bezel round the grille on brushed steel plates with corner screws, and each pen a black technical pen in a brass collar whose nib stands exactly on the paper. A pair's second arm rides `PLANS.stack` higher and each arm keeps to its own half of the sheet (`splitBySide`) with its elbow bent outward, so the arms never cross or pass through each other or the boxes; every pen-up hop is eased rest to rest and takes time in proportion to its length (`PLANS.travel`), the pen lifting and lowering over it) blueprints on the desk under the AI twin, each lit by a drafting lamp hung over it: AI No. 1 draws AI No. 2 (two arms) beside a dashed AI No. 1 FOR SCALE, then the arrow SMARTER; then AI No. 2, built big, draws AI No. 3 (four arms) with both pens beside dashed AI No. 1 and No. 2, arrow SMARTER STILL. Title block (DRAWN BY / SUBJECT / N.T.S. / SHEET k OF ?) and NOTES are printed from the start; each machine wears its name plate | v3-plans.ts | V3.plans | PLANS (sheets, machines, draw1/draw2, lift, colours, lamp, stack, travel, mat, paper, tape), BRASS, SHEET_LAYOUT, MACHINE_GROWTH (v3-plans.ts); PLANS_AT, PLANS_CAM, PLANS_PULL / PLANS_PULL_P (the slow pull back to both sheets; 9:16 goes further across, so takes longer, from before AI No. 1's line ends), PLANS_EASE_P (9:16's pull cruises: eased in and out over that share at each end, even in the middle, `cruise()`; it peaked at 34 px a frame) (v3.ts) |
| 224.7 | S6b SPECIMEN | the inspection window held still as its shutter rises on No. 03's grown organism; a CUT in to the museum label (SPECIMEN: AI · WIRING DIAGRAM: NONE · UNDERSTOOD: 0.000%) on the first "piece", held; it surges on "grown" as one slow pull back (to "nobody") takes in the whole specimen (mv-cam-c: was a push in and straight back out, 39/49 px/f, the label held 0.03 s; now one move, 24/30 px/f) | v3-grown.ts | V3.grown | SPEC (v3-grown.ts); GROW_DUR, SPEC_CUT, SPEC_MOVES, SPEC_WIN (v3.ts) |
| 230.4 | S6c STRANGE | the AI twin and the window, held still: lamps stutter, the organism twitches | v3.ts, v3-grown.ts | – | (stutter in roomState / Specimen.update) |
| 232.5 | S7a LEVERS | looking down on the row of brake-rod levers from the operator's side (BRAKE ROD POSITIONS above, BRAKE RODS · RAISE / LOWER in front): the hand is just in frame at the cut, nearly still; on "don't pull" it reaches over an arc and lands soft over one lever by "brake" (the wrist leads, its weight carries it a hair past and back); the fingers curl toward the knob through "rods" as if to take it, open again before "out", and the hand lifts calmly away: it lets them be | v3.ts, v3-hand.ts | — | LEVER_IN (the reach), LEVER_HOLD (the curl, the release, the way out), LEVER_K, HOVER, HOVER_CLEAR, HAND_YAW, ARM_A, FILL_A, S7A_CAM, S7_LYRIC_P |
| 234.2 | S7b OFF | one held frame low on the operator's left: the OFF lever and its engraved escutcheon (AI · MAIN POWER / OFF) in the lower middle, the AI twin's lamps, WORSE and CAN tiles above, the REACTOR's CAN'T tiles left. The hand comes in from the right, settles on the handle, closes; the throw starts on "Shut"; on "down" the AI twin goes dark (and its blue glow on the desk and hand); the reactor's lamps stay (dumb) | v3.ts, v3-hand.ts | SHARED.room.off, V3.off.power | HOOK_ARRIVE, THROW_LEAD, AI_DIE, ARM_B, ARM_FOLLOW, HOOK_FROM, HOOK_IN_FROM, HOOK_IN_EASE, HOOK_SEAT, AI_GLOW, S7B_CAM, AP_OFF; OFF_LEVER, OFF_PLATE, solveHook, SKIN, SLEEVE_LEN (v3-hand.ts) |

v3 ends with: lights 0, emergency 1, reactor lamps on and all three CAN'T tiles lit, AI dark (power, lamps, worse, tiles 0), off = 1, specimen shutter up (the organism dark). B's final opens on that room.

### outro shots (`sections/outro.ts`; one continuous camera)
| time | shot | what's on screen | files | copy | constants |
|---|---|---|---|---|---|
| 261.7 | O1 PAGE | the page on the table in the lamp's pool, the engraved kettle steaming on its gas ring; the camera settles onto the plate | outro.ts, outro-page.ts, outro-kettle.ts | OUTRO.head, folio, fig, blurb | OPEN_WIDE, OPEN_TILT, OPEN_LAND, KETTLE_YAW, KETTLE_PITCH |
| 263.8 | O2 PLATE | the testimonial prints in (the book's role on "top science adviser", the quote on "safe"); the whistle rises to "teakettle"; HUSH (the steam hangs); SLAM (it shrieks, the lid rattles, the whistle's flap lifts open) | outro.ts, outro-page.ts | SHARED.teakettle | PUFF_EVERY_EARLY, JET_RISE_FROM; STEAM, STEAM_CEIL (the plate's frame), FLAME (outro-page.ts); FLAP_OPEN (outro-kettle.ts) |
| 274.3 | O3 END | down the page to the end card; it prints in on beats 4, 6, 10 after the groove; held to the last frame (≈12 s) | outro.ts, outro-page.ts | SHARED.endCard | TRAVEL, END_BEATS, END_WIDE, LAMP_END_DIM |

### Recipes
- **Change any word**: `copy.ts` › `V3` / `OUTRO` (SETUP strings: reload the page). The chart's notes, the slips, the plans' title blocks, the specimen label and the outro's print are canvases built at setup.
- **A lamp or WORSE tile lands late/early**: `LAMP_LAG` / `WORSE_LAG` (v3.ts), relative to the curse word (Speed? / Margins? / Feeds itself? / Complications?).
- **The chart's story**: pen positions and jumps are `CHART.blue` / `CHART.red.climb` (value fractions); the jumps key to farms / writing / science / skies; the hair step to "smarter". Where the pencilled years sit: `CHART.yearsAt` (paper times). The AI marks: `CHART.aiMark` (lower mark; the upper is the same hair as the apes' step) and `MARKS_LAYOUT`.
- **Slower or faster paper**: `CHART.speed` (m/s); the fast feed that clears the skies before the AI marks: `CHART.fastFeed`.
- **The blueprints draw too fast**: `PLANS.draw1` / `draw2` (start/end keys and leads); arm sizes in `PLANS.machines`.
- **The plotter arms (sweep 7)**: the arms' heights `PLANS.machines[k].h` (keep the lower link's underside over the brain box's lid: lid = 0.068 × scale); a pair's second arm is `PLANS.stack` × scale higher; which arm draws which strokes is `splitBySide()` (left to right, half the ink each); where each parks, pen up, `parkOf()`; a hop's time `PLANS.travel` (`base` + `perUnit` × distance, lift over `liftShare` of it). The brass's sheen is `BRASS` (lower roughness mirrors the lamp overhead as a glowing bar); the mat `PLANS.mat` (`matCanvas()`), the tape `PLANS.tape` (`tapeCanvas()`), the paper's thickness `PLANS.paper`. The nib is built to stand on the sheet's face (`sheetY()`): change `PLANS.paper` or `mat.t` and it follows. The collar and its thumbscrew are fixed on the link's end (the thumbscrew under the link); only the pen's `body` slides up in the collar for a pen-up hop.
- **The organism's size/shape**: `SPEC.crown` (ellipsoid), `SPEC.attractors`, `SPEC.colonize` (v3-grown.ts; meshing ~1 s at setup).
- **The hand touches/misses**: S7a hover height `HOVER` / `HOVER_CLEAR`, lever `LEVER_K`; S7b the hook is solved from the hand pose (`solveHook` in v3-hand.ts seats every gripping finger, gap 0.8 mm); the way in comes level/above the handle (`HOOK_FROM`). Check with the contact QA below after any change.
- **The hand's look**: skin albedo `SKIN`, sleeve length `SLEEVE_LEN` (v3-hand.ts); where the forearm points `ARM_A` / `ARM_B` (world, wrist → elbow) and how much it follows the lever `ARM_FOLLOW`; its fill `FILL_A` (S7a) / the AI's glow `AI_GLOW` (S7b) (v3.ts).
- **OFF / AI dies late or early**: `THROW_LEAD` (before "Shut"; sweep 7: 0.12, a 0.46 s throw, was a 0.34 s snap), `HOOK_ARRIVE` (the hand is seated and closed this long before "Shut": 0.3, so it takes its grip a beat before it throws), `ARM_FOLLOW` (0.55: the forearm rides the lever, the wrist bends less), `AI_DIE` (the cool-down after "down"); the escutcheon's size and place `OFF_PLATE` (v3-hand.ts), its words `V3.off.power` + `SHARED.room.off`.
- **The blueprints**: what each sheet shows `SHEET_LAYOUT` (baseline, unit, where each machine stands) and `MACHINE_GROWTH`; its words `V3.plans` (forScale, dim, notes); its light `PLANS.lamp`; the camera `PLANS_CAM` (v3.ts).
- **Try a framing without editing**: `--q "&pcecam=px,py,pz,ax,ay,az,fov"` replaces S7A_CAM / S7B_CAM (offsets from the lever knob / the OFF pivot) for the frame's shot.
- **Outro layout**: kettle placement/scale per aspect `Page.kettleAt` / `kettleScale` (outro-page.ts constructor); the testimonial box in `buildTestimonial()`; the engraving's line density `engraveMat(U, [primary, crossing])` per part (outro-kettle.ts) and the tone/line widths in `ENGRAVE_FRAG`.
- **The kettle reads as wire mesh / too flat**: the crossing lines start at `XHATCH` / `XHATCH2` (tone, outro-kettle.ts); per-part line densities in `engraveMat(U, [primary, crossing])`.
- **Paper or lamp**: `PAPER_GLSL` (outro-kettle.ts; the page, the table and the kettle all use it), lamp position/radius in `Page` uniforms (`uLamp`, `uLampR`).

### Re-render (Node 22)
```bash
npx tsx render/frames.ts --video pc-3d --at 191.8,196.8,201.0,202.5,206.5,210.5,215.5,219.5,222.0,225.5,228.5,233.5,235.2 --out /tmp/pc-e-check
npx tsx render/frames.ts --video pc-3d --at 191.8,196.8,201.0,202.5,206.5,210.5,215.5,219.5,222.0,225.5,228.5,233.5,235.2 --w 1080 --h 1920 --out /tmp/pc-e-check-p
npx tsx render/frames.ts --video pc-3d --at 262.5,266.5,270.9,272.6,276.0,282.5,291.8 --out /tmp/pc-e-outro
npx tsx render/qa-fit.ts --video pc-3d --from 190.8 --to 235.6      # and --from 261.6 --to 292; add --w 1080 --h 1920
npx tsx render/qa-contact.ts --video pc-3d --from 232.4 --to 235.6   # read the report (it exits 0 either way)
```
Debug: `--q "&pcedbg=1"` swaps S7a for a side view of the hovering hand.

## Release (director)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit). This film uses **no downloaded models** (everything is drawn and modelled in code), so the worktree needs only the `node_modules` symlink. Renders and tsc need Node 22 (`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`; the shell's default Node 16 can't run Playwright or tsc). Deploy Vercel with the default PATH (the signed-in global CLI).

| what | value |
|---|---|
| id | `pc-3d` |
| audio | `public/audio/prompt-critical.m4a` (292.0 s) |
| slug | `prompt-critical` |
| release folder | `out/films-site/prompt-critical/r<N>` (r1 is the first release) |
| phone highlight | starts at 230.0 (v3's "So when it starts acting strange … Shut it down." and the OFF switch, then the final hook: the nixies, SAFE, the GONE whiteout, the hair, the red line, the pull-back to the AI MIND gauge with no red line, and the teakettle) |
| catalog | No. 14's entry in `src/content/catalog.ts` |

The catalog entry needs:
- `film` URLs: `https://iabied-films.pages.dev/prompt-critical/r<N>/{landscape,portrait}/master.m3u8`
- fallbacks: `/films/prompt-critical-720p.mp4` and `/films/prompt-critical-720x1280.mp4`
- `video: 'pc-3d'`, `score: 'pc-3d'`, and the real `minutes` (4.9)
- the take's words, not the old draft's: whole sparks per 10,000, never percentages (logline, hook)

## Re-render a single moment
```bash
npx tsx render/frames.ts --video pc-3d --at 42.7,74.5,97.3,106.0,121.8,165.0,186.0,212.5,235.2,260.0,281.0 --out /tmp/pc
```
```bash
npx tsx render/frames.ts --video pc-3d --at 42.7,74.5,97.3,106.0,121.8,165.0,186.0,212.5,235.2,260.0,281.0 --w 1080 --h 1920 --out /tmp/pc-p
```
While builders are saving files, render from a snapshot instead of the dev server (HMR reloads can hang a long run): `npx vite build --outDir <dir> --emptyOutDir`, `npx vite preview --outDir <dir> --port 5195 --strictPort --host 127.0.0.1 &`, then add `--base http://127.0.0.1:5195`.

## Cameras (the polish pass, mv-14, 2026-10-23)
The user's rule: a camera holds still inside a shot or makes ONE slow, eased (minJerk) move; no handheld shake, kicks,
jolts, sine drifts, ratchets or whips anywhere (hits are carried by the picture: the whiteout, the needle, the lamp,
the model's own tremble). Where two framings are too alike to cut between, the second opens on the first's last frame
(`burstEnd`, `chainEnd`, `stepsEnd` in v1; F-DIAL → F-PULL in hook-shots; LINE → AI-MIND is a matched cut, the same
framing moved onto the twin). After any camera change,
probe it: `npx tsx tools/mvqa/campath.mts --video pc-3d --base <dev server> [--w 216 --h 384] > cam.jsonl` then
`python3 tools/mvqa/camana.py cam.jsonl` (calm peaks under ~25 px/frame; no whips; no POPs except real cuts). Hands:
`npx tsx render/qa-contact.ts --video pc-3d --from 53.2 --to 55.3` (v1 STEER) and `--from 164.5 --to 166.65` (the
e-stop) and `--from 232.4 --to 235.6` (v3's levers and OFF).

## Open for r2 (from the builders' final reports, `docs/progress/14-notes/`, and the director's last review)
- intro (6.0): the near-left front wall of the hall is a plain dark plane (A).
- v1 (9:16): the pushes onto the counts barely move, since the counts already fill the width; the chain's first atom fades as the tree grows (A).
- final (9:16 F-PULL): the UNIT 4 header and a clock rim show at the top of the held frame; (16:9 HAIR) the flag-name chips sit on the dial rim's shadow (B).
- drop (9:16, 181): the steam's top is a broad soft cloud; it could tear more (`STEAM_ERODE`, a lower `STEAM_TOP` at low steam) (C).
- drop (D3): the lid reads as a flat disc when it faces the camera square-on (more roll); in 9:16 the alarm beacon lights the ceiling red over the lid (`ALARM_DROP`) (D).
- v3: the blueprint arms could carry more material detail; the 9:16 levers shot is plain enamel (E).
- v3 (9:16, 225.5): the read-along sits over the big INSPECTION WINDOW plate (E). (The 9:16 read-along over the chart's FARMS / SKIES at 212.5 is fixed: `CHART.fastFeedP`, round 3.)
