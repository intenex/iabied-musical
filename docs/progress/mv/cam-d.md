# mv-cam-d: whole-film camera check and fix, Nos. 16, 15, 09, 04 (round 3, window 4)

Worktree `out/wt-mv-cam-d` (branch `next-mv-cam-d`, dev server :5289, `bash tools/dev/filmtree.sh mv-cam-d 5289`).
Probe: `npx tsx tools/mvqa/campath.mts --video <id> --base http://127.0.0.1:5289 [--w 216 --h 384] > cam.jsonl`, then
`python3 tools/mvqa/camana.py cam.jsonl`. L = 16:9 px/frame at 1080 tall, P = 9:16 at 1920 tall. Whip = peak over ~60
px/frame; calm under ~25. Scratch (gitignored): `out/wt-mv-cam-d/out/camd/` (the probes `<NN><tag>{L,P}.{jsonl,txt}`,
helpers `camd-whole.sh <id> <tag>`, `camd-probe.sh <id> <tag> <from> <to>`, `camd-clips.sh <NN> <id> <slug> <list>`).

## RESUME HERE
- 2026-10-26 06:45 UTC: **landed on main:** e13df53d (No. 16 v2 `CAM_SPAN`, `PASS_PUSH`, `DOWN_DROP`), 0e834e56 (No. 15
  `R5_MOVE`), dfb58a18 (docs); clip pairs `16-cam`, `15-cam`. **WIP on `next-mv-cam-d` (tsc clean, probing):** No. 09
  bonus B2's tilt (`bonus.ts` `B2_AIM.end` 0.62: one min-jerk tilt landing on the cut; at 0.5 the 9:16 end frame lost
  the crown, only the trunk) and v3 A (`v3.ts` `A_CREEP` 0); No. 04 v2 map push (`MAP_PUSH_STOP` 0.65 from the cut),
  racks (`RACKS_TRAVEL` 0.4, rests on the cut), v3-D (`v3-stack.ts` `STACK_PUSH_LEAD` 0.6), v3-E (`v3-want.ts`
  `WANT_CRANE_END` 1.3, `WANT_SETTLE_PUSH` eased). Probes `out/camd/09d{L,P}.txt` (106-112), `04b{L,P}.txt` (93-140).
- Next: read those probes; frames at 110.7 (09, both aspects) and 97.8 / 98.9 / 135.8 / 137.2 (04); clip pairs
  `09-cam2` (106.8-111.6 L), `04-cam` (96.2-99.4 L) and `04-cam-v3` (133.4-139.0 L) with `out/camd/camd-clips.sh`
  (never edit while it renders); land 09 and 04 as separate commits; EDIT.md rows, NN.md RESUME lines, NN.txt lines.
  Then 04's other fast moves (P peaks: ch2 vault 78.9-83.4 80 px/f, v1 48.1-50.9 75, v3-B crane 127.4-130.6 75,
  v1 50.9-53.7 61) and 09's (ch2 C crane 77.8-79.8 59 P ends 5; v1 S8 push starts 12 P on the cut).
- Lesson: an edit anywhere in the worktree (or a rebase that changes files) reloads the render page and kills a render
  in flight (batch edits, then render); probes survive reloads mid-run but not during their first page load.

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

## No. 04 Go Hard (`gohard-3d`)
