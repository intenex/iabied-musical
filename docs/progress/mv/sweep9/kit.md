# Sweep 9: the shared kit (`mv9-kit`, worktree `out/wt-mv9-kit`, port 5520)

## RESUME HERE
**Done (uncommitted until verified, in the worktree):**
- `kit/lyrics.ts`: the panel swap rewritten (fault 1, 2): the panel eases out to hold both lines while the old words are on it, the old words go (SWAP.out), the new come in at once (SWAP.in), the panel eases to the new room with words on it; a line due to be swapped never starts its own leave (`holdsFor`, the blink); echoes ride the panel's room (`echoY`, `roomAt.by`). Plus a QA hook `window.__lyricDrawn`.
- `tools/mvqa/lyricswaps.mts`: no-GL probe of every frame's lyric panels (BARE, DIP, POP, JUMP, OVER, SPILL, SIZE, STACK). Sweeps: `out/kit9/a1/` (new code, all films both aspects; ice cream and ladder died on a reload, rerun), `out/kit9/b0/` (baseline `mv9-base` on port 5521 from `out/wt-mv9-kit0`, running). Runner `out/kit9/sweep.sh <tag>` / `sweep2.sh` (KITDIR=0 PORT=5521 for the baseline).
- `hud.ts` (fault 4): the second line's plate follows its ink (paper plate under dark ink, darker plate under light ink), default ink `HUD.sub` (bone 0.88). Not yet measured on frames.
- `render/render.ts` (fault 5): a blank frame gets 3 fresh browsers; still blank between lit frames = hard failure, nothing written; dark on the next frame too = a real cut to black, kept. `tools/mvqa/blankscan.py` (whole-master check, finds No. 02's 77.567 and 160.100, 29 s a film); `patchrelease.sh` step 3 runs it on every master (ALLOW_BLANK=1 to skip).

**Next:** compare a1 vs b0; fix No. 19's one-frame pops (160.77, 194.63, 202.13); frames at real swaps (19, 13, 12, 14, 15) both aspects, 15 fps strips; commit lyrics + probe, push as the first gated head (the director wants faults 1-2 early). Then fault 3 (pre-roll at cuts, stacks), hud frames, render test.

**Gated head:** none yet.
