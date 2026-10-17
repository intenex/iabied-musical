# pixar-keeper: the QA, the camera and the light through the Pixar pass (resume note)

Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-keeper. Rubric row 10 (polish) and keeping the show releasable while pixar-face, pixar-body and pixar-acting change the cast. Mine: `src/cinema/look/toy/qa.ts`, `render/toy-qa.ts`, `src/cinema/look/toy/look.ts`, `look-approved.ts`, `set*.ts`, `tools/toyqa/*`, `tools/toycam/*`, `tools/toycast/*`.

## RESUME HERE (window 2, relaunched fresh 2026-10-17 21:05 UTC)

**Window 2 so far (21:05-):** the vite server on :5188 and `q/runner.sh` had survived the pause (check `lsof -iTCP:5188` and `ps aux | grep runner.sh` before restarting either). Done:
- **Skin parity** (the critics' "June paler than Felix" in 01 june-sits): June standing at her chair took the full warm key (her face above the pendant's cone, so the model read no lamp on it: `[toy-skin]` with `&toycamdebug` shows lampLev 0, eI 5.25) and read 0.38 to Felix's 0.33. 6f5c8175: `CHAIR_STAND_GAIN` 0.8 (both chairs); 01 over the sit 0.93x → 0.98x, 13's Felix standing 1.08x → 1.03x, 16 0.95x → 1.00x. `&toyexpgain=<spot>:<gain>[:<direct>]` overrides any EXPOSE_GAIN spot for sweeps (`<M>/pixar-keeper/skinpar/gain*`).
- **lip-cross** settled (f6b1066e): on pixar-face's morph rig the crosses are REAL: a 2.4-3.8 mm sliver of the lower lip through the upper on closed mouths, a doubled lip line in a close (sent to pixar-face with frames, `<M>/pixar-keeper/lip/01-facewip-hi/`). The check now measures mm (`FACE_QA.lipDepth` 1.5 mm, the seam's one-row interleave excluded), a 192x128 view, once per time (`b: 'front view'`; it was doubled per aspect). `tools/toyqa/lipview.mts` shows the view beside an in-focus close-up of the mouth.
- **The 01 listening wide** (56.79-67.97) was director.ts's every-5th-cut wide on June's key line; main put `@shot close JUNE` there (de46ba5a). Its look-approved pin no longer matches (re-pin at the freeze). The pack's 01-felix-listens stays cam=wide on purpose.
- Baselines 02 and 05 done (`base/`); 10, 12, 19, 09~speed-limits queued; then `28-time-release.sh` (12 s of 01 at release settings, 3 workers, both aspects → `<M>/pixar-keeper/timing/result.txt`).
- Waiting on: pixar-face's rig hash (QA 01/14/16 at once, the face pass calibrated), pixar-acting's round 1 (its wt adds rest variants lap/hunch with REST_LEAN kept in step for approxHeadPure: check framing on 01/14/16 and finaldiff), pixar-body's grip fixes.

1. **Restart my QA server** if it's gone: `cd out/wt-props && ./node_modules/.bin/vite --port 5188 --strictPort --host 127.0.0.1` (background). **Port 5188 is mine**; 5178 shared dev, 5191 pixar-face, 5207 pixar-body, 5195/5197/5199 the director's packs (pack.sh no longer kills a foreign server, d374f192).
2. **Restart the queue runner**: `<M>/pixar-keeper/q/runner.sh` (background). The queue was held: move `q/hold/*` back to `q/pending/` (baseline films 02, 05, 10, 12, 19, 09~speed-limits; all on PORT=5188, eae1c251).
3. **Read job 19's result** (it was left running at the pause: the full QA of 95d04d72 = pixar-body's five-finger hands 3fb74bb3 plus the face split 00c36c00 and channel API 0d547e65, with my QA at 945f3657, on 01/14/16): `python3 tools/toyqa/qadiff.py <M>/pixar-keeper/base,<M>/pixar-keeper/basenew <M>/pixar-keeper/c/95d04d72 book-01 book-14 book-16`. Send the NEW/WORSE items: hand ones (finger-through, penetration/self with hands, held-float) to **pixar-body** (they asked for exactly this diff against a baseline), face ones to **pixar-face**; copy main. If job 19 died mid-run, re-queue it (`q/done/19-c95d04d72-full.sh`, it sources `q/mine.sh`).
4. **Test then commit look.ts's STROBE for the five-finger hand**: the patch is `<M>/pixar-keeper/look-strobe-hands5.patch` (handPts 9 → 16, each digit's tip from handCapsules, PALM for the palm's far end, HAND dropped from look.ts). Untested, so not committed: apply, run a still and `--kinds strobe,snap` on 01 with `MINE_LOOK=1 source q/mine.sh <HEAD>`, then commit. Until then look.ts reads the deprecated three-finger `HAND` (rig.ts keeps it for us) and the first 9 bones (palm, index 1-3, middle 1-3, ring 1-2): the pinky and the thumb aren't in the strobe estimate.
5. Then: watch `git log` for builder commits and QA each (the scenes it touches plus 01/14/16) through the queue; skin parity (`tools/toyqa/skinpar.mts` + `python3.11 -I tools/toyqa/skinpar.py`) on the close shots below at the baseline and after each face commit; the face pass (teeth-through, lid-through, lip-cross) calibrated as soon as pixar-face's 'face' mesh lands (they'll send a hash and a closed-mouth M/B/P frame).

## How I run things

- Scratch `<M>/pixar-keeper/` (`<M>` in the briefs). QA worktree `out/wt-props` (node_modules and assets/models are symlinks to the repo's), vite on :5188.
- **One headless job at a time** through a queue: `<M>/pixar-keeper/q/runner.sh` runs `q/pending/*.sh` in name order (logs in `q/done/`, `q/runner.log`). Enqueue by writing a script there; lower names run first. `q/mine.sh <commit>` (source it) puts the worktree at a commit with my working qa.ts and toy-qa.ts copied in (`MINE_LOOK=1`: look.ts too).
- The full QA of a commit: `PORT=5188 TOYQA_OUT=<M>/pixar-keeper tools/toyqa/finalqa5.sh <commit> <out> <films…>` (checks the worktree out at it; `EXTRA="--jump 0 --skin 0" NOPORT=1` for the 8 fps scan only; `NOCHECKOUT=1` for the tree as it stands; `CROPS=n`).
- New against the baseline: `python3 tools/toyqa/qadiff.py <base>[,<base2>] <new> <films…>` (NEW / WORSE items with crops; per-kind counts base → new; the first base speaks for its kinds, later ones add kinds it lacks).
- Pixel tools need PIL and numpy: `python3.11` (the default python3 has neither); finaldiff.sh and regsweep.sh use `${PY:-python3.11}`.

## Baseline (HEAD eae1c251): `<M>/pixar-keeper/base/` (every kind, both aspects) and `basenew/` (the new kinds, 8 fps scan, QA 82a3bebd)

Done: 01, 14, 16 (full); the new kinds on all nine. Queued (held): 02, 05, 10, 12, 19, 09~speed-limits full. Per-kind issue counts, landscape run | portrait scan, without the informational kinds (cut-jump, overspeed, cam-overspeed); they match the accepted lists at 83b9c6ff:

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
