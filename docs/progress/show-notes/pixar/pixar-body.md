# pixar-body: resume note

Owner: **pixar-body** (rubric rows 5 body mechanics, 6 hands, 7 overlap and follow-through, and appeal below the neck). Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-body. Scratch `<M>/pixar-body/` (`<M>` = the director's scratchpad, see pixar.md). What's built and its constants: look-toy.md › "pixar-body now".

Mine (after the face split, 00c36c00): `character.ts` (all but face.ts), `sculpt.ts` (hair, garments, hands, the body), `rig.ts`, `bake.ts`, `worker.ts`, `hands.ts`, `follow.ts`, the hand lab `src/cinema/labs/look-toy-hands.ts`.

## Done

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

## NEXT WINDOW, FIRST (the director's list at the 23:00 UTC wrap-up)

1. **The follow-through goes live.** Committed INERT in this wrap-up's commit: follow.ts (LOCKS: June's knot and loops, Felix's quiff, on the head; CLOTH: June's cardigan hemL, hemR, hemB, bones after the body's, hung from the hips; each panel takes a share of the hips' weight, so at rest it is the hips exactly), character.ts (`follow`, `followSample` with the head and hips, `poseLocks`, `poseCloth`), sculpt.ts (the hair skinned to its locks, `clothWeights` on June's outer and top). Verified inert: with no look patch (or `&toyfollow=0`) 01 at 1.8/38.6/93.27 renders within 64-71 dB PSNR of HEAD.
   - It moves only once **pixar-keeper applies `<M>/pixar-body/inflight2/look-follow.patch`** (look.ts, theirs: the rig sampled on a 1/30 s grid per shot and aspect, `c.follow` set for the frame's own pose only, `&toyfollow=0` off). Send it to keeper first thing, with this note's paragraph.
   - Then look at it: 12 fps strips of June's walk and stop (01 0.6-3.6 s, wide; crop round June, about x 500-900 of a 1920 frame at 1.3-2.6 s), the sit (36.1-38.6) and Felix's head lift (01 94.0-94.5), on and off. Tune `LOCKS` and `CLOTH` (hz, zeta, gain, max): subtle and physical. QA 01/14/16 (cloth-through, skin-through, hair through the body).
   - Then Felix's overshirt fronts and hem the same way (CLOTH.felix), and the plant and the box in June's arms (keeper's/acting's props: ask).
2. **A true pinch** (critic r5 "the letter is never pinched"): the thumb and index pads on opposite faces of the page (index above, thumb below in hand Y), the page's corner between them; solve it like the cup's thumb (`thumbRot`/`thumbJoints`, close until contact) and set `GRIPS.pinch` to the meeting. The paper bending at the grip is keeper's prop.
3. **The finger cascade and a wrist break in the rests** (critic r5): `HANDS.relaxed/rest/carry/phone/rub` with the index least curled and the pinky most, the pinky lifting; a 15-30 deg wrist break: add `FingerPose.wrist` (the palm bone turned about the pivot: seamless now that the wrist is a ball; handCapsules follow), 0 in the grips.
4. Fingertips in the glass rim (01-june-sits still: a hand at rest beside the glass; 14-june-kettle: one hooked over it): find whose pose (likely acting's rests beside a prop).
5. The dark scribble on Felix's mustard tee at 01 94.10 (my top piece: AO or the under-layer).
6. A faint jag on the top lip of Felix's right cuff (16 at 46.42).
7. Felix's jaw/throat stripes are pixar-face's (sculpt-face neckField).

## Open (older)

- 14 at 40.10 s portrait, the 6.4 cm skin-through on June's left hand: the landscape skin pass no longer shows it; check the portrait.
- Breathing; the neck (pixar-face's); a wrist cock helper for acting (FingerPose.wrist above covers it).

## How to check

- The hand lab: `npx tsx render/frames.ts --lab look-toy-hands --video easy-3d --at 14,15,18,19,21,22 --out <dir>` (cups from the fingers' side, the thumb's side, above); 0-13 the presets; 17 flat on the table. `<M>/pixar-body/lab.sh <dir> <times>` tiles them.
- Offline numbers: `tsx` probes beside hands.ts in a worktree (never committed): per-bone depth into a cup, thumb/finger overlaps per preset.
- Scenes from my worktree: `--base http://127.0.0.1:5207` (wt), a clean HEAD worktree on 5208 (`<M>/pixar-body/wtbase`) for baselines.
- Contact-kind QA (fast): `<M>/pixar-body/kq.sh <port> <outdir> book-01 book-14 book-16`, then `python3 tools/toyqa/qadiff.py <base> <new> <films>`. Full: `tools/toyqa/finalqa5.sh` with `WT=<worktree> PORT=<port> NOCHECKOUT=1`.
