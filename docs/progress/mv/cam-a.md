# Whole-film camera check: Nos. 07, 05, 06 (mv-cam-a, round 3 window 4)

Brief: [brief.md](brief.md) › "The camera probe"; sprint rules: [window4.md](window4.md). Worktree `out/wt-mv-cam-a`
(port 5286), branch `next-mv-cam-a`. Probe files (gitignored): `out/wt-mv-cam-a/out/cam/<NN>-<169|916>-<b|a>.{jsonl,txt}`
(b = main before my fixes, a = after).

Method per film: `npx tsx tools/mvqa/campath.mts --video <id> --base http://127.0.0.1:5286 [--w 216 --h 384]`, then
`python3 tools/mvqa/camana.py`; every whip (> 60 px/frame), one-frame POP, never-rests move and shot that starts or ends
moving across a cut, checked with a 10-30 fps strip; clear ones fixed (one eased move, a cut on a word, or a hold;
no shake()).

## RESUME HERE
- **DONE (06:15 UTC).** Scope (the director, 05:50 UTC): Nos. 07, 05 and 06; mv-cam-c took Nos. 02 and 03 (not
  started here). On main: **No. 06 43820ad1** (v1 D's pull-back, bridge C3's settle), **No. 07 454ea8b3** (eased slam
  kicks in every section, v1 E's insert held); No. 05 needed nothing (05.md line with this note). Clip pairs
  `out/review/mv/06-cam-{before,after}.mp4` (48.8-55.2, v1 D), `07-cam-{before,after}.mp4` (91.6-94.6, the five NOs),
  lines in 06.txt / 07.txt. Dev server :5286 stopped; worktree `out/wt-mv-cam-a` (branch `next-mv-cam-a` = main).
- Left (kept, taste): 07 patter C's follow tilt from the cut (100.5, 21-28 px/f); 06's star push across the bridge's
  cuts (169-174.4, 9:16 peak 54: the star stays centred, a match cut into space; reads well in a 10 fps strip); small
  ends-moving at cuts under 4 px/f (07 26.5, 55.2; 05 20.5; 06 22.5, 43.3).
- To re-probe: `bash tools/dev/filmtree.sh mv-cam-a 5286`, then the commands at the top.

## No. 07 Hopes and Copes (`hopes-3d`)
Probe of main (da453f1d), before -> after:
| | 16:9 before | 16:9 after | 9:16 before | 9:16 after |
|---|---|---|---|---|
| whips (> 60 px/f) | 0 | 0 | 0 | 0 |
| POPs | 3 (29.9, 65.8, 111.2) | 0 | 3 (65.8, 79.2, 92.7) | 0 |
| peak px/f | 41.8 (patter B push) | 41.8 | 58.8 (patter B push) | 58.8 |
| starts/ends moving at a cut | 100.5 (21), 30.9 (3.7) | 100.5 | 100.5 (25), 30.9 (10.1) | 100.5 |

Found: every stamp slam kicked the camera with kit `shake()` or a `hit()` drop at full on the impact's frame (v1 D2,
v2/v3 cameraG +4 mm, v4 D, chorus E x5, patter B/D/F/I/J, coda NO, final button), plus shakes on the tube's thunks;
v4's slam kick ran on across the cut to the verdict, so the chorus (which opens on the same framing) jumped it back in
one frame; v1 E's 0.37 s tally insert was cut 0.4 s into a 0.6 s push.

Fixed: `sections/kick.ts`: one dip straight down per slam, starting from rest, bottom at
`KICK_RISE` 0.15 s, settled by ~0.6 s (kit `softHit()` still starts at full slope: at 30 fps its 0.08 s attack is two
frames and the probe still saw a POP at 29.9, so the pulse is x² e^(2(1-x))). Depths named per section: `SLAM_DIP`
(v1 0.004, v2 0.003, v3 0.003, v4 0.004 and 0 after the verdict cut), `TAKE_NUDGE` (v2 D), `E_DIP` (chorus), `KICK`
(patter), `NO_DIP`/`CLOSE_DIP` (coda), `BUTTON_DIP` (final). No kick on the tube's thunks or the letters' landings;
patter J holds still. v1 E: `E_IN` holds the tally insert still. Frames (30 fps) both aspects at v1's slam + the tally
insert (29.9-30.87) and v4's slam + the verdict cut (79.23-79.63): same pictures, the dip a few px; the verdict holds.
Remaining kinks after: none over 7.7 px/f² and none a one-frame pop (moves inside shots). EDIT.md: the polish-pass
table's "every slam" and "v1 E" rows, the v1 D2 / v1 E / v4 D rows.
Kept: patter C (100.5): a cut on action into the valentine's fall, the camera tilting with it from the first frame
(21-28 px/f); the valentine stays steady in frame, the lamp drifts up behind it: reads as a follow, not a jolt.

## No. 05 Ice Cream (`icecream-3d`)
Probe of main: 16:9 peak 22.3 px/f, 9:16 24.0; no whips, no POPs, no kink over 4.4. Flags (all under 3.5 px/f):
v1 E 20.0-20.5 a small second push ending at 2-3 px/f at the cut; v2 51.4 a tilt that eases out of rest from the cut;
9:16 77.97, 126.97 (2 px/f); the end card's 0.6 px/f creep. Nothing reads as a fault: no change.

## No. 06 Correct Nest (`nest-3d`)
Probe of main: no whips, no POPs.
Probe before -> after (16:9 / 9:16): v1 D peak 21.9 / 51.0 -> 16.9 / 34.0, speed on the cut's first frame 8.0 / 21.7 ->
0.4 / 0.8; bridge C3 at the cut 1.1 / 2.0 -> 0.2 / 0.4, never-rests gone (9:16). Whole film still no whips, no POPs.
- v1 D (49.53, "Surely"): the pull-back from the lip started at 8 px/f (16:9) / 21.7 (9:16) on the cut's first frame and
  peaked 22 / 51 in its first second (linear in metres: the image shrinks fastest when close); in the 2.5 fps strip the
  lip-to-whole-nest change happens in 0.4 s. Fixed: `D_LOG` (the distance grows geometrically: an even zoom
  out) on `D_EASE` [2, 2.4] (starts from rest). Frames 49.6-54.6 both aspects: the lip, then the nest, the worlds by
  "minds" (52.6), the bearing lines by 53.6; the end framing unchanged.
- bridge C3 (177.6-180.4): the push to the instrument landed on "be", then a LINEAR creep back to `C_CAM.inst.pos2`
  until "and": a corner at 179.17 (kink 6.4 in 9:16) and still moving at the cut. Fixed: `C3_SETTLE_EASE`
  (smooth, at rest by the cut to D). Frames 179.2 / 180.3 both aspects: same framing.
- Kept: the star push 169.0-171.3 and 173.4-174.4 (cuts inside a continuous push; 06.md calls it designed; 9:16 peak 54).

## Nos. 02 and 03
Handed to mv-cam-c (the director's scope change, 2026-10-26 05:50 UTC); nothing started here.
