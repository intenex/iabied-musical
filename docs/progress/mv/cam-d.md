# mv-cam-d: whole-film camera check and fix, Nos. 16, 15, 09, 04 (round 3, window 4)

Worktree `out/wt-mv-cam-d` (branch `next-mv-cam-d`, dev server :5289, `bash tools/dev/filmtree.sh mv-cam-d 5289`).
Probe: `npx tsx tools/mvqa/campath.mts --video <id> --base http://127.0.0.1:5289 [--w 216 --h 384] > cam.jsonl`, then
`python3 tools/mvqa/camana.py cam.jsonl`. L = 16:9 px/frame at 1080 tall, P = 9:16 at 1920 tall. Whip = peak over ~60
px/frame; calm under ~25. Scratch (gitignored): `out/wt-mv-cam-d/out/camd/` (the probes `<NN><tag>{L,P}.{jsonl,txt}`,
helpers `camd-whole.sh <id> <tag>`, `camd-probe.sh <id> <tag> <from> <to>`, `camd-clips.sh <NN> <id> <slug> <list>`).

## RESUME HERE
- **mv-cam-f, 08:46 UTC:** landed 5aeeb2f1 (No. 04 v1-D `D_OVER` and v1-E min-jerk: 59/75 -> 31/41, 22/61 -> 14/40 px
  a frame; frames, qa-fit both aspects clean; clip pair and flashmeter not yet made). WIP on `next-mv-cam-f` 74b380d1:
  No. 09 S8 (`S8_DIST`, log-distance min-jerk: starts 1.5 P not 12, peak 43.9 = r2) is ready; ch2 C (`C_SETTLE`,
  `geomPath`) is NOT: the geometric approach peaks 64 / 77 (r2 49 / 59) because the aim's pan now lands mid-move;
  next try: keep `geomPath`, aim on `minJerk(seg(u, 0.1, 1))` (spread the pan), or drop `geomPath` and use `minJerk` +
  `C_SETTLE` with the aim starting at u 0.1. Worktree `out/wt-mv-cam-f` (:5265), probes `out/camf/camf-probe.sh`.
- 2026-10-26 08:30 UTC, **mv-cam-d wrapped (context budget); everything below is on main** (each checked with
  merge-base): e13df53d No. 16 v2 (`CAM_SPAN`, `PASS_PUSH`, `DOWN_DROP`); 0e834e56 No. 15 (`R5_MOVE`); ecd1c0ac
  No. 09 (`B2_AIM`, `A_CREEP`); a54de757 and fb490ee3 No. 04 (`MAP_PUSH_STOP`, `RACKS_TRAVEL`, `STACK_PUSH_LEAD`,
  `WANT_CRANE_END`, `WANT_SETTLE_PUSH`, `VAULT_OUT_LEAD`, `B_CAM.crane`). Clip pairs `16-cam`, `15-cam`, `09-cam2`,
  `04-cam`, `04-cam-v3`, `04-cam-vault`, `04-cam-crane` (lines in `out/review/mv/NN.txt`). Dev server :5289 stopped.
- **Left (ranked):** (1) No. 04 V1-D's crane over the wall to the TOOLS kiosk (`v1.ts` camera 'D', 48.1-50.9: 59 /
  75 px a frame; a 20 m rise in 1.3 s: lower `p2` or start `over` earlier); (2) No. 04 V1-E's 9:16 push to the blank
  safe (50.9-53.7, 61 P; `E_SETTLE_P`); (3) No. 09 ch2 C's crane down (77.8-79.8: 49 / 59, its aim's smoothstep tail
  ends at 5 px a frame; `ch2.ts` `plan`/`shoot` 'c'); (4) No. 09 v1 S8's push starts at 7 / 12 on the cut (`v1.ts`
  S8 `move` pIn 1.4); (5) No. 16 F7's pull back (9:16 40 px a frame, by design) and the slow creeps under 3 px a frame.
  By design and kept: the riding shots (No. 09 final 154-170, No. 04's break riding the carriage 110-122: the probe
  counts the ride, the subject holds in frame), No. 16's splice jumps and gate weave, No. 09's CRT switch-off.
- Restart: `bash tools/dev/filmtree.sh mv-cam-d 5289`, in `out/wt-mv-cam-d` `git fetch && git switch -C next-mv-cam-d
  origin/main`; probe a range with `bash out/camd/camd-probe.sh <id> <tag> <from> <to>` (writes
  `out/camd/<tag>{L,P}.txt`), clips with `out/camd/camd-clips.sh <NN> <id> <slug> <listfile>` (never edit while it
  renders: an edit, or a rebase that changes files, reloads the page and kills the render; probes survive mid-run).

## No. 16 I Don't Want to Be Alarmist (`alarm-3d`)
Whole-film probe on main 33625c1e, both aspects: **no whips.** The 3-6 px/frame "kinks" in pairs are the film
stock's designed splice jumps (`al-film.ts` `SPLICE` 3 px) and the gate weave (sub-pixel to 1 px wobble on every
newsreel shot: the period print, by design). The three softHit() camera dips (intro `PAD_SLAP` 2.5 mm, `MAESTRO.dip`
7 mm, v1 `SLAM_DIP` 2.5 mm) measure under 1.5 px a frame: invisible, left.

| t | shot | before (L / P) | after (L / P) | verdict |
|---|---|---|---|---|
| 72.30-73.87 | v2 ship: the tripod pan along the liner | starts 4.5 / 4.4, ends 3.6 / 3.6, never rests (the pan ran 0.4 s before and 0.6 s after the shot) | starts 1.0 / 1.0, ends 0.3 / 0.3; peak 17.6 / 17.4 | fixed: `CAM_SPAN.ship` (v2.ts) |
| 79.83-80.83 | v2 rail: the arc past the lifebuoy to the millionaire | starts 6.1 / 8.0 on the cut | starts 2.0 / 2.6 (the first frame of a move from rest at the cut); peak 5.6 / 8.1 | fixed: `CAM_SPAN.rail` |
| 82.90-84.80 | v2 pass: the settle push after the stamp | ends 3.3 / 7.1 (5 % push cut off half done) | ends 0.8 / 1.2; peak 3.3 / 7.5 | fixed: `PASS_PUSH` (3 %, ends on the cut) |
| 84.83-85.57 | v2 down: the camera rides down with No. 8 | ends 16.2 / 21.6 into the cut to the gauge close-up; starts 4.6 / 6.1 | starts 0.6 / 0.8, ends 2.9 / 3.9 (decelerating); peak 16.4 / 21.8 | fixed: `CAM_SPAN.down`, `DOWN_DROP` 2.4 -> 1.2 m (the descent now rests on the cut; it also no longer restarts in the gauge shot: r2 re-ran the drop from the 'sank' shot's own start) |
| 195.70-201.93 | final F7 the long pull back on "So I'll whisper that the house is on fire" | peak 24.0 / 40.6 (the push at the frame's edge), mean 12 / 20 | (kept) | by design: the film's one big crane, eased from rest at the cut to rest |
| 127.87-133.23 | v3 the radio's pull out | peak 26.4 / 34.9 over 1.6 s, eased, rests | (kept) | one eased move (mv-1516 owns the aside at 132.3) |
| 113.17-116.33 | ch2 the pull out from the curtains | peak 30.0 / 30.2, eased, rests | (kept) | one eased move |
| 34.40-35.83, 117.67-118.67, 134.97-135.73 | v1 basin, v3 reel card, today's open | never rests at 1.5-2.9 px/frame | (kept) | slow creeps, under the threshold of notice |

## No. 15 Lead into Gold (`gold-3d`)
Whole-film probe on main 33625c1e, both aspects: **no whips, no POPs.** The 3.6 px/frame² kinks at 156.3-157.6 are
the table's row-by-row tilts (two 0.55 s eased tilts, 18 px/frame, with holds: one row read at a time, by design).

| t | shot | before (L / P) | after (L / P) | verdict |
|---|---|---|---|---|
| 163.40-163.85 | R5 "Ten or twenty percent?!": the stamp's row to the two rows | a 0.45 s lurch on the word: 17 px/frame, kink 5.7 (L) | over 0.75 s: peak 14.7 / 6.8, kink 2.1 / 0.9 | fixed: `R5_MOVE` (rocket.ts) |
| 170.60-173.53 | R8 the push in through the hull door | peak 20.8 / 44.2 | (kept) | by design: one eased push (4x in 9:16, 2.6x in 16:9); the same ~4 % of the frame a frame in both aspects, the 9:16 number is its taller edge |
| 97.23-100.17 | ch2 M1 walking with the brother on the map | a constant 4 px/frame track, ends moving 4.5 / 3.9 | (kept) | by design: the camera walks with him |
| 190.00-192.27 | final, a 9:16 slow push | never rests at 1.3-1.4 px/frame | (kept) | a slow creep |

## No. 09 Could a Superintelligence Do That? (`quiz-3d`)
Whole-film probe on main 33625c1e, both aspects: one whip and one POP, both the designed CRT switch-off (188.87). The
final's riding shots (154-166: B, D, E, F1, F2) show 9-33 px a frame from start to end: the probe counts the elevator
ride; the set rides with the lens (the shaft's bulbs streak past, by design).

| t | shot | before (L / P) | after (L / P) | verdict |
|---|---|---|---|---|
| 108.83-110.73 | bonus B2: the tilt up after the growing oak | accelerating into the cut: ends 25.0 / 27.4, never rests | one min-jerk tilt, 0.2 / 0.3 at both cuts; peak 29.9 / 34.2 | fixed: `B2_AIM` (bonus.ts); at `end` 0.5 the 9:16 end frame lost the crown, 0.62 keeps the boughs at the top |
| 86.55-86.93 | v3 A "Question three!" | a 10 % creep in 0.4 s, cut at 5.8 / 8.9 | held still (0.0) | fixed: `A_CREEP` 0 (v3.ts) |
| 166.03-170.53 | final G the crane back | starts at 41 / 39 (the ride), peak 59 / 60.5 | (kept) | by design: one long move at the climax (09.md Left 2) |
| 77.77-79.77 | ch2 C the crane down to the plaques | peak 48.5 / 58.6, ends 5.6 / 5.0 | (kept, next) | a designed crane; its aim's smoothstep tail ends at 5 px a frame |
| 47.00-48.53 | v1 S8 the push into the oscilloscope | starts 7.1 / 11.8 on the cut (pIn 1.4), peak 25.6 / 43.9 | (kept, next) | a brisk start on the cut |
| 133.63-137.87, 148.17-149.50, 98.03-104.30, 176.73-179.07 | br1 H, br2, v3 dive, outro C | peaks 37-59 (P), eased, at rest at the cuts | (kept) | one eased move each |

## No. 04 Go Hard (`gohard-3d`)
Whole-film probe on main 33625c1e, both aspects: no whips; one POP (176.07, 9:16 only, 6.4 px: ch3's stamp). The
busiest film of the four: nine moves peak over 60 px a frame in 9:16 (the push at the frame's taller edge).

| t | shot | before (L / P) | after (L / P) | verdict |
|---|---|---|---|---|
| 96.47-98.57 | v2 map: the push into the lab's red windows | peak 64.6 / 91.5 in 1.5 s | peak 38.7 / 54.2, rests | fixed: the push starts on the cut, `MAP_PUSH_STOP` 0.75 -> 0.65 (v2.ts) |
| 98.60-99.07 | v2 racks ("machines") | ends 18.5 / 28.9 (the dolly ran 0.2 s past the cut) | ends 0.8 (P); peak 26.3 (P) | fixed: `RACKS_TRAVEL` 0.4, at rest on the cut |
| 133.60-136.37 | v3-D billions: the ride up the stack, the push to the pawn | peak 62.2 / 90.9, kink 9.6 / 17.7 | peak 57.5 / 65.5, kink 6.3 / 9.0 | improved: `STACK_PUSH_LEAD` 0.6 (v3-stack.ts), the push on the averaged ride (a 14 px/f^2 kink when the raw top stopped); the ride itself (36 px a frame up the growing stack) is by design |
| 136.40-138.93 | v3-E want: the crane out, the settle push | peak 42.0 / 68.5, never rests (a linear push from a corner) | peak 34.0 / 54.6, ends 0.9 / 1.6 | fixed: `WANT_CRANE_END` 1.3, `WANT_SETTLE_PUSH` 0.03 eased (v3-want.ts) |
| 78.87-83.40 | ch2 the vault burst: the dive after the agents | peak 52.6 / 80.3 in 0.85 s, kinks 7.3 / 10.7 | peak 38.6 / 59.1, kinks 4.0 / 5.9 | fixed: `VAULT_OUT_LEAD` 0.45 (chorus.ts) |
| 48.07-50.87, 50.90-53.73 | v1 D the crane over the wall / E the push to the blank safe | peak 58.7 / 75.0; 61.1 (P) | (next) | Left 1-2 in RESUME HERE |
| 127.43-130.57 | v3-B the crane from the pawn to the map | peak 61.8 / 75.0 (2.4 s, then a hold) | peak 49.7 / 58.1, rests 0.2 s before the cut | fixed: `B_CAM.crane` 3.0 (v3.ts) |
| 110.27-119.97 | break B2/B3: the reading frame rides the paper | starts 16.9 / 13.9 on the cut | (kept) | by design: the frame rides the paper (a smoothed copy of the carriage), so the paper holds in frame while the machine slides; the probe counts the ride |
| 120.00-122.13 | break B4 "We should continue." | never rests, ends 10.2 (L), kinks 9.4 | (kept) | the same ride (the typing and a carriage return under the close frame) |


