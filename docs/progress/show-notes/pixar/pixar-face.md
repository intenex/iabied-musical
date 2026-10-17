# pixar-face: resume note

The face: rubric rows 1 (appeal of the head), 2 (expression), 3 (the mouth's shapes) and 4 (the eyes and lids). Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-face.

## Done (pushed)

- `00c36c00`: the face moved out of `character.ts` and `sculpt.ts` into `face.ts` (the `ToyFace` class: eyes, lids, lash, brows, the mouth's uniforms, `pose`, `eyesFor`, `lightEyes`; `FacePose`, `VISEMES`, `mouthAt`, `blinkAt`, `EYE_TURN`) and `sculpt-face.ts` (`headSculpt`, `faceAnchors`, `frontZ`, `neckField`, the lid, lash and brow fields, `FACE_PIECES`, `facePiece`). It's a pure move: book-01 at 9/24/38 s and the cast lab at 4–11 render byte-identical.
  - The seams with pixar-body: `ToyCharacter.faceRig`. `build()` calls `faceRig.skinMaterials(wear)` and `faceRig.build(geo, wear, rigid, lidM)`; `pose()` calls `faceRig.pose(F, lookFig)`.
  - `sculpt.ts` `buildPiece` calls `facePiece(id, piece, FACE_CTX)` first; `PIECES` uses `[...FACE_PIECES, 'hair']`.
  - `FACE`, `LID` and `FAMILY` stay in `rig.ts` (pixar-body's).
- `0d547e65`: the channel API (`face-rig.ts`). It has the FACS-style `CHANNELS`, `VISEME_CH`, `mouthToCh` and `browsToCh` (the old inputs mapped onto channels), and `FacePose.ch`. `ToyFace.channels` holds the sum. It's published to pixar-acting. The channels are computed but nothing visible plays them yet.
- `fbc6590d`: the face lab, `look-toy-face`.
  - Command: `npx tsx render/frames.ts --lab look-toy-face --video easy-3d --at 0..59 [--q '&who=felix&fov=11&dy=-0.06']`.
  - Each `t` is `EXPR[t % 20]`: neutral, smile, laugh, sad, worried, angry, surprised, skeptical, tender, tired, then the visemes A E I O U MBP FV L TH S.
  - The view is `floor(t / 20)`: 0 front, 1 three-quarter, 2 profile.
  - The `LAB_TIMES` comment is there for pack.sh.

## In flight (NOT committed: set aside at the 18:40 UTC wrap-up)

The morph-target face rig is working in the lab, but it hasn't been QA'd on the scenes yet. It was set aside so the shared tree stays on the committed face. The files are in the director's scratch:

- `<M>/pixar-face/wip/`: `face.ts`, `sculpt-face.ts`, `face-rig.ts`, `materials.ts`, `look-toy-face.ts`
- `face-rig-wip.patch`: the diff against `fbc6590d`

To resume, copy the four `src/cinema/look/toy` files back over the committed ones. Nobody else owns them. Then:

1. `npx tsc --noEmit -p .`
2. Render the lab at the mouth close: `--q '&fov=11&dy=-0.06'`.

What the WIP does:

- **The lips are sculpted** (`LIPS`): two tapering tube chains along the lip line (`MOUTH.cornerLift`).
- **The mouth is cut open** (`mouthCut`):
  - The head's triangles across the lip line are removed, and both edges are laid on one curve on the surface. At rest the lips meet exactly; any shape that parts them opens a real hole.
  - `relaxCut` smooths the skin round the cut.
  - Each vertex keeps its pre-cut `side` attribute.
- **The mouth's inside**: `faceM` is `DoubleSide`, with `shadowSide = BackSide`. The head's back faces shade as the mouth's dark: `MOUTH_IN_NEAR` / `MOUTH_IN_DEEP` in `materials.ts`, keyed off `gl_FrontFacing`. The painted mouth and the vertex jaw-drop are gone. The lips' tint comes from the attribute `lipc`, and a crease line darkens along the line (`MOUTH_LINE_*`, uniform `uMouthLine`).
- **The head splits** (`headPieces`, cached per worker):
  - `'head'` is the rigid back of the skull.
  - `'face'` is every triangle that any shape moves, plus `FACE_MARGIN` rings. It's about 31–35k vertices. It carries the morph deltas (`mp_*` / `mn_*` attributes, turned into three.js relative morph targets by `takeMorphs` in `face.ts`).
  - There are 38 `MORPHS` (`face-rig.ts`), with fields in `faceFields` (`sculpt-face.ts`). The jaw is an arc fitted as A·w + B·w²; `lipJaw` is multiplied by (1 − `mouthClose`). `morphWeights` maps channels to morph weights.
- **New pieces**: `browL`/`browR` (head space, with the same morphs, so they ride the forehead), `teethU`, `teethD` and `tongue`.
  - `teethD` and `tongue` sit on `ToyFace.jaw`, which turns about `mouthFrame().pivot` by `JAW.open × jawOpen`.
  - `tongueUp` and `tongueOut` act on `ToyFace.tongue`.
  - The teeth have an analytic occlusion (`teethShade`).
- **The neck piece's top** is lower (`NECK_TOP` 0.03), so its dome no longer shows through the open mouth.
- **The lids per eye from the channels**: `squint` includes `LIDS.cheek × cheekRaise`, and the upper lid rolls with `browInnerUp` / `browDown` (`LIDS`).
- **The 'lip' attribute for pixar-keeper's QA**: +1 upper lip, −1 lower lip, 0 elsewhere. There are no ±2 interior vertices: the inside is the head's back faces. Tell keeper.

Lab state at the last render: `<M>/pixar-face/r3z/sheet.jpg` and `r4/`, `r4z/`.

- A, O and laugh read as real open mouths, with an elliptical opening, a dark inside, upper teeth, a tongue, and a smile that lifts the cheeks.
- The last two edits are not looked at yet: removing the carved crease (`LIPS.crease.depth` 0) and adding the shader lip line. Check `r4z` first.

## The next gaps, in order

1. **Check `r4z`.** Is the closed lip line clean now (the crease is gone)? Before, it read stitched, with jagged highlights on the lower lip's top. If it still does, raise `CUT_RELAX` or the head's cell near the mouth.
2. **The grey band under the chin on open mouths** (A, laugh). It's probably June's collar showing as the chin drops. The jaw pivot is already lowered (`JAW.up` 0.012). Check a profile at t=50 and toy-qa's cloth-through. If it's the collar, lower the throat mask, or ask pixar-body.
3. **Pucker (U, W) is far too weak.** Raise `lipPucker`: forward about 1.2 cm × k and narrower. Funnel (O) is OK.
4. **QA before committing.**
   - Run toy-qa on book-01, book-14 and book-16 at `--workers 2`.
   - Watch for teeth through the lips or the chin, lips through each other, iris-hidden from the new lid roll, skin parity (the cheek shape is unchanged, but check), and penetration of the chin into the collar.
   - Then commit in two steps: the rig with the old inputs mapped (`mouthToCh`), then appeal.
   - Message main, pixar-acting (the channels are now visible) and pixar-keeper (the mesh names are face, teethU, teethD, tongue and brow; the head is two-sided; the lip codes have no ±2).
5. **Appeal** (row 1): chin and jaw definition (Felix's jaw into the neck), a nose bridge, a philtrum, a soft brow ridge, a lid crease. All go in `headUnder` in `sculpt-face.ts`. Keep `faceAnchors` honest and keep `FACE` in `rig.ts` meaningful (keeper's QA reads it).
6. **Eyes** (row 4): a cornea highlight, the wet line on the lower lid, and lid shapes per expression (lid roll is in; add lower-lid tilt).
7. Make sure Okafor and Ada still render right (`&who=okafor`, `&who=ada`). Their k scale comes from `FACE.mouth.hw / 0.03`.

## How to check

- My isolated server: a worktree at `<M>/pixar-face/wt`, running vite on `:5191` (`npx vite --port 5191 --strictPort --host 127.0.0.1` from inside it).
  - Sync it with `git -C <M>/pixar-face/wt checkout -q -- . && git -C … checkout --detach origin/main`.
  - Then copy my files in.
- Render with `--base http://127.0.0.1:5191`.

## 19:15 UTC: where it got to

Restored the WIP rig and checked it.

- The lip line is clean now (`<M>/pixar-face/r4z/n_crop.png`).
- toy-qa on book-01 at the rig: `<M>/pixar-face/qa/book-01/book-01-qa.md`. Two of its kinds are new against keeper's baseline:
  - **lip-cross**: 24 issues, worst 30% of the mouth's columns. Likely mouthClose / lipPress pushing the lips past each other, or the curl. Fix the fields so the edges meet and don't cross.
  - **penetration**: 2 issues against the baseline's 1, worst 4.1 cm. Check whether it's the chin into the collar on jaw opens.
- So the rig is parked again: the WIP is in `<M>/pixar-face/wip/` and the shared tree is on the committed face.
- pixar-keeper agreed on the ±2 codes: none are needed. Its teeth-through check uses front versus back faces, and 'lip' is a float attribute on the 'face' mesh.
- Keeper asked for the hash plus two frames when the rig lands: an M/B/P closure (book-01 "my", 39.80 s) and a wide open ("AI", 41.47 s).

Next: fix lip-cross and penetration, re-run book-01, then 14 and 16, then commit.
- Keeper says lip-cross is not calibrated yet. It renders the face alone, orthographic from the front, and flags a column where the lower lip (lip −1) shows above the upper (+1). So a pucker, or an M with the lower lip curling up in front, can set it off on a good frame. First thing after 21:00: open one flagged frame from `qa/book-01/book-01-qa.md`. If the lips look right, send keeper the time so they fix the check. If they really cross, fix the rig.
