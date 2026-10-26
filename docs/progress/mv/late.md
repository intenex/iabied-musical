# mv-late: review-c's single faults in Nos. 18, 17, 14, 16 (round 3, end of window 3)

Worktree `out/wt-mv-late` (branch `next-mv-late`, dev server :5295, `bash tools/dev/filmtree.sh mv-late 5295`).
Each fix: a named constant at the top of its file, frames in both aspects, qa-fit, the camera probe where the camera
changed, a clip pair in `out/review/mv/` and a line in `out/review/mv/NN.txt`, a line under the film's RESUME HERE.

## Done (on main)
1. No. 18, 166.23 -> 166.27: the floods' slam lands on a real cut on the band's downbeat (`shut/sections/e-shots.ts`
   `CUT.slam` 0 / `slamLen` 0.75). Clip pair `18-slamcut`.
2. No. 17, 79.27: every climber in the boss section rises into each rung over 0.3 s (`ladder/sections/boss.ts`
   `CLIMB_GLIDE`). Clip pair `17-climb`.
3. No. 17, 164.5, 16:9: W4's line high-right and narrower, clear of the OUR ARITHMETIC plate
   (`ladder/sections/hook3.ts` `PAST_LYRIC_L`). Clip pair `17-plaque`.
4. No. 14, 80-87, 16:9: the typed slip in the manual's top margin (`pc/sections/def.ts` `MANUAL_PLACE_L`). Clip pair
   `14-manualslip`.
5. No. 16, 184.93: F4 -> F5 one camera, a push instead of a punch-in (`alarm/sections/e-cam.ts` `F5_PUSH`;
   `final.ts` F4's lyric at `LYRIC.card`). Clip pair `16-teenypush`.

## Left
- No. 16, 132.3, the aside "(He rounds it down...)": not changed. The read-along line is crisp in the review render
  (after the kit's ~0.2 s per-word entrance blur); what reads soft is the radio's out-of-focus top dial window behind
  the dim unsung gold words (low contrast). Options: a dark ground behind the backing voice in the radio shot
  (`alarm/sections/v3.ts` `lyrics()` case 'radio'), or move the line onto the darker cabinet; the dim unsung words
  themselves are the shared-kit builder's item.
- Not mine (the shared-kit builder, next window): widows on a second row and the dim unsung words in all four films.
