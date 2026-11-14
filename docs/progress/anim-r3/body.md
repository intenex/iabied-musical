# r3-body: June's and Felix's proportions and the forms of their bodies and clothes

Brief: [brief.md](brief.md). Mine: `rig.ts` (DIMS, the bind pose), `sculpt.ts` except the hair, `character.ts`, `bake.ts`,
`worker.ts`, the cloth panels in `follow.ts`, `labs/look-toy.ts`. Branch `r3-body`, worktree `out/wt-r3-body` (kept, clean,
at the last landing). How I worked: the dev server on :5456, a frozen copy of the tree on :5656 for QA while editing
(restart it to pick up edits; wait for its dependency scan before the first page), a baseline worktree detached at the
origin/anim-r3 to compare against, frozen on :5556. **At the wrap all three servers are stopped and the baseline worktree
is removed; start them again as brief.md says.** Scratch: `~/code/iabied-musical/out/r3/body/` (pruned from 544 MB to
5 MB at the wrap: the QA reports `qa-*`, the cited stills, and `evidence/`: before-* at the round's start, after-* at the
last landing, 16:9 and 9:16).

## RESUME HERE

**State:** the proportions, the shoulders, the necklines, the neck's root and the garments' main forms have landed. With
r3-face's heads, r3-hair's hair and r3-cloth's materials on them, June and Felix read as people in clothes in closes and
wides (book-01 16.7, 30, 41, 58, 84; 16 24, 33.7, 45.6; 19 37, 51; 14 1, 16.3; 9:16 of 01 41, 84 and 16 33.7, 45.6:
`out/r3/body/evidence/`). Ada and Okafor are untouched (every change is behind `DIMS[id].trap`, `FRONTS[id]`, `TEE_NECK[id]` or
an `id ===` test; 19 and 10 checked).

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
2. `235809126`, `96311e958` the garments as a person wears them (`sculpt.ts`, `rig.ts`, `character.ts`):
   - **Sloped shoulders**: `BodyDims.trap` (rig.ts): a bar each side from beside the neck's base down to just inside the
     shoulder joint, in place of the toy's level bar (`addTorso`). `SLEEVE_TOP`: a sleeve's radius at the shoulder joint is
     the shoulder's own (`rs`), widening to the sleeve's by 0.34 down the upper arm (`addSleeve`, `addStub`): no more
     padded ball on the shoulder. `shoulderR` June 0.031, Felix 0.037; arms `upperR` June 0.030, Felix 0.034.
   - **June's scoop neck over her own skin**: `TEE_NECK` (the neckline as an ellipsoid cut per character), `TEE_RIB` june
     0.006. `BUST`: a skin piece under the tee from 0.2 above the hip joint up, weighted as the tee is: the piece `'bust'`
     (PIECES.june and felix), which `character.ts` draws as a second mesh named `'neck'` (so the QA counts it as skin with
     no change to qa.ts) with no shadow map, as the neck.
   - **The neck's root** (`BUST.root`, `bustPiece`, `bustGeo`): the neck piece's own column (read from
     `sculpt-face.ts neckField`, so it follows whatever shape r3-face gives the neck's foot) 0.3 mm inside its surface,
     blended into the shoulders and chest over 2.2 cm, its top weighted to the neck bone, its occlusion opened there, its
     normals turned into the neck's own over the last 8 mm off the neck (`root.normal`), its `toyShade` 2 (the neck's
     mark): the neck flows into the chest with no ring and no socket in a warm side key (01 58), a high key (16 33.7,
     19 51) and the lab's spot. Felix has the root alone (`BUST.felix`: within 2.2 cm of his neck, 4 mm under his tee).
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

3. `6e8a489ca` hands a step larger (r3-hands' ask, their trial and mine): `DIMS.hand` Felix 1.06 -> 1.16, June 1 -> 1.09.
   The wrist ball, June's cuff bore and the grips follow the scale. The step that matches the reference (1.26 / 1.18)
   puts Felix's resting left hand 3.4 cm into the glass beside it: it needs his rest spot moved in `perform.ts` first.
4. `6d71d23ff` two things:
   - **Felix's neck came through his tee** under the collar once r3-face thickened the neck's foot (`NECK_THICK`): my
     crew neck sat where the neck's straight column is still in front of the slope of the upper chest (17 skin-through
     rows in 01, worst 3.9 cm; it was on anim-r3 from `6e8a489ca` until this commit). Now `teeCut` cuts the tee
     `TEE_NECK_GAP` (2.8 mm) clear of the neck piece itself, whatever its shape, so a crew neck's collar dips at the front
     to where the chest stands proud of the neck; and the bust keeps 2 mm under the tee outside the neckline and 3 mm in
     from its edge by construction (`BUST.under`). Windows 13-17 and 24-29 of 01: 1 row each -> 0.
   - **The fronts' edges lie in toward the body** (`FRONTS.edge`: June 7 mm over 3 cm, Felix 4 mm over 2 cm): the cut
     edge is the cloth's thickness, where it showed as a pale wall 3 cm thick down the cardigan's front seen from the
     side (`out/r3/body/p7/edge.jpg`, before | after). Its QA (`qa-p4`): cloth-through the same four 0.2 cm slivers.

5. (this commit) the director's integration list:
   - **The hole in Felix's overshirt** at the left shoulder from behind (06 at 2): the neck's thicker foot stood a few mm
     behind the shirt's back at the nape and came out as he looked over his shoulder. `NECK_WRAP`: his collar stand now
     wraps the neck piece itself (a band 4.2 mm thick, 2.8 mm off the neck's own surface, read from `neckField`), and
     both outer garments are cut that far clear of the neck. 06 0-4: no skin or cloth rows.
   - **June's neck slimmer** (`DIMS.june.neckR` 0.043 -> 0.038; r3-face's `NECK_THICK` tapers it up from the collar):
     16 at 34, 19 at 54, 01 at 41 and 48 (`out/r3/body/p11/neck.jpg`). The root, the tee and the cardigan follow it.
   - **"June's left wrist through the cuff by 3.9 cm"** (01 49-57, 90-92; 16 22-24; 19 19-21): looked at from beside the
     wrist with a free camera (`out/r3/body/p10/wr2.jpg`): it is her far hand coming out of its cuff and passing behind
     her near forearm; nothing goes through the cuff. The QA counts a skin patch whose outline is 80% cloth as a crack,
     and the slimmer sleeves leave that gap between her arms. I tried the cuff's lip 8 mm back from the wrist: the row
     stayed, so I put the cuff back. Left as is.
   - The collar's ribs: their phase is the front's edge in front and the neckline's own round the neck (the opening's
     one distance closed into rings beside the collarbone, a wood-grain eye in the 9:16 close at 59.4).

**Cost:** the cast's bake is about 15% longer (finer cells, two small skin pieces); a 1080p frame at `&toysamples=4`
renders in the same time as before (0.4-1.5 s here with other renders running).

**QA** (`render/toy-qa.ts`, book-01, both aspects; `out/r3/body/qa-*`; `tools/toyqa/qadiff.py`):
- step 1 (the proportions alone) against 6b5d75da3: cloth-through 9 -> 1, jump 5 -> 4; new: held-inside 2 (Felix's letter
  1.3 cm into his own forearm at 22.62, one sample), strobe 2 -> 4 (the held letter's corner at 19.40, 3.2 px against a
  3 px limit). Nothing else changed.
- step 2 at its first commit, every kind, against 6b5d75da3: cloth-through 9 -> 3, jump 5 -> 4, other-in-single 1 -> 0,
  held-inside 0 -> 1, strobe 2 -> 4 (as step 1); no skin-through, no new penetration or self.
- steps 2 with the root and the slimmer limbs, rebased on the new heads (`qa-p3`), the scan's contact kinds and the skin
  pass against origin/anim-r3 at 24a265666 (`qa-b2`): gone, June's tee 3.7 cm through her cardigan at 94.9-95.4 (9:16);
  self 4.1 -> 3.8 cm, held-inside 1.5 -> 1.3 cm. New: (a) four 6-8 px slivers (0.2 cm) of June's sleeve through its own
  shoulder stub at 58.9-60.6 in 9:16; (b) the QA reads June's far hand, seen between her two sleeves from behind in the
  OTS at 49.3-56.7 and 89.8-92.3, as skin through a crack: it is a true view between her arms (the slimmer sleeves leave
  a gap there), `out/r3/body/p5/h52.jpg`.
- at `6d71d23ff` (`qa-p5`, book-01, the scan's contact kinds and the skin pass, both aspects): skin-through 2 (both the
  QA's reading of June's far hand between her sleeves, see landing 5), self 2 (June's forearm and hand at her hip as she
  sits, 36.6-36.9, 4.0 and 1.4 cm: the round's start had 4.1), penetration 1 (June's right hand 1.1 cm into the box as
  she sets it down, 28.9: the larger hand at the 1 cm threshold), cloth-through 2 (the 6 px sleeve slivers, 9:16,
  59.2-59.7). No row for Felix's neck, tee or shirt.
- at `fae3ec747`, windows only (skin and cloth kinds, 16:9): 01 0-2, 13-17, 40-43; 06 0-4; 14 9-11.5: no rows.
  16 22-24: the one row is June's far hand again (the QA's own figures: 0% of it inside the solid of her clothes).
  **Not run at the last commit:** a whole-film QA of 01, 16, 19, 14 with every kind (jumps, strobe, framing). Run it
  before a release: `npx tsx render/toy-qa.ts --video book-NN --crops 0 --base <frozen server> --out <dir>/book-NN`.
- step 3 (hands): the scan on book-01 has the same rows (r3-hands measured 16 too: three single-frame touches of June's
  left hand on the laptop at the 1.0 cm threshold, 36.1, 37.0, 56.6).

**Verify:** `npx tsx render/frames.ts --lab look-toy --video easy-3d --at 20,21,24,25,27,28,29 --out <dir> --base http://127.0.0.1:5456`;
`npx tsx render/frames.ts --video book-01 --at 30,41,58,84,93.3 --out <dir> --base http://127.0.0.1:5456 --q '&toysamples=4'`;
16 at 24, 33.7, 45.6; 19 at 37, 51; 14 at 1, 16.3. QA: `npx tsx render/toy-qa.ts --video book-01 --crops 0 --base
http://127.0.0.1:5656 --out <dir>/book-01`, then `python3 tools/toyqa/qadiff.py <base dir> <new dir> book-01`.

**Switches:** DIMS `headScale: 1, head: 0.33` (and the old `neckR`, `shoulderX`) give the toy proportions back; removing
`trap` from a character's DIMS gives the level shoulders, the toy's sleeve tops and no waistband; deleting a character's
`TEE_NECK` entry gives the old neckline; `'bust'` out of PIECES.june / .felix removes the bust and the neck's root;
`FRONTS[id].edge.drop` 0 puts the fronts' edges back out; `DIMS.hand` 1 / 1.06 the old hands; `TEE_NECK_GAP` 0 lets the tee
touch the neck again.

**Next, ranked**
0. The 0.2 cm sleeve slivers at June's shoulder (QA (a) above): the tube against its stub where `SLEEVE_TOP` widens.
   And Felix's collar stand shows a few bright dashes from behind (the cloth's stitch rows on a band 4 mm thick, lab
   t = 27): thicken `NECK_WRAP.t` or ask r3-cloth to keep stitches off it.
1. Felix's and June's legs are still two cones with a soft knee: a calf, a knee and a break over the shoe (`addLeg`).
2. Folds: the cardigan at the elbow's inside and over the chair; the overshirt's sleeve above the roll.
3. Part 3, skinning: look at shoulders and elbows through 01 80-100 (Felix's gestures) and 16 45 (the face rub) at full
   size; the cardigan fronts' follow-through with the new straight fronts (`follow.ts` CLOTH panels are unchanged).
4. Ada and Okafor: the same treatment (give them `trap`, `FRONTS`-like collars), after June and Felix are approved.

## Asks

- r3-face: the neck's root and the tees' necklines read `neckField`, so they follow the neck's shape (your `NECK_THICK`
  taper is in). If the neck's foot grows again, check 01 at 16.7 and 26.5 (Felix's collar) with the skin QA.
- r3-cloth: the cardigan's `knit` attribute now marks the front band and the collar as rib (above); June has no `trim`
  piece; Felix's pocket, placket, collar and yoke are forms in the `outer` mesh (no separate pieces).
- r3-light: see "Framing" above.
- r3-skin: June's bust and Felix's neck root are a second mesh named `'neck'` with `toyShade` 2 (the neck's NECK_ROUND
  mark) and no shadow map, so they shade as the neck does; if the neck starts taking the shadow map, turn it on for this
  mesh too (`character.ts`, the line marked r3).
- whoever owns `perform.ts`: Felix's resting left hand by the glass (01 35.3, 52.8-54.5, 65.3-66.9, 92.1, 97.5) about
  2 cm further from it would let the hands go to the reference's size (`DIMS.hand` felix 1.26, june 1.18).
