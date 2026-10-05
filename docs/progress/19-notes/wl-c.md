# wl-c · builder C note (No. 19 v3 + alone + ch2; Panels 3, 5, 6)

Resume: read `docs/progress/19-where-theres-life-briefs.md` › Every builder + wl-c, this note, `src/cinema/songs/life/EDIT.md` › C, and `git log -- src/cinema/songs/life/sections/c-*.ts src/cinema/songs/life/sections/v3*.ts src/cinema/songs/life/sections/alone*.ts src/cinema/songs/life/sections/ch2*.ts`.

## Files (all mine)
- `sections/c-time.ts`: word times for v3, alone, ch2 (by line text + word text; ch2's repeated line by `nth`), on-screen windows as video.ts's sectionAt.
- `sections/c-plan.ts`: the kit's schema types, `Sched` = [prefix, t0, t1][], geometry (spline, wave, ellipse, rect, xf), and the no-stacking helpers (convexHull, silhouette, clipConvex, cutHoles (holes clipped to their fill: the kit fills even-odd), houseHoles, textHole, relay, recouch, clipPathsOutside).
- `sections/c-hanging.ts`: the other builders' panels on C's halls for the wide shots (by name; C's own on their schedules).
- `sections/c-stage.ts`: `CStage` (wl-a's Hall + `addPanel(id, plan, sched, {back, backThreads})` + D's borders per panel + `update(cin, sub)` = hall.update(sub.t) + work.update(sub.frameT) + hallGrade), `frameRect` (a panel-local rectangle → fixed camera pose, with `room` kept clear at the bottom for the lyric), `backPose` (mirror a pose through the cloth), `P`, `lectern` (an oak museum lectern for a label).
- `sections/v3-panel.ts` (Panel 3, 4.5 m, `panel3()`, `panel3Sched(T)`, `P3` points), `sections/v3.ts` (6 shots, FRAMES table at the top).
- `sections/alone-panel.ts` (Panel 5 on the crossing screen: 10 houses + IS IT ONLY ME?, the letter, 1040 signatures in rings out from the letter, THEY WERE NOT ALONE in gold over the roofs, `panel5Back()` the one thread), `sections/alone.ts` (6 shots: row, round, back, sign, label (lectern), reveal).
- `sections/ch2-panel.ts` (Panel 6: 4 houses with people stepping out, 28 walkers in named groups stitched east one by one (needleTimes), banners raised on "voice", ink walkers at the working edge, the next one stitched on "not done"). `sections/ch2.ts`: NOT WRITTEN YET.
- copy.ts › C block: `C_V3` (boat, ship, torpedo), `C_ALONE` (letterHead, letterAsk), `C_CH2` (leave, groups west→east).

## Done (commits)
- 06ce4d2b c-time + copy block; 80406231/edaf2338 v3 on stand-ins; a7c6a42f alone on stand-ins; 242c6046 CStage on wl-a's Hall + kit; 36e4ffd2 ch2 first pass.
- 98e12a75 round 2 (other panels in the wide shots via c-hanging.ts, framings, holes so no fill lies under another); d5ff76f4 the one thread as wl-a's backThread + backlit reveal; 1cf6aa53 round 3 framings; 8eda5e6c EDIT.md › C; 2c36b3c7 Panel 3 reworked (madder frame round a bare-linen room, officers under their own scrolls, sail aft, holes clipped to their fills).
- qa-fit 121.5–190.9 passes in both aspects (2026-10-05 ≈11:00).

## State (2026-10-05 ≈12:00): first full pass done, reported to the director
- All three sections render on the kit in both aspects; qa-fit 121.5–190.9 OK in both (re-run after the last changes).
- Final review frames at the brief's times: `<scratch>/wl-c/final-l` (16:9) and `final-p` (9:16), with sheets.
- Later commits: needleFollow (a needle at the working edge of whatever is being stitched), angled close shots, hallWarm + hall.lod (blank first frames fixed), labelGrade on the label shots, stand-ins deleted.
- Self-scores (both aspects): v3 Form 4 · Light 3.5 · Depth 3.5 · Camera 4 · Type 4 · Sync 4 · Idea 4.5 · Lyrics 4 · Clarity 4.5 · Style 4; alone 4 · 3.5 · 3.5 · 4 · 4 · 4 · 4.5 · 4 · 4.5 · 4 (the gold reveal 3.5 until wl-a's gilt lands); ch2 4 · 4 · 4 · 4 · 4 · 4 · 4 · 4 · 4 · 4.

## Round 2 (director's notes, done)
- The gold reveal: a walnut band laid on "You're not" and the gold couched on it (its own StitchWork, no back threads), a push in from the whole backlit screen, metered on the gold, `hall.air = 0`; 9:16 follows the couching. Frames `<scratch>/wl-c/n4`, `n4p`, `n5`, `n5p`.
- ch2's crane holds short (`HALL_WIDE.b`); "win" lands on the banners and walkers.
- qa-fit 135–190.9 OK in both aspects.

## Next (if resumed or on the director's notes)
2. v3's pull back end (`HALL_END`): richer once the hall's light settles; consider a lower, longer lens on the hanging.
3. alone 'round' (141.3–143.2): a wider, calmer arc round the screen's free end.
4. ch2 hall (`HALL_WIDE` b): the crane ends wide with the procession small; hold lower if the director wants the walkers read.

## Commands
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- Frames: `npx tsx render/frames.ts --video life-3d --at <t,...> --out <scratch>/wl-c/rN [--w 1080 --h 1920] [--sheet]`
- Snapshot: `<scratch>/wl-c/snap.sh` (a worktree at HEAD in `<scratch>/wl-c/wt` + my working section files and copy block, built into `<scratch>/wl-c/dist`), served by `npx vite preview --outDir <scratch>/wl-c/dist --port 5253 --strictPort --host 127.0.0.1 &`; pass `--base http://127.0.0.1:5253`. (The worktree: `git worktree add --detach <scratch>/wl-c/wt HEAD` and symlink node_modules.)
- Commit copy.ts block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/life/copy.ts "// ============================================================== C · V3 + ALONE + CH2 (builder C)" "\n// =+ D · " <files>`
