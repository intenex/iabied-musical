# mv-cam-b: whole-film camera check and fix, Nos. 18, 17, 13, 11 (round 3, window 4)

Worktree `out/wt-mv-cam-b` (branch `next-mv-cam-b`, dev server :5288, `bash tools/dev/filmtree.sh mv-cam-b 5288`).
Probe: `npx tsx tools/mvqa/campath.mts --video <id> --base http://127.0.0.1:5288 [--w 216 --h 384] > cam.jsonl`, then
`python3 tools/mvqa/camana.py cam.jsonl`. Whip = peak over ~60 px/frame; calm under ~25.

## RESUME HERE
- 2026-10-26 05:35 UTC: probing No. 18 (`shut-3d`) on main da453f1d, both aspects. Next: 17 (`ladder-3d`), 13 (`try-3d`), 11 (`mini-3d`).

## No. 18 Shut It Down (`shut-3d`)
Probe on main da453f1d, whole film, both aspects (L = 16:9 px/frame at 1080, P = 9:16 at 1920): **no whips, no POPs, no wobble.** Peaks: the POV's tilt up with the card (pre1 C8, 48.6-49.8) 37 / 40 (round 3's calmer tilt, by design), the C6 push to the hole 25 / 22, v2's push 19 / 26, the quarter's row track 3 / 18, the opening rise 19 / 27; everything else under 15.

| t | shot | before (L / P) | after (L / P) | verdict |
|---|---|---|---|---|
| 36.20-36.90 | v1 S12 the Earth on the stand -> board | ends moving 2.7 / 4.9 (its push ran on to "problem", the cut is 0.35 s before) | ends 0.1 / 0.1; peak 7.3 / 13.5 | fixed: `EARTH_CUT` (v1.ts), the push rests on the cut |
| 144.87-145.67 | quarter P her eyes up the rows | linear tilt: starts 4.1 / 3.9, ends 3.9 / 3.6, never rests | starts 1.2 / 1.1, ends 0.8 / 0.7; peak 6.0 / 5.6 | fixed: `POV_TILT` (quarter.ts), one eased tilt |
| 164.27-165.67 | chorus 3 E5 nations pan -> "Not" | ends moving 2.1 / 2.7 (the pan ran 0.24 s past the cut) | ends 0.4 / 0.5; peak 4.8 / 6.2 | fixed: `NATIONS_REST` (chorus3.ts) |
| 154.37-157.57 | quarter K the march | constant 12.5 / 20 px/f, starts/ends moving | (kept) | by design: a steadicam walking with the marchers (they hold still in frame; the probe measures the background at 2.4 m focus) |
| 47.83-48.53 | pre1 C7 the empty seat | one push over the whole 0.7 s shot, ends 0.6 / 3.1 | (kept) | one eased move, reads calm |

## No. 17 Ladder in the Dark (`ladder-3d`)

## No. 13 First Try (`try-3d`)

## No. 11 Sable-Mini (`mini-3d`)
