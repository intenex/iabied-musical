# r3-body: June's and Felix's proportions and the forms of their bodies and clothes

Brief: [brief.md](brief.md). Mine: `rig.ts` (DIMS, the bind pose), `sculpt.ts` except the hair, `character.ts`, `bake.ts`,
`worker.ts`, the cloth panels in `follow.ts`, `labs/look-toy.ts`. Branch `r3-body`, dev server :5456, a frozen copy of my
tree :5656 (for QA while editing; restart it to pick up edits), the baseline (origin/anim-r3 at 6b5d75da3, worktree
`out/wt-r3-body-base`) frozen on :5556. Scratch: `~/code/iabied-musical/out/r3/body/`.

## RESUME HERE

**State:** the proportions, the shoulders, the necklines and the garments' main forms have landed. June and Felix read as
people in clothes in closes and wides (book-01 30, 41, 58, 84; 16 24, 33.7, 45.6; 19 37, 51; 14 1, 16.3; 9:16 of 01 41, 84).
Ada and Okafor are untouched (every change is behind `DIMS[id].trap`, `FRONTS[id]`, `TEE_NECK[id]` or an `id ===` test).

**Landed** (newest last)
1. `fc86df7fe` the proportions (`rig.ts` DIMS, `character.ts`): June `headScale` 0.78, Felix 0.80. Each head's pivot
   (`head`, the top of the neck) is raised by exactly what the eyes came down inside the smaller head (June 0.33 -> 0.358,
   Felix 0.33 -> 0.355), so **the eye level is where it was**: eye-lines, hand-to-face targets and the cameras' eye bands
   are unchanged, and the freed height is neck. June's neck 0.050 -> 0.043, Felix's 0.054 -> 0.056; shoulders out 8%
   (June `shoulderX` 0.128) and 9.5% (Felix 0.138). Hips, spine joints, limb lengths, the shoulder joint's height and the
   hands are untouched. `character.ts` pose(): the look's eye point takes the head's scale.
   - How `headScale` is applied: `character.ts` scales `headGroup`; everything of the head is its child or reads its world
     matrix (the face, eyes, lids, brows, teeth, the hair and its lock bones, the QA's cranium/face solids, the look's head
     outline, `perform.ts` hand-to-head contacts, `gestures.ts` temple). `sculpt-face.ts` reads it for the neck's join.
     Nothing else needed a fix.
   - **Framing (for r3-light):** the eyes are where they were. The crown is lower (June 5.6 cm, Felix 5 cm), the chin
     higher (about 3.6 cm), the head 22% / 20% narrower. Pinned closes have that much more headroom; a close framed on
     the eyes stays centred.
2. the garments as a person wears them (`sculpt.ts`, `rig.ts`):
   - **Sloped shoulders**: `BodyDims.trap` (rig.ts): a bar each side from beside the neck's base down to just inside the
     shoulder joint, in place of the toy's level bar (`addTorso`). `SLEEVE_TOP`: a sleeve's radius at the shoulder joint is
     the shoulder's own (`rs`), widening to the sleeve's by 0.34 down the upper arm (`addSleeve`, `addStub`): no more
     padded ball on the shoulder. `shoulderR` June 0.031, Felix 0.037; arms `upperR` June 0.030, Felix 0.034.
   - **June's scoop neck over her own skin**: `TEE_NECK` (the neckline as an ellipsoid cut per character), `TEE_RIB` june
     0.006. `BUST`: a skin piece under the tee from 0.2 above the hip joint up, weighted as the tee is; it is her `'arms'`
     piece (PIECES.june), so `character.ts` skins it with the skin material and the QA counts it as skin with no change.
   - **The neck's root** (`BUST.root`, `bustPiece`, `bustGeo`): the neck piece's own column (read from
     `sculpt-face.ts neckField`, so it follows whatever shape r3-face gives the neck's foot) 0.9 mm inside its surface,
     blended into the shoulders and chest over 2.2 cm, its top weighted to the neck bone, its occlusion opened there, its
     `toyShade` 2 (the neck's mark): the neck flows into the chest with no ring and no socket. Felix has the root alone
     (`BUST.felix`: within 2.2 cm of his neck), merged into his `'arms'` piece with the forearms.
   - **June's cardigan** (`FRONTS.june`, `frontsOf`, `withBands`): the fronts fall straight from beside the neck (they
     opened in a V to the shoulders), a flat band 2.6 cm (sculpt) wide along each edge and on round the neckline (thicker
     there: the collar), the knit attribute's rib mask on the band and collar (for r3-cloth: `knit.x` is 1 on the hem rib,
     the front band, the collar, the cuffs; `knit.y` the rib phase). No buttons (`'trim'` is out of PIECES.june, as the
     reference's). Cuffs: `JUNE_CUFF` loose 0.021, gather 0.72, three soft bunching rings over the cuff (`fold`, `folds`).
   - **Felix's overshirt** (`FRONTS.felix`, `FELIX_SHIRT`, `FELIX_SLEEVE`): the fronts hang open with a placket along each
     edge (buttons on it: `trimPiece` reads `FRONTS`), a collar band round the neckline with a leaf down each front to a
     point and a low stand up the neck, a patch pocket on his left raised on the shirt's own surface with a hem across its
     top, a yoke seam across the back, a shirt-tail hem, sleeves a finger off the arm (they stood 2 cm off). Crew neck:
     `TEE_NECK.felix`.
   - **Waistbands** (`WAISTBAND`, `legsPiece`): the top 2.2 cm of June's trousers and Felix's jeans stand 4.5 mm proud;
     the tee goes into it at a clean edge (it crossed the trousers' bare top in a ragged line).
   - **June slender**: waist [0.088, .., 0.068], chest [0.105, .., 0.072], thigh 0.049, knee 0.038, ankle 0.026.
   - `PERSON_CELL` 0.0027: June's and Felix's tee, cardigan, overshirt meshed finer (0.0032 before): bands, collars and
     necklines are in every close.
   - `labs/look-toy.ts`: t = 20..23 June and Felix full body (front, three-quarter, profile, back), 24..27 from the waist
     up, 28/29 each seated at the table.

**Cost:** the cast's bake is about 15% longer (finer cells, two small skin pieces); a 1080p frame at `&toysamples=4`
renders in the same time as before (0.4-1.5 s here with other renders running).

**QA** (`render/toy-qa.ts`, book-01, both aspects, against the baseline at 6b5d75da3; `out/r3/body/qa-*`):
- step 1 (the proportions alone): cloth-through 9 -> 1, jump 5 -> 4; new: held-inside 2 (Felix's letter 1.3 cm into his
  own forearm at 22.62, one sample), strobe 2 -> 4 (the held letter's corner at 19.40, 3.2 px against a 3 px limit).
  Nothing else changed.
- step 2: see "Next" (the run's result is appended below when it finishes).

**Verify:** `npx tsx render/frames.ts --lab look-toy --video easy-3d --at 20,21,24,25,27,28,29 --out <dir> --base http://127.0.0.1:5456`;
`npx tsx render/frames.ts --video book-01 --at 30,41,58,84,93.3 --out <dir> --base http://127.0.0.1:5456 --q '&toysamples=4'`;
16 at 24, 33.7, 45.6; 19 at 37, 51; 14 at 1, 16.3. QA: `npx tsx render/toy-qa.ts --video book-01 --crops 0 --base
http://127.0.0.1:5656 --out <dir>/book-01`, then `python3 tools/toyqa/qadiff.py <base dir> <new dir> book-01`.

**Switches:** DIMS `headScale: 1, head: 0.33` (and the old `neckR`, `shoulderX`) give the toy proportions back; removing
`trap` from a character's DIMS gives the level shoulders, the toy's sleeve tops and no waistband; deleting a character's
`TEE_NECK` entry gives the old neckline; `'arms'` out of PIECES.june removes the bust.

**Next, ranked**
1. Felix's and June's legs are still two cones with a soft knee: a calf, a knee and a break over the shoe (`addLeg`).
2. Folds: the cardigan at the elbow's inside and over the chair; the overshirt's sleeve above the roll.
3. Part 3, skinning: look at shoulders and elbows through 01 80-100 (Felix's gestures) and 16 45 (the face rub) at full
   size; the cardigan fronts' follow-through with the new straight fronts (`follow.ts` CLOTH panels are unchanged).
4. Ada and Okafor: the same treatment (give them `trap`, `FRONTS`-like collars), after June and Felix are approved.

## Asks

- r3-face: the neck is still a straight column between the collar and the jaw (`neckField`); a taper (wider at its
  foot, `NECK_THICK`) would help Felix most. My root reads `neckField`, so it follows your change.
- r3-cloth: the cardigan's `knit` attribute now marks the front band and the collar as rib (above); June has no `trim`
  piece; Felix's pocket, placket, collar and yoke are forms in the `outer` mesh (no separate pieces).
- r3-light: see "Framing" above.
- r3-skin: June's bust and Felix's neck root are in the `'arms'` mesh with `toyShade` 2 (the neck's NECK_ROUND mark), so
  they shade as the neck does; if you drop NECK_ROUND, nothing else is needed.
