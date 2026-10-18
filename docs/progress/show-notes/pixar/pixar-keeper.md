# pixar-keeper: the QA, the camera and the light through the Pixar pass (resume note)

Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-keeper. Rubric row 10 (polish) and keeping the show releasable while pixar-face, pixar-body and pixar-acting change the cast. Mine: `src/cinema/look/toy/qa.ts`, `render/toy-qa.ts`, `src/cinema/look/toy/look.ts`, `look-approved.ts`, `set*.ts`, `tools/toyqa/*`, `tools/toycam/*`, `tools/toycast/*`.

## RESUME HERE (window 3, 2026-10-18 from 02:00 UTC; the run ends 07:00)

**Done in window 3 (pushed):**
- ab4ee640: pixar-body's follow-through hook in look.ts (`followFor`, `&toyfollow=0` for A/B). 01 on/off at full size: the knot, loops and quiff lag a little; near rest 22-36 px differ (max 29/255). Pairs: `<M>/pixar-keeper/follow/pair_*.jpg`.
- 5b1e0a23: 19's portrait close whipped 6.5 cm in one frame at 7.77 s (the page-hand aim swapped hands as they passed in height, and the head-kept-whole limit stopped it dead: `snap camera` 3.1 px/sub-frame). Now `PAGE_HAND_SIGMA` 0.3 s (the hand weight averaged on STEADY's grid) and `PORTRAIT_HEAD_KNEE` 0.35 (a tanh knee into the limit): peak 1.2 cm a frame, eased. Before/after `<M>/pixar-keeper/pg/ab19.jpg`.
- Head QA sent (f1e486f6 01/14/16, fd311f6b 02/10/12/19 vs eae1c251): 9 items to pixar-acting, 6 to pixar-body, the tongue (12 13.8, 1.2 mm) to pixar-face, timing to main (about 22 s of render per film second for both aspects, 3 workers: 01 ≈ 41 min, all 37 ≈ 9.4 h + HLS).

- 9885c3e5: the gauntlet's four whole-body moments (01-june-enters, 01-june-sits, 14-june-kettle, 01-felix-listens) on free cameras near the shipped angles; pack.sh takes `x,y,z,tx,ty,tz,fov` in the cam column. r6's "June behind Felix's head" (01 1.68-1.93, 14 0.1-2.5) and the listens tangents were the set's `&toycam=wide`, never the films. Stills `<M>/pixar-keeper/mom/full/`.
- afddeb2e: **14's establish re-pinned** ~20° toward the window (the director's call): June's kettle hands read from her left, Felix in the right foreground. **Old** land [-0.9,1.5,1.3]→[1.1,1.05,-1.6] fov 40, port [-0.6,1.45,1.4]→[1.15,1.1,-1.5] fov 64; **new** land [-1.741,1.5,0.39]→[1.15,1.05,-1.4] fov 40, port [-1.493,1.45,0.587]→[1.18,1.02,-0.84] fov 70. finaldiff 14: only the establish moved (86-91 cm). Stills `<M>/pixar-keeper/est14/final/`.
- Findings: the hand-into-face check (qa.ts, below) finds the 16 rub hand 1.0-2.7 cm OUTSIDE the skull: r6's "grey slab on the temple" is the hand's hard VSM cast shadow, not a penetration. 01 92.02-92.27 "push-in" = a cut at 92.20 (OTS → single) mid-lean, the single's camera riding STEADY with the head (4.4 cm/frame).

- 19190e24: QA, the hand-into-own-face `self` check (FACE's jaw, chin, cheeks; `QA_TOL.face`) and `&qatol=k:v`. 01/14/16 at 8 fps: no false positives.
- d4f17561: look.ts `STEADY_BIG` {σ 0.22 s, r0 5 cm, r1 9 cm} (a big move of a single/close/OTS subject: the camera follows a slower symmetric average; 01 92.2 4.4 → 1.9 cm/frame). finaldiff (A = HEAD in out/wt-props on :5188, B = the tree): 01 moves only single 92.24, ots 36.18, ots 92.14, single 92.81; 16 only June's sit close 6.06-8.99; 19 only the OTS 59.72/60.47; 12 none (`<M>/pixar-keeper/fdbig3/log.txt`). (At r0 3 cm, and with A behind the builders' new commits, 16 showed 46/80 moved: always put A at the tree's HEAD.) Also set.ts `PENDANT_SHADOW` {base 6, close 20} via `faceShot()` (soft pendant shadows on close/single/OTS: the hair line down Felix's face, the rub slab; lit cheeks identical), and the table spot's `direct` 0.78 → 0.5.
- a4cc882c: set-kitchen.ts `SHELF_TRAIL` 4 of 9 leaves (the counter shelf's trailing plant came down onto a seated Felix's crown in the front cameras; 19 60.5-61.4).
- 921fde91: QA kind **head-whip** (`JUMP_TOL.headTurn` 9 rad/s; the face point round the head's centre, never across a cut). The 19 59.2 swivel is gone at HEAD (that window peaks at 4.2 rad/s); positive control with `&jumptol=headTurn:1`.
- 17368a08: `SKIN_DAWN.k` 0.8 → 1.2: pixar-face's 76097ac1 skin shading took June's dawn closes 0.44 → 0.39 (Felix in the sun 1.22× → 1.36×); at 1.2 ≈ 0.43, 1.2×. Skin parity at d4f17561 (`skinpar/d4f17561`): lamp-lit cheeks moved ≤4%; 01 Felix 0.87× June, 14 1.04×.

**Queue:** `11-cd4f17561` = the full QA of d4f17561 (neck, acting's sit and upper face, body's cuffs) on 01/16/14 → `qadiff base,basenew c/d4f17561` and against `c/f1e486f6`. Next: the same at the newest HEAD (59e880ca and later) before the wrap.

**Done in window 2 (pushed):**
- 6f5c8175: skin parity at the chairs (`CHAIR_STAND_GAIN` 0.8).
- f6b1066e, 2e76513b: lip-cross calibrated (in mm), `lipview.mts`; 'mouth' as an inner piece.
- 540eb5a0: pins match on aspect + kind + subject + t0, with the index only a tiebreak (`approvedFor`). After REACT, 296 pins still hold that would have dropped.
- aa840743: a resumed part after a reaction cut (≤ 3 s cut-away) plays its first part's plan and master (`RESUME_CUT`, the A/B/A convention).
- 6c5d4213 and the ahpcheck fix: `tools/toycast/ahpcheck.mts` (approxHeadPure vs the posed head centre). At 0b8fd2fe it's in step: means 1-4 cm; runs past 6 cm only where June stands or walks and on Felix's glass grab, 01 92.5.
- Main's scripted closes (de46ba5a, 2b31f74f): the framing scan is clean in both aspects.
- The QA of the face rig 9c0baeaa on 01/14/16: no face items (sent).
- Window-2 baselines for 02, 05, 10, 12, 19 and 09~speed-limits (below).

**On a restart:**
1. My QA server: `lsof -iTCP:5188 -sTCP:LISTEN`; if it's gone, `cd out/wt-props && ./node_modules/.bin/vite --port 5188 --strictPort --host 127.0.0.1` (background). **Port 5188 is mine**; 5178 shared dev, 5191 pixar-face, 5207 pixar-body, 5211 pixar-acting, 5195/5197/5199 the director's packs.
2. The queue runner: `ps aux | grep runner.sh`; if it's gone, `<M>/pixar-keeper/q/runner.sh` (background). `q/qacommit.sh <prio> <commit> <films…>` enqueues a commit's full QA into `c/<commit>`; `<M>/pixar-keeper/waitev.sh [s]` blocks until a new commit on origin/main or a queue job's end.
3. QA each builder commit (the scenes it touches plus 01/14/16): `python3 tools/toyqa/qadiff.py <M>/pixar-keeper/base,<M>/pixar-keeper/basenew <M>/pixar-keeper/c/<commit> <films…>`; hands and grips to pixar-body, the face to pixar-face, poses and gestures to pixar-acting, one line to main.
4. The freeze: the camera finaldiff and re-pin (A = the live release 83b9c6ff: `out/wt-rel` free for it, vite on :5189; B = :5188 at the freeze), the full QA on all 36 films (about 5 min a film here, both aspects: ~3 h on one job; two at once once the builders stop).

## How I run things

- Scratch `<M>/pixar-keeper/` (`<M>` in the briefs). QA worktree `out/wt-props` (node_modules and assets/models are symlinks to the repo's), vite on :5188.
- **One headless job at a time** through a queue: `<M>/pixar-keeper/q/runner.sh` runs `q/pending/*.sh` in name order (logs in `q/done/`, `q/runner.log`). Enqueue by writing a script there; lower names run first. `q/mine.sh <commit>` (source it) puts the worktree at a commit with my working qa.ts and toy-qa.ts copied in (`MINE_LOOK=1`: look.ts too).
- The full QA of a commit: `PORT=5188 TOYQA_OUT=<M>/pixar-keeper tools/toyqa/finalqa5.sh <commit> <out> <films…>` (checks the worktree out at it; `EXTRA="--jump 0 --skin 0" NOPORT=1` for the 8 fps scan only; `NOCHECKOUT=1` for the tree as it stands; `CROPS=n`).
- New against the baseline: `python3 tools/toyqa/qadiff.py <base>[,<base2>] <new> <films…>` (NEW / WORSE items with crops; per-kind counts base → new; the first base speaks for its kinds, later ones add kinds it lacks).
- Pixel tools need PIL and numpy: `python3.11` (the default python3 has neither); finaldiff.sh and regsweep.sh use `${PY:-python3.11}`.

## Baseline (HEAD eae1c251): `<M>/pixar-keeper/base/` (every kind, both aspects) and `basenew/` (the new kinds, 8 fps scan, QA 82a3bebd)

Done: all nine full (01, 14, 16 in window 1; 02, 05, 10, 12, 19, 09~speed-limits on 2026-10-17 21:04-21:44, all at eae1c251), and the new kinds on all nine. The window-2 six (landscape run | portrait scan, informational kinds left out):
- book-02: penetration 2 (1.0 cm), cloth-through 1 (0.3 cm) | occluder 4, penetration 2
- book-05: skin-through 4 (2.8 cm) | occluder 7
- book-10: strobe 2 (3.5 px), other-in-single 1, foreground 1, occluder 1, skin-through 6 (5.3 cm) | foreground 2, occluder 1
- book-12: skin-through 1 (4.5 cm), penetration 1 (1.0 cm) | occluder 9, penetration 1
- book-19: penetration 2 (1.3 cm) | occluder 11, penetration 2
- book-09~speed-limits: none | occluder 2

The rest (window 1): Per-kind issue counts, landscape run | portrait scan, without the informational kinds (cut-jump, overspeed, cam-overspeed); they match the accepted lists at 83b9c6ff:

- book-01: other-in-single 2, foreground 1, self 3, jump 1 (off screen), skin-through 3, penetration 1 | occluder 6, self 3, penetration 1 (June's forearm in her pelvis 36.5 s, the box foreground, June in Felix's single, the cuffs 92-94 s, the off-screen toe step)
- book-14: foreground 2 (the stove shot), skin-through 3 (cuffs 13.2-13.4, 16.6 s) | foreground 1, occluder 6
- book-16: penetration 2 (the laptop graze 10.25, 25.5 s) | occluder 5, penetration 2
- New kinds at baseline (basenew, 8 fps scan): framing 0 everywhere but 10 (Felix's eye-line 55-56% in a landscape single, 29.6-31.3 s); twin-hands / twin-pose: 01 15/5 runs (53 s of 116 twinned), 02 8/4, 05 11/0, 10 8/2, 12 7/4, 14 4/1, 16 3/2, 19 10/6, 09~speed-limits 2/0 (the seated rest pose mirrored to the millimetre; sent to pixar-acting); finger-through 9 in 01 on the old three-finger hand (the thumb tucked in a fist: invisible in the blended mesh, so the old hand's count means nothing; the new hand's are real).

## Commits checked

- 00c36c00 (pixar-face, the face split, a pure move): 8 fps scan on 01/14/16, no new items.
- 0d547e65 (pixar-face, channel API) and 3fb74bb3 (pixar-body, five-finger hands): in job 19 (95d04d72), not yet read.

## The QA for the new cast (the Pixar pass): 82a3bebd, d6fec404, 945f3657

- Hands: `handSolids` from pixar-body's `handCapsules(bones, mirror)` (hands.ts: palm rods, every digit's 3 segments to the tip), each tagged by digit.
- **finger-through**: two digits of one hand through each other (TWIN.finger 6 mm; each segment's knuckle share TWIN.fingerRoot 35% left out).
- **framing** (FRAMING): a face with its eyes in the frame cut by an edge (12% of its points turned to the lens outside; the subject of a single/close/OTS, anyone in a two-shot or wide); the subject's eye-line out of its band in a single, close or OTS (portrait 18-50%, landscape 15-55% from the top); a single's crown cut.
- **twin-hands / twin-pose** (TWIN; reports for pixar-acting): an actor's hands mirroring each other (wrists 5 cm, elbows 6 cm, turn 0.45 rad), two actors in the same or mirrored pose (mean segment angle 0.2 rad), runs of 1 s or more (`--twinmin`).
- **The face pass** (FACE_QA, in the skin pass, faces 8% of the frame high or more): **teeth-through** (teethU/teethD/tongue with the 'face' mesh's front face 15 mm or less behind them: through the lips if its 'lip' code is ±1, else the chin or a cheek; the pocket ±2 behind them is the open mouth, fine), **lid-through** (an eyeball with a lid's front face 4 mm or less behind it), **lip-cross** (the 'face' mesh alone from straight in front of the mouth, orthographic: a column where the lower lip shows above the upper). Waiting on pixar-face's mesh names: 'face' (skin, lips, mouth pocket, morph targets, a 'lip' vertex attribute 1/-1 lips, ±2 pocket), 'teethU' (head), 'teethD' and 'tongue' (on a jaw group), 'browL'/'browR'; lids unchanged. 'face' counts as skin for skin-through. lid-through: no false positives on 01 at 36-44 and 88-96 s.
- **Skin parity**: `__toyQA.cheeks(t)` and `tools/toyqa/skinpar.mts` (stills plus each actor's cheeks on the frame) → `skinpar.py` (each lit cheek's median luminance and hue; per film, each actor's ratio to June). Close shots to use: 01 9.2-22.5 close Felix, 39.6-48.8 close June, 81.5-87.8 single Felix, 105.2-108.5 close June; 14 24.3-33.3 close June, 33.3-36.4 single Felix; 16 6.1-12.9 close June, 12.9-18.1 single Felix; 19 1.7-8.1 close Felix, 50.8-57.3 close June (Ada at 59+).
- To come: hair locks and hems through the body, chair or table, when pixar-body sends the mesh names (`hairLock*`, hem panels, skinned).

## Open

- The light on the new faces (look.ts): Pixar close-ups (e.g. Turning Red's trailer at 1:42, `<M>/pixar-keeper/ref/tr-102.jpg`) have a warm key with a clear terminator across the face, a rim on the hair and bright catchlights; ours (01 22.75 s June's single, `<M>/pixar-keeper/test/f2275/`) is flatter. Not started: wait for pixar-face's new cheeks, then propose a before/after to the director.
- At the freeze (~2026-10-18 00:00 UTC): the full QA on all 36 films, both aspects, one line per film; re-pin moved framings with tools/toycam (finaldiff, judged at full size).
