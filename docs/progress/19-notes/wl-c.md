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
- 06ce4d2b c-time + copy block; 80406231/edaf2338 v3 on stand-ins; a7c6a42f alone on stand-ins; 242c6046 CStage on wl-a's Hall + kit; 36e4ffd2 ch2 first pass.
- 98e12a75 round 2 (other panels in the wide shots via c-hanging.ts, framings, holes so no fill lies under another); d5ff76f4 the one thread as wl-a's backThread + backlit reveal; 1cf6aa53 round 3 framings; 8eda5e6c EDIT.md › C; 2c36b3c7 Panel 3 reworked (madder frame round a bare-linen room, officers under their own scrolls, sail aft, holes clipped to their fills).
- qa-fit 121.5–190.9 passes in both aspects (2026-10-05 ≈11:00).

## State (2026-10-05 ≈11:15)
- All three sections render on the real kit; review frames: `<scratch>/wl-c/r3l` (16:9) and `r3p` (9:16), newer checks in `k14`–`k18`.
- Waiting on wl-a: gilt that reads gold out of direct sun (asked; THEY WERE NOT ALONE reads pale on the backlit front), gilt text `width`.

## Next
1. alone 'round' (141.3–143.2): the swing round the screen's free end is messy (passes close to the beam): widen the arc, keep the cloth's edge in frame, short shutter.
2. ch2: check the needle at the working edge reads (poseNeedle); 9:16 hall shot; the label's context.
3. Rubric pass per section and aspect; final review frames at the brief's times in `<scratch>/wl-c/final-l` and `final-p`.

## Commands
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- Frames: `npx tsx render/frames.ts --video life-3d --at <t,...> --out <scratch>/wl-c/rN [--w 1080 --h 1920] [--sheet]`
- Snapshot: `<scratch>/wl-c/snap.sh` (a worktree at HEAD in `<scratch>/wl-c/wt` + my working section files and copy block, built into `<scratch>/wl-c/dist`), served by `npx vite preview --outDir <scratch>/wl-c/dist --port 5253 --strictPort --host 127.0.0.1 &`; pass `--base http://127.0.0.1:5253`. (The worktree: `git worktree add --detach <scratch>/wl-c/wt HEAD` and symlink node_modules.)
- Commit copy.ts block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/life/copy.ts "// ============================================================== C · V3 + ALONE + CH2 (builder C)" "\n// =+ D · " <files>`
