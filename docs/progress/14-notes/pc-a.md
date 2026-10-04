# pc-a (builder A: intro + v1; the room, the sparks) · resumable note

**Owns:** `src/cinema/heroes/pc-room.ts` (SHARED hero: the control room), `src/cinema/heroes/pc-sparks.ts` (SHARED hero:
the chain-reaction engine), `src/cinema/songs/pc/sections/intro.ts`, `v1.ts`, `a-time.ts`, `a-art.ts`, `a-crt.ts`,
`a-cam.ts`; copy.ts block `A · INTRO + V1 (builder A)` (PC_ROOM, PC_INTRO, PC_V1); EDIT.md block `## A · INTRO + V1 (builder A)`.

## Done (as of 2026-10-04, WRAP UP)
- Both hero APIs committed (d74f4d5) and relayed; grown since, only by additions (all in each file's header and in
  EDIT.md › A). Peers' asks all covered: pc-d (rods.out/counter/rule/ruleGlow, estop guard/press, per-tube lights,
  needles/lamps overrides, alarm, slots.timer, room.materials, rodCount), pc-e (ai.power, worse[4], extraPhrases,
  specimen slot with a real hole and clear glass, OFF anchors, chart pens with inks and ROOM.chart.penRows, truly
  dark lights-0 room), pc-b (gauge slots in metres; pc-gauge's ROOM_SCALE).
- Room look: painted enamel face, desk and cabinet doors (seams, screws, chips, finger marks, soft shadows round every
  instrument), lino floor, ceiling tiles, annunciator band, wall clock (state.clock), chairs, plant mimic, door,
  SAFETY FIRST poster, phone, binders, mug; recessed CRT and chart windows (bezelGeometry); lit curse sign
  (state.curseSign); overhead shadow-casting key (renderer shadows on, PCFSoft); env control (dark is dark);
  room.adopt(obj) for peers' heroes; rod board default = 23 in (never all in: no total rod count on screen).
- Sparks: drawChain (radial and 'down' family tree), drawGrid (ledger with 65 slow, lift, extras, refill), drawBurst
  (long phosphor trails), drawTrack, SparkCloud (3D).
- intro round 3 (8 shots) and v1 round 3 (7 shots) committed, both aspects reviewed at full size; EDIT.md block
  written; qa-fit clean for my canvases (0–80.2 both aspects; the one remaining setup overflow, canvas 1280×256 "0",
  is pc-d's digitStrip in build-art.ts, and pc-d has been told).

Self-scores (round 3): intro: Form 4, Light 3.5, Depth 3.5, Camera 4, Type 4, Sync 4, Idea 4, Lyrics 4, Clarity 4,
Style 3.5. v1: Form 4, Light 3.5, Depth 3.5, Camera 3.5, Type 4, Sync 4, Idea 4.5, Lyrics 4, Clarity 4.5, Style 4.

## Round 4 (resumed 2026-10-04, then WRAP UP at 98% weekly): director's notes
- Note 1 DONE (needs one more look): v1 now has a `name` shot ("Curse one." / "Speed."): the SPEED lamp soft and
  large behind the words, lyric centred at scale NAME_SCALE = 4 (portrait ×0.8), 20 sub-frames (NAME_SAMPLES) so the
  bokeh stays smooth; the camera is nearly still (a 1 cm push). The instrumental before it is the `panels` shot.
  OPEN: in the last render (scratch pc-a/n3, 41.2) the lamp sat left of centre; it may have been a stale hot reload
  (the camera now targets the lamp +1.2 cm in x). Re-render 41.2, 42.7, 43.3 in both aspects and check the lamp is
  centred behind the word; nudge `target` in v1.ts › case 'name' if not.
- Note 1 VERIFIED (re-rendered 41.2 / 42.7 / 43.3 both aspects, then fixed): the camera now targets the lamp itself, so
  the SPEED lamp sits centred behind the word in 16:9 and 9:16; portrait uses 0.6 × NAME_APERTURE (no stepped bokeh).
  Frames: scratch pc-a/n4, n4p (before), n5, n5p (after, 42.7).
- Note 2 DONE: the CRT's SPARK DISPLAY plate moved ABOVE the tube (pc-room.ts buildCrt), and v1's CRT framing is
  CRT_FILL 0.70 / CRT_DROP 0.05, so the lyric band under the CRT sits on bare enamel (verified at 74.5 and 76.5, 16:9).
  OPEN: check 9:16 at 49.5, 62.5, 74.5 (portrait aims at crt −0.07).
- Note 4 CHECKED (10.5, 19.8, 28.0, 35.4, both aspects; scratch pc-a/p4, p4p): the printout strips all sit on clear
  enamel or paper; the one clear problem, the 9:16 log shot cutting off OPERATOR'S LOG, is fixed (portrait aims
  1.2 cm up the slope instead of 3 cm down; not re-rendered). Minor, left: the 9:16 28.0 strip crosses the OFF lever's top.
- Note 3 first slice DONE on the intro hall shot only (scratch pc-a/h2, 6.0): pc-room state.pools (spotlights per
  fixture column) and state.fill (scales the area fill, sky, half the env and part of the overhead key; defaults
  0 / 1 so nobody else changes); intro sets HALL_POOLS 1, HALL_FILL 0.45, HALL_CONTRAST 1.26 and HallDust (a-art.ts).
  The floor now pools and falls off; the dust is faint. Next slice: stronger pools (LIGHT.pool) and dust (HALL_DUST)
  if the director wants more, then the same treatment on other room shots. 9:16 log header fix CONFIRMED (pc-a/h1p).
- Note 3 (Light/Style) rest OPEN: see item 1 below.
- Note 4 (spoken lines on the printout strip) OPEN: re-check the intro's spoken placements in both aspects at
  10.5, 15.5, 19.8, 22.0, 24.5, 28.0, 32.0, 35.4 (the log shot's lyric sits right of the clipboard in 16:9, at 0.86
  in 9:16; the curses shot at x 0.73).

## Next (remaining round items)
1. Light and Style to 4+: the room still reads a touch CG-even. Try more contrast in the grade per shot; pools of light
   under the troffers; dust motes in the hall shot (the Motes pattern in heroes/hc-office.ts with cin.lensUniforms).
2. Portrait checks: in 35.4/36.3 the AI panel's blue lamps bloom white (check that ai.lamps are 0 in the intro, or
   tame the bloom); the 41.2 "Curse one." lyric sits on the desk near a lever; the log (19.8) header is cut at the top.
3. The v1 S1 instrumental (36.4–41) is a slow drift; consider a beat-timed move.
4. The chain screen's bottom half is empty until late generations: maybe start the tree lower, or add a 1 → 2 → 4 → 8
   count down the right edge.
5. Final full-size round both aspects; re-run qa-fit both aspects; then the final report (files, API summaries,
   scores per section and aspect, frame paths).

## Commands (Node 22 first: export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH)
- tsc: `npx tsc --noEmit -p .`
- intro frames: `npx tsx render/frames.ts --video pc-3d --at 2.0,6.0,10.5,15.5,19.8,22.0,24.5,28.0,32.0,35.4 --out <scratch>/pc-a/rN --sheet` (+ `--w 1080 --h 1920`)
- v1 frames: `--at 36.3,41.2,42.6,44.5,47.0,49.5,52.0,54.0,56.5,60.0,62.5,65.5,70.0,74.5,78.2,79.8`
- fit QA: `npx tsx render/qa-fit.ts --video pc-3d --from 0 --to 80.2` (+ `--w 1080 --h 1920`)
- commit copy: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/pc/copy.ts "// ============================================================== A · INTRO + V1 (builder A)" "\n// =+ B · " <files>`
- commit EDIT.md: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/pc/EDIT.md "## A · INTRO + V1 (builder A)" "\n## "`
- other files: `git commit -m "..." -- <paths>` then `git push origin main` (on rejection, `git pull --rebase origin main` first)
- Last review frames: 16:9 <scratch>/pc-a/final16/, 9:16 <scratch>/pc-a/final9/ (scratch = the launching session's scratchpad)

## Director's round-1 notes (2026-10-04 00:35, from a full-film review of 55 frames per aspect)
1. "Curse one." / "Speed." (41.03 / 42.38): the storyboard wants each curse name big and alone in frame; at 42.6 "Speed." is a small lyric at mid-left beside the lamp. Give the two curse words a frame of their own (lyric large, centred, the lamp behind).
2. 74.5 (16:9): the lyric sits over the SPARK DISPLAY label plate under the CRT. Keep the lyric band clear of labels (frame the CRT higher or move the lyric).
3. Your own Light/Style items stand (more contrast, pools of light under the fixtures, the even fill).
4. The engineer's spoken lines now use the `printout` strip (look.ts `ROOM.spoken`; the `paper` theme left grey type on the dark room). Re-check the intro's spoken placements against the strip in both aspects.
