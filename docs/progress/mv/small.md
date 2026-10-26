# mv-small: 9:16 text too small on a phone (round 3, window 4)

Builder mv-small. Worktree `out/wt-mv-small` (dev server :5281), branch `next-mv-small`. Scratch (gitignored): the session
scratchpad `…/scratchpad/mvsmall/<NN>/` (before/after frames, qa-fit logs, camera probes). Rule of thumb: capitals at
least ~14 px tall at 720x1280 (2 % of the short side); 16:9 kept unless it is also too small. Sources: review-c.

## RESUME HERE
- **No. 09** (171-190, 9:16 closing lines): LANDED (7a3e91c1). `quiz/sections/outro.ts` `PHONE_SIGNOFF_SCALE` 1.32
  (x-height ~12 -> ~17 px). qa-fit 171-191 (9:16) 0 overflows. Clips `out/review/mv/09-small-{before,after}.mp4`, line in
  09.txt.
- **No. 14** (typewriter strip, 9:16): LANDED (3a918f23, docs 41be7ae7). `pc/look.ts` `PHONE_PRINTOUT` { scale 1.1, width 0.88 } via
  `phonePrintout()` in intro.ts, def.ts, build.ts (caps ~16 -> ~17.5 px; the two-row cards keep their breaks: 1.3 made a
  lone "FOURTH.", 0.92 pushed the paper to the frame's sides). qa-fit 9-37, 79-92, 146-179 (9:16) 0 overflows. Clips
  `14-small-{before,after}` (the build), line in 14.txt.
- **No. 04** (HUD type, both aspects): LANDED (ba377fd5). `gohard/sections/hud-type.ts` `HUD_TYPE` (body 28 / fine 24
  design px, lead 1.3, wrap at " · " then balanced) and `HUD_BACKING` (a soft dark card behind a block over bright sets),
  used by stage-hud.ts, v1-hud.ts (slate, chip, conditions plate), v1.ts `HUD_TOP`, v2.ts (9:16 stacks the receipts under
  the slate; `receiptsEnd`), v3.ts `READOUT_BIG`/`READOUT_Y_P`, bridge.ts, chorus.ts `CODA_SRC_PX`. qa-fit 0-211 both
  aspects 0 overflows. Clips `04-small-{before,after}` (720x1280, 84-121). Then the 3D callouts (05baa7f0): `CALLOUT_MIN_K`
  2.2 (v3 `HK`, chorus, bridge) and `noteCallout()` (a dark card under the sub-line, bright bone); qa-fit 0-211 both
  aspects 0 overflows; frames 19.5-187 both aspects checked.
- **No. 12** (plate labels 136-141, 9:16): LANDED (c8cfb8e2), then the Fig. 7 grid (4ad08288). The upright plate
  (v3-plate.ts `PORT`) puts Fig. 6 in one narrow column (machine s 0.7 at y -0.15, its label at -2.35, the C/H/O/N legend
  under it at -3.45), so the solver's `machine` key frames it at h 8.17 (was 16.9, the whole plate): Fig. 6's caption and
  legend ~9 -> ~18 px. v3.ts `COMPARE_CUT_LEAD_P`: 9:16 cuts to Fig. 7 on the beat (the eased pull back ran ~79 px a
  frame) and the wings print after the cut. Fig. 7 is a 2 x 2 grid (`PORT_FIG7`): captions 1.6 -> 3.0 units wide, ~7 ->
  ~11 px. Probe 129-146 (9:16): no whips. qa-fit 115-157 (9:16): 0 overflows. Clips `12-small-{before,after}` (135-142).
- **Left (ranked):** 1. No. 12 in 16:9: the plate's figure captions at 137-141 are still ~8 px at 720p (the landscape
  framings hold the whole plate because every neighbour label must stay whole; a closer 16:9 framing needs a layout
  change like 9:16's, LAND in v3-plate.ts). 2. No. 04: the clip pair `04-small-notes` (v3's callouts) is rendering;
  the stage tags' italic sub-notes (stage-hud.ts `tag()`, 22 x k Fraunces) are ~10 px. 3. No. 14: 1.1x is what fits
  without changing the cards' line breaks; a bigger strip in 9:16 wants the kit's balanced breaks (mv-kit3) first.
