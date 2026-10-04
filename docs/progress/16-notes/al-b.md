# al-b (builder B: ch1 + ch2, THE GAUGE, THE FIRE): working note

Brief: `docs/progress/16-i-dont-want-to-be-alarmist-briefs.md` › Every builder, al-b.

## Done (committed)
- `src/cinema/heroes/al-gauge.ts`: THE GAUGE v0 with the full API (six faces, red READING needle stencil-dyed via al-film's stencilDye, black SAID ALOUD spade hand, the ALARM knob, set/ease/knob/tremble/pin, anchors, knobGrip, row). API summary in EDIT.md › B.
- `src/cinema/heroes/al-fire.ts`: THE FIRE: line/box regions use instanced tongues; a sheet burns as one continuous field (flames rise from the band's ragged foot past a climbing front); smoke, embers and light; scorch (char, ember edge, glow, blister, holes, holeDepth, spread); film stencil or live HDR.
- `src/cinema/songs/alarm/sections/b-parlour.ts` (the set), `b-chorus.ts` (build, the lantern slides, TinyCard, shootSlides), `b-time.ts` (word times, reelChange), `ch1.ts`, `ch2.ts` (v0, every shot in place). Copy: `copy.ts` › B_PARLOUR, B_CH1, B_CH2.

## Next
- Review rounds 2–3 for ch1 and ch2 in both aspects; the knob reach (his arm is straight: C's IK), the crooner's framing, the sill lick in ch1, qa-fit both aspects.
- EDIT.md › B: shot tables and recipes.

## Commands
- Snapshot (HEAD + my files only; others' half-finished edits never reach my renders): `bash <scratchpad>/al-b/snap.sh` (serves on 5212). The script is in the session scratchpad; recreate it from this recipe if it's gone: git worktree at HEAD, copy my files (`al-gauge.ts`, `al-fire.ts`, `ch1.ts`, `ch2.ts`, `b-*.ts`) in, splice my copy.ts block into HEAD's copy.ts, `npx vite build --outDir <scratch>/dist`, `npx vite preview --outDir <scratch>/dist --port 5212`.
- Frames: `npx tsx render/frames.ts --video alarm-3d --base http://127.0.0.1:5212 --at <times> --out <scratch>/al-b/rN --sheet` (add `--w 1080 --h 1920`).
- Review times: ch1 42.3, 43.5, 45.0, 46.6, 48.5, 50.0, 51.8, 53.5, 54.5, 55.8, 57.5, 59.3, 61.0, 63.0, 64.3, 66.0, 67.2, 69.0, 70.5 · ch2 87.5, 89.0, 90.0, 91.8, 93.6, 95.0, 96.8, 98.6, 99.5, 101.0, 102.5, 104.4, 106.2, 108.0, 109.4, 111.0, 112.2, 114.0, 115.8.
