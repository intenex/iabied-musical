# Cut-frame audit: one-frame dissolves across every film (mv-03, 2026-10-23)

**The fault.** A Cinema frame averages its sub-frames across the shutter (±1/120 s at 30 fps). If a section picks its
shot from each sub-frame's own time (`sub.t`), a hard cut that falls inside that window blends the two shots into one
frame, which reads as a one-frame dissolve or a ghost. About half of all cuts land that way. No. 03 had 19 of them (fixed
in 35cd086c with `src/cinema/songs/grown/sections/cutlock.ts`). The rule from No. 02 r2: **pick shots on `sub.frameT`,
move on `sub.t`.**

**What was checked.** Every film's newest whole render, `out/review/mv/<slug>-new-720p.mp4` and `-new-720x1280.mp4`
(all 19 films have both). Each candidate the detector found was confirmed or rejected by eye (the frame before, the
candidate and the frame after, at 30 fps). This is read-only: no film code was changed.

## Summary
**Five films have visible blended cuts; the other fourteen are clean** (in both aspects unless a row says otherwise):
- **No. 06 Correct Nest:** five, all in its last half minute (175.4-200.0). That stretch most likely picks its shots on `sub.t`.
- **No. 16 I Don't Want to Be Alarmist:** one, the most visible in the whole musical: a grey frame at 172.667.
- **No. 18 Shut It Down:** one, at 35.267.
- **No. 02 And Yet:** one, at 150.667 (16:9).
- **No. 05 Ice Cream:** one, at 176.933.
- **No. 03:** only a faint two-frame trace at 107.3 remains after its fix.

The fix in each case is the same as No. 03's: hold every sub-frame on the output frame's side of the cut. Either choose the shot from `sub.frameT`, or copy `src/cinema/songs/grown/sections/cutlock.ts` into the film's folder and register the section's cut times. Then re-check the moment with a 30 fps strip in both aspects.

## Results, ranked by how visible the blend is

`ghost` is the share of the other shot inside the blended frame (from the fit). `vis` is that ghost times how much the
picture changes at the cut (grey levels at 96 px wide). Above ~8 a viewer can catch it at speed; under ~4 it only shows
on a still. Films with no row have no visible blended cut in that aspect.

| rank | film | aspect | time (s) | blend (what ghosts over what) | ghost | vis |
|---|---|---|---|---|---|---|
| 1 | 16 I Don't Want to Be Alarmist | 16:9 and 9:16 | 172.667 | the cream intertitle "But with AI, there's no second ship." goes grey for one frame as it cuts to the dark theatre (a grey flash) | 38-40% | 68-70 |
| 2 | 18 Shut It Down | 16:9 and 9:16 | 35.267 | the EVERYONE / EVERYWHERE card stunt dims for one frame under the stadium wide | 40-45% | 21-24 |
| 3 | 06 Correct Nest | 16:9 and 9:16 | 200.000 | the two birds in the grass and the Earth in one frame (the Earth over the birds) | 46-48% | 13-17 |
| 4 | 06 Correct Nest | 16:9 and 9:16 | 198.200 | the grass and the birds under the constellation house | 38% | 13-15 |
| 5 | 06 Correct Nest | 16:9 and 9:16 | 175.433 | the server corridor (ceiling lights, aisle) over the close-up of the racks and the branching mind | 26-33% | 10-12 |
| 6 | 06 Correct Nest | 9:16 (16:9 faint) | 186.067 | the glowing heart and the town's lights over the two birds | 17-20% | 7-9 |
| 7 | 02 And Yet | 16:9 | 150.667 | the blue spotlight cone over the dome piece of the next shot ("you laughed") | 32% | 8.8 |
| 8 | 06 Correct Nest | 16:9 and 9:16 | 193.267 | the compass town dims toward the starry sky (faint) | 20-22% | 8-10 |
| 9 | 05 Ice Cream | 16:9 and 9:16 | 176.933 | the music box dims to about two thirds for one frame, then cuts to black, on "Ice cream" (a one-frame fade is too short to be designed: the cut to black blends) | 34-35% | 14-16 |
| 10 | 03 Grown, Not Crafted | 16:9 and 9:16 | 107.27-107.30 | the terminal -> canyon cut over two frames (faint) | 11-17% | 2-3 |

## Per film
- **01 Easy Call, 16:9:** clean. Six candidates, none a blend: the designed white flash fading out at 41.93 and 105.93,
  flap flips at 52.27 and 108.20 (the new close's own motion), the lyric's change at 201.6, and a 9% trace at 22.33
  (ice cubes into the cooler, not visible).
- **02 And Yet, 16:9:** one blend (rank 5). The rest: the candle lighting at 0.6 and 10-11% traces at 56.87, 65.47 and
  68.03 (not visible).
- **04 Go Hard, 16:9:** clean (90.5 is a light change on the building edge, 182.8 a clean cut).
- **05 Ice Cream, 16:9:** rank 7 (ambiguous); the corridor lights coming up at 155.03 and the porthole opening at 13.23 are
  designed, not blends.
- **06 Correct Nest, both aspects:** five blended cuts, all in the last half minute (175.43, 186.07, 193.27, 198.20,
  200.00: ranks 3, 4, 5, 6, 8), so that stretch likely picks its shots from the sub-frame time. 187.67 and 47.17 are clean.
- **07 Hopes and Copes, 16:9:** clean.
- **08 Point a Stick, 16:9:** clean (the forge's glow at 95.07 and 102.47, a clean cut at 102.37 and 184.1).
- **09 Could a Superintelligence, 16:9:** clean (11-12% traces at 69.57 and 151.47, not visible).
- **11 Sable-Mini, 16:9:** clean (92.67 is the bank card lighting up).
- **12 The World Doesn't End, 16:9:** clean (no candidates).
- **13 First Try, 16:9:** clean (no candidates).
- **14 Prompt Critical, 16:9:** clean (glows and light changes; a 21% trace at 72.73, not visible).
- **15 Lead Into Gold, 16:9:** clean (a 16% trace at 149.8, not visible).
- **16 I Don't Want to Be Alarmist, 16:9:** one blend (rank 1); 41.63, 86.83 and 174.0 are clean cuts.
- **17 Ladder in the Dark, 16:9:** clean.
- **18 Shut It Down, 16:9:** one blend (rank 2); the card flips at 118.73 and 165.7 are clean.
- **10 Sixteen Hours, 16:9:** clean (251.5 is the red room's light changing).
- **19 Where There's Life, 16:9:** clean (no candidates).
- **12 The World Doesn't End, 9:16:** clean (no candidates).
- **01 Easy Call, 9:16:** clean (flap flips at 16.27 and 44.83-44.87, the whip across the board at 70.47, the blueprint
  cards moving at 93.23, the designed white flashes at 41.93 and 105.93).
- **18 Shut It Down, 9:16:** the same blend at 35.267 (rank 2); 79.97 is an 11% trace.
- **04 Go Hard, 9:16:** clean (the chessboard's light beams flashing at 62.1-62.2 and 166.93, clean cuts at 25.87, 71.1
  and 190.57).
- **14 Prompt Critical, 9:16:** clean (the "Speed." glow at 42.4, clean cuts at 235.6 and 261.67).
- **05 Ice Cream, 9:16:** the same box-to-black frame at 176.933 (rank 9); 13.23 is the porthole opening (designed).
- **07 Hopes and Copes, 9:16:** clean (no candidates).
- **15 Lead Into Gold, 9:16:** clean (18.1 is a clean cut to the book).
- **9:16, the other films (02, 03, 08, 09, 10, 11, 13, 16, 17, 19):** only No. 16's 172.667 (the same grey intertitle frame, 40%).
  The other candidates are designed moves (No. 09's cards flying in at 145.5, No. 08's map card at 186.87, No. 03's
  drop-2 funnel at 147.9), light changes (No. 10 at 251.5) or traces under 12%. No. 02's 150.667 is not flagged in
  9:16: the frames there are in a fast move, so check it by eye when No. 02's cut is fixed.
- **03 Grown, Not Crafted (after 35cd086c), 16:9:** clean, apart from a faint two-frame change at the terminal ->
  canyon cut (107.27-107.30, ghost 11-17%, vis 2-3). The other candidates are flashes, fades and the crane up on "will".

## How to detect (re-run it)
1. Decode the film small and grey (fast, ~35 MB per film):
   `ffmpeg -i out/review/mv/<slug>-new-720p.mp4 -vf "scale=96:54:flags=area,format=gray" -f rawvideo <slug>.raw`
   (9:16: `scale=54:96`).
2. Run the detector below: `node cutblend.mjs <slug>.raw > cands.jsonl` (name the 9:16 file with `720x1280` in it). For
   each frame B between A (before) and C (after) it asks: is A->C a hard cut (a big change, `CUT_MIN`, with the frames
   either side steady, `STEADY`, and the picture's structure changed, `CORR_MAX`)? If so it fits B = a*A + (1-a)*C. A
   clean cut has a = 0 or 1; a blend has a in between and fits well (`FIT_MAX`). Calibrated on No. 03's release: it finds
   15 of the 19 known blends (the four it misses are faint, between near-identical dark shots) with ~25% false positives.
3. Confirm each candidate by eye: the frame before, the candidate, the frame after (frame N is at N/30 s):
   `ffmpeg -ss <(N-1)/30 - 0.004> -i <film>.mp4 -vf "scale=640:360,tile=3x1" -frames:v 1 check.jpg`. A blend shows both
   shots in the middle frame. The common false positives are a designed flash or fade, a light dying, a fast move or flap
   flip inside one shot, and the lyric changing over a still frame.
4. To find blends from the code instead (exact, before a render): render frames at both sides of every cut (the camera
   probe `tools/mvqa/campath.mts` + `camana.py` lists the cuts) and compare them with and without a fix; a section that
   reads `sub.t` to choose its shot is the cause.

```js
// cutblend.mjs <film.raw>: output frames that MIX the two shots of a hard cut (one-frame dissolves), as JSON lines.
import { readFileSync } from 'node:fs';
const CUT_MIN = 5, STEADY = 0.3, STEADY_MAX = 0.8, A_MIN = 0.08, FIT_MAX = 0.4, CORR_MAX = 0.5, VIS_MIN = 2;
const file = process.argv[2], N = 96 * 54, raw = readFileSync(file), n = Math.floor(raw.length / N);
const F = (i) => raw.subarray(i * N, (i + 1) * N);
const mad = (x, y) => { let s = 0; for (let i = 0; i < N; i++) s += Math.abs(x[i] - y[i]); return s / N; };
const d = new Float32Array(n);
for (let i = 1; i < n; i++) d[i] = mad(F(i - 1), F(i));
for (let i = 2; i < n - 2; i++) {
  const A = F(i - 1), B = F(i), C = F(i + 1), dAC = mad(A, C);
  if (dAC < CUT_MIN) continue;
  if (Math.min(d[i - 1], d[i + 2]) > STEADY * dAC || Math.max(d[i - 1], d[i + 2]) > STEADY_MAX * dAC) continue;
  let num = 0, den = 0;
  for (let k = 0; k < N; k++) { const ac = A[k] - C[k]; num += (B[k] - C[k]) * ac; den += ac * ac; }
  const a = num / den;
  if (a < A_MIN || a > 1 - A_MIN) continue;
  let r = 0; for (let k = 0; k < N; k++) r += Math.abs(B[k] - (a * A[k] + (1 - a) * C[k]));
  const fit = r / N / dAC;
  if (fit > FIT_MAX || Math.min(a, 1 - a) * dAC < VIS_MIN) continue;
  let ma = 0, mc = 0; for (let k = 0; k < N; k++) { ma += A[k]; mc += C[k]; } ma /= N; mc /= N;
  let sac = 0, saa = 0, scc = 0;
  for (let k = 0; k < N; k++) { const x = A[k] - ma, y = C[k] - mc; sac += x * y; saa += x * x; scc += y * y; }
  const corr = sac / Math.sqrt(saa * scc + 1e-9);
  if (corr > CORR_MAX) continue; // the same picture before and after: a flash or light change, not a cut
  console.log(JSON.stringify({ t: +(i / 30).toFixed(3), frame: i, ghost: +Math.min(a, 1 - a).toFixed(2), a: +a.toFixed(2), corr: +corr.toFixed(2), vis: +(Math.min(a, 1 - a) * dAC).toFixed(1) }));
}
```
