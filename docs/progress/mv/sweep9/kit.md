# Sweep 9: the shared kit (`mv9-kit`, worktree `out/wt-mv9-kit`, port 5520)

## RESUME HERE
**Committed and pushed (not yet gated; textfit pending):** faults 1-2 `fdd8e4a14`; fault 3 `a7f4f9023` (PLACE_HOLD, STACK_LEAD, steady echoes) and `e6f09e6ec` (a section's cut counts; a line moved mid-line leaves after its last word).
**In the worktree, uncommitted:** fault 4 (`src/cinema/hud.ts`), fault 5 (`render/render.ts`, `tools/mvqa/patchrelease.sh`).
**Running:** `out/kit9/a4/` probe sweep of the final lyric code (PAR=1); render blank tests on No. 02 (`out/kit9/rt1.mp4` must come out lit, `rt2.mp4` must not exist). Don't edit `src/` while the sweep runs.
**Next:** callout times (`lyricswaps.mts --callouts 1 --step 15`) and frames for hud (Nos. 01, 08, 12 at least) -> commit hud; commit render; textfit on Nos. 19, 13, 12, 14, 15, 01, 08, 10 -> gated head; ja frames on one film; compare a4/b0 (`python3 out/kit9/cmp.py out/kit9/a4 out/kit9/b0`); final report.
**Left to films (mid-line, the look's own choice):** No. 01 12.40, 92.20 (9:16), 138.30, 142.47-152.40; No. 13 36.90, 42.57, 46.70, 83.37, 93.13, 150.67, 152.70, 160.37, 166.00; No. 14 79.60 (the label turns to paper mid-line), 87.90.

**Gated head:** none yet.

## Log
- Fault 1-2 (`kit/lyrics.ts`): the panel swap rewritten (no bare panel; no blink); echo-held gaps swap (No. 13's 38.6, 85.0, 152.4); a hand-off from a panel to another look fades the old panel with its words (No. 19's 160.77, 194.6, 196.55); `EXIT_MIN` (No. 19's 202.13). Probe, baseline -> new: No. 13 bare runs up to 6-7 frames -> 1 frame (the single frame between the old words' fade and the new words' arrival); No. 12 7 -> 1; No. 15 6 -> 1; No. 14 4 -> 1; No. 19 6 -> 0.
- Frames (15 fps strips, master vs new): No. 19 57.8-58.33 (16:9 and 9:16), No. 13 47.8-48.33, No. 12 192.3-192.83, No. 15 7.2-7.73: `out/kit9/fr/*-ba.jpg`.
