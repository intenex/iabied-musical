# ay3-masks: item 1, the six god masks (notes for whoever resumes)

**Job:** rebuild the six god masks (and the ch3/outro human mask) as true 3D sculpted heads at the shoggoth's level (`heroes/shoggoth.ts`), keeping every `poseMask` pose, the jaw, the eye glow and the API that sections call. Brief: `docs/progress/02-and-yet-r2-briefs.md` (## ay3-masks) and `docs/progress/02-and-yet-r2.md` item 1; the user's screenshot `docs/img/feedback/02-and-yet/01-god-avatars.webp`. The storyboard's redo note (`docs/storyboard-02.md` "Redo (2026-10)") says: accuracy first, nothing cartoonish, scale, darkness, heraldic rim light and glowing eyes make them divine.

## Run 3 goal (2026-10-05, director)
The masks go LIVE: finish the sculpt polish, three film rounds in both aspects with `--q '&masks3d=1'`, then flip `MASKS_3D` on by default, delete the old relief code, and tell the director the EDIT.md lines to change (EDIT.md is shared; the director edits it). Report each round to the director (SendMessage to "main") with frame paths.

## State
- **LIVE (2026-10-05):** the 3D heads are the default; the `?masks3d=1` flag, the old relief sculpts (`MASK_DEFS`, the relief `buildMaskGeometry`), the relief `maskMaterial()` and the mouth cavity card are deleted. `godtable.ts` builds every mask from `MASK3D`.
- 2026-10-05 first look at the lab (`scratchpad/ay3-masks/lab1/`): the first-pass sculpts are too simple and toy-like (scorpion = egg robot, whale = bell with a propeller, smallpox = woven brick with a smiley, redwood = egg under a cone hat, human = chubby egg). The material WIP (dark ground + god-metal lines that swell in the key light, a per-mask key lamp with a baked SDF soft shadow `aSh`, metalness, chased grooves, the hall reflected in gloss) is committed but the line work reads as wire on the tiger.
- **Decision: resculpt every head for accuracy** (in progress, one god per commit):
  - tiger: real tiger-head proportions; orange/black/white pattern carried by the paint, engraving fine and secondary.
  - redwood: a bark-column face (green-man), deep vertical fissures, foliage sprays for a crown, moss.
  - scorpion: a real scorpion seen from the front: flat carapace with the median eye pair on its tubercle, big chelae framing the face, the tail arching over, black chitin with UV-green fluorescence (scorpions really glow under UV).
  - whale: a SPERM whale head (not a rorqual as the brief said): the whale piece (`pieces.ts`), the card art and the lyric's brain gag (`copy.ts`, 7.8 kg) are all the sperm whale. Tell the director.
  - bacteria: a glassy bacillus with pili and a trailing flagella bundle, insides visible.
  - smallpox: the brick virion with mulberry surface tubules (the storyboard: "not a spiky ball").
  - human: a sleek classical porcelain face.

## Files
- `src/cinema/heroes/ay-masks.ts`: the SDF kit (`ell`, `cap`, `rbox`, `torusZ`, `smin`/`smax`, `frame`/`local`/`ellF`, `Stroke` 3D tapered polylines, `Marks2` 2D marking polylines, `march`), the tube builder, `buildMaskGeometry(S, label, key)` (meshSculpt + paint + cavity AO + key-lamp soft shadow + tubes merged), `maskMaterial3D` (shader per god, `KIND` 0 tiger … 6 human), `KEY_DIR`, the look-dev hook `MASK_DEV` / `devMatrix`.
- `src/cinema/songs/andyet/sections/table-masks.ts`: the OLD relief defs (`MASK_DEFS`, `buildMaskGeometry`) at the top; the NEW 3D sculpts below the `THE 3D MASKS (r2)` banner: `tiger3` … `human3` and the map `MASK3D` (keep `MASK3D` exported and LAST: godtable imports it, the dev server breaks for everyone if it goes missing). Each `Mask3D`: `sculpt()`, `eye`, `jaw`, `mouth`, `top`, `chainX`, `look` (`MaskLook`: colours, freq/lineK, gloss/shin, rimK, crevK, bump, key/keyK/keyCol, rigK, metal/metal2, chase, lineK2), `wave`.
- `src/cinema/heroes/godtable.ts` (mask parts only): `MASKS_3D`, `maskInfo()`, `mask3DGeometry()` (passes `look.key`), `makeMask`, `devUniforms()`, the dev branch in `update()`. `poseMask` and `MaskPose` unchanged; sections need no edits. The face centre always sits at `GT.maskY` whatever `top` is (top only sets the chain length).
- `src/cinema/labs/masks-lab.ts`: the look-dev lab (the gods' table alone, one view per second).

## Look-dev
- Lab: `npx tsx render/frames.ts --lab masks --video andyet-3d --q '&masks3d=1' --at 0,1,2,3,4,5,6,25 --out <dir>` (0 wide · 1–6 CAM.mask close-up per god · 7–12 three-quarter · 13–18 from below · 19–24 profile · 25 human wide · 26–31 human close-ups; t + .75 = laughing).
- Stable renders: snapshot build `npx vite build --outDir <scratch>/dist`, `npx vite preview --outDir <scratch>/dist --port 5261 --strictPort --host 127.0.0.1`, then `--base http://127.0.0.1:5261`. Quick look-dev iterations can use the shared dev server (5178).
- Scratchpad: `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/3977edae-7df7-43dd-a0db-bbbc85ed4d10/scratchpad/ay3-masks/`.
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.
- Film check (with the flag): `--at 2.5,5,8,10.5,13,16,24,27,31,36.2,46.8,52,81.6,150.9,154.8,170` and `--w 1080 --h 1920`.

## The medium (round 2, director 2026-10-05: ONE medium for the set)
- All seven are one commissioned set of carved temple masks: camphor wood carved with a gouge (`uTool`: cellular scallops in the bump), a black lacquer ground (`under`), the god's colour lacquer (`base`; white gesso `base2` for the pale parts), gold leaf on the high points (`giltHi`; thresholds on the mesh convexity `aCv`), wear (`wear`: colour rubbed through to the under-coat on ridges, the sharpest edges to bare wood, the leaf to its red bole), soot packed in the hollows (AO + concavity). Engraving is fine incised line work only (`lineW` ≈ 0.14–0.3): dark ink, or gold-filled (chinkin) where `ink` is brighter than the lacquer.
- Scorpion keels: mother-of-pearl inlay (raden, KIND 2 `aux`), iridescent, glowing a little in the god light. Bacteria: translucent lacquer over a glass cell; no mouth; its eyes are two glowing inclusions inside (`inclusions()` in the shader, at `BACT_EYE`). Human: white gesso (Noh), worn to an ochre under-coat.
- Light: the mask's own key lamp, pooled from above (`pool`: the lower half sinks into the dark); the table rig (`rigK` ≈ 0.02) and the god colour only in a tight rim and the eyes. Bacteria interior and membrane glow scale with `uLight` (dark when unlit).
- Look-dev: `?maskclay=1` clay, `?maskclay=2` convexity map (+ curvature percentiles in the console).

## Files
- `src/cinema/heroes/ay-masks.ts`: the SDF kit (`ell`, `cap`, `rbox`, `torusZ`, `smin`/`smax`, `frame`/`local`/`ellF`, `Stroke` 3D tapered polylines, `Marks2` 2D marking polylines, `march`), the tube builder, `buildMaskGeometry(S, label, key)` (meshSculpt + paint + cavity AO + key-lamp soft shadow + tubes merged), `maskMaterial3D` (shader per god, `KIND` 0 tiger … 6 human), `KEY_DIR`, the look-dev hook `MASK_DEV` / `devMatrix`.
- `src/cinema/songs/andyet/sections/table-masks.ts`: the OLD relief defs (`MASK_DEFS`, `buildMaskGeometry`) at the top; the NEW 3D sculpts below the `THE 3D MASKS (r2)` banner: `tiger3` … `human3` and the map `MASK3D` (keep `MASK3D` exported and LAST: godtable imports it, the dev server breaks for everyone if it goes missing). Each `Mask3D`: `sculpt()`, `eye`, `jaw`, `mouth`, `top`, `chainX`, `look` (`MaskLook`: colours, freq/lineK, gloss/shin, rimK, crevK, bump, key/keyK/keyCol, rigK, metal/metal2, chase, lineK2), `wave`.
- `src/cinema/heroes/godtable.ts` (mask parts only): `MASKS_3D`, `maskInfo()`, `mask3DGeometry()` (passes `look.key`), `makeMask`, `devUniforms()`, the dev branch in `update()`. `poseMask` and `MaskPose` unchanged; sections need no edits. The face centre always sits at `GT.maskY` whatever `top` is (top only sets the chain length).
- `src/cinema/labs/masks-lab.ts`: the look-dev lab (the gods' table alone, one view per second).

## Look-dev
- Lab: `npx tsx render/frames.ts --lab masks --video andyet-3d --q '&masks3d=1' --at 0,1,2,3,4,5,6,25 --out <dir>` (0 wide · 1–6 CAM.mask close-up per god · 7–12 three-quarter · 13–18 from below · 19–24 profile · 25 human wide · 26–31 human close-ups; t + .75 = laughing).
- Stable renders: snapshot build `npx vite build --outDir <scratch>/dist`, `npx vite preview --outDir <scratch>/dist --port 5261 --strictPort --host 127.0.0.1`, then `--base http://127.0.0.1:5261`. Quick look-dev iterations can use the shared dev server (5178).
- Scratchpad: `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/3977edae-7df7-43dd-a0db-bbbc85ed4d10/scratchpad/ay3-masks/`.
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.
- Film check (with the flag): `--at 2.5,5,8,10.5,13,16,24,27,31,36.2,46.8,52,81.6,150.9,154.8,170` and `--w 1080 --h 1920`.

## The material (2026-10-05, applies to every head)
- Region grounds: `base` (coat), `base2` (pale: white fur, throat, foliage), `inlay` (black: stripes, nose rim, ear backs), `gild` (polished metal: fangs, claws, plate edges). Tiger: `aux` = nose leather.
- Engraving: `ink` (line colour on the coat, default gild) and `ink2` (on the pale, default base2 × 0.1). A line brighter than its ground swells in the light (metal on lacquer, the shoggoth), a darker one swells in the shadow (ink on ivory, a banknote). So the engraving does the shading either way. Lines follow `P_FLOW1/2` (tiger: noise-warped contour slices on the head, along-the-lock lines on the ruff).
- Light: the mask's own key lamp (`key`, `keyK`, `keyCol`, with the baked SDF soft shadow) does the modelling; the table rig (`rigK`) must stay tiny (≈0.02) or the god's heraldic wash turns every coat its colour; the god colour lives in a tight back rim (`rimK`, fresnel⁴) and the eyes. Tubes (whiskers, flagella) get no rim.
- `?maskclay=1` renders plain clay (judge the form alone).

## Next step
Round 2 frames sent to the director (scratchpad `r2/`). Flag flipped and the relief code deleted in this commit; EDIT.md lines 67 and 91 sent to the director for rewording (EDIT.md is shared). NEXT: film round 3 on the default render (no flag) from a fresh snapshot build, both aspects, same times (+ the outro human-mask times 184, 190), check nothing regressed with the flag gone, then the final report. Known polish items if time allows: whale reads as a dark box from directly below (24, 27); the scorpion is small/dark at 46.8; human mask plain.

## When signed off
Flip `MASKS_3D` to default on (or remove the flag), delete the old relief code (`MASK_DEFS`, old `buildMaskGeometry`, `maskMaterial`, the cavity card), move the mid-file imports in table-masks.ts to the top, and ask the director to update `src/cinema/songs/andyet/EDIT.md` lines 55 and 79 (they say the sculpts are height fields).

## Commits
- 7774a8c: first pass of the 3D heads behind `?masks3d=1`.
- 203607d: the look-dev lab (`labs/masks-lab.ts`).
- b578313: material WIP: per-mask key lamp + baked soft shadow, metal/chase/hall reflections; tiger markings drawn as a 2D design (`Marks2`); look colours darkened.
- (this commit) the tiger resculpted (true profile, bridge, pads, layered ruff + back fringe, fang groove, tongue); the region/ink material; `?maskclay=1`.
- (this commit) the scorpion resculpted (threat display); `lineW` (widest line) in the material.
- (this commit) the whale as a sperm whale; the jaw hinge can be turned (`jaw.x`, `jaw.yaw`).
- (this commit) the redwood as a green-man bark column.
- (this commit) smallpox, bacteria and human resculpted; the human key comes from its fill.
- ad0baa5: round 2: one medium (carved, lacquered, gilt, worn temple masks); scorpion/whale/bacteria/smallpox reworked per the director's notes.
- 8838cc4: turned heads (`turned()`, `yaw`); scorpion three-quarters.
- (this commit) LIVE: flag removed, relief code deleted, dead material params removed.
