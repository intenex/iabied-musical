# mv-small: 9:16 text too small on a phone (round 3, window 4)

Builder mv-small. Worktree `out/wt-mv-small` (dev server :5281), branch `next-mv-small`. Scratch (gitignored): the session
scratchpad `…/scratchpad/mvsmall/<NN>/` (before/after frames, qa-fit logs, camera probes). Rule of thumb: capitals at
least ~14 px tall at 720x1280 (2 % of the short side); 16:9 kept unless it is also too small. Sources: review-c.

## RESUME HERE
- **No. 09** (171-190, 9:16 closing lines): DONE on the branch. `quiz/sections/outro.ts` `PHONE_SIGNOFF_SCALE` 1.32
  (x-height ~12 -> ~17 px). qa-fit 171-191 (9:16) 0 overflows. Clips `out/review/mv/09-small-{before,after}.mp4`, line in
  09.txt. Land with the next push.
- **No. 14** (typewriter strip, 9:16): DONE on the branch. `pc/look.ts` `PHONE_PRINTOUT` { scale 1.1, width 0.88 } via
  `phonePrintout()` in intro.ts, def.ts, build.ts (caps ~16 -> ~17.5 px; the two-row cards keep their breaks: 1.3 made a
  lone "FOURTH.", 0.92 pushed the paper to the frame's sides). qa-fit 9-37, 79-92, 146-179 (9:16) 0 overflows. Clips
  `14-small-{before,after}` (the build), line in 14.txt.
- **No. 04** (HUD type, both aspects): DONE on the branch. `gohard/sections/hud-type.ts` `HUD_TYPE` (body 28 / fine 24
  design px, lead 1.3, wrap at " · " then balanced) and `HUD_BACKING` (a soft dark card behind a block over bright sets),
  used by stage-hud.ts, v1-hud.ts (slate, chip, conditions plate), v1.ts `HUD_TOP`, v2.ts (9:16 stacks the receipts under
  the slate; `receiptsEnd`), v3.ts `READOUT_BIG`/`READOUT_Y_P`, bridge.ts, chorus.ts `CODA_SRC_PX`. qa-fit 0-211 both
  aspects 0 overflows. Clip `04-small-before` cut; `04-small-after` (720x1280, 84-121) to render after the rebase:
  `npx tsx render/render.ts --video gohard-3d --w 720 --h 1280 --from 84 --to 121 --workers 2 --crf 20 --base http://127.0.0.1:5281 --audio public/audio/go-hard.m4a --out ~/code/iabied-musical/out/review/mv/04-small-after.mp4`.
  Left: the 3D callouts' sub-lines (shared `callout()` at v3 `HK` 1.5, chorus `k`) are still ~8 px at 720p.
- **No. 12** (plate labels 136-141, 9:16): DONE on the branch. The upright plate (v3-plate.ts `PORT`) puts Fig. 6 in one
  narrow column (machine s 0.7 at y -0.15, its label at -2.35, the C/H/O/N legend under it at -3.45; Fig. 7 dropped by
  `PORT_FIG7_DROP` 0.95), so the solver's `machine` key frames it at h 8.17 (was 16.9, the whole plate): Fig. 6's caption and
  legend ~9 -> ~18 px. v3.ts `COMPARE_CUT_LEAD_P`: 9:16 cuts to Fig. 7 on the beat (the eased pull back ran ~79 px a
  frame) and the wings print after the cut. Probe 129-146 (9:16): no whips. qa-fit 115-157 (9:16): 0 overflows. Clip pair
  `12-small-{before,after}` (135-142). Left: Fig. 7's four small captions (A BIRD'S WING …) stay ~7 px in the whole-row
  framing (the row is as wide as the plate: a 2x2 grid or two framings would be the fix); its punchline reads (~12 px).
