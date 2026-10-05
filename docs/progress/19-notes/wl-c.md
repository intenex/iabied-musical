# wl-c · builder C note (No. 19 v3 + alone + ch2; Panels 3, 5, 6)

Resume: read `docs/progress/19-where-theres-life-briefs.md` › Every builder + wl-c, this note, `src/cinema/songs/life/EDIT.md` › C, and `git log -- src/cinema/songs/life/sections/c-*.ts src/cinema/songs/life/sections/v3*.ts src/cinema/songs/life/sections/alone*.ts src/cinema/songs/life/sections/ch2*.ts`.

## Files (all mine)
- `sections/c-time.ts`: word times for v3, alone, ch2 (by line text + word text; ch2's repeated line by `nth`), on-screen windows as video.ts's sectionAt.
- `sections/c-plan.ts`: the stitch-plan schema (wl-a's, mirrored), geometry helpers (spline, wave, ellipse, rect, partial), `Sched` = [prefix, t0, t1][], `progress/windows`, and an old flat stand-in rasterizer (`drawStandIn`, no longer used by the sections; delete when sure).
- `sections/c-motifs.ts`: my early prop stand-ins (destroyer, barrel, burst, submarine, house, standInFigure, standInBanderole). No longer used (B's wl-figures has them); delete later.
- `sections/c-stage.ts`: `CStage` (wl-a's Hall + `addPanel(id, plan, sched, {back, backThreads})` + D's borders per panel + `update(cin, sub)` = hall.update(sub.t) + work.update(sub.frameT) + hallGrade), `frameRect` (a panel-local rectangle → fixed camera pose, with `room` kept clear at the bottom for the lyric), `backPose` (mirror a pose through the cloth), `P`, `lectern` (an oak museum lectern for a label).
- `sections/v3-panel.ts` (Panel 3, 4.5 m, `panel3()`, `panel3Sched(T)`, `P3` points), `sections/v3.ts` (6 shots, FRAMES table at the top).
- `sections/alone-panel.ts` (Panel 5 on the crossing screen: 10 houses + IS IT ONLY ME?, the letter, 1040 signatures in rings out from the letter, THEY WERE NOT ALONE in gold over the roofs, `panel5Back()` the one thread), `sections/alone.ts` (6 shots: row, round, back, sign, label (lectern), reveal).
- `sections/ch2-panel.ts` (Panel 6: 4 houses with people stepping out, 28 walkers in named groups stitched east one by one (needleTimes), banners raised on "voice", ink walkers at the working edge, the next one stitched on "not done"). `sections/ch2.ts`: NOT WRITTEN YET.
- copy.ts › C block: `C_V3` (boat, ship, torpedo), `C_ALONE` (letterHead, letterAsk), `C_CH2` (leave, groups west→east).

## Done (commits)
- 06ce4d2b c-time + copy block; 80406231 v3 first pass on stand-ins; edaf2338 v3 on B's props; a7c6a42f alone first pass.
- Switched v3 and alone from my stand-in to wl-a's Hall + StitchWork (CStage) — commit pending at the time of writing.

## Waiting on
- wl-a: `StitchWork.backThread` (logs a warning for now) and a backlit amount for the reveal (A says the dawn's step 4 already puts the sun on the back of the screen).

## Next
1. Render v3 / alone with the real kit (slow on this machine: build a snapshot on port 5253 for batches), fix framings for the real hall and light.
2. Write `ch2.ts`: shots S1 houses ("Where there's life"), S2 truck with the needle east along the procession (166.7–173.6), S3 banners on "lift…voice" (band back ≈173.8; beat accents on kick onsets), S4 the label on the wall (hall.hangLabel p6) 176.3–179.6, S5 the working edge: the needle stitching the next walker over its ink ("not over, not done"), S6 the hall wide in morning sun ("Rise…humanity", held), S7 cut on "win" (190.36).
3. EDIT.md block C; qa-fit both aspects (`npx tsx render/qa-fit.ts --video life-3d --from 121.5 --to 190.9`, and `--w 1080 --h 1920`); three review rounds per shot.

## Commands
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- Frames: `npx tsx render/frames.ts --video life-3d --at <t,...> --out <scratch>/wl-c/rN [--w 1080 --h 1920] [--sheet]`
- Snapshot: `npx vite build --outDir <scratch>/wl-c/dist --emptyOutDir` then `npx vite preview --outDir <scratch>/wl-c/dist --port 5253 --strictPort --host 127.0.0.1 &`, pass `--base http://127.0.0.1:5253`.
- Commit copy.ts block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/life/copy.ts "// ============================================================== C · V3 + ALONE + CH2 (builder C)" "\n// =+ D · " <files>`
