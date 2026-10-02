# Edit map · No. 09 "Could a Superintelligence Do That?" (video id `quiz-3d`)

Storyboard: `docs/storyboard-09.md` · brief: `docs/book/09-could-a-superintelligence-do-that.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/qz-*.ts` · live progress: `docs/progress/09-could-a-superintelligence-do-that.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–21.0 | intro | A | `sections/intro.ts` |
| 21.0–31.9 | ch1 | A | `sections/ch1.ts` |
| 31.9–54.9 | v1 | B | `sections/v1.ts` |
| 54.9–74.9 | v2 | C | `sections/v2.ts` |
| 74.9–85.9 | ch2 | E | `sections/ch2.ts` |
| 85.9–106.2 | v3 | C | `sections/v3.ts` |
| 106.2–122.1 | bonus | D | `sections/bonus.ts` |
| 122.1–138.2 | br1 | D | `sections/br1.ts` |
| 138.2–151.9 | br2 | D | `sections/br2.ts` |
| 151.9–170.9 | final | E | `sections/final.ts` |
| 170.9–191.6 | outro | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are approximate.

## A · INTRO + CH1 (builder A)

Files: `sections/intro.ts` (+ `intro-time.ts` word times, `intro-card.ts` the test-card monitor, `intro-rule.ts` the house-rule card, `intro-hud.ts` the cast supers), `sections/ch1.ts` (+ `ch1-time.ts`). Shared heroes: `heroes/qz-studio.ts` (STUDIO NINE; parts in `qz-rig.ts` light rig, bulbs, beams and house materials · `qz-fx.ts` mirror deck, tinsel curtain, scrim singers · `qz-house.ts` audience and TV cameras · `qz-board.ts` the tote board) and `heroes/qz-chorus.ts` (the chorus kit). Words: copy.ts `STUDIO_WORDS`, `CHORUS_WORDS`, `INTRO`, plus `SHARED` (show name, rule, cast, ceiling sign).

### STUDIO NINE API (`heroes/qz-studio.ts`; the full reference is the file header)
- `const S = await QzStudio.create(cin, { reflect?, audience?, words?, panel? })`, then `ctx.group.add(S.group)`.
- Layout (metres, +z toward the audience): deck top y = 0, x −8.2…8.2, z −6.4…+3.4 (apron edge); house floor y = −1.0. `STUDIO.slots`: `lectern` (−3.5, 0, 1.5) yaw 0.3 · `podium` (3.5, 0, 1.5) yaw −0.3 · `mark` (0, 0, −0.6) · `curtain` z −3.15 · `plinth` (0, 0, 0.9), top at y 1.0 when risen · `floor` { pos (0, 0, 2.87), yaw 0, width 7.8 } · `board` · `scrim` · `logo` · `signs` · `portal` · `door` · `cams` · `audience` · `tower`. Named framings `STUDIO.cams` (house, wide, hostess, podium, lectern, plinth, board, floor, tower) via `studioCam(cin, name, o?)`.
- Groups: `S.stage` rides up with `rise` (parent anything standing on the set to it) · `S.house` (audience, cameras, bridge) · `S.plinthTop` (exhibits; turns and rises) · `S.outside` (beyond the back door; builder C).
- Every sub-frame after `cin.shot`: `S.update(cin, { t, ...studioBeat(ctx.clock, t), rise, lights: { foh, down, mid, up, back, follow, exhibit, spill, work }, follow: { target, radius }, special, haze, bulbs, chase, logo: { lit, words[5], letters, flare }, signs: { yes, yesFlare, applause, oooh, onAir, ceiling }, curtain, curtainV, board: { lit, ding, would }, plinth: { rise, turn, dome, glow }, singers: { lit, punch, snap, sway }, audience: { lean, hands, clap, house }, cams: [{ tally, turret, pan, tilt, pos, screen }], door, tower, deck: { reflect, blur } })`, then `gradeStudio(cin)`.
- Tote board (setup): `S.board.land(row, T, text).set(row, t, text).riffle(row, t0).lamp(row, t, 'yes'|'no'|'off').compile()`; row 0 = headline (14 cells), rows 1–3 = body (18 cells + a ✓/✕ lamp).
- `S.anchor(name)` world points for callouts; `S.cams[i]` TvCam (`lensWorld()`, `tallyWorld()`, `viewfinder`); `S.env` the studio reflection map (or `qz-rig.ts` `qzLacquer/qzBrass/qzGold/qzChrome/qzSatin/qzGlass`).

### Chorus kit API (`heroes/qz-chorus.ts`)
- `const T = chorusTimes(ctx, 'ch2')` (every word by lyric text) · `chorusProgram(S.board, T, words?)` in setup · `const c = chorusState(T, t)` then `S.update(cin, { t, ...beat, ...c, ... })`; `c.cue` holds impulses for camera kicks (doThat, ding, yes, would, physics, smart).

### Shot table
(first pass; filled in as the shots are refined)

## B · V1 (builder B)

## C · V2 + V3 (builder C)

Files (all in `sections/`): `v2.ts` (question two: the gutted computer) + `v2-time.ts` (word times; also exports the shared `findLine` / `wordT` / `wordEnd`), `v2-computer.ts` (the computer exhibit: case, board, chips, parts on springs, the REMOVED bin and its brass tags, the slamming panel, the SEALED band, and its X-ray density materials), `v2-radio.ts` (the radio rings and the phone on its stand), `v2-xray.ts` (the X-ray film around the case: label, lead marker, ruler, DO NOT OPEN, grease-pencil ring/arrow/label), `v2-hud.ts` (the show's caption card and chips, both sections), `v2-props.ts` (brass/chrome/lacquer materials, the studio-ish env, fitted printed `plate()`s, both sections), `v2-standin.ts` (the old stand-in set, no longer used: safe to delete). `v3.ts` (question three: the smallest factory) + `v3-time.ts`, `v3-blueprint.ts` (HIS GUESS: the pull-down blueprint chart and its self-drawing sheet), `v3-lawn.ts` (behind the back door: sky, lawn, sun, exhibit 3's blade under the brass magnifier), `v3-plate.ts` (PLATE 9: the open textbook on the grass, CMYK halftone shader, the dividing algae cell). Words: `copy.ts` C block (`V2`, `V3`). Heroes used: A's `qz-studio.ts` (set, board, plinth, door, outside, lights, signs, audience), B's `qz-puppets.ts` + `qz-podium.ts` (hostess, skeptic, podium, lectern, verdict flash), E's `qz-plaques.ts` (FloorRow: plaque 2 lands on v2 "Humans", plaque 3 on v3 "Ooooh!"). Every hit is keyed to a sung word through `v2-time.ts` / `v3-time.ts` (their `FB_*` seconds are only fallbacks). Shots are chosen by the frame's time (`sub.frameT`), so no frame blends two shots.

### V2 shot table (54.9 → 75.1)
| time (word) | shot | what's on screen | file | copy | constants |
|---|---|---|---|---|---|
| start → "Rip" −0.12 | A | the hostess takes card 2 at her lectern, QUESTION 2 lands on the tote board behind her; cut on "two" to the plinth rising out of its trap with the computer under the bell jar, the bin and the phone stand beside it | `v2.ts` | `V2.question` | `CARD_LIFT`, `A_CUT`, `RISE_LEAD`, `RISE_END`, `CAM.A0/A1` |
| "Rip" → "Can" −0.12 | B | the jar flies off; on wifi / mics / speakers / every / drive a part springs out (a coil spring pops out of its socket and boings), arcs into the chrome wire bin REMOVED; its brass tag drops onto the rail: WI-FI, MICROPHONES (can be run backwards as speakers), SPEAKERS, DRIVES (can be spun to make noise) | `v2.ts`, `v2-computer.ts` | `V2.bin`, `V2.parts`, `V2.exhibit` | `DOME_LEAD`, `TURN_B`, `FLIGHT` (computer), `BIN`, `LAYOUT.bin`, `CAM.B0/B1` |
| "Can" → "Not" −0.1 | C | inside the case: the mind lights Cherenkov blue (socket, chips, pulses along the traces); a HELLO? flies to each empty socket and bonks; callout THE AI'S MIND | `v2.ts` (`helloPath`) | `V2.hello`, `V2.mind` | `MIND_LEAD`, `CAM.C0/C1` |
| "Not" → "It's" −0.08 | D1 | the skeptic at his podium, arms crossed, scoffs; his NO lamp | `v2.ts` | — | `CAM.D1` |
| "It's" → "Ding" −0.1 | D2 | the side panel slams on (lands on "sealed", camera kick), the SEALED band wraps round from "up", the jar drops back on "tight" | `v2.ts`, `v2-computer.ts` | `V2.sealed` | `SLAM_DUR`, `BAND_DUR`, `DOME_DROP`, `CAM.D2` |
| "Ding" → "Work" −0.1 | E | the hostess, B's gold ✓ verdict flash on each "ding" | `v2.ts` | — | `CAM.E` |
| "Work" → "radio" +0.28 | F1 | MEDIUM SWITCH: X-ray film of the sealed box (metal bright, boards faint, hidden PSU parts), label SEALED, C. · 1 COMPUTER · AP · 70 kVp · 4 mAs · 176 BPM, lead L, DO NOT OPEN; memory chips flash on the half beats; wax ring MEMORY CHIPS ("memory"/"chips"); on "hum" the rings leave the case, RADIO WAVES!; from "right" the caption | `v2.ts`, `v2-xray.ts`, `v2-computer.ts` (`setXray`) | `V2.film`, `V2.wax`, `V2.caption` | `XRAY_FIRE`, `F2_LAG`, `XRAY_GRADE`, `XRAY` (computer), `CAM.F1` |
| → plaque 2 −0.3 | F2 | close on the phone on its stand: the rings sweep over it, SIGNAL FOUND, HELLO types in on "radio song"; chip ONLY PHONES NEARBY CAN PICK IT UP; focus racks case → phone | `v2.ts`, `v2-radio.ts` | `V2.phoneHead`, `V2.phoneMsg`, `V2.phoneTag`, `V2.nearby` | `G_LEAD`, `LAYOUT.phone/phoneYaw`, `CAM.F2` |
| → "Ooooh" −0.1 | G | low across the apron: plaque 2 falls and slams on "Humans" (E's FloorRow), caption REAL RESEARCHERS DID THIS · 2015; on "too" SO A SUPERINTELLIGENCE COULD DO IT TOO | `v2.ts` | `V2.researchers`, `V2.ai` | `CAPTION_Y_G`, `CAM.G` |
| "Ooooh" → end | H | from the house over the audience: the OOOH! sign lights, the audience leans in; the AI caption holds | `v2.ts` | `V2.ai` | `CAM.H` |

### V3 shot table (85.9 → 106.2)
| time (word) | shot | what's on screen | file | copy | constants |
|---|---|---|---|---|---|
| start → "What's" −0.1 | A | the hostess takes card 3; QUESTION 3 lands on the board | `v3.ts` | `V3.question` | `CAM.A` |
| → "sunlight" −0.5 | B1 | the hostess reads the question from her card; caption SMALLEST SELF-COPYING FACTORY? (from "factory") | `v3.ts` | `V3.board`, `V3.boardSub` | `CAM.B1` |
| → "Self" −0.1 | B2 | the tote board: SUNLIGHT, AIR, SOIL land in rows 1–3 on their words, each with its ✓ lamp | `v3.ts` (board program in setup) | `V3.inputs` | `CAM.B2` |
| → "fantasy" −0.27 | C1 | the skeptic scoffs at his podium; his NO lamp | `v3.ts` | — | `CAM.C1` |
| → "Look" −0.08 | C2 | MEDIUM SWITCH: the blueprint chart unrolls (on "fantasy"); the factory draws itself, labels, BUILDS A COPY OF ITSELF → dashed COPY ("wide"); 10 m dimension + AT LEAST ("Ten meters"); BUILD TIME months crossed off ("and years of"), YEARS? ("years"); title block HIS GUESS · SIZE: 10 m · TIME: YEARS? · NOT TO SCALE, NEVER BUILT stamped on "toil". Portrait pans the sheet from the factory to the calendar | `v3.ts` (`chartState`), `v3-blueprint.ts` | `V3.blueprint`, `V3.ten`, `V3.years`, `V3.months` | `CHART_AT`, `UNROLL_LEAD`, `UNROLL`, `LINES_DUR`, `CAM.C2`, `BP` |
| → "blade" −0.15 | D1 | "Look outside!": the chart rolls up, the curtain parts, the back door rolls up: daylight, lawn, sky, the sun; a daylight shaft on the deck | `v3.ts`, `v3-lawn.ts` | — | `ROLLUP`, `DOOR_LEAD`, `DOOR_DUR`, `TURN_LEAD`, `TURN`, `CAM.D1` |
| → "algae" −0.05 | D2 | on the lawn: EXHIBIT 3, one blade under a brass magnifier (its cells packed with chloroplasts in the lens); push into the lens; caption A SOLAR-POWERED FACTORY THAT BUILDS COPIES OF ITSELF | `v3.ts`, `v3-lawn.ts` | `V3.lawnSign`, `V3.grassTag` | `LAWN` (lawn), `CAM.D2a/D2b` |
| → plaque 3 −0.3 | E | MEDIUM SWITCH: PLATE 9, the open textbook on the grass, CMYK halftone: one algae cell; labels SOLAR PANELS / ASSEMBLY LINES / BLUEPRINT ("cell" → "see"); scale bar A FEW MICRONS WIDE ("small"); the cell pinches into two on "copy" (fig. a, fig. b); A COPY IN HOURS on "hours" | `v3.ts`, `v3-plate.ts` | `V3.plate`, `V3.cellParts`, `V3.size`, `V3.copy` | `DIVIDE_DUR`, `PLATE_AT`, `CELL_X` (plate), `uCell` (halftone screen), `CAM.E0/E1` |
| → end | F | the apron in daylight: plaque 3 falls and slams on "Ooooh!" (E's FloorRow), OOOH! sign, audience lean; caption NATURE ALREADY BUILT ONE, SO A SUPERINTELLIGENCE COULD TOO | `v3.ts` | `V3.ai` | `F_LEAD`, `CAM.F` |

Lyrics: both sections spread `VOICES` (hostess gold serif, skeptic cream sans, choir display caps); placement per shot in each `lyrics()` (high over the bin and the apron shots, low elsewhere). On the textbook plate v3 uses `VOICES_ON_PAPER` over the left-hand page's empty lower half (landscape) and `VOICES` on the grass under the page (portrait). The audience's "Ooooh!" echo is scaled up (`backing` scale 2) in v2 H and v3 F.

### Facts on screen (brief › Facts)
- Q2's removed parts and why mics and drives count are the book's; GSMem (memory radio to NEARBY phones) is 2015 (note 7). The rings fade out within ~2 m (`RadioRings` `reach`).
- The skeptic's factory: 10 m, smelts iron and copper, makes circuits, burns wood, never built (book). "Years" is his lyric bluster: shown only as YEARS? on HIS GUESS (the book says about a week).
- Algae cells: a few microns across, solar-powered, ribosomes, some copy themselves in hours (book).

### Recipes
- **Change a word**: `copy.ts` C block. Plates, tags, the bin sign, the lawn sign and the band are drawn at setup (reload); the blueprint, the plate page, the phone screen and the X-ray film redraw every frame.
- **Move a hit**: the named constant in the tables above; hits key to `T.<word>` from the time modules.
- **Part ejections**: which word ejects which part is the `eject` map in `v2.ts` setup; flight time/arc in `FLIGHT` (`v2-computer.ts`); where each part lies in the bin is its `landPos/landQuat` in `buildParts()`.
- **The X-ray look**: density per material class in `buildXray()` (`v2-computer.ts`); the film base colour `XRAY.bg`, ink `XRAY.ink`; scatter and grain in `XRAY_GRADE` (`v2.ts`); the film furniture in `v2-xray.ts`.
- **The blueprint**: the drawing's geometry is `factory()` in `v3-blueprint.ts` (canvas px on a 2400×1600 sheet); timing in `chartState()` (`v3.ts`).
- **The plate**: the cell is drawn by `drawCell()` (`v3-plate.ts`); halftone screen size `uCell` (canvas px per dot), ink colours and misregistration in the page shader `FS`.
- **Re-render** (landscape; add `--w 1080 --h 1920` for 9:16):
  `npx tsx render/frames.ts --video quiz-3d --at 55.4,58.3,60.0,61.0,63.4,64.6,65.75,68.4,69.45,69.9,71.4,73.8 --out /tmp/qz-c-v2 --sheet`
  `npx tsx render/frames.ts --video quiz-3d --at 86.3,88.3,91.7,92.6,94.6,96.2,97.8,98.4,99.2,101.5,103.8,105.3 --out /tmp/qz-c-v3 --sheet`
- **Text QA**: `npx tsx render/qa-fit.ts --video quiz-3d --from 54.5 --to 75` and `--from 85.5 --to 106.5` (both aspects).

## D · BONUS + BR1 + BR2 (builder D)

## E · CH2 + FINAL + OUTRO (builder E)

## Release (director)
