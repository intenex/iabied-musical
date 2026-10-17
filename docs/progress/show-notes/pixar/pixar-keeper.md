# pixar-keeper: the QA, the camera and the light through the Pixar pass (resume note)

Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-keeper. Rubric row 10 (polish) and keeping the show releasable while pixar-face, pixar-body and pixar-acting change the cast. Mine: `src/cinema/look/toy/qa.ts`, `render/toy-qa.ts`, `src/cinema/look/toy/look.ts`, `look-approved.ts`, `set*.ts`, `tools/toyqa/*`, `tools/toycam/*`, `tools/toycast/*`.

## RESUME HERE (window-2 wrap-up, 2026-10-17 22:55 UTC; resume at 02:00 UTC)

**Left running at the wrap-up (on purpose; renders cost no usage):** vite on :5188 (out/wt-props) and `q/runner.sh`. Queue in order: `031-skin-01-15.sh` (running), `04-chead.sh` (full QA of origin/main as it is when it starts, 01/14/16; the hash in `<M>/pixar-keeper/c/head-04.txt`), `05-chead.sh` (the same on 02/12/19/10; `c/head-05.txt`), `28-time-release.sh` (the release-render timing). Check `tail q/runner.log` first.

**Read first at 02:00, in this order:**
1. **The head QA** (04, 05): `python3 tools/toyqa/qadiff.py <M>/pixar-keeper/base,<M>/pixar-keeper/basenew <M>/pixar-keeper/c/<HEAD> book-01 book-14 book-16` (and 02/12/19/10). For acting's share, diff against `c/0b8fd2fe` (acting 1+2a) or `c/9c0baeaa` (the face rig, before acting). Send NEW/WORSE items to their owners: hands and grips to pixar-body, the face to pixar-face, poses and gestures to pixar-acting. One line to main.
2. **Not yet sent to pixar-acting** (0b8fd2fe vs 9c0baeaa; re-check at HEAD first, since e12f7648's sit and later commits may have fixed some):
   - 01 36.50: June's forearm 9.3 cm in her pelvis (was 7.0), during the sit.
   - 01 95.90-96.30: June's right hand skin-through her outer, 3.2 cm.
   - 14 11.50-12.30: Felix's arm through his overshirt (port), 7.7 cm. Big: pose or sleeve, so pixar-body too.
   - 16 55.20: Felix's left hand through his legs, 4.5 cm.
   - New thumb finger-through in gesture hands: 01 51.25-52.00 (Felix L), 01 97.75-98.38 (June L), 14 33.88-34.75 (Felix L).
   - Felix top through outer (cloth-through 0.5-0.8 cm): 14 13.1-14.0; 16 9.0-10.9, 13.0, 55.2.
   - Strobes in 16: June's wristR at 8.27 (4.1 px), Felix's fingersL at 13.17 (3.0 px).
   - The good news: twin-hands 13→1 and twin-pose 4→0 on 01; 14 penetration 7→0; 16 penetration 17→3.
3. **16 facepalm** (the r5 critic's must-fix: "the eye draws over the palm", 45.42-46.25). It's the hand INSIDE the head; pixar-face confirms. The QA only reports face-hidden (own hand) there: `self` doesn't test a hand against its own head. Add hand-vs-own-head (the face's front surface) to `self`, or to the face pass, and re-run 16.
4. **Skin parity at 01 15** (`skinpar/01-15`, `skinpar/dbg15/skin.txt`): REACT's new close on June standing at the table read 0.479 against Felix's seated 0.32-0.35 (`skinpar/1510608f`). Probably the table spot's warm key on a standing face, like the chair fix (EXPOSE_GAIN table `gain` 0.55, `direct` 0.78). Sweep it with `&toyexpgain=table:<g>` as for CHAIR_STAND_GAIN. 19's Felix 1.22x is the documented dawn sun (SKIN_DAWN), fine.
5. **The neck's mauve** (r4 critic): pixar-face is adding a warm subsurface term on indirect light in materials.ts. Re-run skin parity after it lands (lit cheeks should not move). Measured before: 16 neck hue 348°, sat 0.20, against the cheek's 16°, 0.47 (`neck16.png`, `neck01.png`).
6. **Release timing:** `timing/result.txt` (12 s of 01, 3 workers, each aspect). One film ≈ (its duration / 12) × the sum of both lines, plus HLS packaging (~1 min). Tell main; it decides the freeze.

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
