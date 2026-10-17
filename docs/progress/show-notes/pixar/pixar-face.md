# pixar-face: resume note

The face: rubric rows 1 (appeal of the head), 2 (expression), 3 (the mouth's shapes) and 4 (the eyes and lids). Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-face. What's built, the constants and the recipes: [../look-toy.md](../look-toy.md) › "pixar-face now".

## Done (pushed)

- `00c36c00`: the face split out of `character.ts` and `sculpt.ts` (a pure move). `0d547e65`: the channel API. `fbc6590d`: the face lab.
- `9c0baeaa`: **the morph-target rig.**
  - The parts: sculpted lips, a cut mouth, teeth, a tongue on an arcing jaw, the mouth's far wall (`MOUTH_BAG`, the mesh `mouth`).
  - Fixed: `LIP_SEAL` (no lip-cross), the corner specks, the jaw's normals.
  - Keeper: clean against the baseline.
- `1510608f`: **appeal and corners.**
  - The jaw line (`APPEAL.jawCut`), chin pads, Felix's jaw corners, a nose bridge and nostril wings.
  - The lips thin into the corners (`CORNER`, `MOUTH_CORNER_*`). A smile raises a nasolabial fold (`NASOLABIAL`).
  - `JAW.open` is 0.24.
- **Critic r3-face (on 9c0baeaa)** scored rows 1–4 at 2. Its largest gap: the upper face is dead. Critic r4-acting (0b8fd2fe) raised rows 1–4 to 3.

- `5bcf6773`: **the upper face and the visemes.**
  - The brows bend (`BROW`), and the lids follow the face (`LIDS`).
  - A new channel, `chinRaise` (`CHIN_RAISE`); stronger `CHEEK` and corner-depress fields.
  - Creases from the channels (`toyWrinkles`, `WRK_*`); the lab's expressions stronger and asymmetric.
  - Visemes:
    - O is rounder; U and W pucker (`PUCKER`, `FUNNEL`, through a round soft region).
    - FV shows the top teeth (`TUCK`).
    - The L and TH tongues (`TONGUE`); the lower teeth are level; A shows the upper teeth.
    - `JAW.ell` is 0.38.
  - Felix's chin is one pad. The lips are deeper (`LIP_*`). The stubble and speckle grain is filtered.
  - My QA on 01/14/16 (the face, skin and penetration kinds): no face items. The rest are hands, the top and the outer layer (pixar-body's).
  - Stills are in `<M>/pixar-face/`: `ex2/felix`, `ex1/june` (the expressions), `vis1`, `vis2` (the visemes).

## In flight

- **The neck's mauve** (critics r3 and r4; keeper measured a hue break: 348°, sat 0.20, against the cheek's 16°). It's the light: the neck sits in the head's shadow and takes only the room's cool hemisphere and env.
  - The fix, mine: a warm subsurface term on skin in materials.ts. With medium 'skin', define `TOY_SKIN`; pull the indirect diffuse toward its own luminance in the skin's hue (`SKIN_WARM`).
  - Then render 16 at 24.04 and 01 port (keeper's crops are `<M>/pixar-keeper/neck16.png` and `neck01.png`), and ask keeper for skin parity.
- **June's neck seam at the chest** (the head's neck stub ends in a U on the neck piece). Look at a close-up first.

## The next gaps, in order

1. **The neck** (above).
2. **The visemes in the scenes are pixar-acting's** (amplitude, "AI", mouthClose, the lead). I've told them the channel changes.
3. **The eyes** (row 4): a cornea highlight, a wet line on the lower lid, the lids' shapes (heavy-lidded subtext).
4. **The teeth:** a gum line and softer ends. The modiolus bulges look lumpy on a pucker (`CORNER.mod`).

## How to check

- **My worktree:** `<M>/pixar-face/wt`, with vite on `:5191` (`npx vite --port 5191 --strictPort --host 127.0.0.1` from inside it).
  - Sync it with `git -C <wt> fetch`, then save my edited files, `git checkout -- .`, `git checkout --detach origin/main`, and copy them back. A checkout refuses while my files differ from the new HEAD's.
  - Render against it with `--base http://127.0.0.1:5191`.
- **Offline tools** (`<M>/pixar-face/tools/`, run from inside the worktree with `npx tsx ../tools/<x>.mts`):
  - `lipx.mts [id] [res]`: keeper's lip-cross check, emulated. `RAND=200` fuzzes it.
  - `chin.mts`: the jaw against the lower teeth.
  - `bag.mts <id> dy dz ry rz rx`: the mouth's bag inside the head.
  - `headpos.mts <video> <ACTOR> <t,…>`: a free camera in front of a face.
- **Keeper's lip view:** `npx tsx tools/toyqa/lipview.mts book-01 22,39.8,101.6 <out> --base http://127.0.0.1:5191`.
- **The lab:**
  - The expressions: t 0–9, with `--q '&who=felix'`.
  - The visemes: t 10–19, with `--q '&fov=10&dy=-0.085'`.
  - The corners: `&fov=6&dy=-0.1&dx=0.04`.
- **QA:** `npx tsx render/toy-qa.ts --video book-NN --out <dir> --crops 0 --base http://127.0.0.1:5191 --jump 0 --kinds skin-through,cloth-through,iris-hidden,teeth-through,lid-through,lip-cross,penetration,self`. That's about 20 minutes for 01, 8 for 14 and 10 for 16.
