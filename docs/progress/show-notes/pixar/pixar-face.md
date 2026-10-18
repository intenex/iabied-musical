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

- `161d5264`: **the creases, broad and soft** (`WRK_*`, about 3× wider). Each side's weight blends across the middle, and the knit's pull to the middle stops at the middle (crossing it, the sides folded over into a hairline up the forehead).

## Window 3 (2026-10-18, 02:00-07:00 UTC)

- `76097ac1` (+ pixar-body's `13562a80` in character.ts): **one neck.**
  - The head has no neck stub (`NECK_JOIN.stub` false). The neck piece rises into the head (`top`, `topR`) and is skinned between the neck and head bones (`blend`), so where it enters the head's underside (a clean crease, the jaw line over the throat) never moves on the head. Checked: its top stays inside the head at every turn (`<M>/pixar-face/neck/cover.mts`), 06's head turns QA clean for the neck.
  - Its shade under the head is baked, `toyShade` (materials.ts), and it takes no shadow map (the chin's texels drew a jagged wedge down the throat). Its occlusion is smooth in the distance to the head (`ao`, `aoFade`).
  - Tried and dropped: a fillet from the neck onto the head (cut where it lies on the head's skin, its edge sparkled and opened a crack onto the inside of the neck).
  - Skin colour (materials.ts): Felix's "pewter/lavender" band under the jaw was the moon's blue DIRECT light on the strip the lamp doesn't reach (found by zeroing the light terms). `SKIN_COOL` brings a cool direct light on skin back toward the skin's hue; `SKIN_WARM` (the predecessor's patch) for the indirect; `STUBBLE_UNDER`, `SKIN_UNDER_SPEC` where the skin faces down; `JAW_UNDER` (sculpt-face.ts) shades the jaw's underside.
  - The brow bridge (critic r6, 16 31.4-32.1): `BROW.bridge` (browDown squeezed a crease across the bridge) and the knit's creases as bells (`WRK_KNIT_W`).
- `b64878a7`: **the neck round and graded** (the director: "a paper cutout"): `NECK_ROUND` darkens it toward its sides as they turn from the lens (its toyShade carries a +2 mark), the occlusion deepest at the crease and fading over 4 cm.
- The r6 "grey slab" on Felix's temple in the rub is the hand's cast shadow (keeper softened the pendant's shadow); the r6 "mouth interior under the jaw" (19) was the old stub and the pewter band.

## Parked at the 23:00 UTC wrap-up (nothing uncommitted in the shared tree; the neck items below are DONE in window 3)

- **The neck is mauve in shadow** (critics r3, r4; keeper measured it: hue 348° against the cheek's 16°, at 16 24.04). It's the light: the neck sits in the head's shadow under a blue room.
  - Tried: `<M>/pixar-face/wip/skin-warm.patch` (a `TOY_SKIN` define; the indirect diffuse on skin pulled to its own hue, `SKIN_WARM`). It barely changed it.
  - So the blue also comes from the specular, the clearcoat and the sheen reflecting the room. Next: warm or damp those on skin where it's occluded or shadowed (e.g. scale `indirectSpecular` and the clearcoat by the AO, or tint them toward the albedo), or ask keeper for a warm under-chin bounce.
  - Measure against keeper's crops `<M>/pixar-keeper/neck16.png` and `neck01.png`, then have keeper re-run skin parity.
- **Stripes under Felix's jaw and on his throat** (critic r5: 01-june-enters still; the port strip at 94.19). pixar-body says they're in `neckField` (sculpt-face.ts, mine).
  - The close-up: `<M>/pixar-face/throat/book-01_0094.190.png`, a free camera from `tools/headpos.mts` (`DIST=0.7 TY=-0.12 DY=-0.1`).
  - The diagnosis: under the jaw, the head's neck stub (`headUnder`'s cone, radius 1.03→1.0 × neckR) and the neck piece (`neckField`, 1.0→0.97 × neckR) run parallel about 1 mm apart, so they interleave in stripes. The stub's end makes June's U seam.
  - The fix to try: make the two surfaces cross at an angle, not run parallel. Taper the stub inside the neck piece quickly below the jaw (e.g. 1.03 × nr at y −0.01, down to 0.85 × nr at −0.04): the change is then one clean line, ideally hidden in the jaw's shadow. Then match the shading across it (the neck piece's AO and colour against the stub's).
  - Check head turns at 06 2.9 and 7.5 s (the old note: the stub's foot swung out through the shirt).
  - Tried at the wrap-up and parked: `<M>/pixar-face/wip/neck-stub-taper.patch` (`NECK_STUB`: waist 1.03 × nr at y −0.006, foot 0.8 × nr at −0.045). It's worse: the stub becomes a bulb under the jaw, wider than the neck piece, with a step below it (`<M>/pixar-face/throat2/`). Also tried the other way round: the neck piece's top at 1.07 × nr, over the stub. Far worse: the two interleave in stripes all over the throat (`<M>/pixar-face/throat3/`). The neck piece rides the neck bone and the stub rides the head, so whenever the head turns they cross in a pattern; no radius makes two near-coincident surfaces safe.
  - Next, structurally: keep the stub at least 3 mm clear of the neck piece wherever it shows, with its end inside the collar. Or make the visible neck one mesh: the neck piece alone from the collar up into the jaw, with the head carrying no stub below the jaw's underside, and the junction hidden by the jaw's own overhang (`APPEAL.jawCut` gives it one now). Check head turns (06 at 2.9 and 7.5 s) and skin-through.
- **June's neck seam at the chest:** the head's neck stub ends in a U on the neck piece.
- **The lid discs** (the director at 5bcf6773): each lid shell shows its round outer edge as a skin-coloured disc round the eye (smile, laugh, angry, tired, skeptical). Blend the lids into the cheek and brow: maybe fade the lid's outer rim into the skin (an alpha or AO edge), shrink the shell's reach, or let the face skin cover the shell's edge.
- **The facepalm** (16, 45.8 and 46.25; critic r5, a MUST-FIX) is penetration, not draw order. No face material changes depthTest or renderOrder. The proud eyeball comes out through a palm laid on the face, and the fingertips go into the open mouth. Reported to main for pixar-acting / pixar-body (the hand's target sits about 1 cm off the face). Crops: `<M>/pixar-face/palm/pair.jpg`.

## The next gaps, in order

1. **The neck** and **the lid discs** (above).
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
