# al-b (builder B: ch1 + ch2, THE GAUGE, THE FIRE): working note

Brief: `docs/progress/16-i-dont-want-to-be-alarmist-briefs.md` › Every builder, al-b. Edit map: `src/cinema/songs/alarm/EDIT.md` › B (shot tables, recipes, API summaries).

## Status (2026-10-04): v1 done, three-plus review rounds in both aspects; qa-fit clean (41.7–116.4, both aspects)
- `src/cinema/heroes/al-gauge.ts` THE GAUGE: six era faces (parlour barometer, 1921 lead meter, ship clinometer, 1986 dose meter, the radio's tuning dial, today's meter), film and live; red READING needle (al-film stencilDye), black SAID ALOUD spade hand on a brass ALARM knob; panel meters and the clinometer letter their stops outside the scale; title and legend where the hands never sweep; `row()` for the final. Look-dev: `--q "&gaugelab=1"` (b-lab.ts).
- `src/cinema/heroes/al-fire.ts` THE FIRE: line/box = instanced licking tongues; sheet = one continuous field (flames rise from the band's ragged foot over an ember bed, lick past a climbing front); smoke (smokeColor), embers, the light; scorch (char, ember edge, glow, blister, holes/holeDepth, spread); film stencil dye or live HDR; intensity, band options.
- `sections/b-parlour.ts` (the set), `b-chorus.ts` (build, lantern slides, TinyCard), `b-time.ts` (word times, reelChange), `b-lab.ts`, `ch1.ts`, `ch2.ts`. Copy: `copy.ts` › B_PARLOUR, B_CH1, B_CH2.

## Self-scores (16:9 / 9:16), last round
ch1: Form 4/4 · Light 4/4 · Depth 3.5/3.5 · Camera 4/4 · Type 4/4 · Sync 4.5/4.5 · Idea 4/4 · Lyrics 4/4 · Clarity 4/4 · Style 4/4.
ch2: Form 4/4 · Light 4/4 · Depth 4/3.5 · Camera 4/4 · Type 4/4 · Sync 4.5/4.5 · Idea 4.5/4.5 · Lyrics 4/4 · Clarity 4/4 · Style 4/4.

## Still to improve (if the director wants more)
- Depth: more foreground layers in ch1's quartet and close-up shots (a lamp fringe, the chair's edge).
- The knob reach: his arm is straight-ish (C's IK); a bent elbow would read more natural.
- The sheet fire is a flat field on the cloth (right for a stencil print, a little painted in the live house): more volume would come from a second field layer offset in depth.

## Commands
- Snapshot (HEAD + my files only): `bash <scratchpad>/al-b/snap.sh` (port 5212). Recipe if it's gone: git worktree at HEAD; copy `al-gauge.ts`, `al-fire.ts`, `ch1.ts`, `ch2.ts`, `b-*.ts` in; splice my copy.ts block into HEAD's copy.ts; symlink `public/.cache` (al-c's baked people); `npx vite build --outDir <scratch>/dist`; `npx vite preview --outDir <scratch>/dist --port 5212`.
- Frames: `npx tsx render/frames.ts --video alarm-3d --base http://127.0.0.1:5212 --at <times> --out <dir> --sheet` (add `--w 1080 --h 1920`).
- Review times: ch1 42.3, 43.5, 45.0, 46.6, 48.5, 50.0, 51.8, 53.5, 54.5, 55.8, 57.5, 59.3, 61.0, 63.0, 64.3, 66.0, 67.2, 69.0, 70.5 · ch2 87.5, 89.0, 90.0, 91.8, 93.6, 95.0, 96.8, 98.6, 99.5, 101.0, 102.5, 104.4, 106.2, 108.0, 109.4, 111.0, 112.2, 114.0, 115.8.
- QA: `npx tsx render/qa-fit.ts --video alarm-3d --from 41.7 --to 116.4` (and `--w 1080 --h 1920`).
