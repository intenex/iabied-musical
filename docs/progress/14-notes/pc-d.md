# pc-d (builder D: build + the drop, 146.2–190.8) — resumable note

**Brief:** `docs/progress/14-prompt-critical-briefs.md` › Every builder + pc-d. **Files I own:** `src/cinema/songs/pc/sections/build.ts`, `build-time.ts`, `build-art.ts`, `build-timer.ts`, `build-hand.ts`; copy.ts block `D · BUILD + DROP (builder D)`; EDIT.md block `## D · BUILD + DROP (builder D)` (full shot table, constants, recipes, commands).

**Built on:** B's `hook-set.ts` `buildSet(ctx)` (A's room = world in metres, THE GAUGE at ROOM_SCALE + twin, B's manual), C's `heroes/pc-core.ts` (`CORE_AT`, `{ stand }`, rods as the book tells it, xenon at the top, the steam volume and the white-hot heat headroom), A's `room.slots.timer` (my split timer), `room.materials`, `room.rodCount`, `curseSign`, `clock`, `annunciator`, `chart.inks`, `roomEnv`, `ceilingGlow`, and A's `a-cam.ts` `ShotLight`.

## Done
- Rounds 1–4e (to dd77506): every shot S0–S11 and D0–D5, word-keyed; the drop from the envelope at 178.23; the night's state as pure functions of t; the gauge's night; the hand at the e-stop (contact QA: 0 interpenetrations); the split timer; the manual's BRAKE→GAS plate; the test sheet (no rule box; ATTEMPT 4 on "fourth").
- Round 5 (2026-10-04, this session; commits 0b3458d, 6174266, bbecee0, 2cb9093, 740320d, 81a775a):
  - The drop's light: the core's key and the lid's uplight reach only a couple of metres (`CORE_REACH` 2.6, `UP_REACH` 1.4), so the board behind and the ceiling stay dark; after the hit the alarm (`ALARM_DROP`), annunciator band, curse sign and lamps brown out with the tubes. `DROP_GLOW` 1.3 with pc-c's heat headroom (8d4b137): the white-hot bottom keeps its blocks, dark seams and red tips; the face above runs gold, not tan (1.0 = most blocks, 1.8 = most heat).
  - D3 reframed (director note 2): three-quarter from low with the model's plinth and brass plate (REACTOR CORE · CUTAWAY MODEL) in frame (`OVER_CAM`), the lid thrown up to `LID_APEX` 58 cm and turning over, lit from below against the dark board.
  - The lid no longer hangs in mid-air in the hall: `lidAt()` drops it in D4 and it lands upside down on the stuck rods' tops `LID_LAND` 0.57 s after the cut, with a bounce, a steam bump and a camera jolt.
  - D4 opens with every tube back on (dim, `LIGHTS_HALL` 0.6) so they visibly fail one by one from the core outward; black from end − 0.7 s (director note 3: 190.12–190.82 is fully black).
  - The steam is pc-c's raymarched volume now (director note 1); I only set how much (`DROP_STEAM`).
  - The night's room lit like the intro: `ROOM_ENV` (pc-room's hall probe) and `CEILING_GLOW`, and each close shot in its own pool from the panel light (`SHOT_LIGHT`, a-cam `ShotLight`).
  - 9:16 S0 (director addendum): the clock over UNIT 4 with the strip on the dark wall above (`S0_P_MID`, `S0_P_H`, lyrics `place: 'high'`).
  - S4a (16:9) pulled back and lifted so the strip sits under BRAKE ROD POSITIONS (`S4A_LIFT`); S4b keeps the RODS IN plate in frame (`S4B_UP`).
  - The strip-chart's scale words riding past the window's edge are out of the fit audit (build-art `chartDraw`).
  - **qa-fit 146–191 passes in 16:9 and 9:16** (snapshot on :5191).
- 9:16 printout strip checked over the clipboard (S1 148.6, S3 152.5), the rod board (S4a 156.0, S4b 158.5/160.6) and the timer (S9 167.0/168.5): all on clear paper or enamel.

## The lid's landing (re-derive if `RODS_STUCK` or the plate changes)
Core-model cm: the stuck rods' tops are at y1 + (1 − RODS_STUCK) × H = y1 + 13 (face rods at z ≈ 0; back rods at z −10.9 and −25.5, x −29…29). The plate's pivot rests at y1 + 4, z −16.8; flipped (tilt ≈ π) its standpipe heads are the lowest features, 5.4 cm under the pivot. Flat and upside down it rests at lift 13 + 5.4 − 4 = 14.4; at tilt π + 0.058, roll 0.05 the lowest point over a rod needs lift 15.5 (`LID_LANDED`). I checked it by sampling the posed half-disc (both faces and the heads' tops) over every rod's footprint.

## Self-scores (round 5, full size; 16:9 / 9:16)
Frames: scratchpad `pc-d/final-l` (16:9) and `pc-d/final-p` (9:16) at 147.6 … 190.5; the drop after the last changes (D3 wider, `CORE_REACH` 2.0, `DROP_BLOOM`, the D4 blink) in `pc-d/final-lb` and `pc-d/final-pb` (177.5 … 190.6).
- S0–S11: Form 4/4 · Light 4/4 · Depth 4/4 · Camera 4/4 · Type 4/4 · Sync 4/4 · Idea 4/4 · Lyrics 4/4 · Clarity 4/4 · Style 4/4.
- The drop D0–D5: Form 4/4 · Light 4/4 · Depth 4/4 · Camera 4/4 · Type – · Sync 4/4 · Idea 4/4 · Lyrics – (instrumental) · Clarity 4/4 (the model's brass plate in frame) · Style 4/4.

## Next (if anything comes back)
1. Fold in the director's next notes.
2. Possible polish: D3's lid reads as a flat disc when it faces the camera square-on (its 8 cm edge shows only mid-turn); a little more `roll` would show its thickness. In 9:16 D3 the ceiling over the lid is lit red by the alarm beacon (motivated; `ALARM_DROP` lowers it).
- Later in round 5 (4dbe5d1, 0020e8e): D3 a little wider so the plinth and brass plate stay in frame as the lid turns over; `CORE_REACH` 2.0 (the warm oval on the board behind is gone); `DROP_BLOOM` 0.32; D4 opens with one blink of the tubes (`HALL_BLINK`) and a dip when the lid lands.

## Commands
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video pc-3d --at 147.6,150.2,152.5,156.0,158.5,160.6,162.0,163.5,165.0,167.0,168.5,170.5,172.5,175.0,177.5,180.0,183.0,184.6,185.6,186.0,187.0,189.0,190.5 --out <scratch>/pc-d/rN --sheet
# 9:16: add --w 1080 --h 1920
# fit QA from a snapshot of HEAD (the dev server reloads on every builder's save): a worktree at HEAD with node_modules
# symlinked, then
npx vite build --outDir <scratch>/pc-d/dist --emptyOutDir && (npx vite preview --outDir <scratch>/pc-d/dist --port 5191 --strictPort --host 127.0.0.1 &)
npx tsx render/qa-fit.ts --video pc-3d --from 146 --to 191 --base http://127.0.0.1:5191
npx tsx render/qa-fit.ts --video pc-3d --from 146 --to 191 --w 1080 --h 1920 --base http://127.0.0.1:5191
npx tsx render/qa-contact.ts --video pc-3d --from 164.55 --to 166.65 --base http://127.0.0.1:5191
```

## Director's notes
- Round 1 (00:35): the test sheet's rule stamp removed; the printout strip checked; the drop's light (done in round 5).
- Round 2 (this session): 1. cotton-ball steam → pc-c (done, f92c432); 2. the lid's scale → D3 shows the model's plinth and brass plate, the room darker (done); 3. black before v3 (done: 0.7 s); 9:16 addendum: the S0 strip off UNIT 4's letters (done).
