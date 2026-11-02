# Edit map · No. 13 "First Try" (video id `try-3d`)

Storyboard: `docs/storyboard-13.md` · brief: `docs/book/13-first-try.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/ft-*.ts` · live progress: `docs/progress/13-first-try.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section.

**The camera rule (the polish pass, 2026-10-23; progress `docs/progress/mv/13.md`).** Every shot holds or makes one slow, eased, motivated move; there is no handheld noise, no kick punch, no crash zoom and no whip anywhere in this film. The punk energy comes from hard cuts on the words between held framings (chosen on the FRAME's time, `sub.frameT`) and from things slamming inside a still frame. Prove a camera change with the probe: `npx tsx tools/mvqa/campath.mts --video try-3d --base http://127.0.0.1:<port> [--from s --to s] [--w 216 --h 384] > cam.jsonl` then `python3 tools/mvqa/camana.py cam.jsonl` (peaks under ~25 px/frame, no whips, no pops).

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

Sections: `sections/intro.ts`, `v1.ts`, `pre.ts`. Word times: `sections/a-time.ts` (every hit keyed by line text + word; FB seconds only as fallbacks). Art (clipping, cyanotype, slips, checklists, pen drawings, book, glow, haze): `sections/a-art.ts`. Camera helpers: `sections/a-cam.ts` (`region` frames a page area above the lyric band in either aspect; `blend`, `push` = a slow creep in, `cuts` = held framings with hard cuts keyed by start times, chosen on the frame time; `punch` / `whips` / `handheld` are no longer used). The TRIES history: `sections/a-tries.ts` (`aTries`, `SPIN_TO`). The page as an image for the photocopier: `sections/a-pages.ts` (`aPageArt`). Words: `copy.ts` › A block (`FT_PAGE`, `FT_GAP`, `INTRO`, `V1`, `PRE`). Each section builds its own page (the header is pre-written in v1/pre) and replays the TRIES history (`aTries`) so the counter agrees across cuts: 1 → 2 on "four", 3 on "fell", 4 on "floor", spin to 4,000 from "learn" to just after "try". **ch1 inherits left = 4,000, right = 1.** v1's and pre's page content is in `v1Page(page, T)` / `prePage(page, T)` (exported, so `aPageArt` rebuilds the same page).

### Shot table
| time | file | shot | copy | constants |
|---|---|---|---|---|
| 0–0.52 | intro.ts | S0 black, lamp off | – | `PageOpts.lampOn` = "One!" |
| "One!" | intro.ts | S1 lamp snaps on: the top of the page, both counters, BEFORE \| AFTER | SHARED.gap, SHARED.tries | – |
| "One," → +1.85 s | intro.ts | S2 left counter clicks TRY 2 on "four"; the slip lands (its main line kept on one line). The intro's counters wear satin steel (`satinCounters`, final-set.ts): the macros look toward the lamp and plain steel blew out to white. 9:16 holds the whole slip with a margin through the push (`S2_W.p`; at 11 cm the note ran edge to edge, sweep 2026-10-30 #37) | SHARED.tries.countIn, INTRO.countInNote | `SLIP`, `SLIP_LINES`, `SLIP_AFTER_FOUR`, `SLIP_SPIN`, `S2_LEN`, `S2_W` (the slip drifts in from the left, `from: PAPER_FROM_SIDE`, in front of the counter) |
| → 4.05 | intro.ts | S3 a cut to the right counter: TRY 1 OF 1, NO RESET (a slow push) | FT_GAP.noReset | – |
| 4.05–7.05 | intro.ts | S4 a still raking macro on each field while the pen writes it, a hard cut to the next field: only the two jokes are written on screen (PROJECT: EVERYTHING, WITNESSED BY: NOBODY, IF IT GOES WRONG; DATE and PAGE already filled in). Short shutter + 24 samples so the nib is crisp | SHARED.header, FT_PAGE | `HEADER_T0/T1`, `WRITE`, `MACRO` (padX, wMinL/P, h/hP, tilt/tiltP, yaw/yawP, dyL/dyP, lead, creep, aperture), `MACRO_FIELD`, `MACRO_SHUTTER`, `MACRO_SAMPLES` |
| 7.05–8.0 | intro.ts | S4 a cut to the whole header held to read, the counters below (slow push) | – | `HEADER_READ`, `READ` (9:16 crops to the values) |
| 8.0–10.7 | intro.ts | S5 a slow crane down THE GAP from BEFORE \| AFTER, at rest as v1 starts | – | `LINE_T0`, `RIDE` (y0 → y1, tilt → tilt1, aperture) |
| L1 | v1.ts | S1 wide row 1 (sweep 7, lens B: it was the clipping small on a wide, flatly lit grid): low up the page, the clipping large in a warm raking pool with its curl's shadow, TRIES whole behind it throwing its shadow up the page, the header and BEFORE \| AFTER soft beyond, focus on the clipping (9:16 its own taller framing: TRIES, the clipping, the lyric under it) → a cut to the pen's redraw on "some" → a cut to TRIES for "fell"; each held with a slow creep; the raking key stays on through every v1 framing, aimed per framing (`ROW_KEY`), the room lamp dimmed | V1.bridge | `CLIP`, `REDRAW`, `CAM1` (`wide`, `wideP`), `WIDE_FOCUS`, `ROW_KEY` (`s1`, `pen`, `counter`), `CAM_CREEP`, `CUT_LEAD` |
| L2 | v1.ts | S2 wide row 2 (sweep 7, lens B): low up the page, the cyanotype large in the key's pool beside the wing being re-tried in pen, row 1's clipping and STIFFER DECK soft behind (9:16: the column of history, TRIES, row 1 and row 2, over the lyric, the pool reaching TRIES so its digits read) → a cut to the 1903 flyer on "wings" → a cut to TRIES for "floor" | V1.glider | `CYAN`, `CYAN_CURL`, `WING`, `FLYER`, `CAM2` (`wide`, `wideP`), `WIDE_FOCUS`, `ROW_KEY` (`s2`, `s2P`, `flyer`, `counter`) |
| L3 | v1.ts | S3 the loop, low up the page (sweep 7, lens B: it was a near-empty grid seen from above, where the book's fattening didn't show): the LESSONS ledger is slapped down on "learn" (it falls from above the frame: before, it lay there all verse and sat under S2's lyric), stands at the back of the loop, its page block and red ribbon toward the lens, and visibly fattens as TRIES spins; BREAK (left), FIX (right) and TRY (front) slam in front of it, clear of its footprint, the wooden stamps dropping in from above the frame and lifting out of it; a warm raking key from the front left (`ROW3_KEY`, real shadows: the book's and each stamp's up the page) with the room lamp dimmed behind; the rows of history and the cyanotype soft up the page (focus on the loop). 9:16 is steeper and closer, the page filling the frame's width (the loop at the foot, the book, the history above). Lyric: ink on the paper's foot in 16:9, light on the desk in 9:16 | V1.loop | `LOOP`, `ARROW_BOW`, `BOOK`, `BOOK_DROP`, `LOOP_HOVER`, `CAM3` (`wide`, `wideP`), `CAM3_PUSH`, `CAM3_FOCUS`, `ROW3_KEY`; the book's look `BOOK_LOOK` (a-art.ts) |
| "try"+0.3 → "But"+0.38 | v1.ts | S3b TRIES lands on 4,000, pushing in (16:9: framed so the lyric lies on the paper; 9:16: the lyric high over the dark desk) | – | `CAM_SPIN`, `SPIN_L`, `SPIN_TO` (a-tries.ts) |
| L4 | v1.ts | S4 across the line, the right side held with a slow push: BREAK on "breaks", the pen with no hand, the blank book, slip 3 on "no"; lyric in light type on the desk; row 3's key aims here (`ROW3_KEY.aimS4`), so the stamp, the open book and the pen throw real shadows | V1.after | `RBREAK`, `PEN`, `RBOOK`, `SLIP3`, `CAM4`, `CAM4_PUSH`, `ROW3_KEY` |
| P1 | pre.ts | S1 the rack drawn in pen as an engineer's oblique box (its top and hatched side drawn on "AI's", a shadow on the paper; AI (IN A DATACENTER)), small glow on "AI's"; tubes on "small"; a wall jack labelled INTERNET on "weak"; on "can't get away" the rack's network cable curls out to a loose plug that stops short of the jack, UNPLUGGED in red (Ch. 10: before, it can't escape onto the internet); one slow push framing the whole drawing (9:16 by width) | PRE.before (`rack`, `net`, `unplugged`) | `RACK` (`d` = the side's depth), `RACK_LABEL`, `NET` (cable start, plug, jack, label, note), `SMALL_GLOW`, `TUBES`, `WRENCH`, `DIM_SMALL`, `S1_CAM` (a → b; `pcx`/`pcy`/`pw` for 9:16); strokes `rackSideStrokes`, `cableStrokes`, `jackStrokes` in a-art.ts |
| "After" → "smarter" | pre.ts | S2a the same rack, vast, inked across the right half, the glow standing behind it + a pool of blue (a slow drift); its oblique top and hatched side (the lower part cross-hatched in shade) inked on "smarter", so the close and the reach show a box like S1's | – | `BIG_RACK` (`d`, `gap`, `cross`, shadow `reach`/`step`; x + w + d stays inside the page's edge at 15), `BIG_GLOW`, `DIM_BIG`, `S2_CAM.vast` |
| "smarter" → "all" | pre.ts | a cut in to the vast rack's upper half (a slow push) | – | `LABEL_CAM` |
| "all" → "Every" | pre.ts | S2b the crossing held wide (one slow push): S1's wrench slides by itself, jaw first, across the line to the vast rack's foot (this film's tools move with no hand: the pen writes alone, the stamps drop in from above the frame; sweep 7 window 8: it was a large, smooth CG hand), lit warm and low from the lamp's side so it throws a real shadow on the page; on "change" the blue lifts it off the paper and draws it, turning and dwindling, into the glow | – | `WRENCH` (S1's place and turn, `s` scale, `lift` = half its thickness over the cockled paper), `SLIDE` (`start` from "all", `arrive` before "change", `to` = where it comes to rest), `LOSE` (the flight on "change": `dur`, `to`, `spin`, `clear` = turns only once off the paper, `fade0`/`fade1`), `LOSE_SAMPLES` (sub-frames during the flight), `WRENCH_LIGHT` (the warm raking key and its shadow), `REACH_CAM`; the motion is `wrenchAt()` |
| P3 | pre.ts | S3 checklists land on "Every / safety / test / run" (each falls from `CHECK_FALL` cm: from higher it drew as a defocused see-through copy), ticked; PASSED on "before"; a cut to the blank right side as "side" is sung; the slip lands | PRE.checklist, PRE.slip | `CHECKS`, `CHECK_W/H`, `CHECK_FALL`, `SLIP`, `SLIP_AFTER_BEFORE`, `BLANK_CUT`, `BLANK_X` |
| P4 | pre.ts | S4 one slow push into TRY 1 OF 1 (16:9: it ends on the counter with the slip below it, above the lyric) | – | `PUSH` (9:16), `PUSH_L` / `PUSH_FROM_L` (16:9), `PUSH_FROM`, `PUSH_APERTURE` |

### Recipes
- **Change any word:** `copy.ts` › A block (or SHARED via the director). Reload.
- **Move a clipping, slip or stamp:** its constant at the top of the section file (page cm: x right, y up the page; THE GAP is x = 0).
- **Where a paper falls in from:** `from` in its `page.paper(…)` options (page cm off its landing spot at the top of the fall; default `PAPER_FROM` in `heroes/ft-page.ts`, from up the page). A paper landing just in front of a counter uses `PAPER_FROM_SIDE` (from the left) and, if it is wide, a negative `spin` (its turn in the paper's plane as it falls; the count-in slip's `SLIP_SPIN`, so its right end never swings in behind the counter): a fall from up the page sweeps through the counter (sweep 7: the count-in slip and v1's bridge clipping).
- **Retime a hit:** it's keyed to a word in `a-time.ts`; change which word (e.g. `T.fell` → `T.before`), not seconds.
- **v1's loop (S3):** the stamps' places `LOOP` and the arrows' bows `ARROW_BOW` (negative bows BREAK → FIX toward the reader, under the book's tail); the book `BOOK` and its slap on "learn" `BOOK_DROP` (keep `from` above both aspects' S3 frames, or it appears in mid-air; it stands behind the loop: keep BREAK and FIX clear of its footprint left and right, its top under row 2's BUILT ON THEIR NOTES at y ≈ −8.3); the framing `CAM3.wide` / `CAM3.wideP` (9:16), its push `CAM3_PUSH` (more pushes TRY into the lyric band) and focus `CAM3_FOCUS`. The wooden stamps come from `LOOP_HOVER` cm up (the tool only shows from just before its drop to the top of its lift, so that height must be above the low frame, or it appears in mid-air). The light: `ROW3_KEY` (position, aim per shot, intensity, `lampDim` = the room lamp's level while it is on).
- **v1's light (sweep 7):** one warm raking key from the front left lights every v1 framing (S1-S4, S3b too), aimed per framing: `ROW_KEY` (rows 1 and 2, the closes; `s2P` = 9:16's S2 wide) and `ROW3_KEY` (S3, S4); `keyAt` picks it on the frame's time; `lampDim` = the room lamp's level under it (lower = a deeper falloff round the pool). The clipping, the cyanotype and TRIES cast real shadows (v1.ts setup); a paper's shadow grows with its curl (`CYAN_CURL`: at 0.1 the cyanotype read as floating). The wides focus on their paper (`WIDE_FOCUS`).
- **The LESSONS book's look:** `BOOK_LOOK` in a-art.ts (the cloth's colour and worn edges, the weave's thread and bump, the page block's edge texture `edgeTile`, the ribbon); `buildBook` (the rounded spine, the boards' squares, the ribbon's path `ribbonGeometry`); its cover `bookCover` (also drawn flat into the page's art: the final's rewind shows v1's page).
- **Change the TRIES history:** `a-tries.ts` (one place; every section and `aPageArt` replay it). Tell B the final value.
- **A shot too tight/loose:** its named camera at the top of the section (`CAM1…CAM4`, `CAM_SPIN` in v1; `S2_CAM`, `LABEL_CAM`, `REACH_CAM`, `PUSH` / `PUSH_L` in pre; `MACRO`, `READ`, `RIDE` in intro): `[cx, cy, w, h, { tilt, yaw, low, pw }]` = the page area framed (cm), the lens angle, the share kept for the lyrics, the 9:16 width.
- **Retime a cut:** the start times in that shot's `cuts([...], [times])` call (keyed to words; `CUT_LEAD` lands it just before the word); how far each held framing creeps in: `CAM_CREEP`.
- **The header's macro:** which fields are written on screen: `WRITE` (the others are pre-filled); the framing per field `MACRO_FIELD`.
- **S1's drawing:** the rack's depth and hatching `RACK.d` (`rackSideStrokes(w, h, d, gap)`); the unplugged cable, plug and INTERNET jack `NET` (move the plug nearer the jack, or the jack, in page cm; their words `PRE.before.net` / `.unplugged`); when each is inked: the `page.ink` calls under "S1" in `prePage` (keyed to "AI's", "weak", "can't", "away"); the framing `S1_CAM`. This page is photocopied for ch1 (the scan, the hook's and the gang's zine, `aPageArt(ctx, 'pre')`): keep the label (`RACK_LABEL`) and the cable's loop (`cableStrokes` `rise`) below y ≈ −0.3, where the zine's red marker arrow starts (`zineArt` in heroes/ft-chorus.ts), and check ch1 at 36.2, 37.4 and 50.0 in both aspects.
- **The vast rack's depth:** `BIG_RACK.d` (the side, through `rackSideStrokes`' options: `cross` = the share of its height cross-hatched, `reach`/`step` = its shadow on the paper); keep `x + w + d` under 15 cm or the side runs off the page. Its side is inked from just before "smarter" (the `bigSide` ink in `prePage`), in the slot a cut stamp kept, so the marks after it keep their layering.
- **The vast glow:** `BIG_GLOW` (size, gain, layers, `back` = how far behind the rack it stands, `pool` = the blue on the paper); the lamp's dimmer `DIM_BIG`; the crossing wrench's warm key `WRENCH_LIGHT`.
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
- `page.ink(text | strokes, { x, y, size, t0, t1, color, weight, align, rot, until })` → the pen draws it (block capitals in the single-stroke font, or your own `[x, y][][]` polylines in page cm). `ink.penAt(t)`; `page.penFollow(ink)`; `page.penRest(x, y, rot, t, until?)` (the pen lying, with its shadow).
- `page.stamp(text | canvas, { x, y, w, h, t, rot, color, tool, hover, until })` → a rubber-stamp impression landing at `t` (`tool: true` brings the wooden stamp down; `hover` = its height before/after, 10 cm); `stamp.impact(t)` for camera shake.
- `page.paper(canvas | draw(c, w, h), { x, y, w, h, rot, t, until, tape, stock, height })` (`height`: how high it falls from, cm, default 10) → a clipping/card dropping onto the page and taped down; `paper.tex.needsUpdate = true` after redrawing.
- `page.tape({ x, y, len, rot, t })`, `page.writeHeader(t0, t1, only?)` (→ the four Inks; `only` = the fields written in the window, the rest pre-filled), `page.turn(t0, dur)`, `page.lamp(t)`.
- **The page as an image:** `page.art(t, { px?, holes?, skip?, canvas? })` → a flat canvas of the page at song time t (print, ink up to t, stamps, papers + tape, pen, counters' faces, art layers), 30:38, header at the top; `page.artTexture(t, o)`; `page.artLayer(draw(c, S, t), { t?, until?, tag? })` adds 2D art for your 3D props. A's real page: `await aPageArt(ctx, 'v1' | 'pre', o?)` (`sections/a-pages.ts`).
- `ftRedLine({ height, width, labels, glow })` → the red line hanging in the world, BEFORE/AFTER at its top (its own units).

### Shared hero: THE COUNTERS AND THE HAND (`heroes/ft-gap.ts`)
- `const gap = await FtGap.create(cin, { hand? })` (no section of this film uses the hand since sweep 7 window 8); `gap.placeOn(page)` (sits them at `PAGE.counterL/R` and puts their faces on `page.art`, tag `'counters'`); `gap.update(t)`.
- `gap.left` / `gap.right` are `FtCounter`s: `click(t, value?)`, `spin(t0, t1, from, to, ease?)`, `relabel(t, text)`, `value(t)`, `anchor('window'|'plate'|'plunger'|'top')`, `drawFace(c, cx, cy, wPx, t)` (2D, for prints). Local frame cm, +y up, +z the window side. Right counter: red plate, 4 wheels, no reset knob (`NO RESET`).
- `FtHand.create(cin, { scale: 100 })`: `hand.plan({ from, to, t0, t1, t2, t3, prop: 'wrench', release, lose, up })`, `hand.update(t)`, `hand.tip(t)`, `hand.wrench`. `buildWrench()` → a 15 cm chrome combination wrench. The skin: `heroes/ay-hand.ts`'s `skinMaterial` (shared with other films; never edit it for this film) plus film-local layers in `FtHand`'s constructor: the bump's scale and `SKIN_KEEP` (a skin-tone keeper: blue-cast skin under the AI's glow is pulled toward a skin hue at its own brightness, so the knuckles never read bruised purple; `k` 0 turns it off).
- `RansomWord.create(cin, text, { height, seed, stack })` (in `heroes/ft-chorus.ts`): `stack` sets each word on its own line (`STACK_PITCH`), for a narrow 9:16 frame; the letters keep their order, so the same landing times drive both.

## B · CH1 + CH2 (builder B)

**Files.** `sections/ch1.ts` and `sections/ch2.ts` are each one `chorusSection(cfg)` call with their own tweakables at the top (counter base, pile, copier speed, stamp widths, captions). The five shots, cameras and lyric places are shared in `sections/ch1-shots.ts`; the desk set in `sections/ch1-set.ts` (`ChorusSet`, `PLACE`: where every prop sits; A's desk/pad and counters are scaled from cm). The kit is `heroes/ft-chorus.ts`.

**The chorus kit** `heroes/ft-chorus.ts` (shared; E reuses it in the final). Full API in the file header; summary:
- `chorusTimes(ctx, id)` finds every hook word by LINE text in that section (`T.l1 … T.tags[]`, the echoes told apart by their brackets); `chorusState(T, t, { leftBase, copiesPerBeat })` returns the choreography (scan, hook slam times, echo copy, sticker, rewind strain, copies, cross, stamp times, cues).
- Props: `Copier` (platen glass, light bar, lid, LCD, output slot; `glass` opacity for the under-glass view), `ZineSheet` (paper with a copier-light band), `notebookArt` → `xerox` → `zineArt` (the photocopy: non-repro blue drops out, toner spread, mottle, speckle, drum streak, black lid surround; red marker, gaffer tape, colophon), `RansomWord` (cut letters that slam), `StampMark` + `Stamper` (NOBODY), `CassetteDeck` (taped REW, the SECOND-CHANCE PLAN sticker), `CopyPile`, `drawZineCaption` (typed strip, HUD), `contactShadow`, `beatTicks`.
- Words: `copy.ts` › `CHORUS_KIT` (hook, copier badge, cassette, sticker, stamp, marker, colophon); the LCD words are `SHARED.copier`; the counters' plates `SHARED.tries`.

| time | shot | file | copy | constants |
|---|---|---|---|---|
| ch1 35.7 / ch2 82.2 → "first" | S1 SCAN: under the glass, the bar sweeps the face-down page (ch2: the probe cards on it) | `ch1-shots.ts` | `SHARED.header`, `SHARED.probes` (ch2) | `S1_CAM`, `S1_GRADE` (bloom, contrast, exposure under the glass) |
| "first" → "No" | S2 HOOK: FIRST on "first", TRY! on "try!"; a copy of the copy slides in on "(First try!)" (a slow creep; the slide renders with more sub-frames so it blurs, not steps; the final's F2 too) | `ch1-shots.ts` | `CHORUS_KIT.hook`, `.marker` | `S2_CAM`, `ECHO_SAMPLES`, `ECHO_WINDOW`, `HOOK_H` (ch1-set: the hook's letter height per aspect; 9:16 0.03 so FIRST TRY! fits the tall frame, here, in ch2 and in the final's F2) |
| "No" → "You" | S3 TAPE: the deck held wide, the sticker on "second" (it reads whole: TRY 1 OF 1, ALSO ONLY GETS ONE SHOT); a cut in to the taped REW key on "do-overs"; strain on "rewind!"; caption | `ch1-shots.ts` | `CHORUS_KIT.cassette/sticker`, `CH1.tapeCap` / `CH2.tapeCap` | `S3_CAM`, `S3_CUT_LEAD`, `S3_CREEP`, `S3_STICKER_AIM` (9:16 aims at the sticker's landing point, `stickerRest`, so the lens holds still as it slaps on; round 3, cam-b: it followed the flying sticker, a 4-frame whip); the sticker's place `STICKER` (ft-chorus.ts) |
| "You" → "First" | S4 PILE: close on COPIES: ∞; a cut on "want" to the desk (the pile, the red line ahead; one slow truck); a cut on "other" to COPIES: 1 | `ch1-shots.ts` | `SHARED.copier`, `CH1.pileCap` / `CH2.pileCap` | `S4_CAM` (x0 → x1), `S4_CUT_LEAD`, `S4_CREEP`; pile `PILE_BASE`, `COPIES_PER_BEAT` (one a beat: more made a smear of ghost sheets) |
| "First" → end | S5 GANG: the hook slams again; a NOBODY per "Nobody" (ch1 3, ch2 1, its one big stamp framed from further back), a slow pull back after each; 0.7 s after the last, a cut down in front of both counters (a steady creep) | `ch1-shots.ts` | `CHORUS_KIT.stamp`, `CH1.nobodyCap` | `S5_CAM`, `S5_PULL`, `S5_AIM`, `S5_REVEAL` (at, creep, creepDur), `S5_PULL_BASE` (ch2.ts); `STAMPS` (ch1.ts / ch2.ts); stamp spots `STAMP_AT`, `STAMP_MARGIN` (ch1-set.ts: the first lands below the marker scrawl; every stamp is kept on the sheet) |

Shot cuts are chosen from frame time in `shotAt()` (ch1-shots.ts), each keyed to its line's first word. The left counter clicks on every beat from `CH1_LEFT_BASE` (ch1.ts; ch2 counts on from it).

**Recipes.**
- Change a caption, the hook or the stamp word: `copy.ts` › `CH1` / `CH2` / `CHORUS_KIT` (canvas words refresh on reload).
- Move a stamp on the zine page: `STAMP_AT` in `ch1-set.ts` (page-local metres x, z and rotation); widths are `STAMPS` in ch1.ts / ch2.ts.
- More or fewer copies: `PILE_BASE`, `COPIES_PER_BEAT` in ch1.ts / ch2.ts.
- A camera: the named `S*_CAM` constant in `ch1-shots.ts` (16:9 `l`, 9:16 `p`).
- **The read-along's width in the choruses** (ch1, ch2 and the final): `CHORUS_LYRIC_W` in `look.ts` (9:16 0.7727 breaks the hook as NO SECOND SHOT, NO DO-OVERS, / NO REWIND! and keeps IT'S GOTTA WORK ON THE FIRST TRY! on one row; the window is [0.771, 0.7745), see its comment). If a chorus line's words or the display font change, re-measure the row widths and check the 9:16 frames at 37.2, 40.5, 87.0, 150.9, 154.5.
- The zine copy's corners curl; the corner the echo copy lands on lies flat (`flat: [1, 1]` on `S.zine` in ch1-set.ts, `ZineSheet.create`'s `flat`): move the echo (`zineWorld(0.32, 0.25…)` in ch1-shots.ts) to another corner and flatten that one instead, or its curl comes up through the echo.
- The copier's shell: `COPIER_LOOK` in `heroes/ft-chorus.ts` (the two body colours, roughness, the orange-peel bump, its reflection); the shell texture is `copierShell()`, the details (kick strip, door seams, the `CHORUS_KIT.copier.model` plate, the hot-surface pictogram, START) are in `Copier.create`.
- The zine's photocopy look: `xerox()` in `heroes/ft-chorus.ts` (`lo`/`hi` threshold = how fat and dark the toner goes; speckle and streak rates beside them).
- The page under the glass: `page` in ch1.ts (`aPageArt(ctx, 'pre')`, A's PRE page) / ch2.ts (`v2PageArt(ctx)`, C's v2 page), scanned at `PAGE_PX` (ch1.ts); the sheets take the page's 30:38 shape. The red marker's places on that page: `MARKS` in ch1.ts / ch2.ts (sheet fractions: `ring` [cx, cy, rx, ry], `under` [x0, x1, y], `scrawl` [x, y]; `zineArt` › `marks`).

**Re-render** (dev server at 127.0.0.1:5178):
```bash
npx tsx render/frames.ts --video try-3d --at 35.9,37.0,38.6,39.3,41.0,42.8,44.5,46.0,46.9,47.8,48.6,50.3,52.2,53.8,55.4,56.3 --out /tmp/ch1 --sheet
npx tsx render/frames.ts --video try-3d --at 82.4,83.6,85.0,85.7,87.3,89.2,91.0,93.3,94.2,95.0,96.3 --out /tmp/ch2 --sheet
```
Add `--w 1080 --h 1920` for 9:16. Fit QA: `npx tsx render/qa-fit.ts --video try-3d --from 35.6 --to 56.6` (and `--from 82.1 --to 97`, both aspects).

## C · V2 (builder C)

**Files.** `sections/v2.ts` is the section: shots chosen by frame time in `shotAt()`, every tweakable named at the top, the cameras `rowCam` / `endCam` / `spaceShot`, the posing `poseViking` / `poseEnd`, and the page's parts (`v2Counters`, `v2PageMarks`, `v2Bolt`, `cardBackParts`, shared with `v2-pages.ts`). Helpers: `v2-time.ts` (every word time, by line text), `v2-cam.ts` (page framing `frame` / `blend` / `handheld`), `v2-art.ts` (card faces, typewriter ink, the pen's sketches, slips, the LOST art), `v2-card.ts` (`ProbeCard`: the hinged card, its flip, its stamps; the wooden stamp tool), `v2-patch.ts` (the embroidery: twill, satin, tatami, radial letters, merrowed edge; the four generic designs and the `orbiter()` motif), `v2-sketch.ts` (the pen sketch per probe, keyed to words), `v2-cord.ts` (Viking's twine, its tags, the paper antenna), `v2-meter.ts` (the UNDERSTOOD meter; `meterArt` flat), `v2-grown.ts` (the tangle, heroes/growth.ts), `v2-space.ts` (stars, Earth, the red line in space, the probe, the wrench's space light), `v2-pages.ts` (`v2PageArt`).

**Words.** `copy.ts` › `V2` (the card fronts and the typed reports' labels, the stamps and dates, Viking's tags, the meter's dial, the bolt drawing). The probes' names, years, causes and prices are `SHARED.probes`.

**v2PageArt** (`sections/v2-pages.ts`; used by ch2's scan): `await v2PageArt(ctx, { px?, t?, tangle?, skip? })` returns v2's page as it ends, as a 30 × 38 canvas (default px 40 = 1200 × 1520). It shows the four cards face down on the right (report, sketch, price, UNDERSTOOD 100%, LOST), Viking's turned antenna and the slack twine with LINE HOME, then on the left Earth, the meter at 0, the 0.000% stamp and the bolt drawing, the counters and a thin trace of the tangle. `skip` takes 'counters' | 'cards' | 'line' | 'meter' | 'tangle'; `tangle` is 0..1. The cards go onto the photocopied page with `PHOTO_INK` (contrast, and a second multiplied pass offset by `bold` cm so the typed reports and sketches survive the toner's blur).

| time | shot | what | copy | constants (v2.ts) |
|---|---|---|---|---|
| 56.4 → "Mars" | S1 SPACE | the red line in space, Earth left of it (lit in world space: a gibbous day side, the terminator and night city lights toward THE GAP, an atmosphere halo), a faint Milky Way behind the stars; the probe (`buildProbe` in v2-space.ts: an octagonal gold-blanket bus, two three-panel wings, a ribbed dish that keeps pointing home at Earth) crosses on "launched" and is gone; the wrench tumbles in on "Nobody's" and settles right of the line | – | `S1_CAM`, `S1_APERTURE`, `WRENCH` (frame-relative `sx`/`sy`/`d` per aspect); in v2-space.ts `EARTH_LOOK` (cloud, city, twilight, glint, halo), `MILKY` (gain, width, dust), `SPACE_SET.earth` / `earthXP` (9:16) |
| "Mars" → "Climate" | S2 OBSERVER | patch close: a low raking macro on the embroidery, focused on the patch so the next card's patch falls soft under the read-along (a slow drift); a cut out wide as the card flips over the line on "eight"; a cut in on the report; price on "million"; the valve leaks; RUPTURE on "boom" | `SHARED.probes.observer`, `V2.report` | `ROWS[0]`, `flipT`, `priceT`, `PRICE`, `ROW_CUT` (wide, back, creep), `PATCH_CAM` (tilt, aperture/apertureP, samples, focus point) |
| "Climate" → "Polar" | S3 CLIMATE | flip on "pounds"; red and blue paths diverge; BURNED UP? / SKIPPED OFF? | `SHARED.probes.climate` | `ROWS[1]` |
| "Polar" → "Viking" | S4 POLAR | flip on "legs"; LANDED! in midair, ENGINE OFF, falls on "ground" | `SHARED.probes.polar` | `ROWS[2]` |
| "Viking" → "Crafted" | S5 VIKING | flip on "got": the twine pulls taut from Earth (LINE HOME) and lies over the card's back to the paper antenna (the patch and the antenna ride the card's bend in the flip: `ProbeCard.mount`); the update rides it (portrait: one slow move with it); the antenna turns on "turned"; a cut back on "round" for the gang's line: the twine slips off and its free end recoils back across the line to lie on Earth's side; lyric in light type (the row lies at the page's foot) | `V2.viking` | `EARTH` (its y sets where the twine crosses the typed report: in the gap above IT HAD WORKED…), `DISH_TURN`, `VIKING_RIDE`, `ROW_CUT.home`, `PORTRAIT_AIM`; in v2-cord.ts `SLACK` (where the slipped twine comes to rest) |
| "Crafted" → "And" | S6 CRAFTED | the meter drops and swings to 100; the pen draws one bolt with every size; a blue UNDERSTOOD stamp per card on "best", "had", "knew", "bolt" | `V2.meter`, `V2.bolt`, `V2.stamp.understood` | `METER`, `METER_UP`, `BOLT`, `UNDERSTOOD`, `understoodT` |
| "And" → "AI" | S7 FELL | four wooden stamps at once on "fell": LOST + date; a red flash | `V2.stamp.lost/dates` | `LOST` |
| "AI" → 82.2 | S8 GROWN | down low beside the meter: the tangle grows over AFTER on "grown"; the meter swings to 0; a cut back out to the whole page on "knows" (0.000%) | `V2.stamp.grown` | `TANGLE`, `GROW_TAIL`, `TANGLE_DIM`, `TANGLE_BLOOM`, `ZERO`, `END_CUT` |

**Recipes.**
- Change a word on a card, tag, stamp, the dial or the slip: `copy.ts` › `V2` (facts: `SHARED.probes`, the director's block).
- Move when a card flips or a stamp lands: `flipT` / `priceT` / `understoodT` at the top of v2.ts (keyed to words in `v2-time.ts`; add `+ 0.1` for a later hit).
- A card's row on the page: `ROWS`. A stamp's place on a card: `PRICE`, `UNDERSTOOD`, `LOST` (card cm from the hinge, y down).
- The wrench: `WRENCH.l` / `.p` (`from` → `to` place in the frame: sx, sy in −1..1 of the half-frame, d metres from the lens), `.spin`; its shine: `envMapIntensity` and the env in `v2-space.ts` › `spaceEnv`.
- A patch: `DESIGNS` in `v2-patch.ts` (regions: shape, thread colour, stitch); the orbiter motif is `orbiter(x, y, rot, scale, wing)`.
- The tangle's look: `TANGLE_LOOK` in `v2-grown.ts` (a dark glassy navy body: `base`, `line` bands, `rim`; the light inside it: `emit`, `signal` + `sigSpeed` = the pulses racing out from the roots, `tips`; `points`/`act` = its sparks; `light` = its blue on the cards, from `lightZ` cm over the mound: kept high, at 10 cm, because a light just over the strands made a pale hot spot on the cards that read as a haze over the tangle's centre in the wides, 79-82 s) and `TANGLE_DIM` / `TANGLE_BLOOM` in v2.ts. Its shape: `TANGLE` (the mound) and the colonize call.
- Viking's twine: it lies on the paper, then over the flipped card's back (`over` in `poseViking`, the card's surface) to the antenna's feed; where it crosses the report: `EARTH.y`; where it lands when it slips: `SLACK` in `v2-cord.ts` (keep the end past `TAG_X` so the LINE HOME tag stays on it, and off the card: the S6 stamps come down there next). Anything fixed to a card's face that must follow its bend in the flip: `card.mount(obj, cmFromHinge)`.
- The bolt drawing: `v2Bolt()` in v2.ts (strokes in cm from `BOLT`, word-keyed); it stays on the page through S8.
- A camera: `rowCam` (S2–S5: patch → a cut out wide over the flip → a cut in on the report, `ROW_CUT`; portrait aims `PORTRAIT_AIM` up), `endCam` (S6–S8, `END_CUT`), `S1_CAM` + `S1_PAN_DELAY` (space).
- Which shots print the lyric light (the band on the dark desk): `darkBand()` in v2.ts.

**Re-render** (dev server at 127.0.0.1:5178; Node 20+):
```bash
npx tsx render/frames.ts --video try-3d --at 56.8,58.3,59.2,60.2,61.8,63.5,65.2,67.3,68.8,70.2,71.8,73.3,74.7,76.2,77.4,78.5,80.0,81.5 --out /tmp/v2 --sheet
npx tsx render/frames.ts --video try-3d --at 56.8,58.3,59.2,60.2,61.8,63.5,65.2,67.3,68.8,70.2,71.8,73.3,74.7,76.2,77.4,78.5,80.0,81.5 --out /tmp/v2p --w 1080 --h 1920 --sheet
npx tsx render/qa-fit.ts --video try-3d --from 56.4 --to 82.2            # and --w 1080 --h 1920
```


## D · V3 (builder D)

**Files.** `sections/v3.ts` (the section: setup, posing, `cameraAt()` with every framing, the lyric looks), `v3-time.ts` (every hit keyed by line text + word; FB seconds only as fallbacks), `v3-type.ts` (letterpress: the glyph atlas of REVERSED letters, `TypeTray` beech cases with a brass card holder, instanced `Sorts` with inked relief faces, `dropPose` / `tumblePose`, `cardCanvas`), `v3-odometer.ts` (the brass odometer: 20 ivory wheels, engraved plaque and strip), `v3-art.ts` (the 2026 clipping, the blue wash, pen strokes, the sealed box with its skip, the search and exit paths). Words: `copy.ts` › `V3` (+ `SHARED.overflow`, `SHARED.rules`). Built on A's `FtPage` / `FtGap` (page cm; THE GAP is x = 0) and A's typed slips and glow sprites (`a-art.ts` `slipDraw`, `glowSprite`, `glowMaterial`).

**Layout (page cm, z out of the paper):** the 256-slot tray `TRAY` on the BEFORE half, the spill squares under its front rim (`ROW_A_DROP`, `ROW_B_DROP`), the odometer on the desk left of the pad (`ODO_AT`), the four rule trays on the AFTER half (`RULES`, `RULE_RAIL`), the clipping and the sealed box low on the BEFORE half (`CLIP`, `BOX`, `ESCAPE_END`), slips `SLIP1/4/6`, stamps `HIJACK_STAMP`, `CRASH_STAMPS`, `FOUND_STAMP`. Light: the low raking key `RAKE` (real shadows: v3 switches the renderer's shadow map on), `ODO_FILL`, the lamp dimmer `LAMP_DIM` / `DIM_SEARCH` / `DIM_RULES`. The camera holds each framing with a slow drift (no shake, no kick push). The falling, tumbling and spilling sorts and the rule trays dropping in render with more samples and a shorter shutter (`BUSY`, `busyAt()` at the foot of v3.ts).

| time (word) | shot | what | copy | constants |
|---|---|---|---|---|
| start → "two-eighty" | S1a | the card LOGIN SCREEN · NAME (256 LETTERS), the TRIES counter behind; a sort drops on "Hacker", "types", "a", "name" | `V3.tray` | `TRAY`, `land[]` in setup |
| "two-eighty" → "two-fifty-six" | S1b | cut wide: the flood fills the case row by row; the slip lands on "letters" | `V3.slip1` | `SLIP1` |
| "two-fifty-six" → "spill" | S1c/S2a | cut: the front-left corner: the 257th sort lands on the rim and teeters; tips over on "Twenty-four" | – | `spill[]` in setup |
| "spill" → "eight" | S2b | cut low along the rim: 16 sorts tumble into the squares (MEMORY THE NAME SHOULD NEVER TOUCH) | `V3.spillRow` | `ROW_A_DROP` |
| "eight" → "One" | S2c | cut over NEXT: the last 8 (the weird letters, blued steel) land in NEXT; it floods blue on "hijack" + HIJACKED | `V3.next`, `V3.hijacked`, `V3.name.payload` | `ROW_B_DROP`, `HIJACK_STAMP` |
| "One" → "never" | S3a | the brass odometer (9:16: from the front-left, the page behind it): ODDS OF A RANDOM GUESS 1 IN 18,446,744,073,709,551,616 (18 BILLION BILLION); the wheels spin | `V3.odometer`, `SHARED.overflow.odds` | `ODO_AT`, `ODO_P_SIDE` |
| "never" → "Unless" | S3b | cut: the page beside it: a guess stops and CRASH on "never", "stumble", "on", "it", "blind"; NEXT re-rolls | `V3.crash` | `CRASH_STAMPS` |
| "Unless" → "searching" | S4a | from behind the login tray across THE GAP (9:16: from lower on the page, light lyrics): the room darkens, the AI's light rises right of the line, a pool of blue on the paper under it; the slip | `V3.slip4` | `SEARCH_FROM`, `RISE_SIZE`, `RISE_LIGHT`, `POOL`, `DIM_SEARCH`, `SLIP4` |
| "searching" → "Then" | S4b | cut wide (9:16: from behind the odometer): it streaks straight across the line to the odometer (a trail) | – | `TRAIL` |
| "Then" → "find" | S4c | cut: the odometer; the wheels lock left to right under the light on `TARGET` | – | `TARGET`, `lockT` in setup |
| "find" → "Every" | S4d | FOUND · FIRST TRY (blue); NEXT blue again with the weird letters | `V3.found` | `FOUND_STAMP` |
| "Every" → "Don't" | S5 | pan across the line: four rule trays land on "rule", "give", "AI", "login" (RULE n FOR THE AI + SHARED.rules) | `V3.ruleHead`, `SHARED.rules` | `RULES`, `RULE_RAIL`, `AI_GLOW` |
| (rule trays spill) | S6 | each tray's 8 spilled sorts come to rest in a scatter that never overlaps (two staggered rows below the upper trays, one row below the lower) | – | `RULE_SPILL` |
| "Don't" → "looking" | S6a/b | tray 1 floods with the AI's blue sorts and spills on "smarter" (16:9: the focus on tray 1 with a wide aperture, so the lyric lies on the soft trays 3 and 4); cut to tray 3 for "Wait for humans"; the AI's haze thinner while close | – | `ruleFill` in setup, `S6A_DY`, `S6A_FOCUS` (aperture, sub-frames), `AI_GLOW_NEAR`, `RULE_SPILL_BAND` |
| "looking" → "Twenty" | S6c | the four trays: the light feels along trays 2 and 4, both spill on "crack"; the slip drops from low just after the cut, framed clear of the lyric and its next-line preview | `V3.slip6` | `SLIP6`, `SLIP6_DROP_H`, `SLIP6_AFTER`, `S6C_Y/H/LOW` (16:9), `S6C_YP/HP` (9:16) |
| "Twenty" → "Found" | S7 | back left: the 2026 clipping lands on "twenty-six"; the pen draws the sealed box on "AIs on a test"; on "sealed up tight" its wall thickens into an engineer's section (an outer line and a bolt in each corner on "sealed", the 45° hatch on "up tight"; sweep 7, lens B: S8's close was a thin rectangle on bare grid); a blue point inside (light lyrics: the band lies on the desk; 9:16 has its own region, the page's foot near 0.7 of the frame) | `V3.clip` | `CLIP`, `BOX`, `BOX_WALL`, `S7_P` (9:16); `sealedWall` (v3-art.ts) |
| "Found" → "hacked" | S8a | cut close: the point feels along the walls and finds the skip on "hole" (9:16: the lyric raised onto the paper); the skip is a tunnel through the whole hatched wall (`BOX_SKIP`, 0.28 cm, its two cut faces drawn), so the point and its blue line go out through a hole, not through the wall (at 0.09 cm the pen's round ends closed it, sweep 7); 16:9 is centred lower on the page (`S8A_DY`, `S8A_H`) so the hatched bottom wall lies above the lyric band | – | `BOX.skipY`, `BOX_SKIP`, `BOX_WALL`, `S8A_DY`, `S8A_H`, `S8_LOW_P`, `S8_LYRIC_P` |
| "hacked" → "outside" end | S8b | cut: out through the skip; a glowing blue line runs to THE GAP | – | `ESCAPE_END` |
| → 125.8 | S8c | cut wide: the whole page filling the frame, a slow pull back (9:16: steeper, the line up the middle) | – | – |

**Counters.** `gap.placeOn(page)`; the left counter starts where ch2's last beat left it (`leftAtStart()`, from B's `CH1_LEFT_BASE` = 4,012 counted on every beat of ch1 and ch2) and spins +2,600 through "One in eighteen billion billion…" (the random tries); the right one never moves.

**Recipes.**
- Change any word: `copy.ts` › `V3` (canvases and inked words refresh on reload). The 8 weird letters are `V3.name.payload` (each must be a glyph Fraunces has; they are added to the atlas).
- Retime a hit: change which word it keys to in `v3-time.ts` / the setup line (e.g. `T.hijack`), never seconds. Shot cuts are in `shotAt()` and `cameraAt()` (frame time).
- Move a prop: its constant at the top of `v3.ts` (page cm; x right of THE GAP is AFTER).
- A camera: the `frame(cin, centre, w, h, dir, { fovL, fovP, low })` call in its branch of `cameraAt()` (w × h = the page region to fit; `dir` = toward the camera; `low` = the share of the frame kept for the lyrics). 9:16 variants are the `P ?` branches.
- How a sort tumbles over a rim: `tumblePose` in `v3-type.ts` (it turns round its middle and runs forward over the lip before it drops; `arc` = how high, `twist` = its turn once it lies on the paper). A sort flipped in place (the NEXT re-rolls): `flipAboutMiddle(pose, angle, lift)`. A sort resting on the paper: `restOnPaper(x, y)` in v3.ts (the cockle's highest point under its foot). Never rotate a sort about its foot: half of it swings through whatever it stands on.
- The type's look: `v3-type.ts` face shader (metal shoulder colour, ink colours, `bumpScale` = relief), `TYPE` (pitch, body, heights), `BLUED` in `v3.ts` (the AI's blued steel).
- The sealed box's wall: `BOX_WALL` in v3.ts (`w` = its thickness, `pitch` = the hatch's spacing, the line weights); the strokes are `sealedWall(BOX, skipY, BOX_SKIP, w, pitch)` in v3-art.ts (the outer line, the tunnel's faces, the corner bolts, the hatch clipped to the four sides). The exit path's straight start (`exitPath`, 0.35 cm past the skip) must stay longer than `w`, or the escape bends inside the tunnel.
- The odometer's number: `TARGET` in `v3.ts`; its plaque words come from `V3.odometer` and `SHARED.overflow.odds`.
- A slip's type runs into its corner tape: raise `SLIP_INSET` (or a slip's own `inset`, as `SLIP6.inset`); `insetSlip()` wraps A's `slipDraw`.
- A lyric sits on the dark desk in dark ink (or on paper in light type): `darkAt()` picks `SPACE` vs `VOICES` per shot and aspect.

**Re-render** (dev server at 127.0.0.1:5178):
```bash
npx tsx render/frames.ts --video try-3d --at 97.2,99.0,100.7,102.3,104.1,105.8,107.4,109.0,110.8,112.3,114.0,115.6,117.2,118.8,120.5,122.5,124.5 --out /tmp/v3 --sheet
```
Add `--w 1080 --h 1920` for 9:16. Fit QA: `npx tsx render/qa-fit.ts --video try-3d --from 96.8 --to 125.9` (and `--w 1080 --h 1920`).

## E · BR + FINAL (builder E)

**Files.** Bridge: `sections/br.ts` (shots, cameras, grade, HUD calls, lyric places), `br-world.ts` (the woodcut sets: `SET`, `LOCK`), `br-wood.ts` (the white-line woodcut material `woodMat` and sky `woodSky`), `br-art.ts` (banderoles, the gauge's dial, the alchemists' signs, `roughen`), `br-hud.ts` (the curses card, captions, coming-next slates, the UNDERSTOOD readout), `br-flood.ts` (the red flood on A's page). Final: `sections/final.ts` (shots, cameras, counters' schedule, HUD), `final-poster.ts` (the constructivist poster, `LAYOUT` per aspect), `final-set.ts` (B's `ChorusSet` plus the rewind pages, tape, AI light, THE GAP post, hook and stamps, the pad's counters; `FPLACE`; `satinCounters` / `PAD_STEEL` = the lamp-lit counters' steel, used by the flood too), `final-end.ts` (the end card slips, `END`). Word times: `sections/e-time.ts` (`brTimes`, `posterTimes`); the final chorus uses B's `chorusTimes(ctx, 'final')`. Words: `copy.ts` › `BR`, `FINAL` (+ `SHARED.poster/rules/tries/endCard`, `CHORUS_KIT`).

**The look.** The bridge is a trailer printed as a white-line woodcut in space: tone is the WIDTH of the paper-white cuts (`woodMat`: `mode` = which way the cuts run, `freq`, `dim`/`lift` per part, `glowK` = how much of the AI's blue a part takes); THE GAP is the red block (A's `ftRedLine`, flattened); the AI is machine blue. The counters stay real steel (the deadpan anchor). The final's poster is a print: red on the squared page, words knocked out to the paper with the black keyline out of register.

### Shot table
| time (word) | file | shot | copy | constants |
|---|---|---|---|---|
| br start → "A" (B2) | br.ts / br-world.ts | S1 PROBE: Viking's lander drifting off right of the line, its cut antenna cord with the tag; the AI's blue light on "AI's"; Earth on the BEFORE side; card I (16:9: below BEFORE \| AFTER) | `BR.probe.tag`, `BR.curses` | `CAM.S1`, `SET.probe`, `poseProbe`, `CURSE_Y_L` (br-hud.ts) |
| B2 → B3 | br.ts | S2 GAUGE: the needle climbs on "reactor", hesitates, chooses on "think"; slate NEXT · No. 14 | `BR.gauge`, `BR.next14` | `CAM.S2`, `needleValue` |
| B3 → B4 | br.ts | S3 LOCK: padlock cutaway; a pin set on "picked / something / smarter / than" (PICKED stamps on the rule tags); a cut up and back on "locksmith": the plug turns and the shackle springs up clear of the body, then swings round its long leg | `SHARED.rules`, `BR.lock` | `CAM.S3`, `LOCK_CUT`, `LOCK`, `SHACKLE` (br-world.ts: `rise` by `riseBy`, then `swing` from `swingFrom`; keep `swingFrom` ≥ `riseBy`, or the short leg's foot sweeps through the body's top), `lockState` |
| B4 → B5 | br.ts | S4 GROWN: the tangle; push on "know"; surge on "grown"; UNDERSTOOD 0.000%; card IV | `BR.grown` | `CAM.S4`, `poseGrown` |
| B5 → "alone" end | br.ts | S5 ALCH (9:16: the THEN · No. 15 slate between the counters and the read-along, `NEXT15_Y_P`): him and the reactor whole (both aspects framed so the read-along lies on space, not the robe) → space → both counters rise in on "first try" → far out on "alone"; caption + slate THEN · No. 15 | `BR.alch`, `BR.alchCap`, `BR.next15` | `S5_KEYS` (keyed to words), `COUNTER_SCALE`, `ALCH_FACE` (br-world: face/beard lift, hood opening) |
| → br end | br-flood.ts | S6 FLOOD: the red line bleeds across A's page until the frame is red | – | `FLOOD_LAG`, `FLOOD_DONE`, `FRONT_MAX`, `CAM.l/p` (br-flood) |
| "NOBODY" → "It's" | final-poster.ts | P POSTER: a word slammed per onset; the slip lands on "BE"; the printed loud-hailer (paper cone, halftone shade) shouts at TRY | `SHARED.poster`, `FINAL.poster` | `LAYOUT` (word rects, `hailer`, `note`), `NOTE_ON`, `POSTER_PUSH` |
| "It's" → "first" | final.ts | F1 SCAN: the poster face down under the copier's glass, the light bar | – | `F1_CAM` |
| "first" → "No" | final.ts | F2 HOOK: the poster's photocopy (red → toner), FIRST TRY! slams, the echo copy | `CHORUS_KIT.hook` | `F2_CAM` |
| "No" → "You" | final.ts / final-set.ts | F3 REWIND (the read-along prints light: its band lies on the dark desk under the pages' feet): four of the film's pages slap straight down two beats apart, backwards (`REWIND_ART`: the bridge's lock, v3's 2026 clipping, C's real v2 page via `v2PageArt`, A's v1 page); the HUD's REWIND readout held steady (no blink); tape NO REWIND on "rewind!" | `FINAL.rewind` | `F3_CAM`, `REWIND_EVERY`, `REWIND_CLEAR` (final.ts); `REWIND_ART`, `REWIND_SLAP`, `REWIND_STACK`, `FPLACE.stack` (final-set.ts) |
| "You" → "First" | final.ts | F4 CROSSING: low and close beside TRIES (it ticks on every beat: "test it all you want"), the deck and the left copier soft behind it under the warm lamp, the right counter at the right, THE GAP's red strip running between them; one slow truck right (one `minJerk` from "You" to "First") across the line to the right counter, while the AI's light floats in from the left (on "want" in 16:9, "counts" in 9:16) in the band between the counters' tops and the caption, crosses the strip on "other" and ends over the right counter, lighting the counters as it passes; the focus follows the AI, then racks to the right counter from "other" to "side"; plate → RETRIES 0 on "side"; words print light; the caption from just after the cut. (Sweep 7: it opened a metre back and 36 cm up over the whole BEFORE side, every prop small on a dark desk, the AI a lone sparkle; THE GAP's tall post no longer stands in this shot, F7 keeps it) | `FINAL.crossCap`, `SHARED.tries.rightFinal` | `F4_WIDE` → `F4_END` (per aspect), `AI_X` (per aspect, keyed to words), `AI_Y` (its height by x, per aspect: keep it in the band above the counters' tops, or from the low lens it reads as a glint on a counter's corner), `AI_Z` (its depth by x), `AI_F4_LIGHT`, `F4_RACK`, `CROSS_CAP_IN`; the AI's halo `aiHalo` (final-set.ts: a smooth gaussian falloff) |
| "First" → "Nobody" | final.ts | F5 AFTER: the right counter; FIRST TRY! slams in front of it; the AI eases up to wait beside the counter (right of it, never on it); 24 sub-frames so the copier's sheets flying past the left of the frame blur instead of stepping | `CHORUS_KIT.hook` | `F5_CAM`, `FPLACE.hookAfter`, `HOOK_AFTER` (letter height; 9:16 stacks FIRST over TRY! at `atP`), `AI_WAIT`, `AI_FLOAT` (its slow bob), `F5_SAMPLES`; the AI's look `AI_SEED` (final-set.ts: a knot of glowing filaments, its halo) |
| "Nobody" → scat | final.ts | F6 NOBODY across the photocopied poster (inked twice, so the poster's white type doesn't show through the word) | `CHORUS_KIT.stamp` | `F6_CAM`; the stamp `FPLACE.stampAfter` (final-set.ts) |
| scat → "Nobody" (2) | final.ts | F7 SCAT: both counters; the left spins out and stops dead; the right never moves | `FINAL.scatCap` | `F7_CAM`, `SPIN_IN`, `SPIN_STOP` |
| "Nobody" (2) → +0.35 | final.ts | F8 LAST: down on the pad, A's stamp tool brings down the last NOBODY | `CHORUS_KIT.stamp` | `END_CAM`, stamp spot in `setup` (`page.stamp`) |
| → 180 | final-end.ts | END: the verdict slip, then the next/title slip once the last sung line has left the screen, both counters on the pad (the desk's glowing line is hidden here: on the pad the margin line is THE GAP) | `SHARED.endCard` | `END`, `END_LAND`, `LAST_LINE_CLEAR` (final.ts), `END_CAM` |

### Recipes
- **Change a word:** `copy.ts` › `BR` / `FINAL` (or SHARED via the director). Canvas words are SETUP: reload.
- **Retime a hit:** keyed to words in `e-time.ts` / B's `chorusTimes`; change which word (e.g. the lock's pins use `[T.picked, T.something, T.smarter, T.than]` in `lockState`), not seconds.
- **A woodcut part too white or too black:** its `woodMat` options in `br-world.ts` (`dim` darkens, `lift` brightens, `freq` = cut density, `warp` = how much the cuts wander, default 0.38); the whole print's tone curve is `pow(tone, 1.7)` in `br-wood.ts`; the cutter's hand (each cut's `chisel` taper and weight, its `jog` off its slot, the `rag` of its edge) is in the same shader; the key light is `woodLight()`.
- **A counter's top too hot under the lamp (flood, end card):** `PAD_STEEL` in `final-set.ts` (`env`, `tone`, least `rough`, most `metal`). `satinCounters` (the intro, the flood, the end card) leaves the digit wheels alone (`userData.wheels` on their material in heroes/ft-gap.ts): with the rest's 0.06 reflection the digits went black there (sweep 7, defect 9).
- **Move a camera:** `CAM.S*` / `S5_KEYS` / `LOCK_CUT` (br.ts), `F*_CAM` / `F4_WIDE` / `F4_END` / `F3_CREEP` / `END_CAM` (final.ts); 16:9 `l`, 9:16 `p`. No shot has handheld noise, kicks or rolls: keep it that way (the user's rule).
- **The rewind (F3):** which pages and their order: `REWIND_ART` in `final-set.ts` (keys: poster, alch, lock, clip, odds, v2, pre, v1); how often: `REWIND_EVERY` beats in `final.ts` (more pages or one a beat brought back the strobing: keep every region under 2.5 flashes/s, `python3 tools/mvqa/flashmeter.py clip.mp4 --runs`); the slap's drop, time and turn: `REWIND_SLAP`; how the pages lie on the stack: `REWIND_STACK` (`gap` between pages, their `cockle` ripple via `ZineSheet.create`'s `cockle`, `curl`): keep 1.6 mm × cockle plus 1 cm × curl under `gap`, or the page underneath comes up through the one slapped on it (it did at 153.6 s: the lock page's title and padlock through the 2026 clipping).
- **The crossing (F4):** the framing is `F4_WIDE` → `F4_END` in final.ts; the AI's path is `AI_X` (x keyed to the words), `AI_Y` (height by x) and `AI_Z` (depth by x), each per aspect. Keep the AI between the caption's foot (~0.2 of the frame) and the counters' tops (~0.43 in 16:9, ~0.54 in 9:16), moving one way through the frame (in 9:16 the truck outran a longer path and the AI slid off the left edge); check frames at 157.6, 158.4, 159.0, 159.5 and 160.25 in both aspects. Prove a camera change with campath + camana.
- **The poster's layout:** `LAYOUT.land` / `.port` in `final-poster.ts` (rects are fractions of the sheet; keep 5% margins).
- **The counters:** the final's schedule is in `final.ts` setup (beat clicks from B's count, the scat spin, the relabel on "side"); the bridge's in `br.ts` setup.

### Commands
- Frames (br): `npx tsx render/frames.ts --video try-3d --at 126.4,127.2,128.0,129.4,131.0,132.6,134.2,135.9,137.5,139.5,141.5,143.5 --out <dir> --sheet` (add `--w 1080 --h 1920`)
- Frames (final): `npx tsx render/frames.ts --video try-3d --at 144.5,145.3,146.2,147.2,148.5,149.7,151.0,152.3,153.0,154.8,156.5,158.3,160.6,162.2,163.8,165.5,167.5,169.5,170.5,172.5,175.0,177.5,179.5 --out <dir> --sheet`
- Fit QA: `npx tsx render/qa-fit.ts --video try-3d --from 125.6 --to 180` (and `--w 1080 --h 1920`)
- Commit: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== E · BR + FINAL (builder E)" "\Z" <files>`

## Release (director)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit). This film uses **no downloaded models**, so the worktree needs only the `node_modules` symlink. Renders need Node 22 (`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`; the shell's default Node 16 can't run Playwright or tsc).

- **Release (current):** `ONLY="13" nohup bash tools/mvqa/releasesome.sh <sha> 3 > /dev/null 2>&1 &` from ~/code/iabied-musical. It renders 1920x1080 and 1080x1920 at --crf 20 --maxrate 16M from that commit in its own worktree (out/wt-release2, :5292), checks them, packages HLS into the next out/films-site/first-try/rN, makes the 720p fallbacks, deploys with wrangler, then the catalog and the site. Watch `tail -f out/release/mv/<sha8>/release.log`; rerun the same command to resume. One render by hand: `npx tsx render/render.ts --video try-3d --w 1920 --h 1080 --workers 4 --base http://127.0.0.1:<port> --crf 20 --maxrate 16M --audio public/audio/first-try.m4a --out <file>.mp4` (and `--w 1080 --h 1920`).

| what | value |
|---|---|
| id | `try-3d` |
| audio | `public/audio/first-try.m4a` (180.0 s) |
| slug | `first-try` |
| release folder | `out/films-site/first-try/r<N>` (r1 is the first release) |
| phone highlight | starts at 35.7 (ch1: the copier scan, the ransom hook, the taped cassette, COPIES: ∞, the NOBODY stamps, then v2's probe leaving Earth) |
| catalog | No. 13's entry in `src/content/catalog.ts` |

The catalog entry needs:
- `film` URLs: `https://iabied-films.pages.dev/first-try/r<N>/{landscape,portrait}/master.m3u8`
- fallbacks: `/films/first-try-720p.mp4` and `/films/first-try-720x1280.mp4`
- `video: 'try-3d'`, `score: 'try-3d'`, and the real `minutes` (3.0)

## Re-render a single moment
```bash
npx tsx render/frames.ts --video try-3d --at 14.3,42.8,74.0,105.0,136.5,161.0 --out /tmp/ft
```
```bash
npx tsx render/frames.ts --video try-3d --at 14.3,42.8,74.0,105.0,136.5,161.0 --w 1080 --h 1920 --out /tmp/ft-p
```

## Open (after the 2026-10-23 polish pass; the live list is `docs/progress/mv/13.md`)
- Fixed in the polish pass: br 136.5 lyric over the robe; v1 9:16 row-3 shots (light lyrics on the desk); BEFORE | AFTER clipped in the probe shot.
- Fixed in round 3 (2026-10-26): ch2's photocopied report text (`PHOTO_INK`); the AI's light on the counters (`AI_X`, `AI_Z`, `AI_WAIT`, `F4_RACK`); v3 9:16 S7's empty desk (`S7_P`); 16:9 S6a's lyric over tray 3's grid (`S6A_FOCUS`); F5's FIRST TRY! cut by the frame in both aspects (`HOOK_AFTER`); the reach's purple knuckles (`SKIN_KEEP`).
- Still open: v2 (77.4) "Crafted by the best we had" over the dark left edge; the final rewind's lyric over mixed desk and paper; v2 tangle saturation; the TRIES digits are small in 16:9 wides (they read at 96.5; dim in the intro's opener, where the count is still 0).
- **Sweep 7 (2026-11-01, mv7-13; record `docs/progress/mv/sweep7/13.md`):** the count-in slip and v1's bridge clipping no longer fall through the TRIES counter (`from: PAPER_FROM_SIDE`); v2's space shot (Earth, the Milky Way, the probe), the copier and the final's AI light upgraded from plain to hero (`EARTH_LOOK`, `MILKY`, `COPIER_LOOK`, `AI_SEED`). Second pass: pre's reaching hand rides clear of the paper and lifts as it goes home (`REACH.lift`); v3's spilled sorts tumble round their middle over the rim and the NEXT re-rolls flip round their middle (`tumblePose`, `flipAboutMiddle`, `restOnPaper`); the zine's corner under the echo copy lies flat (`flat`); v2's tangle is a dark glassy growth with the light inside it (`TANGLE_LOOK`); the scan's bloom no longer washes the page (`S1_GRADE`).
