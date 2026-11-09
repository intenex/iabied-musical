# Sweep 9: the shared kit (`mv9-kit`, worktree `out/wt-mv9-kit`, port 5520)

## RESUME HERE
**Done:** faults 1-2 committed (see the log below); frames checked in Nos. 19 (both aspects), 13, 12, 15. Faults 4-5 edits are in the worktree, uncommitted (`hud.ts`, `render/render.ts`, `tools/mvqa/patchrelease.sh`).
**Doing:** textfit on the swap films (`out/kit9/textfit/`), then gated head. Then fault 3: a per-line pre-roll hold, `LyricLook.at` (song.ts and src/i18n/overlay.ts give the look at another time; the kit draws a line only while its look puts it where it's sung).
**Probe runs:** `out/kit9/a1` (first swap rewrite), `out/kit9/b0` (baseline mv9-base, port 5521, `out/wt-mv9-kit0`), runner `out/kit9/sweep.sh <tag>`.

**Gated head:** none yet.

## Log
- Fault 1-2 (`kit/lyrics.ts`): the panel swap rewritten (no bare panel; no blink); echo-held gaps swap (No. 13's 38.6, 85.0, 152.4); a hand-off from a panel to another look fades the old panel with its words (No. 19's 160.77, 194.6, 196.55); `EXIT_MIN` (No. 19's 202.13). Probe, baseline -> new: No. 13 bare runs up to 6-7 frames -> 1 frame (the single frame between the old words' fade and the new words' arrival); No. 12 7 -> 1; No. 15 6 -> 1; No. 14 4 -> 1; No. 19 6 -> 0.
- Frames (15 fps strips, master vs new): No. 19 57.8-58.33 (16:9 and 9:16), No. 13 47.8-48.33, No. 12 192.3-192.83, No. 15 7.2-7.73: `out/kit9/fr/*-ba.jpg`.
