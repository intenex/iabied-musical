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

## Next
1. Use `room.adopt(obj, { shadows?, env? })` for the core, the timer and any prop (the plate page, the hand) so they go dark with the room (A's new API); then drop my own `timer.setEnv` and shadow traversal if adopt covers them.
2. The rod board now defaults to 23 rods in (`ROOM.rodsInDefault`, the same 23 my night starts from). Check that my `rods.out` (the 23 in `st.rodIn` IN, the rest OUT; pulled down to 8) still matches A's default set, so there's no jump at the build's first frame. Never pass rods.out = 0 for every rod.
3. qa-fit: the setup overflow "0" on a 1280×256 canvas was my `digitStrip` (fixed in 5cd2807 with `withoutTextAudit`). Run qa-fit in both aspects for 146–191 and confirm it's clean. Use a static snapshot if HMR reloads keep killing the run (commands below).
4. Drop polish: D1–D3 white-hot structure (C added hairline joints at heat ≥ 3.4); a darker or cleaner background behind the lid turning over (D3); maybe the lid's silhouette against steam lit from below.
5. S8 hand: check the thumb against the cap at 165.9–166.4 at 12 fps (`render/qa-contact.ts` in a short window); the fingers' approach at 164.6–164.9.
6. S6 9:16: the lyric "CLIMBING." sits over the lamp labels; consider `place: 'high'` or a lower framing.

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
