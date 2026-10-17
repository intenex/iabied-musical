# pixar-keeper: the QA, the camera and the light through the Pixar pass (resume note)

Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-keeper. Rubric row 10 (polish) and keeping the show releasable while pixar-face, pixar-body and pixar-acting change the cast. Mine: `src/cinema/look/toy/qa.ts`, `render/toy-qa.ts`, `src/cinema/look/toy/look.ts`, `look-approved.ts`, `set*.ts`, `tools/toyqa/*`, `tools/toycam/*`, `tools/toycast/*`.

## How I run things (2026-10-17)

- Scratch `<M>/pixar-keeper/` (`<M>` in the briefs). My QA worktree is `out/wt-props` with its own vite on **:5196** (`out/wt-props/node_modules/.bin/vite --port 5196 --strictPort --host 127.0.0.1`; :5191 is pixar-face's). The shared dev server :5178 is never touched.
- **One headless job at a time** through a queue: `<M>/pixar-keeper/q/runner.sh` runs `q/pending/*.sh` in name order (logs in `q/done/`, `q/runner.log`). Enqueue a job by writing a script there; lower numbers run first.
- The full QA of a commit: `PORT=5196 TOYQA_OUT=<M>/pixar-keeper tools/toyqa/finalqa5.sh <commit> <out> <films…>` (checks the worktree out at the commit; `EXTRA="--jump 0 --skin 0" NOPORT=1` for the 8 fps scan only; `NOCHECKOUT=1` for the tree as it stands).
- New against the baseline: `python3 tools/toyqa/qadiff.py <base> <new> <films…>` (NEW / WORSE items with their crops, and the per-kind counts base → new).

## Baseline (HEAD eae1c251, every kind, both aspects): `<M>/pixar-keeper/base/`

Films: 01, 02, 05, 10, 12, 14, 16, 19, 09~speed-limits. Per-kind counts (landscape run | portrait scan), leaving out the informational kinds (cut-jump, overspeed, cam-overspeed):

- book-01: other-in-single 2, foreground 1, self 3, jump 1 (off screen), skin-through 3, penetration 1 | occluder 6, self 3, penetration 1 (the accepted list of 83b9c6ff: June's forearm in her pelvis at 36.5 s, the box foreground, June in Felix's single, the cuffs at 92-94 s, the off-screen toe step)

## The QA for the new cast (the Pixar pass)

- `handSolids` reads the digits by bone name (HAND_BONES), tagged per digit; switches to pixar-body's `handCapsules(bones, mirror)` (hands.ts) when it lands.
- **finger-through**: two digits of one hand through each other (TWIN.finger 6 mm; each segment's knuckle share TWIN.fingerRoot left out).
- **framing** (FRAMING): a face with its eyes in the frame cut by an edge (12% of its points turned to the lens outside); the subject's eye-line out of its band in a single, close or OTS (portrait 18-50%, landscape 15-55% from the top); a single's crown cut.
- **twin-hands / twin-pose** (TWIN; reports for pixar-acting): an actor's hands mirroring each other (wrists 5 cm, elbows 6 cm, turn 0.45 rad), two actors in the same or mirrored pose (mean segment angle 0.2 rad), runs of 1 s or more (`--twinmin`).
- To come, on the builders' mesh names: teeth and mouth interior through the lips or chin, lips through each other, lids through the eyeball (pixar-face); hair locks and hems through the body, chair or table (pixar-body).

## Log

- 18:05 UTC: baseline running (01 done); new kinds tested on 01 and 14 at :5178 (the seated rest pose is mirrored to the millimetre: twin-hands on both actors through most of 01 and 14; twin-pose June/Felix mirrored at the table, 3° apart, 57-68 s in 01).
