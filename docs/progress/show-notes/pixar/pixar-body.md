# pixar-body: resume note

Owner: **pixar-body** (rubric rows 5 body mechanics, 6 hands, 7 overlap and follow-through, and appeal below the neck). Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-body. Scratch `<M>/pixar-body/` (`<M>` = the director's scratchpad, see pixar.md). What's built and its constants: look-toy.md › "pixar-body now".

Parked patches go in [patches/](patches/) (committed, so they survive a new machine); none are parked now.

Mine (after the face split, 00c36c00): `character.ts` (all but face.ts), `sculpt.ts` (hair, garments, hands, the body), `rig.ts`, `bake.ts`, `worker.ts`, `hands.ts`, `follow.ts`, the hand lab `src/cinema/labs/look-toy-hands.ts`.

## RESUME HERE (run 2, 2026-10-18 from 17:15 UTC)

**State (19:25 UTC, run 2's first window wrapped):** pushed this run: the r8 cuffs (d088b69f), the 14 bustle (9898375e), the hand shape (6a130761), the bun's squash and tip (2bbe4af3), the hand's heel seam (43454ac0) and a flat palm (efc26d06). Nothing is in flight, and no patches are parked. My worktrees are clean. Next jobs, in order:
0. **The palm (main, 19:00 UTC, on 6a130761's lab palm view; it shows in every 'offer' and 'you'). (b), the thumb's root, is the one left:**
   - (a) **The palm: fixed** (efc26d06). It's nearly flat with soft pads now: `HAND_SHAPE.hollow` 0 (no hollow carved), and `PALM_PADS` sets the heel pad and the knuckle pad lower and shallower, with a fill under the palm's middle to just below them. Lab palm view before|after: `<M>/pixar-body/r9/palm_ab2.png`. Contact QA unchanged (it uses the capsules, not the mesh); the glass and the mug look the same.
   - (b) **The thumb grows out of the middle of the palm.** Its root should sit at the palm's side near the wrist, with the thumb mound bulging there and the thumb leaving the edge at about 45°. `THUMB.root` [0.0122, -0.0048, 0.0078] is 7 mm in from the heel's edge and under the palm, and the metacarpal cone (r 0.0086, blended over `kThumb`) lies across the palm face.
     - Moving the root moves every thumb grip. The wraps re-solve; the pinch's `GRIPS.pinch` offsets don't.
     - So run the contact QA (`kq.sh` on 01/14/16 against HEAD) and look at the 01 letter pinch (28.4) and the glass (93.27).
   - (c) **The heel seam: fixed** (43454ac0). A sphere at the wrist pivot sat on top of the heel cone's own start ball: the same surface from two fields, so a ragged seam showed where they traded places. The sphere is gone and the shape is identical.
1. **Hands, still (row 6):** the shape is in (below). Left:
   - Felix's open hand over the table at 16 24.0 is still fanned evenly with like curls. That's perform.ts `TABLE_FINGERS` (acting's: no cascade, no fan), so I sent acting a cascaded, fanned version to try.
   - The palm-side thumb is still thick at the root (the thenar, `THUMB.r[0]`).
   - Look again in the next pack.
2. **Overlap, still (row 7):** the knot squash is in (below). Left:
   - the overshirt hem swing (`CLOTH.felix`: his open fronts and hem as panels, `clothWeights` on 'outer' and 'top' together);
   - Felix's quiff in the next pack;
   - a check that the bun reads in the shipped cameras. 19's laugh close crops the bun at the top of the frame; my strips use a free side camera.
3. **14 June's hands through her cardigan, new since 747b476a:** 16.30 R 7.2 cm land, 9.80 L 6.8 port, 13.40 L 6.0 both, 24.00 L 2.5 land. They're NOT the drape: the same 5 items appear with DRAPE as committed, starting 3 cm further back, and off (k 0). They're arm paths, sent to acting and keeper (likely 622687c2, the kettle turn). If acting can't move the hands, the fallback on my side is a slimmer cardigan hip at |x| ~0.13 (the leg cones in `outerPiece` june: `addLeg(..., d.thighR + 0.03, ...)`).
4. Skin-through still open (older):
   - 01 95.9-96.3: June's right hand into her own cardigan front as it drops to her lap (it's in the baseline; probably acting's path).
   - 14 13.4: her left hand grazes the cardigan's hip on the walk's swing.
   - From keeper: Felix's tee through his overshirt (0.3-0.8 cm seated), 19 18.9 June's top through her cardigan (port), and 14 11.2-12.4 Felix's arm through his overshirt (port). Recheck these after d088b69f, which cut the cuff dome.

**Run 2 commits:**
- **d088b69f, the cuffs (critic r8):**
  - June's sleeve used to be a round-capped tube 2 cm wider than her wrist, running past it to 1.08, its cap hollowed: a thick ring with a hand floating in it. Now it runs loose to `JUNE_CUFF.gather` (0.5 down the forearm), narrows, and ends in a rib band (`ringBand`: a round-lipped ring, exact SDF). The band closes on the hand's wrist ball (`HAND_WRIST.r` + `gap` 3.5 mm, wall `rib` 7.5 mm, `len` 2.6 cm, `ribs` 30) at the wrist joint (`end` 1.0). Ending there, a wrist break turns the hand clear of it.
  - Felix's sleeve tube kept its round cap 3.4 cm past the roll, as a dome round the forearm cut by the hollow at a glancing angle (ragged, "a hole in a balloon"). The cap is now cut away past the roll's middle (`FELIX_CUFF.cutR`, `roll.at`), and the roll's inner edge stands 0.5 mm outside the opening (`roll.thick` 0.009), so the roll's own round edge is the lip.
  - QA (skin + cloth, both aspects) against keeper's `c/747b476a`: June's hands × cardigan went 01 4 → 2 and 14 5 → 2; 16 has 0 skin and 1 cloth (Felix's tee, known). The "new skin-through" at 765e75a8 was mostly this: the wrist breaks (a823d346) swinging the heel into the old over-long cuff.
- **9898375e, the 14 bustle:**
  - June's cardigan hugged the underside of her seat, so the back hem curved 5 cm in under it: a round bustle from behind, its flat underside a hard grey crescent, and a stepped ledge where the rib met it.
  - `DRAPE` (sculpt.ts, June's outer): below `top` (2 cm above the hip joint) her back is the section at that height carried down, `k` 0.9 of the way, faded in over z `back` [0, -0.08].
  - From 2 cm in front of the middle, the hip stood out into her hanging hand (14 16.3). Faded across the sides by |x| instead, the hem cracked where the fade began.
  - Seated (01 38.6) the back now meets the seat cleanly; before, the tucked hem showed ragged there.
  - QA (skin + cloth, both aspects): 01, 14 and 16 the same as after d088b69f.

- **6a130761, the hand shape** (main's row-6 call: "equal-width sausages with blunt tips, fanned evenly, June's thumb out at 90°"):
  - `hands.ts` `FINGER_SLIM`: every finger's and the thumb's radius × 0.88, the fingers' segments × 1.1 (the pinky 1.08), so they're longer than wide as a real finger is. `HAND_TAPER` [1, 0.88, 0.76, 0.6] gives narrower tips.
  - Softer middle-knuckle bumps (`HAND_SHAPE.pipUp` 0.16, `pipR` 0.7): at 0.26/0.78 they beaded the fingers like sausage links. A shallower palm hollow (`hollow` 0.0004): it read as a dish.
  - `HANDS.open`: the index straightest and apart, the middle and ring together, the pinky curled most and fanned off, the thumb in (0.1; it was -0.25, out to the side). `flat` gets a fan and its thumb in. `rest` and `relaxed` have their thumbs further along the index's side (0.12, 0.18).
  - QA contact kinds (8 fps, `kq.sh`) on 01/14/16 match HEAD (self 3, penetration 1, penetration 2 + self 1); the grips re-solve round the cups.
  - Stills: the hand lab `--lab look-toy-hands --video easy-3d --at 0,1 --w 2400 --h 1800` (crop 1500x700 at 400,300), 16 at 24.0 and 46.42, 01 at 93.27.

- **2bbe4af3, the bun's squash and tip** (critic r8: "the bun flips rigidly with the head and doesn't bob through the laugh"):
  - `follow.ts` `LockSpec.squash`/`squashMax`: the knot squashes and stretches with its lag along the lock (`character.ts` poseLocks scales the knot bone; the loops ride it). The knot is now `gain` 1, `max` 0.32, `squash` 0.7, `squashMax` 0.1.
  - With acting's laugh pulses (ec751b4d), the bun flattens and rises a beat behind each 'ha'. On the walk it bobs behind the steps.
  - QA skin + cloth (01 and 19, both aspects): the same classes as before.
  - Strips, follow on over off: 19 50.92-51.92 `&toycam=-0.95,1.4,1.6,-0.87,1.2,0.0,30` (crop 560:480:680:120); 01 1.25-2.17 `&toycam=-2.05,1.6,-0.3,0.5,0.8,-0.45,50` (crop 360:300:740:60); 14 1.42-2.34 with the pack camera (crop 400:360:860:0). Render each frame with frames.ts at 12 fps times, with and without `&toyfollow=0`.

**Evidence (regenerate on any machine):**
- The cuffs: `npx tsx render/frames.ts --video book-16 --at 32.6,33.1,33.6 --w 1080 --h 1920 --q '&toysamples=4'` (June) and `--video book-01 --at 82.5,83.5 --w 1080 --h 1920` (Felix's cuffs), plus `--video book-16 --at 24.0` (land).
- The bustle: `--video book-14 --at 1.2 --q '&toysamples=4&toycam=-0.6,1.5,-0.4,1.25,0.92,-1.7,46'` (the pack's camera; crop 360x300 at 900,480), and the cast lab's back view `--lab look-toy --video easy-3d --at 3`.
- Seated from behind: `--video book-01 --at 38.6 --w 960 --h 960 --q '&toycam=-1.9,0.5,-0.05,-1.02,0.45,-0.05,30'`.
- The cardigan's back profile offline: `tools/toycast/` has no copy; the probe is ~20 lines (march z from behind down x 0.04 in `_fields.outerPiece('june').parts[0].f`).
- Skin/cloth QA: `npx tsx render/toy-qa.ts --video book-NN --kinds skin-through,cloth-through --crops 2 --out <dir>` per film; compare with `python3 tools/toyqa/qadiff.py <base> <new> <films>`.

## Done (run 1, 2026-10-17/18)

- **3fb74bb3, five-finger hands** (`hands.ts`): 16 bones, knuckles, pads, `FingerPose` per finger, `handCapsules` for the QA and the table. Stills `<M>/pixar-body/round1/`.
- **de5a0cc3, round 2:** tapered fingers (`HAND_TAPER`), knuckles (`HAND_SHAPE`), the thumb's opposition kept to the index side (`THUMB_OPP`). Stills `<M>/pixar-body/round2/`.
- **Round 3 (this commit), the grip** (critic r2-body: "no thumb, no finger hierarchy, a bunch of bananas"):
  - `HAND_WRAP`: Pixar's glass hold. Index and middle on the wall (pads pressed), the ring half-curled just off it, the pinky lifted, a stepped fan; the thumb aimed along the tangent to the wall on the wrist's side and closed until its pad touches, opposite the fingers. New `FingerPose` fields `fan`, `thumbRot`, `thumbJoints`; `mixFingers` blends them.
  - `character.ts`: `CUP_GRIP`, `cupAxis`, `ToyCharacter.cupHold(kind)` and `handScale`: each hand's own cup axis and wall (the cup sits under the knuckle pads, z 0.05); `gripWorld`/`gripLocal` use it.
  - `HANDS.pinch` + `GRIPS.pinch`: tip-to-tip, the other fingers lifted above the page (the letter no longer passes through the fist). `HANDS.wrap/fist/point`: the thumb on the fingers, not through them.
  - QA (contact kinds, 8 fps, against a clean HEAD worktree): finger-through 01 6→0, 14 3→0, 16 4→0; penetration unchanged (01's letter put-down 2.7→2.9 cm, see below). Before/after: `<M>/pixar-body/r3/` (`t4/ab.png` the glass and the mug, `lab4/sheet.png` the lab, `letter_ab.png`).
  - **Needs pixar-acting's 4 edits in perform.ts to show** (agreed, they apply them after this hash): handForGrip's cups → `c.cupHold(kind)`, the 'mug' rest → `c.cupHold('cupM')`, holdPose0 glass/mug (both returns) → `c.cupHold(prop === 'glass' ? 'cupS' : 'cupM')`, drop CUP_FINGERS. Until then the hold uses HANDS.wrap round the moved cup.

- **Round 3b (this commit), the wrist, Felix's forearm and cuffs, the mug** (director: "a bracelet ring at the wrist"; critic r2: "a paw on a stump", the jagged forearm in the cuff, the oversized cuff ring):
  - `HAND_WRIST`: the hand's wrist is a ball at its pivot; Felix's forearm (`FORE`, `profiled`) is one smooth profile ending in the same ball (round cones joined end to end left a dark crack at each join).
  - `FELIX_CUFF`: the cuff hugs the forearm (gap 1.5 mm), a flat-backed hollow (`cappedAt`: the old round-ended one reached the elbow, where the sleeve is the upper arm's too, and swung through the forearm), the sleeve the forearm's alone from 0.06-0.16 down it (`cuffRigid`).
  - The mug held high, the thumb up by the rim (`CUP_GRIP.cupM` x, rise; `FingerPose.wrap.rise`).
  - QA (contact + skin/cloth kinds, landscape, against a clean HEAD worktree): 01/14/16 identical counts. Stills: `<M>/pixar-body/r3/w4k2/both.png` (the forearm bare and in its cuff), `r3/wp5/both.png` (both cuffs, portrait), `r3/t5/b.png` (the mug), `r3/wrist_land.png` (before/after).

## Window 3 (2026-10-18 02:00-04:10 UTC, the last window of the run)

- **6aaa1f2b, the follow-through tuned** (keeper's hook ab4ee640 made it live). The old springs pinned at `max` on the walk's 3-5 m/s² and flipped side to side in a frame (loops 23°, knot 12.6°, hem 7.4° all walk); the sag was figured at the soft spring (loops 17° from a head tilt at rest). Now 2-2.6 Hz (the lag peaks 2-3 frames behind at 12 fps, one overshoot), `gain` for size, the hang at `FOLLOW.hangHz` 4. Peaks: knot 8-11°, loops 15-18°, hem 7-9° on the walk; Felix's quiff 10-14° on the 92.1 lean and 94.1 lift. Tools: `&toyfollowlog`, `tools/toycast/follow.mts`, `followangles.py`, `followsim.py` (offline ODE of any spring over the logged motion). Strips (on over off): `<M>/pixar-body/w3/s13/{sit,lift,lean}/both.png`, `<M>/pixar-body/w5/s12/{walk,sit}/both.png` (the pack's free cameras).
- **13562a80**, pixar-face's neck lines in character.ts (the neck skinned between the neck and head bones when its piece has weights, no shadow map on it).
- **7110883f, Felix's cuffs**: `FELIX_CUFF.end` 0.4 down the forearm (at 0.32 the upper sleeve's inner wall cut the cuff's top lip as the elbow bent: "the forearm out through a torn hole in the sleeve", 01 92.8-93.9); the opening is the bare forearm's own profile grown by `gap` (a round one was cut by the forearm's belly: the stepped band / dark void inside); `ELBOW.blend`. QA vs keeper's f1e486f6: 16 skin-through 3->1, cloth-through 5->3; 14 skin-through 1->0 landscape (portrait still 5.7 cm at 11.2-12.4, keeper). Before|after: `<M>/pixar-body/w3/cuff_ab_land.png`, `p01i.png`, `m16i.png`.
- **a823d346, hands**: `FingerPose.wrist` [flex, deviate] (the whole hand about the wrist's ball; mixFingers blends it; 0 in grips); `HANDS.relaxed`/`rest` cascade index->pinky, the pinky fanned off, rest's wrist toward the pinky; the glass's pinky lower and apart (`HAND_WRAP` fan/lift/tipK): `<M>/pixar-body/w4/gl.png`. A break on `relaxed` pushed June's hands 1.1-1.4 cm into each other over the laptop (16 20.5, 22.0-22.1; QA self), so relaxed has none: acting sets `wrist` per pose (sent them values). The rub stays flat: curled or fanned, its fingertips sink into Felix's brow because perform.ts RUB lays the palm on the face (sent acting the placement change and the preset to switch to).
- **Checked, not mine or gone at HEAD**: the 06 T-shirt neckline renders clean at 4K at HEAD (pixar-face's neck work); Felix's tee "ghost arcs" at 01 94.10 don't reproduce at HEAD (acting's posture change 59e880ca and the neck's shadow fix both landed since); June's "5" at 01 41.05 is the head's shadow on her cardigan's shoulder plus the cardigan's collar crease (changes with `&toyhide=hair`): look again on the next pack before calling it fixed.

## Parked

- `<M>/pixar-body/parked-knot-squash.patch` (applies to HEAD a823d346; follow.ts + character.ts): squash and stretch on June's knot from its lag along the lock (`LockSpec.squash`, `squashMax`; the loops ride it), so the bun bounces a beat behind each step and squashes on the sit's landing; from in front a walk's lag is along the lock or toward the lens, where a turn can't show it. Unverified: render the walk with the pack's camera (01 1.25-1.84, `&toycam=-2.05,1.6,-0.3,0.5,0.8,-0.45,50`, `<M>/pixar-body/strip12.sh`), QA, then commit.

- Resumed 2026-10-18 (extension): the knot squash, softened (squash 0.5, max 0.08, knot gain 0.75), reads as a bun that dips and recovers 2-3 frames behind the step-off (`<M>/pixar-body/w6/bun.png`, on over off, 01 1.25-1.83, the pack's walk camera). It's still parked: at HEAD 765e75a8 the QA showed new skin-through on 01 (4.4 cm) and 14 (2 at 3.8 cm), hair can't cause them, and I had no baseline to prove it. Next: QA HEAD without the patch, then with it, and commit if they match. Acting is leaving the rub as it is (their gap 5).

## NEXT, in order

1. Tee ghost arcs (01 94.10) and June's "5" (01 41.05 shoulder): confirm on the next pack; if back, test `&toyhide=outer` (the tee's AO baked under the overshirt's collar edge, exposed as he bows: the top's `occ`) and the neck's shadow.
2. The ragged T-shirt neckline (06-window-two, the 19 collar): clean at HEAD in 06; check 19 at 60.2. If ragged, a crew-neck rib round the tee's opening (topPiece neck cut) hides the neck's intersection.
3. Felix's tee through his overshirt, 0.6-0.8 cm in seated shots (16 9.0-10.9, 13.0, 55.2; 14 13.1-14.0; 02, 10, 12, 19): the tee's weights vs the overshirt's (UNDER.lift) or a smaller tee.
4. June's top through her cardigan at 19 18.9 (portrait, 6.4 cm).
5. Felix's arm through his overshirt at 14 11.2-12.4 portrait (5.7 cm after 7110883f).
6. The overshirt's follow-through (CLOTH.felix: the open fronts and hem; clothWeights on 'outer' and 'top' together) and the parked knot squash.
7. A true pinch on the letter (thumb and index pads on opposite faces of the paper corner; `GRIPS.pinch` at the meeting).
8. The rub hand's placement with acting (preset ready in their message), and `wrist` on acting's own rests.

## Open (older)

- 14 at 40.10 s portrait, the 6.4 cm skin-through on June's left hand: the landscape skin pass no longer shows it; check the portrait.
- Breathing; the neck (pixar-face's); a wrist cock helper for acting (FingerPose.wrist above covers it).

## How to check

- The hand lab: `npx tsx render/frames.ts --lab look-toy-hands --video easy-3d --at 14,15,18,19,21,22 --out <dir>` (cups from the fingers' side, the thumb's side, above); 0-13 the presets; 17 flat on the table. `<M>/pixar-body/lab.sh <dir> <times>` tiles them.
- Offline numbers: `tsx` probes beside hands.ts in a worktree (never committed): per-bone depth into a cup, thumb/finger overlaps per preset.
- Scenes from my worktree: `--base http://127.0.0.1:5207` (wt), a clean HEAD worktree on 5208 (`<M>/pixar-body/wtbase`) for baselines.
- Contact-kind QA (fast; the scratch script `kq.sh` won't exist on another machine): per film `npx tsx render/toy-qa.ts --base http://127.0.0.1:<port> --video book-NN --kinds penetration,finger-through,held-inside,held-float,self,drop-jump,pick --crops 0 --jump 0 --skin 0 --out <dir>/book-NN`, once on a clean HEAD worktree and once on yours, then `python3 tools/toyqa/qadiff.py <base> <new> book-01 book-14 book-16`. Skin and cloth: `--kinds skin-through,cloth-through --crops 2` (both aspects, ~5 min a film; `--from/--to` don't narrow the skin pass). Full: `tools/toyqa/finalqa5.sh` with `WT=<worktree> PORT=<port> NOCHECKOUT=1`.
