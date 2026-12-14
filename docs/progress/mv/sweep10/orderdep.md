# Sweep 10: the draw-order sweep (mv11-order, Opus, 2026-12-13): STOPPED EARLY on the budget

## THE RELEASE VERDICT (read this first)
The release renderer draws each queued range in a fresh browser with only the two frames before it as warm-up
(`render/render.ts --warm 2`, plus `--warm-from` visits one frame a second from the lane's start: `tools/mvqa/patchfilm.py:180`).
**As far as tested, the queue in `out/queue/ranges/` is safe as it stands.** Every finding below depends either on the
frame drawn just before (a camera read before `cin.shot`: the two warm-up frames reproduce it exactly, as in the master) or on a
LATER section having been drawn first (No. 12), which no forward lane does. One unexplained case: No. 09 at 26.73 (ch1, 16:9) a
7 px strip at the left edge differs by up to 34 levels after a far frame; its straight-run test (D) was not run. No. 09's range
`25.50-191.50` (09-57bf8d6c.txt) starts 1.2 s before it: to be sure, widen that range's start back to ch1's cut (`21.1`; the
ranges `15.50-21.50`, `22.70-24.30` sit beside it, so `15.50-191.50` costs about 3 s more). Films 15-19 are not swept.

## The tool: `tools/mvqa/orderdep.mts`
Usage in its header. Per time T on one page after a warm-up frame W at T: A = T-2/30, T-1/30, T (in order); B = far F, T;
C = T again; D (`--run <cut>`) = every frame from the cut to T; flags ORDER (A~B over the line: >200 px over 2/255 or max >4),
UNSTABLE (B~C over), RUN (A~D over), FIRST (W~C over: first visit after a jump), jitter (B~C non-zero, under the line).
`--seqs 'a,b;c,d'` replays exact histories on fresh pages (reproduced the reviewer's 106.5: 15,517 px, max 78 at 1080x1920).
Through `render/browser.ts launch()`; at most 60 frames and 4 min a launch. Times: `out/review/mv10/order/times.py` -> `times.json`
(12 a film in 16:9: section middles + four cut+0.1 s from EDIT.md; 6 in 9:16). Results: `out/review/mv10/order/sweep.tsv`,
frames and crops `out/review/mv10/order/sweep/<video>-<WxH>-<T>/`.

## Swept (16:9 at 12 times, 9:16 at 6): 01-14. Not swept: 15 (killed mid-run), 16, 17, 18, 19; no ja / zh-Hans; D only for No. 09.
Clean at the sampled times (sampling cannot prove a film clean): 01, 02, 06, 07, 08, 10, 11, 13; 14 but for one FIRST.

| film | aspect | T | worst (px over 2 / max) | class | cause |
|---|---|---|---|---|---|
| 09 | 9:16 1080x1920 | 106.5 after 86.6 (cold page) | 15,517 / 78 | first visit | `sections/bonus.ts`: her card text `BONUS` was not preloaded (`qz-puppets-parts.ts:841` builds it async): blank white card on the first bonus frame a page drew. **FIXED** (preload at setup). |
| 09 | both | 106.5 after 86.6 (warm) | 1,790 / 7 (1080x1920); A~D 4,608 / 4 | long memory, sub-visible | the left FOH beam / board glow; not found (not RIG, not QBeam, not the card). Hash proofs only. |
| 09 | 16:9 | 26.73 | 866 / 34 (x 0-6) | ORDER + FIRST | not found; D not run (see verdict) |
| 03 | 16:9 | 127.05, 211.75 | 4,127 / 13; 1,045 / 36 | previous frame | `sections/drop.ts:380`, `drop-tower.ts:460`, `chorus.ts:650-911`: the shoggoth's `gaze: cin.camera.position` before `cin.shot` |
| 04 | both | 136.5 (v3 E), 13.2, 207.76 | 105,070 / 109 (9:16) | previous frame | `sections/v3-pawn.ts:113` the map card `lookAt(camera)` inside `pose()`, called before `cin.shot` (v3.ts shots D, E); `intro.ts:498` / `outro.ts:467` lightning `cam: cin.camera.position` before the shot |
| 05 | both | 5.67 | 2,705 / 67; FIRST 20,896 / 89 | previous frame | `sections/intro.ts:368` `W.ghost.update(cin.camera)` before `camera()`; `intro-ghost.ts:147` reads `camera.matrixWorld` (stale until render) |
| 12 | 16:9 | 171.54 after 212.54 | 4,323 / 51 | later section first | `sections/br.ts:196-198,360`: shot F sets the ONE shared `cin.camera.far` to 1400; intro, v1, v2, ch1, v3, ch2 never set it (bd and outro do). After 150, 20 or 250: equal. |
| 14 | 16:9 | 214.15 | FIRST 859 / 46 | first visit after a jump | not traced |
| 09, 06, 12 | | 114.4, 122.2, 239.1, 186.2 | FIRST under 12 px | | noise-level |

## Fixes
- **No. 09** `4db998fe1`: `bonus.ts` setup `await preloadCards([BONUS.card])`; EDIT.md gotcha. Proof: 106.2/106.233/106.267/106.5/110,
  both aspects, A = B = C (and D but for the ≤4-level beam); the reviewer's history 15,517/78 -> 1,790/7; in order against main at
  106.133, 106.167, 106.2, 106.233 (both) and 108, 112 (9:16): **SAME** (0 px over 2). `changed: 09 none` (nothing to re-render).
  Gates: tsc 0; i18n ja/zh 71/71; missing 0.
- **Nos. 04 and 12: written, NOT proven, reverted** (patch kept: `out/review/mv10/order/fix-04-12-unproven.patch`): 04 adds
  `PawnRig.faceMap(camera)` called after `cin.shot` in shots D and E, and passes `camAt(...).pos` to the lightning; 12 adds
  `pinFar(cin)` (`heroes/wd-view.ts`, `VIEW_FAR = 400`) at the top of six sections' update. tsc 0, i18n and missing 0 on it.
  Expected: 12 SAME in order; 04 a one-frame LAG of the map card's and the bolts' facing (DIFFERENT at E's first frame, 136.4).
- Not fixed: 03, 05 (causes above; same two-line pattern as 04).

## Shared-file report (not edited)
`src/cinema/cinema.ts:572-581` `shot()`: `lens.fov` and `lens.aperture` keep the previous frame's value when a call omits them, and
nothing resets `camera.far`/`near` per frame (`begin()`): any section omitting them inherits the frame drawn before (possibly
another section's). Smallest fix: `begin()` resets far/near to the constructor's 0.05/400 and `shot()` defaults aperture to 0.
Touches every film; needs a whole-film md5 check before landing.

`Gated head: 4db998fe1`
changed: 09 none; all others none.

## RESUME HERE
In `out/wt-r19gates` (branch mv11-order): `git merge origin/main`; dev server
`npx vite --port 5619 --strictPort --host 127.0.0.1` (Node 22 PATH); then the rest of the sweep (it skips films already in
`sweep.tsv`): `bash ~/code/iabied-musical/out/review/mv10/order/sweep.sh` (bulk class, one lane; 15-19 remain). Then
`git apply ~/code/iabied-musical/out/review/mv10/order/fix-04-12-unproven.patch`, prove with
`npx tsx tools/mvqa/orderdep.mts --video gohard-3d --at 135.5,136.5,137.5,13.2 --run 133.6` (both aspects) and
`... --video world-3d --seqs '171.5,171.54;212.54,171.5,171.54'`, compare in order with main (stash, `--keep`), commit per film.
Then 03 and 05 the same way, and D for No. 09 26.73: `--video quiz-3d --at 26.73 --run 21.1`.
