# ay3-masks: item 1, the six god masks (notes for whoever resumes)

**Job:** rebuild the six god masks (and the ch3/outro human mask) as true 3D sculpted heads at the shoggoth's level (`heroes/shoggoth.ts`), keeping every `poseMask` pose, the jaw, the eye glow and the API that sections call. Brief: `docs/progress/02-and-yet-r2-briefs.md` (## ay3-masks) and `docs/progress/02-and-yet-r2.md` item 1; the user's screenshot `docs/img/feedback/02-and-yet/01-god-avatars.webp`. The storyboard's redo note (`docs/storyboard-02.md` "Redo (2026-10)") says: accuracy first, nothing cartoonish, scale, darkness, heraldic rim light and glowing eyes make them divine.

## Run 3 goal (2026-10-05, director)
The masks go LIVE: finish the sculpt polish, three film rounds in both aspects with `--q '&masks3d=1'`, then flip `MASKS_3D` on by default, delete the old relief code, and tell the director the EDIT.md lines to change (EDIT.md is shared; the director edits it). Report each round to the director (SendMessage to "main") with frame paths.

## State
- **Still behind the flag `?masks3d=1`** (`MASKS_3D` near the top of `heroes/godtable.ts`). Without it the film renders the OLD relief masks.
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

## Next step
Resculpt the tiger (`tigerSculpt` in table-masks.ts) for accuracy and a painted orange/black/white pattern with fine engraving; LOOK in the lab at views 1, 7, 19 (+ 1.75 laugh); commit; then the scorpion, whale (sperm), redwood, smallpox, bacteria, human in that order.

## When signed off
Flip `MASKS_3D` to default on (or remove the flag), delete the old relief code (`MASK_DEFS`, old `buildMaskGeometry`, `maskMaterial`, the cavity card), move the mid-file imports in table-masks.ts to the top, and ask the director to update `src/cinema/songs/andyet/EDIT.md` lines 55 and 79 (they say the sculpts are height fields).

## Commits
- 7774a8c: first pass of the 3D heads behind `?masks3d=1`.
- 203607d: the look-dev lab (`labs/masks-lab.ts`).
- (this commit) material WIP: per-mask key lamp + baked soft shadow, metal/chase/hall reflections; tiger markings drawn as a 2D design (`Marks2`); look colours darkened.
