# pc-d (builder D: build + the drop, 146.2–190.8) — resumable note

**Brief:** `docs/progress/14-prompt-critical-briefs.md` › Every builder + pc-d. **Files I own:** `src/cinema/songs/pc/sections/build.ts`, `build-time.ts`, `build-art.ts`, `build-timer.ts`, `build-hand.ts`; copy.ts block `D · BUILD + DROP (builder D)`; EDIT.md block `## D · BUILD + DROP (builder D)` (full shot table, constants, recipes, commands).

**Built on:** B's `hook-set.ts` `buildSet(ctx)` (A's room = world in metres, THE GAUGE at ROOM_SCALE + twin, B's manual; B ends the hook's SAFE span at the build's start and powers the gauge off at the v3 start), C's `heroes/pc-core.ts` (`CORE_AT`, `{ stand }`, rods as the book tells it, xenon, `glass`/`frame` 0 after the hit), A's `room.slots.timer` (my split timer), `room.materials`, `room.rodCount`, `curseSign`, `clock`, `annunciator`, `chart.inks`.

## Done (rounds 1–3, last commit 5cd2807)
- All shots S0–S11 and the drop D0–D5 (see EDIT.md D block), every hit word-keyed; the drop found from the envelope at 178.23; the section is on screen 146.24–190.82.
- The night's state: power/chart/rods/count/guard as pure functions of t; the gauge's night (stall → steady → climb → slam past the red line with GONE on the drop); the wall clock 01:23:40 on "stop!".
- The operator's hand: flicks the guard up by its front edge, presses the cap heel-first, home on "stop!" (contact by construction).
- The split timer (rod clock 1 turn = 18 s; ms counter with real motion blur) on the room's materials; the manual's fold-out BRAKE→GAS plate (two-colour offset, misregistered red plate); the test sheet (strikes on "failed/three/times", ATTEMPT 4 stamp on "fourth").
- 16:9 and 9:16 reviewed at full size (round 3 frames: scratchpad pc-d/r6, r6b, r7, p1, p1b, p2).

## Self-scores (round 3; 16:9 / 9:16)
Form 4/4 · Light 4/4 · Depth 4/4 · Camera 4/4 · Type 4/4 · Sync 4/4 · Idea 4/4 · Lyrics 4/4 · Clarity 4/4 · Style 4/4 for S0–S11 and D0; the drop D1–D3 Light/Style 3+ (the white-hot core still reads a little flat and the hall behind is busy).

## Round 4 (2026-10-04 after the 02:10 reset; commit 297124c, NOT yet rendered)
- Director note 1 done: the test sheet's red RULE box is gone (a blank ruled REMARKS box, `BUILD.sheet.remarksLabel`); the rule lives only on the rod board (S4b). Checked at 152.5 / 154.6 (16:9, r8 frames rendered before the drop changes): the strikes and ATTEMPT 4 read, and the printout slip sits on the blank remarks box.
- Director note 2 checked in 16:9 (r8, r8b): the `printout` strip reads over the clock, the clipboard, the rod board, the chart, the lamps, the hall, the e-stop, the timer, the core and the plate. 9:16 is NOT yet checked with the printout strip.
- digitStrip overflow fixed (5cd2807, `withoutTextAudit`).
- `room.adopt(core.group)` (pc-c's request), `room.adopt(timer.group)`, `room.adopt(hand.group)` and `room.adopt(page)` are IN (build.ts setup). `SplitTimer.setEnv` is now unused (it's still in build-timer.ts; delete it in a later edit).
- Drop light (unrendered): after the hit the tubes brown out to `LIGHTS_DROP` 0.08 (dipping on kicks) while the white-hot core is the key (`CORE_KEY` 26 on `coreLight`, `UP_KEY` 14 on a new `upLight` over the core's top lighting the lid's underside); in D4 the tubes come back to `LIGHTS_HALL` 0.32, then fail one by one; everything fades from D3 (downs[3]) to the black.

- Round 4b (rendered, 16:9 only, frames scratchpad pc-d/r9, r9b): `CORE_KEY` 26→7 and `UP_KEY` 14→4 (26/14 flooded the board white at 182.8); at 7/4 the white core keeps its blocks and lights the hall warm. Still open: the hangers' white lines at 185.2 (item 2), 9:16.

- Round 4c (9:16, frames scratchpad pc-d/p3, p3b): with pc-c's 388f143 the hangers are gone. The drop at 180.4 and 182.8 reads. The printout strip reads over the sheet (152.5) and the rod board (156.0). D3 in 9:16 cropped the lid (too close), so it now stands back to ≈1.95 m, near the axis: the whole lid and the white core are in frame. Still open: the hand QA, the S6 9:16 lyric, fit QA, deleting `SplitTimer.setEnv`.

- Round 4d (9:16, scratchpad pc-d/p4): S6 lifts the lamp column (`S6_LOW_P` 0.2) and puts ALL FOUR CURSES AT ONCE under it (`S6_CAPTION_P` 0.71), so the read-along sits below the panel, clear of every label. `SplitTimer.setEnv` deleted (adopt covers it). Still open: the S8 hand contact QA and fit QA in both aspects.

- Round 4e, the contact QA (`render/qa-contact.ts --video pc-3d --from 164.55 --to 166.65`): the first run found 9 interpenetrations (middle and ring fingers up to 7 mm into the guard's front on the lift; index and middle up to 7.6 mm into the raised guard's left wall on the press; the thumb base 4.3 mm into the cap). Fixes: `OperatorHand.spheres()`; `estopBoxes()` (A's guard, cap, collar and desk as oriented boxes); `poseHand` now seats the hand, pushing it out along the guard's normal on the lift and the desk's normal on the press so the deepest part rests ON the surface; the pressing fingers lie off to the left, away from the raised guard. Re-run (from a static snapshot on :5191, because the dev server's HMR reloads hung the run): OK, no interpenetration, min clearance 0.0 mm (touching), 26 frames at 12 fps. Still open: fit QA in both aspects.

## Next (exact next step first)
1. RENDER round 4 and look at full size, both aspects: `--at 152.5,154.6,178.5,180.4,182.8,184.2,185.2,186.6,188.0,189.5` (and `--w 1080 --h 1920`). Tune `LIGHTS_DROP`, `CORE_KEY`, `UP_KEY`, `DROP_EXPOSURE` so the white core keeps its block structure, the lid reads as a silhouette lit from below against a dark ceiling (D3), and the hall in D4 still shows its tubes dying.
2. Ask pc-c: with `frame: 0` the brake rods' chrome hangers still run up to where the gantry was (pc-core.ts `m.hanger.scale.y` uses CORE.gantry) and glare as long white lines through D2–D3 (185.2). They should end just above the rods (or follow `frame`).
3. 9:16 check of the printout strip over the clipboard (S1, S3), the rod board (S4a/b) and the timer (S9); fit QA both aspects (use the snapshot commands below).
4. S8 hand contact at 12 fps (164.6–166.4, `render/qa-contact.ts`); S6 9:16 lyric over the lamp labels.
5. Delete `SplitTimer.setEnv` (unused since adopt).

## Commands
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video pc-3d --at 147.0,148.9,150.6,154.6,156.0,160.9,162.6,163.6,164.3,165.9,166.9,169.0 --out <scratch>/pc-d/rN --sheet
npx tsx render/frames.ts --video pc-3d --at 173.2,175.4,177.9,178.5,180.4,183.0,185.2,186.0,187.6,189.5,190.5 --out <scratch>/pc-d/rNb --sheet
# 9:16: add --w 1080 --h 1920
# fit QA from a snapshot (the dev server reloads on every builder's save):
npx vite build --outDir <scratch>/pc-d/dist --emptyOutDir && (npx vite preview --outDir <scratch>/pc-d/dist --port 5191 --strictPort --host 127.0.0.1 &)
npx tsx render/qa-fit.ts --video pc-3d --from 146 --to 191 --base http://127.0.0.1:5191
npx tsx render/qa-fit.ts --video pc-3d --from 146 --to 191 --w 1080 --h 1920 --base http://127.0.0.1:5191
```

## Director's round-1 notes (2026-10-04 00:35, from a full-film review of 55 frames per aspect)
1. 152.5 (16:9): during "The test has failed three times. Nobody wants a fourth." a red stamp "RULE: KEEP AT LEAST 15 IN" appears on the test sheet. The sheet should show the three struck-through attempts and ATTEMPT 4 stamped on "fourth"; the rule belongs to the rod-board shot (158.06). The spoken slip also collides with that stamp: keep it clear.
2. The engineer's spoken lines now use the `printout` strip (look.ts `ROOM.spoken`). Check its placement over the clipboard, the rod board and the timer in both aspects.
3. Your own drop items stand (the white core's flatness, the busy hall behind the lid).
