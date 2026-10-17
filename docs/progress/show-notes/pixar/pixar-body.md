# pixar-body: resume note

Owner: **pixar-body** (rubric rows 5 body mechanics, 6 hands, 7 overlap and follow-through, and appeal below the neck). Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-body. Scratch `<M>/pixar-body/` (`<M>` = the director's scratchpad, see pixar.md).

Mine (after the face split, 00c36c00): `character.ts` (all but face.ts), `sculpt.ts` (hair, garments, hands, the body), `rig.ts`, `bake.ts`, `worker.ts`, `hands.ts`, `follow.ts` (in flight), the hand lab `src/cinema/labs/look-toy-hands.ts`.

## Done

- **3fb74bb3, five-finger hands** (`hands.ts`).
  - The hand: four fingers and a thumb, three segments each, 16 bones (`HAND_BONES`: palm, index1-3, middle1-3, ring1-3, pinky1-3, thumb1-3). thumb1 is the metacarpal, so the thenar pad moves with the thumb.
  - The sculpt: knuckle heads, soft middle-knuckle bumps, finger pads, a shallow palm hollow, pads at the heel and under the knuckles.
  - The bake: occlusion per digit chain (`HAND_AO`). It takes about 3 s in a worker and gives 40k vertices.
  - `FingerPose`: `curl` takes a 4th entry for the pinky (with 3 entries the pinky gets the ring's + `HAND_CASCADE.pinky`). Also `cascade`, `joints` (a per-joint override) and `wrap` (a cylinder in hand space: every finger joint lands on its wall and the thumb sits on it; `HAND_WRAP`, memoised).
  - `HANDS` presets are redone with a cascade. `mixFingers` blends wrapped poses by their solved joints.
  - `GRIPS.pinch` moved to where the new index and thumb pads meet: [0.016, -0.0335, 0.0575]. The cup grips moved 0.8 cm toward the knuckles. `CUP_WRAP` is exported, and pixar-acting puts it on CUP_FINGERS.
  - `handCapsules(bones, mirror)` (pure, hand space) gives the QA's solids and `handPoints`. rig.ts re-exports `HAND_BONES`; rig.ts `HAND` is the old three-finger numbers, deprecated, kept only until qa.ts and look.ts stop reading it (pixar-keeper is switching qa.ts to handCapsules).
  - Before and after: `<M>/pixar-body/round1/` (01 at 93.3 s, Felix's glass and his hand flat on the table; the lab sheets). The director's pack for it is `<M>/packs/r1-body`.

- **de5a0cc3, round 2 on the hands** (critic r1-body: "frozen clamps", hands 2):
  - The fingers taper to 0.66 of their root at the tip (`HAND_TAPER`).
  - The knuckle heads and middle knuckles read (`HAND_SHAPE`).
  - Round cups the grip is fingertip: the pinky lifts off the wall (`HAND_WRAP.pinky`) and the fingers fan (`HAND_WRAP.fan`).
  - The thumb's opposition stays on the index side (`THUMB_OPP`). This is for keeper's finger-through: the thumb went through the ring and pinky in the holds.
  - Lab sheets: `<M>/pixar-body/round2/`.
  - NOT re-checked: `GRIPS.pinch` was solved with the old opposition, so re-solve where the pads meet. QA isn't re-run.

## Open from keeper's QA of 3fb74bb3 (qadiff in <M>/pixar-keeper/c/95d04d72)
1. Finger-through, the thumb on the ring and pinky: addressed by de5a0cc3 (THUMB_OPP); re-run to confirm.
2. June's left hand 1.0-1.1 cm into the laptop (16 from 10.9 s, 14 from 26.8 s): the new hand rests flatter or lower. Check its palm rods (`PALM.rod`) against the real underside, and the typing pose's fingers.
3. 01 at 92.62 s: Felix's left fingers 4.1 cm into the held glass (the allowance is 3 cm). Check with the wrap (acting's CUP_FINGERS now carry it) and the moved cup grip.
4. 01 at 28.38 s: Felix's right hand 2.7 cm into the table (the letter's put-down: the pinch grip moved).
5. 14 at 40.10 s, portrait: skin-through of June's left hand, 6.4 cm. Look at it.
6. Minor: a 3.2 px strobe in 16 at 9.43 s; a 6 px cloth speck in 14 at 11.40 s.
7. From the critic: the torn cuff hem where Felix's left forearm enters (01-felix-glass land, about x 1280, y 790), and possibly knuckles through the forearm in 01-june-sits land (x 1110-1220, y 810-850).
8. Wrist controls for acting: a broken-wrist relaxed rest, and the wrist cocked about 20° on the glass. Both are the hand frame's (ArmPose.hand, acting's). Offer a helper, e.g. `wristCock(hand, rad)` in character.ts.

## In flight (not committed): follow-through, pure in t

Set aside in `<M>/pixar-body/inflight/` and live in my worktree `<M>/pixar-body/wt` (detached at 95d04d72 with the edits on top; vite on :5207 when running).
- Files:
  - `follow.ts` (new).
  - `follow-char-sculpt.patch` (character.ts, sculpt.ts).
  - `look-follow.patch` (look.ts, pixar-keeper's file: the sampler; ask keeper to apply it or to take it over).
- The model: each lock is a damped spring hung from the head. Its lag is the exact convolution over the head's samples (piecewise linear), d(t) = Σ (Δy/Δτ)(h(τb) − h(τa)), so it's closed form and continuous sub-frame to sub-frame. The samples are the rig posed on a 1/30 s grid over the last 1.4 s, per shot and aspect, like STEADY. Gravity makes a lock hang as the head tips.
- The locks (`LOCKS`): June's knot, loopL and loopR (the loops are children of the knot), Felix's quiff. The hair becomes a SkinnedMesh under the head group (bone 0 is the head). Weights come from the sculpt's primitives (hairJune tags the knot as bone 1 and the loops as 2 and 3; hairFelix tags the quiff as 1).
- `c.follow` is set by the look just before the frame's own pose and is null for every other pose. `&toyfollow=0` turns it off.
- Verified so far:
  - tsc is clean in the worktree.
  - The runtime numbers on 01 at 1.6 s look sane: knot 0.09-0.14 rad, loops 0.19-0.30 rad, quiff 0.04 rad.
  - Renders differ with it on and off. Strips are in `<M>/pixar-body/fol2/{on,off}` (24 frames at 12 fps, 01 0.9-2.8 s, wide); I haven't looked at them yet.
- Next on it:
  - Look at the strips at full size (tile with ffmpeg: `fps` is already 12; `tile=6x4`).
  - Tune hz, gain and max: subtle and physical, never rubbery.
  - Check the loops against the head and the knot (hair-through: tell keeper the mesh is `hair`, now skinned).
  - Commit follow.ts, character.ts and sculpt.ts. The patch is inert until look.ts calls it: no follow means the locks rest.
  - Then hand look-follow.patch to keeper.

## Next gaps (in order)

1. The follow-through above, then the garments on the same machinery: June's cardigan hem and loose fronts, Felix's open overshirt fronts and hem, Okafor's robe skirt and belt ends. Extra bones on the body skeleton (driver: hips and chest), with weights blended in the garment bake.
2. The wrist: a crease ring where the hand meets the forearm. The hand's wrist cone is r 0.0195 against the forearm's end, wristR/hand ≈ 0.021. Match it, and soften the occlusion at the join. Check Felix's bare forearm in 01 at 93.3 s.
3. The neck reads as a tube into the collar. neckField is pixar-face's (sculpt-face.ts): ask them, or take it over.
4. Breathing at rest: chest and shoulders. `BodyPose.breath` exists; check that it reads.

## How to check

- The hand lab: `npx tsx render/frames.ts --lab look-toy-hands --video easy-3d --at 0,1,2,3..13,14,15,16,17 --out <dir>`. It shows every preset (backs, palms, thumb side), close-ups, the cup grips and flat on the table.
- Offline hand numbers (cup fits, pinch meeting, timing): small `tsx` scripts against hands.ts (poseHand, handCapsules, fingerJoints). Put them next to hands.ts so the imports resolve, and delete them after.
- Scenes: render from my worktree when the shared tree is mid-edit: `--base http://127.0.0.1:5207`.
- QA, 8.5 min a film here: `npx tsx render/toy-qa.ts --base http://127.0.0.1:5207 --video book-01 --crops 0 --out <dir>`. book-01 at 3fb74bb3 is in `<M>/pixar-body/qa/new-01/` (no baseline yet; keeper has qadiff.py).
