# pixar-fixer: the release blockers outside the four owners' rubric work (run 3, 2026-10-19)

## RESUME HERE (for a session on any machine)

**Role:** fix what would ship broken in the films but sits outside the owners' current rubric work, so they stay on the critic's gaps. Ownership is shared: before editing a function in another builder's file, tell its owner in one line; small surgical commits; rebase right before each commit. Owners: perform.ts/poses.ts/acting.ts/gestures.ts = pixar-acting (the walk and carry code pixar-body's); character.ts/sculpt.ts/hands.ts/follow.ts = pixar-body; face.ts/sculpt-face.ts/face-rig.ts/materials.ts/lipsync.ts = pixar-face; look.ts/set*.ts/qa.ts = pixar-keeper.

**Setup (run 3):** repo clone R = `~/code/iabied-musical` (never the Dropbox copy); my worktree `R/out/wt-fixer`, vite on :5213 (`cd R/out/wt-fixer && nohup ./node_modules/.bin/vite --port 5213 --strictPort --host 127.0.0.1 > ../logs/vite-5213.log 2>&1 &`). Scratch `<S>` = the session scratchpad's `pixar-fixer/` (run 3: `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/f357b1fc-1d35-416d-b848-fa0eda5fe374/scratchpad/pixar-fixer`).

**Next, in order** (main's list as of 2026-10-19 ~09:00 UTC):
1. **The sit flap** (pixar-body's diagnosis, 01 37.95-38.35, the pack's `01-june-sits` free cam `-0.75,1.5,2.6,-0.55,0.9,-0.3,42`; crop `<M>/pixar-body/flap/zh.png`): mid-sit June's far thigh rises while the pelvis is still high and rolled back, so the thigh-weighted cardigan front swings out level as a flat sheet. Fix (a): keep the far knee lower until the pelvis lands (perform.ts sit, acting's code: tell acting). QA the sit in 01/14/16.
2. **Felix's fist floats over the paper** in 01-felix-glass (critic r14, minor, contact).
3. **06** Felix's head-whips 21-24 rad/s at 6.9 and 8.9, his hand 1.3 cm into the radiator at 8.2-8.8 (bisect: acting's bigger head accents e32520f5/c0280222 or keeper's STEADY_TALK 29f62b08).
4. **14 13.17** June's right thigh and shin 2.6 cm into the counter's corner on the walk off the stove (24-30 fps only; body ruled out the walk bob; perform.ts walkPathToy/CHAIR_ROUND is acting's, the layout keeper's).
5. **01 92.10-92.27** the two-frame head drop at the cut to Felix's single (keeper: the pose's speed and no anticipation on a cut, not the camera; acting's lean to the glass).
6. Smaller: the 0.3 cm portrait skin crack at 01 57.60 (June's right hand); 16 46.00 Felix's hand into his head in the brow rub (acting's RUB.hold 279f86e9 may have fixed it: check).
7. Left over from my commits (reported to the owners): 01 19.40-19.42 the read-to-show whip passes the letter through Felix's forearm (off screen; acting's READ_SWAP); 12 0.90-0.93 Felix's upper arm 1.2-1.4 cm into the table's edge as the phone carry starts; 11's phone pickup items (43.73, 44.27-44.30); 15 11.53 Felix's hand/forearm/shin in his chair on the way round it; 16 7.20 June's hanging hand 1.3 cm into the table top walking past; 10 49.2 / 15 13.1 Felix's upper arm 5 cm in his chest (self).

**Landed in run 3 (pushed):**
- `dd62681f` **Felix holds the letter** (critic r12 must-fix, 01-june-enters 0.60-3.52). A page hold: `GRIPS.page`/`PAGE_GRIP` (character.ts), `HANDS.page`/`pageOut`/`pageLay` (hands.ts), `gripKind('letter') = 'page'`, `pageFingersAt`/`PAGE_LAY`, `flatOnPage`, `SLAB_TILT.pageClear`, a face-down landing keeps the hand on the page's back (perform.ts). The fingers lie flat on the page's back turned 0.6 rad up-and-in across its corner (straight up its side still read as a raised hand), the thumb on its front; near the table the thumb slides off and lies above the paper. The put-down's starting hold is cleared of the body with the page as held (`gUse0`), which ended 19's 37.10 wrist pop. Before/after: `<S>/letter-ab.png`, `sb17.png`/`sa17.png`, `put01.png`, `put19.png`. The probes that solved the fingers and thumb: `<S>/probe/page.mts` (`yp`, `xc`, `zc`, `phi`, `lay=1`, `yaw/pitch/b0/b1` to evaluate one), `<S>/probe/path.mts` (a blend between two thumbs against the page).
- `e8a4ea12` **June's neck step** (critic r12 must-fix, 9:16 closes). The cardigan's grown shoulder bar sheathed the neck's base; `NECK_HOLE` (sculpt.ts outerPiece, June) carves a column of neckR + 6 mm out of it before the roll. `<S>/neck1/sheet.png` vs `neck2/sheet.png`; from behind `neck3/back34.png`.
- `89e04d56` **the seat hands**: `SIT_HAND.seat.up` 0.07 → 0.11 (the trailing hand's fingers 2-2.3 cm into every seat). `<S>/seatv.png`.
- `2150d6bf` **the phone landings** (12 1.40, 02 14.47: 2.2-2.3 cm into the table): `PHONE_LAY` (HANDS.flat with pageLay's thumb: flat's thumb hangs ~5 cm under the palm), `PUT_OPEN` by the phone's height.
- `cb20f6fa` **the dark blocks on the trousers** (critic r14 must-fix, 01 37.37): legsPiece's Tagged margin 0.02 → `AO_FAR`, so the AO bake's far taps read an exact field (outside the primitives' boxes it was only the distance to the box: box-shaped blots). `<S>/jeans/cmp6.png`, `legs-ab.png`. Other pieces with a margin under the bake's 7.5 cm reach may have the same blots (told body).

**Methods that paid off:**
- `&toyhide=outer|top|legs|neck|head|hair` to find which mesh draws a defect; then the piece's sculpt.
- A/B any change by saving `git diff > <S>/x.patch`, `git apply -R` it, rendering the same `--at` list, `git apply` again (never stash).
- `<S>/probe/stages.mts book-NN WHO t1,t2 port`: the pose's stages (base, hands, avoid, keep, posed, table, reach, fore) per time; add a temporary `console.warn` behind `location.search.includes('toyputdbg')` and its `[page] warning` lines show in the probe's output. Remove before committing.
- page.evaluate in tsx probes: pass the code as a string (`__name is not defined` otherwise).

## Run 1 (2026-10-18, critic r8's must-fixes): `93cffaed` Felix's jaw band, `facf93f8` June's collar roll outside her neck, `26244a87` the 14 head snap (LOOK_BACK from the master wide). Left from then: 16's lavender sliver under Felix's jaw (the face mesh's own ao/toyShade).
