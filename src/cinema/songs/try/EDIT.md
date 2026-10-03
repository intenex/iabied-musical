# Edit map · No. 13 "First Try" (video id `try-3d`)

Storyboard: `docs/storyboard-13.md` · brief: `docs/book/13-first-try.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/ft-*.ts` · live progress: `docs/progress/13-first-try.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–10.7 | intro | A | `sections/intro.ts` |
| 10.7–23.3 | v1 | A | `sections/v1.ts` |
| 23.3–35.7 | pre | A | `sections/pre.ts` |
| 35.7–56.6 | ch1 | B | `sections/ch1.ts` |
| 56.6–82.2 | v2 | C | `sections/v2.ts` |
| 82.2–96.9 | ch2 | B | `sections/ch2.ts` |
| 96.9–125.8 | v3 | D | `sections/v3.ts` |
| 125.8–144.2 | br | E | `sections/br.ts` |
| 144.2–180 | final | E | `sections/final.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are approximate.

## Shared words (director)
`copy.ts` › `SHARED`: THE GAP's labels, the TRIES counters, the notebook header, the copier's display, **the four probes' facts** (exactly the brief's checked Facts), the overflow numbers, the book's example rules for an AI, the poster's six words and the end card.

## A · INTRO + V1 + PRE (builder A)

Sections: `sections/intro.ts`, `v1.ts`, `pre.ts`. Word times: `sections/a-time.ts` (every hit keyed by line text + word; FB seconds only as fallbacks). Art (clipping, cyanotype, slips, checklists, pen drawings, book, glow): `sections/a-art.ts`. Camera helpers (`region` frames a page area above the lyric band in either aspect): `sections/a-cam.ts`. Words: `copy.ts` › A block (`FT_PAGE`, `FT_GAP`, `INTRO`, `V1`, `PRE`). Each section builds its own page (the header is pre-written in v1/pre) and replays the TRIES history so the counter agrees across cuts: 1 → 2 on "four", 3 on "fell", 4 on "floor", spin to 4,000 from "learn" to just after "try". **ch1 inherits left = 4,000, right = 1.**

### Shot table
| time | file | shot | copy | constants |
|---|---|---|---|---|
| 0–0.52 | intro.ts | S0 black, lamp off | – | `PageOpts.lampOn` = "One!" |
| "One!" | intro.ts | S1 lamp snaps on: the top of the page, both counters, BEFORE \| AFTER | SHARED.gap, SHARED.tries | – |
| "One," → +1.85 s | intro.ts | S2 left counter clicks TRY 2 on "four"; the slip lands | SHARED.tries.countIn, INTRO.countInNote | `SLIP`, `SLIP_AFTER_FOUR`, `S2_LEN` |
| → 4.05 | intro.ts | S3 whip right: TRY 1 OF 1, NO RESET | FT_GAP.noReset | – |
| 4.05–7.2 | intro.ts | S4 the header writes itself; camera tracks it | SHARED.header, FT_PAGE | `HEADER_T0/T1` |
| 7.35–10.7 | intro.ts | S5 ride down THE GAP | – | `LINE_T0`, `RIDE` |
| L1 | v1.ts | S1 row 1: clipping lands on "bridge", STIFFER DECK drawn from "some", TRIES 3 on "fell" | V1.bridge | `CLIP`, `REDRAW`, `SLIP1` |
| L2 | v1.ts | S2 row 2: cyanotype on "plane", wing re-tried, the 1903 flyer, TRIES 4 on "floor" | V1.glider | `CYAN`, `WING`, `FLYER`, `SLIP2` |
| L3 | v1.ts | S3 BREAK / FIX / TRY stamps on their words round the LESSONS book (it fattens) | V1.loop | `LOOP`, `BOOK` |
| "try"+0.3 → "But"+0.38 | v1.ts | S3b left counter close: TRIES lands on 4,000 | – | `SPIN_TO` |
| L4 | v1.ts | S4 across the line: BREAK on "breaks", the pen with no hand, a blank book, the slip on "no" | V1.after | `RBREAK`, `PEN`, `RBOOK`, `SLIP3` |
| P1 | pre.ts | S1 the rack drawn, small glow on "AI's", WEAK · CONTAINED · FIXABLE on "weak" | PRE.before | `RACK`, `SMALL_GLOW`, `BEFORE_STAMP`, `TUBES`, `WRENCH`, `DIM_SMALL` |
| P2 | pre.ts | S2 the vast glow from "After", SMARTER THAN US on "smarter", the reach with the wrench (lets go on "change") | PRE.after | `BIG_GLOW`, `DIM_BIG`, `REACH`, `S2_CAM`, `AFTER_STAMP` |
| P3 | pre.ts | S3 checklists land on "Every / safety / test / run", ticked; PASSED on "before"; pan right on "side", the slip | PRE.checklist, PRE.slip | `CHECKS`, `CHECK_W/H`, `SLIP` |
| P4 | pre.ts | S4 push into TRY 1 OF 1, jolt on "counts" | – | – |

### Recipes
- **Change any word:** `copy.ts` › A block (or SHARED via the director). Reload.
- **Move a clipping, slip or stamp:** its constant at the top of the section file (page cm: x right, y up the page; THE GAP is x = 0).
- **Retime a hit:** it's keyed to a word in `a-time.ts`; change which word (e.g. `T.fell` → `T.before`), not seconds.
- **Change the TRIES history:** the `gap.left.click/spin` lines in each section's setup (keep the three sections in step, and tell B the final value).
- **A shot too tight/loose:** the `region(page, cin, cx, cy, w, h, { tilt, yaw, low })` call in its shot branch (w × h = the page area to fit; `low` = share of the frame kept for the lyrics).
- **The lamp:** `LAMP_INTENSITY` / `LAMP_COLOR` in `heroes/ft-page.ts`; the grade: `deskGrade`.

### Commands
- Frames: `npx tsx render/frames.ts --video try-3d --at 0.6,1.5,2.6,4.0,6.0,8.5,10.4,10.9,12.5,14.3,15.8,17.2,18.8,20.5,22.0,23.5,25.0,26.8,28.5,30.4,32.0,34.1,35.3 --out <dir> --sheet` (add `--w 1080 --h 1920`)
- Fit QA: `npx tsx render/qa-fit.ts --video try-3d --from 0 --to 35.7` (and `--w 1080 --h 1920`)
- Commit: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== A · INTRO + V1 + PRE (builder A)" "\n// =+ B · " <files>`

### Shared hero: THE PAGE (`heroes/ft-page.ts`)
Centimetres. World: desk top y = 0, the pad centred at the origin, its top edge toward −z. **Page-local** (`page.sheet`; every page call uses it): origin at the sheet's centre, x right, y up the page, z out of the paper; 30 × 38 cm; THE GAP is x = 0. Anchors: `PAGE.left/right/lineTop/header/counterL/counterR/content`.
- `const page = await FtPage.create(cin, { lampOn })`; `ctx.group.add(page.group)`; `page.update(t)` every sub-frame; `deskGrade(cin.grade)`.
- `page.framing('page'|'left'|'right'|'line'|'lineDown'|'header'|'top'|'counterL'|'counterR', portrait)` → `{ pos, target, fov }`.
- `page.point(x, y, z?)` → world point on the cockled sheet.
- `page.ink(text | strokes, { x, y, size, t0, t1, color, weight, align, rot, until })` → the pen draws it (block capitals in the single-stroke font, or your own `[x, y][][]` polylines in page cm). `ink.penAt(t)`; `page.penFollow(ink)`; `page.penRest(x, y, rot, t)`.
- `page.stamp(text | canvas, { x, y, w, h, t, rot, color, tool, until })` → a rubber-stamp impression landing at `t` (`tool: true` brings the wooden stamp down); `stamp.impact(t)` for camera shake.
- `page.paper(canvas | draw(c, w, h), { x, y, w, h, rot, t, until, tape, stock })` → a clipping/card dropping onto the page and taped down; `paper.tex.needsUpdate = true` after redrawing.
- `page.tape({ x, y, len, rot, t })`, `page.writeHeader(t0, t1)`, `page.turn(t0, dur)`, `page.lamp(t)`.
- `ftRedLine({ height, width, labels, glow })` → the red line hanging in the world, BEFORE/AFTER at its top (its own units).

### Shared hero: THE COUNTERS AND THE HAND (`heroes/ft-gap.ts`)
- `const gap = await FtGap.create(cin, { hand? })`; `gap.placeOn(page)` (sits them at `PAGE.counterL/R`); `gap.update(t)`.
- `gap.left` / `gap.right` are `FtCounter`s: `click(t, value?)`, `spin(t0, t1, from, to, ease?)`, `relabel(t, text)`, `value(t)`, `anchor('window'|'plate'|'plunger'|'top')`. Local frame cm, +y up, +z the window side. Right counter: red plate, 4 wheels, no reset knob (`NO RESET`).
- `FtHand.create(cin, { scale: 100 })`: `hand.plan({ from, to, t0, t1, t2, t3, prop: 'wrench', release, lose })`, `hand.update(t)`, `hand.tip(t)`. `buildWrench()` → a 15 cm chrome wrench.


## B · CH1 + CH2 (builder B)

**The chorus kit** `src/cinema/heroes/ft-chorus.ts` (shared; E reuses it in the final). Full API in the file header; summary:
- `chorusTimes(ctx, id)` finds every hook word by LINE text in that section (`T.l1 … T.tags[]`, the echoes told apart by their brackets); `chorusState(T, t, { leftBase, copiesPerBeat })` returns the choreography (scan, hook slam times, echo copy, sticker, rewind strain, copies, cross, stamp times, left counter, cues).
- Props: `Copier` (glass, light bar, lid, LCD, output slot), `ZineSheet` (a paper sheet with a copier-light band), `notebookArt` (STAND-IN page art) → `xerox` → `zineArt`, `RansomWord` (cut letters that slam), `StampMark` + `Stamper` (NOBODY), `CassetteDeck` (taped REW, the SECOND-CHANCE PLAN sticker), `CopyPile`, `drawZineCaption` (typed strip, HUD), `contactShadow`, `beatTicks`.
- Words: `copy.ts` › `CHORUS_KIT`; the LCD words are `SHARED.copier`.

**The set** `sections/ch1-set.ts` (`ChorusSet`, `PLACE`): desk, the red line across it, a copier each side of the line, pile, deck, the zine page, counters. The desk, the line and the counters are STAND-INs for A's `ft-page.ts` / `ft-gap.ts`.

| time | shot | file | copy | constants |
|---|---|---|---|---|
| 35.7 → "first" | S1 SCAN: under the glass, the bar sweeps the page | `ch1.ts` | — | `S1_CAM` |
| "first" → "No" | S2 HOOK: FIRST TRY! slams; echo copy slides in | `ch1.ts` | `CHORUS_KIT.hook` | `S2_CAM` |
| "No" → "You" | S3 TAPE: sticker on "second", push into taped REW, strain on "rewind" | `ch1.ts` | `CHORUS_KIT.cassette/sticker`, `CH1.tapeCap` | `S3_CAM`, `S3_PUSH_LEAD` |
| "You" → "First" | S4 PILE: copies pile left, truck across the line to COPIES: 1 | `ch1.ts` | `SHARED.copier`, `CH1.pileCap` | `S4_CAM`, `PILE_BASE` |
| "First" → 56.6 | S5 GANG: hook again, three NOBODY stamps, pull-backs | `ch1.ts` | `CHORUS_KIT.stamp`, `CH1.nobodyCap` | `S5_CAM`, `STAMPS`, `LEFT_BASE` |

Re-render: `npx tsx render/frames.ts --video try-3d --at 36.2,37.5,40,43.5,45.8,48.6,52.3,55.6 --out /tmp/ch1 --sheet` (add `--w 1080 --h 1920`).

## C · V2 (builder C)

## D · V3 (builder D)

## E · BR + FINAL (builder E)

## Release (director)
