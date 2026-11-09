# Sweep 9: the shared kit (`mv9-kit`, worktree `out/wt-mv9-kit`, port 5520)

## RESUME HERE
**Committed:** faults 1-2 (`fdd8e4a14`, pushed, not yet gated: textfit pending).
**In the worktree, uncommitted:** fault 3 in `kit/lyrics.ts` (PLACE_HOLD via `LyricLook.at`, given by `song.ts` and `src/i18n/overlay.ts`; STACK_LEAD; steady echo place), fault 4 (`hud.ts`), fault 5 (`render/render.ts` with a health check and the `RENDER_FAKE_BLANK` test hook, `tools/mvqa/patchrelease.sh` runs `blankscan.py`).
**Running:** `out/kit9/a3/` probe sweep of the full fault 1-3 code (don't edit `src/` while it runs: vite reloads kill the probes). Baseline `out/kit9/b0/` (ladder and shut timed out there).
**Next, in order:** compare a3 with b0 per film; commit fault 3; textfit on Nos. 19, 13, 12, 14, 15, 01, 08, 10 (both aspects) -> gated head; render test (`RENDER_FAKE_BLANK=77.567:1` and `:99` on No. 02, `--from 77.4 --to 77.8`); hud frames (No. 01 bridge 140-160, No. 08, No. 12 callouts) -> commit; ja frames on one film; final report.
**Mid-line jumps the kit leaves to the films** (a cut while a line is sung): No. 01 12.40, 92.20 (9:16), 138.30, 142.47-152.40 (bridge pages).

**Gated head:** none yet.

## Log
- Fault 1-2 (`kit/lyrics.ts`): the panel swap rewritten (no bare panel; no blink); echo-held gaps swap (No. 13's 38.6, 85.0, 152.4); a hand-off from a panel to another look fades the old panel with its words (No. 19's 160.77, 194.6, 196.55); `EXIT_MIN` (No. 19's 202.13). Probe, baseline -> new: No. 13 bare runs up to 6-7 frames -> 1 frame (the single frame between the old words' fade and the new words' arrival); No. 12 7 -> 1; No. 15 6 -> 1; No. 14 4 -> 1; No. 19 6 -> 0.
- Frames (15 fps strips, master vs new): No. 19 57.8-58.33 (16:9 and 9:16), No. 13 47.8-48.33, No. 12 192.3-192.83, No. 15 7.2-7.73: `out/kit9/fr/*-ba.jpg`.
