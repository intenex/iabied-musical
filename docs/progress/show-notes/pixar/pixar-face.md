# pixar-face: resume note

The face: rubric rows 1 (appeal of the head), 2 (expression), 3 (the mouth's shapes) and 4 (the eyes and lids). Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-face. What's built, the constants and the recipes: [../look-toy.md](../look-toy.md) › "pixar-face now".

## Done (pushed)

- `00c36c00`: the face moved out of `character.ts` and `sculpt.ts` into `face.ts` and `sculpt-face.ts` (a pure move: byte-identical frames). The seams with pixar-body:
  - `ToyCharacter.faceRig`: `build()` calls `faceRig.skinMaterials(wear)` and `faceRig.build(geo, wear, rigid, lidM)`; `pose()` calls `faceRig.pose(F, lookFig)`.
  - `sculpt.ts` `buildPiece` calls `facePiece(id, piece, FACE_CTX)` first; `PIECES` uses `[...FACE_PIECES, 'hair']`.
  - `FACE`, `LID` and `FAMILY` stay in `rig.ts` (pixar-body's).
- `0d547e65`: the channel API (`face-rig.ts`: `CHANNELS`, `VISEME_CH`, `mouthToCh`, `browsToCh`, `FacePose.ch`).
- `fbc6590d`: the face lab, `look-toy-face`.
- `9c0baeaa` (window 2, 21:50 UTC): **the morph-target rig lands.**
  - 38 morphs on the `face` mesh, sculpted lips, the mouth cut open.
  - The upper teeth sit on the head; the lower teeth and the tongue sit on the jaw.
  - The mouth's far wall, `MOUTH_BAG` (the mesh `mouth`, which keeper made an inner piece in 2e76513b).
  - The two parked QA items:
    - **lip-cross** was real: press, roll-in and stretch moved the lips' edges past each other. `LIP_SEAL` holds the edges on the line.
    - The **4.1 cm penetration** was FELIX.handL in the glass (pixar-body's), not the chin.
  - Also fixed: the cut's ends left open (dark specks at the corners), and the grey mirror under the lower lip on open mouths. The jaw's normal deltas were baked per half; now they come from the whole jaw's motion.
  - QA: 01 in full, plus 14 and 16 on the face, skin and penetration kinds. The face kinds are clean (lip-cross, teeth-through, lid-through, iris-hidden 0); the rest match keeper's 95d04d72 run.
  - Messages sent: main (with stills), keeper (to QA against the baseline), pixar-acting (the channels are live; "AI" at 01 41.47 maps to E and plays shut).

## In flight

The appeal pass (row 1; the critic: "a jawless egg with a ball nose", "Felix's jaw melts into his neck").
- The patch is `<M>/pixar-face/tools/appeal_patch.py <wt>`. Not applied yet; tune it in the lab.
- It adds `APPEAL` (sculpt-face.ts, per character):
  - `neckK`: the neck stub's blend, 0.04 down to about 0.02;
  - `jawCut`: a plane carved under the jaw from the chin to the ear, for a jaw line;
  - `chin`: a pad; Felix's is a pair, for a squarer chin;
  - `bridge`: a nose bridge;
  - `alae`: nostril wings.
- Then raise `JAW.open` from 0.19 to about 0.24, for a chin drop near 10% of the face on a full A.
- Re-check `MOUTH_BAG` with the bag probe (`<M>/pixar-face/tools/bag.mts <id> dy dz ry rz rx`): 6 mm inside every head.

## The next gaps, in order

1. **Appeal** (above). Check June, Felix, Okafor and Ada front, three-quarter and profile. Keep `faceAnchors` honest: it measures on `headExact`, which the appeal doesn't touch. Check skin parity on the cheek.
2. **Expression** (row 2): the brows are proud capsules. Sink and flatten them into a soft brow ridge, with a lid crease. Smiles already push the lower lids (`LIDS.cheek`).
3. **Eyes** (row 4): a cornea highlight, a wet line on the lower lid, a lower-lid tilt per expression.
4. **Teeth**: still a flat slab in a big laugh. Add a gum line and softer ends.

## How to check

- **My worktree:** `<M>/pixar-face/wt`, with vite on `:5191` (`npx vite --port 5191 --strictPort --host 127.0.0.1` from inside it).
  - Sync it with `git -C <wt> fetch && git -C <wt> checkout --detach origin/main`. Local edits to my files carry over.
  - Render against it with `--base http://127.0.0.1:5191`.
  - Copy my five files into the shared tree only to commit.
- **Offline tools** (`<M>/pixar-face/tools/`, run from inside the wt with `npx tsx ../tools/<x>.mts`):
  - `lipx.mts [id] [res]`: keeper's lip-cross emulated over every viseme. `RAND=300` fuzzes random combos; `MAP=1 ONLY=<pose>` prints the raster.
  - `chin.mts <id> <viseme>`: the midline profile of the morphed face against the lower teeth.
  - `bag.mts`: the mouth bag against the head.
  - `headpos.mts <video> <ACTOR> <t,…>`: a free camera in front of a face (pass it as `&toycam=`).
- **Keeper's lip view:** `npx tsx tools/toyqa/lipview.mts book-01 22,39.8,101.6 <out> --base http://127.0.0.1:5191`.
- **The lab:**
  - The mouth: `--q '&fov=9&dy=-0.1'`.
  - A corner: `--q '&fov=6&dy=-0.1&dx=0.04&who=felix'`.
