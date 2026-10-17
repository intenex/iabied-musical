# pixar-body: resume note

Owner: **pixar-body** (rubric rows 5 body mechanics, 6 hands, 7 overlap and follow-through, and appeal below the neck). Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-body. Scratch `<M>/pixar-body/` (`<M>` = the director's scratchpad, see pixar.md). What's built and its constants: look-toy.md › "pixar-body now".

Mine (after the face split, 00c36c00): `character.ts` (all but face.ts), `sculpt.ts` (hair, garments, hands, the body), `rig.ts`, `bake.ts`, `worker.ts`, `hands.ts`, `follow.ts` (in flight), the hand lab `src/cinema/labs/look-toy-hands.ts`.

## Done

- **3fb74bb3, five-finger hands** (`hands.ts`): 16 bones, knuckles, pads, `FingerPose` per finger, `handCapsules` for the QA and the table. Stills `<M>/pixar-body/round1/`.
- **de5a0cc3, round 2:** tapered fingers (`HAND_TAPER`), knuckles (`HAND_SHAPE`), the thumb's opposition kept to the index side (`THUMB_OPP`). Stills `<M>/pixar-body/round2/`.
- **Round 3 (this commit), the grip** (critic r2-body: "no thumb, no finger hierarchy, a bunch of bananas"):
  - `HAND_WRAP`: Pixar's glass hold. Index and middle on the wall (pads pressed), the ring half-curled just off it, the pinky lifted, a stepped fan; the thumb aimed along the tangent to the wall on the wrist's side and closed until its pad touches, opposite the fingers. New `FingerPose` fields `fan`, `thumbRot`, `thumbJoints`; `mixFingers` blends them.
  - `character.ts`: `CUP_GRIP`, `cupAxis`, `ToyCharacter.cupHold(kind)` and `handScale`: each hand's own cup axis and wall (the cup sits under the knuckle pads, z 0.05); `gripWorld`/`gripLocal` use it.
  - `HANDS.pinch` + `GRIPS.pinch`: tip-to-tip, the other fingers lifted above the page (the letter no longer passes through the fist). `HANDS.wrap/fist/point`: the thumb on the fingers, not through them.
  - QA (contact kinds, 8 fps, against a clean HEAD worktree): finger-through 01 6→0, 14 3→0, 16 4→0; penetration unchanged (01's letter put-down 2.7→2.9 cm, see below). Before/after: `<M>/pixar-body/r3/` (`t4/ab.png` the glass and the mug, `lab4/sheet.png` the lab, `letter_ab.png`).
  - **Needs pixar-acting's 4 edits in perform.ts to show** (agreed, they apply them after this hash): handForGrip's cups → `c.cupHold(kind)`, the 'mug' rest → `c.cupHold('cupM')`, holdPose0 glass/mug (both returns) → `c.cupHold(prop === 'glass' ? 'cupS' : 'cupM')`, drop CUP_FINGERS. Until then the hold uses HANDS.wrap round the moved cup.

## Open

1. **01 at 28.2-28.5 s, the letter's put-down, 2.9 cm into the table** (perform's): a face-up page's grip frame has the back of the hand facing down (hand Y = −page normal), so the hand lays it palm-up from under it; the slab tilt only lifts the wrist. Asked pixar-acting to turn it over in the hand as the face-down lay does (or flip the grip), so the hand lays it from above.
2. June's hand 1.0-1.2 cm into the laptop (14, 16): acting's rest pose (AVOID_BOX doesn't cover a hand on its side); told them.
3. 14 at 40.10 s portrait, a 6.4 cm skin-through on June's left hand: still to look at.
4. In flight in `<M>/pixar-body/wt2` (not committed): **the wrist and Felix's forearm** (`HAND_WRIST`: a ball at the pivot; `sculpt.ts` `FORE`, `FORE_WRIST`: a tapered forearm ending in the same ball; `FELIX_CUFF`: the cuff hugs the forearm, a shallow hollow, rigid on the forearm from `rigid` down it via `cuffRigid`). Next: lab and scene stills (01 at 93.27 the cuffs, kettle_hands), QA, commit.
5. **Follow-through** (row 7 = 1): the hair's locks in `<M>/pixar-body/inflight/` (follow.ts, follow-char-sculpt.patch: its sculpt import hunk needs redoing against today's sculpt.ts; look-follow.patch for pixar-keeper, applies cleanly to HEAD's look.ts). Then the garments: hem bones appended to the body skeleton (June's cardigan fronts and back, Felix's overshirt fronts), driven by the hips through the same convolution, weights ramped below the waist.
6. Breathing, the neck (pixar-face's neckField), the wrist cock helper for acting.

## How to check

- The hand lab: `npx tsx render/frames.ts --lab look-toy-hands --video easy-3d --at 14,15,18,19,21,22 --out <dir>` (cups from the fingers' side, the thumb's side, above); 0-13 the presets; 17 flat on the table. `<M>/pixar-body/lab.sh <dir> <times>` tiles them.
- Offline numbers: `tsx` probes beside hands.ts in a worktree (never committed): per-bone depth into a cup, thumb/finger overlaps per preset.
- Scenes from my worktree: `--base http://127.0.0.1:5207` (wt), a clean HEAD worktree on 5208 (`<M>/pixar-body/wtbase`) for baselines.
- Contact-kind QA (fast): `<M>/pixar-body/kq.sh <port> <outdir> book-01 book-14 book-16`, then `python3 tools/toyqa/qadiff.py <base> <new> <films>`. Full: `tools/toyqa/finalqa5.sh` with `WT=<worktree> PORT=<port> NOCHECKOUT=1`.
