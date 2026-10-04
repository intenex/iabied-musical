# pc-e (builder E) · No. 14 v3 + outro · resumable note

**Sections:** v3 (190.82–235.60 on screen) `src/cinema/songs/pc/sections/v3.ts`; outro (261.66–292.0) `outro.ts`.
**Copy:** `copy.ts` › `E · V3 + OUTRO (builder E)` (V3, OUTRO). **Edit map:** `EDIT.md` › `## E · V3 + OUTRO (builder E)` (complete shot tables, constants, recipes, commands).

## Files (all mine)
- `v3.ts` shots S1–S7b, room state (`roomState`), the specimen's state (`specState`), the hand (`poseHand`), cameras, HUD callouts, lyrics, shutter
- `v3-time.ts` word times (+ findLine/wordT helpers); `outro-time.ts` outro words + envelope events (hush 271.35, slam 271.95, gap 273.75, groove 274.25, fade 288.85)
- `v3-chart.ts` strip-chart paper (Chart: two pens, fast feed) and grease-pencil glass marks (ChartMarks, MARKS_LAYOUT); `v3-race.ts` CRT race
- `v3-slips.ts` the reactor's typed answer slips; `v3-plans.ts` blueprint machines (drawn and built alike, pens follow the strokes by IK)
- `v3-grown.ts` the specimen (No. 03 growth hero on a plinth + museum label); `v3-hand.ts` the operator's hand (ay-hand), OFF lever rebuild, `hookRoot`
- `outro.ts`, `outro-page.ts` (catalogue page, table, print/anim/end-card canvases), `outro-kettle.ts` (3D kettle in an ink-engraving shader; PAPER_GLSL shared)
- `e-art.ts` canvases, fonts, plates, handwriting (`handCanvas`, `revealHand`)

## Built on
- A's room via B's `sections/hook-set.ts` `buildSet(ctx)` (room + both gauges on the film-wide timeline; B keeps the gauges dark through v3 and re-strikes them for the final).
- A's API used: reactor/ai lamps, worse, extraPhrases, power; specimen slot (real hole since 205619c); chart canvas (setCanvas + texture.dispose, inks, penRows); CRT; OFF (rebuilt in v3-hand.ts from A's documented geometry: desk x = curses, s 0.5, pivot 3 cm, swing 1.2 rad); levers (leverTip anchors).
- v3's last frame (told to pc-b): lights 0, emergency 1, reactor lamps ≈0.92 and extraPhrases 3, AI all dark, off 1, specimen 1. pc-b keeps off = 1 in the final.

## Done (2026-10-03/04)
- v3 full first pass + 6 review rounds at 16:9, one at 9:16 (e5d7953, 9ff9b47). Outro first pass (22b71d7). EDIT.md block (0ad5ba5).
- Self-scores (current, honest): v3 S1/S2/lamps/chart/plans/specimen ≈4 on most rows; S7 (levers, OFF) ≈3 (composition, sleeve, contact unverified); outro plate and end card ≈4 (Style 4–5: it reads as a real engraved catalogue).

## Resume session 2 (2026-10-04, after the 02:10 reset): stopped at WRAP UP (weekly limit 98%)
- DONE (6a2ebb6): director note 3 (the outro's `spoken` voice overridden to `{ font: 'mono', theme: 'paper' }` in
  outro.ts lyrics(), so the line is typed on the catalogue page); Next 1a (`room.adopt` on the Specimen, Slips,
  Plans and PcHand groups in v3 setup). Next 1b needs nothing (v3 passes no rods state).
- NOT verified: no frames rendered after the adopt change. Check the specimen, slips, blueprints and hand still
  read in the dark room (adopt scales their env reflection with the tubes, which are off in v3, so they now rely
  on their own lights and the emergency lamps; the hand may go too dark in S7: give it a small fill if so).
- CONTACT QA RESULT (12 fps, 232.4–235.6; `npx tsx render/qa-contact.ts --video pc-3d --from 232.4 --to 235.6`):
  6 interpenetrations. FAILS on both hand shots:
  - S7a levers (232.98–233.74): ring.2 (the ring fingertip) dips into lever 4's knob, up to 1.3 mm. `HOVER` places
    the MIDDLE fingertip 2.6 cm over the knob, but the curled ring finger hangs lower. Fix: place the hand by its
    lowest fingertip over the knob (or raise HOVER to ≈4 cm, or ease the `curl` toward POSES.hook), then re-run.
  - S7b OFF (234.90–235.57): ring.0, ring.1, index.1, index.2 (and ring.2 briefly) inside the OFF handle, up to
    7.9 mm (the allowance for gripping digits is 2 mm). `hookRoot` (v3-hand.ts) only solves the MIDDLE finger onto
    the handle's top and back faces; the index and ring fingers (splayed, different lengths) end up inside the 6 cm
    handle. Fix: solve the wrist offset against all four fingers (take the worst penetration over the index,
    middle, ring and pinky segments against the handle box), or curl each finger to contact with ay-hand's
    `solveGrip(start, handleSDF)` (mesh the hook pose against the handle once at setup), then re-run.
  Closest approach of a part that must not touch: levers −1.8 mm at 233.56; OFF 7.1 mm at 235.24 (OK).
  Note: the script exited 0 despite listing interpenetrations; read its report, not the exit code.
- CONTACT FIXES DONE (f33ca5b: the hover lifts until its lowest part clears every knob by HOVER_CLEAR = 4 mm;
  012b9e2: `solveHook` in v3-hand.ts seats every gripping finger on the OFF handle, the wrist lifting if one can't,
  thumb and palm kept clear; the hand comes down open onto the handle and closes only once seated).
  RE-RUN PASSES: "OK: no interpenetration in pc-3d (39 frames at 12 fps)"; levers min clearance 4.0 mm at 233.15,
  OFF 7.1 mm at 235.24. Not yet LOOKED at in frames: check that the solved hook still reads as a grip (fingers
  wrapped round the handle, not floating) in both aspects.
- LOOKED (a25cf97, frames scratchpad pc-e/h3, h3p, h4p): the grip reads (fingers over and round the OFF handle), the hover reads; the OFF shot reframed close on lever and hand with the AI twin going dark beside it (both aspects). Still weak: in 9:16 the read-along overlaps the lever's base and the hand is at the left edge; the sleeve is large; the skin runs orange in the emergency light (composition rework).
- (done) render S7a/S7b in both aspects and look at the grip; then the
  hand-shot composition rework (director note 1), qa-fit both aspects (note 2), then the Next list below.
- (superseded) fix the two contacts above (v3.ts poseHand S7a, v3-hand.ts hookRoot), re-run the
  contact QA; then the hand-shot composition rework (director note 1). Previously: run the contact QA with a longer timeout (it takes > 10 min at 24 fps; use the
  default 12 fps or run it in the background): `npx tsx render/qa-contact.ts --video pc-3d --from 232.4 --to 235.6`.
  Then director note 1 (the hand shots, items 3–4 below), note 2 (qa-fit both aspects, item 2 below), then the rest.

## Session 3 (2026-10-04, new director session; scratchpad .../c5056e79-.../scratchpad/pc-e)
- DONE director round 2 (3434ecb, 0f84653, 068cd44, 14877eb, 46d81a5):
  - the hand: natural skin (SKIN) + soft cool fill, a dark jacket sleeve over a shirt cuff on the forearm bone
    (pose(P, M, armWorldDir) bends the wrist), the arm from the operator (ARM_A / ARM_B), sleeve 1 m (end never in frame)
  - S7b: one held frame low-left (S7B_CAM), my engraved escutcheon AI · MAIN POWER / OFF (offPlate, OFF_PLATE; copy
    V3.off.power) over A's small plate; throw from "Shut" (THROW_LEAD), AI dies on "down" (AI_DIE) with its area-light
    glow (AI_GLOW); 9:16 pushed in, lyric 0.9 (S7_LYRIC_P). Director approved.
  - S7a: looking down on the lever row from the operator side (S7A_CAM), hand in from the right (HAND_YAW), BRAKE RODS
    plate legible, lyric under it
  - the specimen's lights bounded (SPEC.reach 0.9 m): they threw the hot blue desk highlight and the 233.5 glare
  - lamp questions: clearFirst (kit); the old line still fades until end + 0.25 s (kit rule)
  - blueprints: drawn to the machine's proportions with dashed older machines FOR SCALE, arrow SMARTER / SMARTER STILL,
    title block + NOTES pre-printed, overhead drafting lamps per sheet (PLANS.lamp), name plates; PLANS_CAM framing
  - outro: diagonal cross-hatch only in deep shadow (XHATCH), bolder steam (STEAM.line), flame tongues (FLAME)
  - handCanvas keeps glyphs inside (qa-fit overflowed at 205.8 on the chart's notes)
- QA: contact passes (levers 4.0 mm, OFF seated). qa-fit: outro passes both aspects; v3 re-run after the handCanvas fix
  (fit2-v3-*.log in the scratchpad).
- Snapshot for QA: `npx vite build --outDir <scratch>/pc-e/dist --emptyOutDir` + `npx vite preview --outDir … --port 5196`.
- DONE after that: chart fast feed doubled (FARMS…SKIES roll out before "From handy helper"); 9:16 chart pull-back
  closer on the AI marks (CHART_FAR_P); slips on two lines (answers twice as big); specimen label held still on
  "piece by piece"; S1 16:9 rows framing shows both slips whole; outro steam/whistle clipped to the plate's frame
  (STEAM_CEIL). S1 9:16 framing checked (fine). Exposure across v3 checked after pc-a's room changes (fine).
- FINAL frames: scratchpad pc-e/final/{v3-l,v3-p,outro-l,outro-p} (+ sheet.jpg in each).
- Self-scores (final round, both aspects): v3 4–5 on every row (S7 now 4); outro 4–5 (Style 5).
- Open: qa-fit is flaky on this machine ("execution context destroyed" at the first grab): re-run until it completes.

## Next (in order)
1. **Room changes from pc-a:** (a) `room.adopt(obj, { shadows?, env? })` brings my own heroes into the room's light so they go dark with it: adopt the Specimen group, the Plans group, the Slips group and the PcHand group (then re-check their materials: they currently set envMap = cin.envMap with low intensity by hand). (b) The rod board now defaults to 23 rods in (`ROOM.rodsInDefault`); never pass `rods.out = 0` for every rod (v3 passes no rods state, so it gets the default; keep it that way).
2. **Fit QA was invalid** (the dev server reloaded and v3 failed to load in that run). Re-run both aspects for v3 (190.8–235.6) and the outro (261.6–292): `npx tsx render/qa-fit.ts --video pc-3d --from 190.8 --to 235.6` (+ `--w 1080 --h 1920`), same for `--from 261.6 --to 292`. Watch for handwriting glyphs poking out of their canvases.
3. **Contact QA** for the hand: `npx tsx render/qa-contact.ts --video pc-3d --from 232.4 --to 235.6` (add the window to the script's table if it needs one, or pass --from/--to). S7a must not touch any knob (hover 2.6 cm); S7b fingers may touch the OFF handle ≤ 2 mm. Side view for S7a: `--q "&pcedbg=1"`.
4. **S7 polish:** S7a reads as "about to pull" but the hand is big and the frame busy; S7b needs the OFF lever + hand in the lower third and the AI twin's lamps clearly going dark above (current S7B_CAM sees mostly the panels' tiles); maybe a tilt up on "down". Shorten the visible sleeve.
5. **Outro 9:16:** not yet reviewed; render 262.5,266.5,270.9,272.6,276.0,282.5,291.8 at `--w 1080 --h 1920`. Check the testimonial/lyric/kettle layout (portrait page coordinates in outro-page.ts) and the end card size.
6. **Outro polish:** the kettle's crossing lines still read a little like mesh in the mid-tones (raise the c2 threshold or lower uFreq.y); steam billows could be bolder; the gas flame is barely visible under the base; consider a slow drift on the plate.
7. **v3 polish:** S1 9:16 framing (lots of empty desk); the chart's AI marks overlap the climb's notes at 212.5 (fast feed helps; check); plans: lyrics overlap the title block at 221.0 (move the far frame); exposure after pc-a's shadow/area-fill change (d59a0d6: room reads darker; re-check every shot).
8. Then the full review loop in both aspects against `docs/img/bar/` and the style frames; score every rubric row; report to the director (final report format in the brief).

## Commands (Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`)
- v3 review: `npx tsx render/frames.ts --video pc-3d --at 191.8,194.6,196.8,198.8,201.0,202.5,204.7,206.5,208.5,210.5,212.5,215.5,217.8,219.5,222.0,223.8,225.5,228.5,231.0,233.5 --out <scratch>/pc-e/rN --sheet` (add `--w 1080 --h 1920`)
- outro review: `--at 262.5,264.5,267.0,269.5,272.0,276.0,281.0,286.0,290.0,291.8`
- commit copy.ts: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/pc/copy.ts "// ============================================================== E · V3 + OUTRO (builder E)" "\Z" <files…>`
- commit EDIT.md: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/pc/EDIT.md "## E · V3 + OUTRO (builder E)" "\n## "`

## Director's round-1 notes (2026-10-04 00:35, from a full-film review of 55 frames per aspect)
1. The two hand shots (~3): composition and contact; verify the OFF lever grip with `render/qa-contact.ts` in a short window.
2. Re-run qa-fit for v3 (190.8–234.2) and the outro (261.7–292) in both aspects (your last run was invalid).
3. `ROOM.spoken` is now the `printout` strip film-wide. In the outro the engineer's line typed straight onto the catalogue page reads beautifully: override `spoken` back to `{ font: 'mono', theme: 'paper' }` there so it stays on the page.
4. The director's review liked: the dumb-reactor slips, the chip race on the CRT, the strip-chart (APES GET BY, FARMS, the hair between HANDY HELPER and TAKES OFF ON ITS OWN), the blueprint machines, the specimen label, and the engraved kettle and end card.
