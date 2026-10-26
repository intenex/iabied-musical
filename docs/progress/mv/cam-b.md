# mv-cam-b: whole-film camera check and fix, Nos. 18, 17, 13, 11 (round 3, window 4)

Worktree `out/wt-mv-cam-b` (branch `next-mv-cam-b`, dev server :5288, `bash tools/dev/filmtree.sh mv-cam-b 5288`).
Probe: `npx tsx tools/mvqa/campath.mts --video <id> --base http://127.0.0.1:5288 [--w 216 --h 384] > cam.jsonl`, then
`python3 tools/mvqa/camana.py cam.jsonl`. Whip = peak over ~60 px/frame; calm under ~25.

## RESUME HERE
- 06:30 UTC: ALL FOUR FILMS PROBED; fixes LANDED on main: No. 18 c6184f4d; No. 17 76a44e34; No. 13 e622d512 (notes 83b37df6, 57e99961). No. 11: nothing to fix. Clip pairs `out/review/mv/{18-cam,17-cam,13-cam-916}-{before,after}.mp4`, lines in 18/17/13.txt.
- After-probes: No. 17 both aspects whole film (no whips, no POPs; the coda ends 0.0 on the cut, was 1.6 / 2.2; the kicks' max jerk halved, 0.9 -> 0.4 at the v1 ring, 0.5 -> 0.2 in hook 2); No. 13 ch1/ch2 S3 0.0 px/f in 9:16 (was 143 / 150); No. 18 the three cuts 0.1-0.5 (was 2.1-4.9).
- Next (optional, small): the No. 13 linear creeps (a-cam `push`, 0.5-6 px/f constant on short shots, e.g. v1 19.9-20.7 in 9:16 6.3) could ease in/out, if the director wants every shot to rest; No. 11's LED pull reads as a whip in 9:16 (up to 214 px/f) by design.
- Tools: frames/strips with `render/render.ts --audio public/audio/<slug>.m4a` (it needs `--audio`); never edit src while a probe or render runs on :5288 (the page reloads and the probe dies at setup). To land without disturbing a running probe: cherry-pick onto origin/main in a temp worktree.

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
Probe on main c6184f4d, whole film, both aspects: **no whips, no POPs, no wobble.** Peaks: the coda's tilt down on "Climb down." (191.8-194.9) 54.5 / 70.2 (one 3 s min-jerk tilt on the lyric, by design; EDIT.md "The calm camera"), the intro's rise 44.6 / 52.7, the boss's S1 pull-back 31.0 / 55.5, hook 3's payoff 36.2 / 50.5, the bridge's bays 37-40 / 30-42, hook 1's fall 37.6 / 47.0; all one eased move each.

| t | shot | before (L / P) | after (L / P) | verdict |
|---|---|---|---|---|
| 194.9-195.4 | coda: the tilt down lands on the reveal, then the first floor | the tilt lands (194.87, 0.1 px/f), then a second 0.5 s move (`REVEAL.drift` 0.5 m, 4.7 px/f in 9:16), cut on the beat while still moving (ends 1.6 / 2.2) | the tilt lands and holds: ends 0.0 / 0.0 | fixed: `REVEAL.drift` 0 (e-coda.ts) |
| 78.5-80.8 | boss S4: THE BOSS's double-time scramble | the camera is one smooth crane (10.6 peak, no POPs); the poses switch in one frame every half beat (30 fps strip) | each switch crosses over 2 in-between frames (30 fps strip); camera unchanged | fixed: `POSE_EASE` 0.1 (boss.ts) + `fade` (heroes/ld-figures.ts) |
| 195.4-202.4 | coda: the floor-pair holds 8F, 5F, 2F | constant 1.4 / 1.5 px/f, cut on the beat between drifts in the same direction | (kept) | by design: one continuous "climb down" broken by cuts; 1.5 px/f is barely visible |
| every stomp (hook 1-3, intro, loop, bridge, v1, outro) | the camera kicks | `dip(softHit(...))`: softHit's 2-frame attack at 30 fps starts at full slope (mv-cam-a); here 2-3.5 cm deep, under 1 px a frame in the probe | `dip(kickAt(...))`, from rest, same depth | fixed: `kickAt`, `KICK_RISE` (sections/cam.ts) |
| 33.43, 56.5, 59.8, 138.2, 176.9, 178.3 | hook 1, v1, bridge, hook 3 | slow eased pushes that start or end at 1.7-3.4 px/f across a cut | (kept) | gentle (under 5 px/f at peak); not worth a change |

## No. 13 First Try (`try-3d`)
Probe on main (06:00 UTC), whole film, both aspects: no whips (two-frame cut runs); **one real fault, 9:16 only.** Peaks otherwise: the space shot's pan 40 / 33 (56.5-60, its 20 px/f² "kink" at 58.7 is the probe measuring the truck against the focus pulled from 29 m to the wrench at 2.6 m, which is placed in screen space: the lens's own turn is a smooth 3-5 px/f), F4's crossing 23 / 16, the v3 and br moves under 31.

| t | shot | before (L / P) | after (L / P) | verdict |
|---|---|---|---|---|
| 39.17-39.27, 85.57-85.70 | ch1 / ch2 S3 the deck, the sticker slaps on "second" | 16:9 still (0.0); **9:16 a 4-frame whip, 133 / 93 / 39 px a frame (143 / 150 peak)**: the portrait aim was lerped toward the sticker itself, which flies in from 20 cm out | the wide holds still: 0.0 px/f (ch1 39.03-40.03) | fixed (60a03f59): aim at the sticker's landing point (`stickerRest` anchor in heroes/ft-chorus.ts; `S3_STICKER_AIM` in ch1-shots.ts) |
| intro, v1, pre, v2 rows, ch S5 reveal | the creeps (a-cam `push`, linear) | 0.5-2 px/f constant, starting/ending moving on cuts (9:16 up to 6.3 on the 0.77 s v1 shot at 19.9) | (kept) | by design: steady creeps that never stop dead (the round-2 camera pass); calm |

## No. 11 Sable-Mini (`mini-3d`)
16:9 probe on main (06:05 UTC): **no faults to fix.** The one whip run (24.57-25.23, 102 px/f) and the FAST shot after it (25.33-28.33, 160 px/f) are the deliberate dive into the subpixels (an even geometric zoom, eased in over 3 frames) and the pull back out of one blue LED on "Found two thousand chips" (the LED, out of focus, glides left as the cage is revealed; measured against a few-mm focus distance); both were made even by mv-11 (`11-cage`) and steadied in round 3 (`11-led`). Everything else peaks under 33 and eases; a few slow moves (59-62.6, 118.7-122.2) run 2-3 px/f the whole shot, gently.
9:16 probe: the same, larger: the dive and the LED pull read as whips (24.5-25.3 up to 182, 25.6-26.0 up to 214, 27.5-28.1 up to 99 px/f; the designed powers-of-ten move, left as mv-11 made it); the bridge's pull-back and pan (137.8-141.8) peaks 67 (z 36 + h 27, one eased gesture, 16:9 30); everything else under 36. **Nothing landed for No. 11** (no camera fault outside the designed dive/pull).
