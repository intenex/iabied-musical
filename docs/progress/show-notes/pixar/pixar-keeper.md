# pixar-keeper: the QA, the camera and the light through the Pixar pass (resume note)

Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-keeper. Rubric row 10 (polish) and keeping the show releasable while pixar-face, pixar-body and pixar-acting change the cast. Mine: `src/cinema/look/toy/qa.ts`, `render/toy-qa.ts`, `src/cinema/look/toy/look.ts`, `look-approved.ts`, `set*.ts`, `tools/toyqa/*`, `tools/toycam/*`, `tools/toycast/*`.

## RESUME HERE (run 2, from 2026-10-18 17:15 UTC)

**The QA baseline at HEAD 747b476a** (the code of 8144f0fd; every kind, both aspects; landscape run | portrait scan, informational kinds out: cut-jump, overspeed, cam-overspeed). Every builder measures "no new issues" against this:
- book-01: cloth-through 2, foreground 1, jump 1 (off screen), other-in-single 1, self 3, skin-through 4, strobe 1, twin-hands 1 | occluder 8, self 3, twin-hands 1
- book-14: foreground 2, penetration 1, skin-through 5, twin-hands 1 | foreground 1, occluder 8, penetration 1, twin-hands 1, twin-pose 1. **head-whip 0 and jump 0** (8 and 4 at d4f17561: acting's 445bf0ba and the fixer's 26244a87 cleared every 14 head snap)
- book-16: cloth-through 1, face-hidden 1 (the rub), framing 1 (STEADY_BIG's catch-up, kept), penetration 2, self 1, skin-through 1, strobe 1 | face-hidden 1, framing 1, occluder 7, penetration 2, self 1, twin-hands 1
- book-19: cloth-through 5, jump 6, penetration 5, self 1, skin-through 3, strobe 2, twin-hands 1, twin-pose 2 | occluder 7, penetration 5, self 1, twin-pose 2

New at 747b476a against b10daa5b (my last run's final QA): June's hands through her cardigan (01 36.3, 39.7 portrait; 95.8-96.3 worse, 1.7 → 4.4 cm; 14 1.5, 9.2-9.4, 12.9, 14.4-14.6, 16.3): pixar-body's d088b69f (the sleeve's rib cuff) fixes most (their QA: 01 4 → 2, 14 5 → 2); June's right fingers strobe 3.0-3.4 px (01 57.07 portrait, 19 57.07 portrait and 62.80), minor, sent to acting. Gone since b10daa5b: 14's Felix arm through his overshirt (5.7 cm), 16 cloth-through 5 → 1, 16 skin-through 3 → 1, 19 skin-through 5 → 3.

**Bisected (run 2), sent to the owners:** the leftovers at 747b476a that pixar-body's d088b69f (June's rib cuff) doesn't fix all come from acting's d7b3eaee (the walk's look-back release), clean at b10daa5b: 01 95.8-96.3 June's right hand 4.4 cm into her cardigan front as it drops to her lap; 14 12.9-13.4 her left hand 3.8 cm into the hem at the stove; 01 57.07 her right fingers strobe 3.0 px (portrait). Method: `toy-qa.ts --kinds <k> --from A --to B --crops 2` at each commit of the range, in out/wt-props (a few minutes a commit for a 1-4 s window).

**Done in run 2 (pushed):**
- 2b5bf83a **the close-up light** (`CLOSE_LIGHT`, look.ts; critic r8's "face lighting"; rubric 1 and 10). In a close, single or OTS with the lamp on, the subject's skin takes `direct` 0.5 of the lamp's direct light, a camera-relative key on the skin (`setKey`, the EXPOSE channel) gives it back from the lamp's side of the lens (`lead` 0.5 rad past the face's own turn toward it, min 0.6, max 1.25, `pitch` 0.35, `k` 0.45 × the face's lamp level), a rim (since 2b5bf83a's follow-up: `rimLight`, a warm 0.5 x 0.5 m area light at luminance 35, 1.1 m behind the head, 0.5 rad off straight behind on the side away from the key; as a spot its clearcoat gloss drew a hard white line along June's hair that clipped, 19 54 portrait, the director) parts the hair from the wall, and catch1 follows the key. set.ts `PENDANT_SHADOW.close` 20 → 45: r8's split face (01 93.27 portrait, Felix bowed over the glass) was the hair's pendant shadow (gone with `&toyhide=hair` and `&toylight=pendant:0`; VSM's light-bleeding cut keeps an edge hard until the blur is wide). Skin parity (skinpar, 01/14/16/19 closes, both aspects; 747b476a → with the light): lit cheeks within ~10%, 01 Felix 0.89 → 0.94× June, 19 1.20 → 1.00×, hue 17.6-20.5 → 20.9-22.8; far/lit cheek 19 54 1.00 → 0.70, 01 106 0.91 → 0.78, 14 28 0.86 → 0.77, 16 0.8 → 0.7, 06 16.9 0.71 → 0.49. Tried: the key from the side the face turns to (01 15 went flat, 0.53 → 0.90: it fought the lamp); `k` 0.9 with `direct` 0.6 (cheeks +50%, pale); rim 40 (a hard white streak on June's hair) and 16-20 (still a streak). A/B: `&toyclose=0`, `&toyclose=direct,k,rim`, `&toyclosedir=lead,pitch`.
- ff8deb5c skinpar.py prints each face's far cheek over its lit cheek (the modelling).

## The release recipe (any machine; the director decides the freeze)

Nothing here needs this machine's scratch. `R` = the repo; Node 22 (`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH` here); pixel tools need a Python with numpy and Pillow (`PY=python3.11` here: the default python3 has neither). One headless job at a time per vite server; run the jobs below one after another.
1. **A QA worktree and its server.** `git -C R worktree add --detach R/out/wt-props <F>` (F = the frozen commit), `ln -s R/node_modules R/out/wt-props/node_modules` (and `R/assets/models` the same way if the models aren't in git there), then `cd R/out/wt-props && ./node_modules/.bin/vite --port 5188 --strictPort --host 127.0.0.1` in the background. Never use the shared dev server (5178) while builders commit.
2. **The full QA, every film, both aspects:** `REPO=R WT=R/out/wt-props PORT=5188 TOYQA_OUT=<out> CROPS=6 R/tools/toyqa/finalqa5.sh <F> <out>/c/<F> book-00 book-01 … book-20 book-09b <sides…>` (it checks the worktree out at F; one line per film, `FILM book-NN: …`). About 5-7 min a film here for both aspects. New against the baseline: `python3 R/tools/toyqa/qadiff.py <base dir> <out>/c/<F> <films…>` (NEW/WORSE items with crops, then per-kind counts); the run-2 baseline is the counts above (747b476a). Accepted classes: `docs/progress/show-notes/toy-props.md`.
3. **The cameras against the release.** A second worktree at the live release (83b9c6ff for every film but the 14 establish re-pin, afddeb2e) with its own vite (e.g. `R/out/wt-rel` on :5189); then `PY=python3.11 R/tools/toycam/finaldiff.sh <out>/fd <http://127.0.0.1:5189> <http://127.0.0.1:5188> 01 02 …` (5 frames a shot, both aspects, small; `<out>/fd/log.txt` lists every shot whose final camera moved past 1.5 mm or 0.05°). Judge every moved shot at full size (`render/frames.ts --video book-NN --at <t> --w 1920 --h 1080` and `--w 1080 --h 1920` from both servers). Intended moves since the release: 14's establish (afddeb2e), STEADY_BIG's big-move shots (01 36.18, 92.14-92.81; 16 6-9; 19 59.7-60.5), 19's close page-hand ease (5b1e0a23), RESUME_CUT (aa840743). A camera that holds while the pixels move is the cast or the set (or the close-up light, 2b5bf83a), not the pin.
4. **Re-pin the films whose moves you keep:** `R/tools/toycam/readback.sh <a worktree> <its port> <F> <film…>` (writes `tools/toycam/readback/book-NN/`), set each film's commit in `tools/toycam/released.json`, `python3 -I R/tools/toycam/genapproved.py` (rewrites look-approved.ts's tables; `--check` to verify), tsc, commit, then finaldiff again: nothing should move but what you meant.
5. **Render and release** (docs/progress/show.md › Release steps; docs/13-handoff.md's playbook): `bash render/show-release.sh worktree <F>` (a clean build in out/wtshow, served by the "show-release" preview on :5182), `bash render/queue.sh A <F> book-01:<rev> …` (each film's next unused revision in out/films-site; WORKERS=3), then `bash render/release.sh "<why>" book-01:<rev> …` (sets scene-films.ts, commits, deploys the films to Cloudflare `iabied-films` and then the site, makes the phone cuts out/scenes/<id>_<rev>_540p.mp4). Wrangler and Vercel must be signed in (`npx wrangler login`, `vercel login`): the user does that.
6. **Timing on Bens-MacBook-Pro-5** (10 cores, shared with three builders): about 22 s of render per film second for both aspects with 3 workers: 01 (108.5 s) ≈ 41 min, an average film ≈ 16 min, all 37 (1539 s) ≈ 9.4 h + ~40 min HLS on one job. The 18-core Mac was about 6x faster.

## Run 1's end state (window 3 wrapped 2026-10-18 ~04:00 UTC)

**Left running on purpose (safe: renders cost no usage):** vite on :5188 (out/wt-props) and `<M>/pixar-keeper/q/runner.sh` with `12-cb10daa5b` (the full QA of b10daa5b, the last HEAD before the wrap, on 01/16/14/19 → `<M>/pixar-keeper/c/b10daa5b/`). Nothing else is queued. Read it first: `python3 tools/toyqa/qadiff.py <M>/pixar-keeper/c/d4f17561 <M>/pixar-keeper/c/b10daa5b book-01 book-14 book-16` (what's new since the last QA I read) and against `base,basenew` for 19. Kill both when done (`pkill -f runner.sh`; the vite on 5188 by its pid from `lsof -iTCP:5188`).

**Open QA items per owner at d4f17561** (the last HEAD I read; 01/14/16 full QA, both aspects; 02/10/12/19 from fd311f6b). The builders stopped with the run, so these are theirs to pick up:
- **pixar-acting:** 14 12.93 June's head snaps 37° in one frame on the turn to the table (head-whip 30.8 rad/s; also 14.80 and 16.0-16.03); 01 36.50-36.62 June's forearm 9.3 cm in her pelvis on the turn before the sit (hand 5.5 cm); 16 6.62 the same forearm 1.5 cm; 19 37.10 Felix's wrist pops 7.9 cm with the letter, the letter drops 2.6 cm at 37.50, his hand 1.8 cm into the table (also 02 14.5, 12 1.38); Felix's seated rest hand 4.5-5.1 cm into his thigh (16 55.2; 02 24.3-26.1, 55.9-58.0; 10 73.0-74.9; 19 9.0-9.7); 10 13.1-15.0 Felix's hand 5 cm into the right wall; strobes 16 31.80 June's wristR 3.4 px, 16 13.17-13.20 Felix's fingersL 5.8 px, 14 31.83 / 12 31.83 June's fingersR 4.0 px, 10 43.23 June's fingersR 4.3 px, 02 5.00 June's wristR 3.3 px; twin-pose 14 17.75-19.12 (port) and 10 43.38-45.25; 19 24.12 June's hands through each other 1.3 cm. (r6's 19 59.2 swivel is gone at HEAD.)
- **pixar-body:** 14 11.2-12.4 Felix's arm through his overshirt 5.7 cm (was 7.3); 19 18.9 June's top through her cardigan 6.4 cm (port); Felix's tee through his overshirt 0.6-1.0 cm on nearly every seated shot (14 13.1-14.0; 16 9.0-10.9, 13.0, 55.2; 02, 10, 12, 19); June's left fingertips 1.0-1.1 cm into the laptop wherever she types (the same idle times in every film: 26.38-32.12, 39.38, 0-3.5, 17.25-17.62; or acting's typing height); June's right hand through her cardigan 1.2-4.2 cm (01 96.2; 02 0.8-1.6, 11.0-13.7; 16 21.9; 19 56.0, 60.6-62.4); Okafor's left hand through his coat 1.9 cm (10 20.0).
- **pixar-face:** 12 13.8 Felix's tongue through the lips and chin 1.1-1.2 mm (fd311f6b); r6's mouth interior under Felix's jaw (19 still) is not something the QA sees (the 'mouth' pocket against the jaw's underside from below: a check to add). No lid-through, lip-cross or teeth items on 01/14/16 at d4f17561.
- **mine (keeper), not done:** a camera-relative rim/kicker for closes (the Pixar close-up light: a warm key with a clear terminator, a rim that separates the head) was never started; 01's skin parity is Felix 0.87× June (Felix's single at 84 reads 0.30); the QA can't see the 'mouth' pocket through the jaw's underside.

**Per-kind counts at d4f17561** (landscape run | portrait scan, informational kinds out; `qadiff base,basenew c/d4f17561`):
- book-01: cloth-through 2, foreground 1, jump 1 (off screen), other-in-single 1, self 3 (36.5), skin-through 1, twin-hands 1 | occluder 9, self 3, twin-hands 1
- book-14: cloth-through 1, foreground 2, head-whip 8, jump 4 (the 12.93-16.0 head snaps), penetration 1, skin-through 1, strobe 1, twin-hands 1 | foreground 1, occluder 8, penetration 1, twin-hands 1, twin-pose 1
- book-16: cloth-through 5, face-hidden 1 (the rub), framing 1 (June's eyes at 65% in the sit close 8.0-8.38, STEADY_BIG's catch-up: kept, the director's call), penetration 2, self 1, skin-through 3, strobe 3, twin-hands 1 | face-hidden 1, framing 1, occluder 6, penetration 2, self 1, twin-hands 1
- 02/10/12/19 at fd311f6b: in the head-QA lists above; finger-through 0 everywhere (the thumb items are gone).

**The release (after the run; the director decides the freeze):**
- Timing on this machine (`<M>/pixar-keeper/timing/result.txt`, measured under the builders' load): 12 s of 01 in 119 s at 1920x1080 and 144 s at 1080x1920, 3 workers: about 22 s of render per film second for both aspects. One film ≈ duration/12 × 263 s + ~1 min HLS (01, 108.5 s: ~41 min; the average 41.6 s film: ~16 min). **All 37 films (1539 s): ~9.4 h + ~40 min HLS ≈ 10 h on one 3-worker job**; less on an idle machine, or with two jobs at once.
- Recipe: render each film and aspect with render/render.ts (`--workers 3`, the film's audio, `--crf 18`) from an isolated worktree at the frozen commit, then the phone cuts and HLS as in docs/13-handoff.md's playbook (Cloudflare `iabied-films`, a versioned folder), then the catalog and deploy.
- **The pins need a finaldiff and a re-pin at the freeze:** `tools/toycam/finaldiff.sh <out> <A> <B> <films…>` with A = the live release (83b9c6ff: `out/wt-rel`, vite on :5189) and B = the frozen tree (:5188, its own worktree at the frozen commit; never the shared tree while builders commit), every moved shot judged at full size; re-pin with `tools/toycam/genapproved.py`. Known intended moves since the release: 14's establish (afddeb2e), STEADY_BIG's big-move shots (01 36.18, 92.14-92.81; 16 6-9; 19 59.7-60.5), the 19 close's page-hand ease (5b1e0a23), RESUME_CUT (aa840743).
- Then the full QA on all films, both aspects (`tools/toyqa/finalqa5.sh`, ~5 min a film per job), one line per film for the director.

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
- 307ff0d0: `&toysteadybig=0` (A/B). 7b35f24f: look-toy.md › "pixar-keeper now" (constants, recipes).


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

See RESUME HERE (the open items per owner, the release and the freeze). The Pixar close-up light (a warm key with a clear terminator, a camera-relative rim, catchlights; reference: Turning Red's trailer at 1:42, `<M>/pixar-keeper/ref/tr-102.jpg`, against ours at 01 22.75 s, `<M>/pixar-keeper/test/f2275/`) was never started: propose a before/after to the director first, since it changes every close.
