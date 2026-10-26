# mv-cam-c: whole-film camera check, Nos. 14, 12, 02, 03 (round 3, window 4)

Brief: [brief.md](brief.md) › "The camera probe", [window4.md](window4.md). Worktree `out/wt-mv-cam-c` (dev server :5287),
branch `next-mv-cam-c`. Probes: `npx tsx tools/mvqa/campath.mts --video <id> --base http://127.0.0.1:5287 [--w 216 --h 384]`
then `python3 tools/mvqa/camana.py`; px per frame at 1080 tall (16:9) / 1920 tall (9:16); calm < 25, whip > 60.
mv-cam-a never started 02/03 (its message, 06:05): they are mine.

## RESUME HERE
- 06:25 UTC. Probed on main 1b141a6d: 14 and 12 (both aspects), 02 (both), 03 16:9 running. One fix so far:
  **No. 14 S6b specimen** (commit 26dcdd84 on `next-mv-cam-c`, not yet landed: landing after its clip renders).
- Next: land 14 (rebase, tsc, push, merge-base check; clip pair `14-cam-{before,after}`, line in 14.txt, RESUME line in
  14.md); probe 03 both aspects; then the taste candidates below only if clearly better.

## Findings per film (current main, before any fix)

### No. 14 Prompt Critical (`pc-3d`)
No whips in either aspect. Every flag checked:
| t | aspect | probe | verdict |
|---|---|---|---|
| 47.93 | 16:9 | one-frame "POP" 207 px/f (h-142 v32 z-42) | a real CUT (CHAIN → STEPS, square-on to the angled look along the board, on "millionth"), just under the probe's 150 px cut threshold. Not a defect. |
| 80.13 | both | def opens moving (24 px/f) | the manual fades up out of v1's white blink while pushing in: masked by the white, designed. Kept. |
| 163.27-164.57 | both | two 0.6 s push-ins, "never-rests" 9:16 | build's punch-ins on the beat, each eased rest to rest. Kept. |
| **224.60-228.6** | both | **S6b: push in from before the cut and straight back out; label held 0.03 s; 38.7 / 49.0 px/f, starts on the cut** | **FIXED** (below) |
| 9:16 26.3, 37.0, 77.6, 220.7, 255.5, 274.4 | 9:16 | single eased moves 37-45 px/f, rest to rest | calm enough (< 60, one move each, motivated). Kept. |

### No. 12 The World Doesn't End When You Die (`world-3d`)
No whips, no pops, no shot starts or ends moving except the v3 dive into the grass (9:16 63.8 px/f, ends 0.9 px/f on the
downbeat cut at 118.2), which mv-12 kept as one motivated dive. The plate reveal after it (118.5-120.7, a 2.2 s eased
pull back from the blade, 52.9 / 58.0 px/f, mostly zoom) is rest to rest and under 60. v3's plate moves (9:16 138-149,
1.1 s each, 29-37 px/f) are eased between framings. Nothing clear to fix.

### No. 02 And Yet (`andyet-3d`)
Many probe whips and pops, all of them on mv-02's "Kept" list (02.md: v1's god-to-god whip-cuts, the G whip-tilt on
"infect" 341/457 px/f, the ch1 run, v2's swings onto words, the slam and seal kicks, the forecast push 142 px/f) and
unchanged since mv-02's comb (same peaks). Round 3's camera changes (ch3 swap 9:16, bridge insert) probe clean.
9:16-only fast pans not in mv-02's notes: the intro creatures pan (10.5-11.9, 90 px/f; 16:9 58) and ch2's recap pan
(114.2-115.6, 89 px/f, 9:16 only), both one eased pan with a pointed (cubic) peak. Taste: left for the director.

### No. 03 Grown, Not Crafted (`grown-3d`)
(probe running)

## Fixes
### No. 14 S6b specimen (v3.ts `SPEC_CUT`, `SPEC_MOVES`)
"Nobody built it piece by piece. It was grown, billions of numbers nobody can read." The window is held still as its
shutter rises; a CUT in to the museum label (SPECIMEN: AI · WIRING DIAGRAM: NONE · UNDERSTOOD: 0.000%) 0.06 s before the
first "piece", held; then one slow pull back to the whole specimen from 0.25 s before "grown" to 0.1 s after "nobody".
| 222-232 | before 16:9 | before 9:16 | after 9:16 |
|---|---|---|---|
| S6b moves | in 224.67-226.17 38.7, out 226.37-228.43 27.3 | in 224.63-226.17 49.0 (starts on the cut), out 226.37-228.47 34.5 | one pull back 226.63-229.03 30.3 |
| label held | 0.03 s | 0.03 s | 1.2 s |
| whips / pops | none | none | none |
