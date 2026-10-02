# ay3-masks: item 1, the six god masks (notes for whoever resumes)

**Job:** rebuild the six god masks (and the ch3/outro human mask) as true 3D sculpted heads at the shoggoth's level (`heroes/shoggoth.ts`), keeping every `poseMask` pose, the jaw, the eye glow and the API that sections call. Brief: `docs/progress/02-and-yet-r2.md` item 1; the user's screenshot `docs/img/feedback/02-and-yet/01-god-avatars.webp`.

## State at handoff (2026-10-02, session ended on the usage limit)
- **Everything is behind a flag: `?masks3d=1`.** Without it the film still renders the OLD relief masks, so nothing in the released look has changed. The flag is `MASKS_3D` near the top of `heroes/godtable.ts`.
- First pass of all seven sculpts is built and renders. Build cost: about 1–3 s per head, about 14 s for all seven at page setup (bridge already takes 17 s).
- Not yet reviewed in the film shots. Only look-dev renders so far (`scratchpad/ay3-masks/dev1..3`, not committed).

## Files
- `src/cinema/heroes/ay-masks.ts` (new): the SDF kit (`ell`, `cap`, `rbox`, `torusZ`, `smin`/`smax`, `frame`/`local`/`ellF`, `Stroke` = tapered polylines for carved stripes, `march` = project onto a surface), the tube builder (whiskers, flagella, roots), `buildMaskGeometry` (meshSculpt + paint + mesh-curvature cavity AO + tubes merged), `maskMaterial3D` (shader per god, `KIND` define 0 tiger … 6 human), and the look-dev hook `MASK_DEV` / `devMatrix`.
- `src/cinema/songs/andyet/sections/table-masks.ts`: the OLD relief defs (`MASK_DEFS`, `buildMaskGeometry`) are still at the top. The NEW 3D sculpts are appended below the `THE 3D MASKS (r2)` banner: `tiger3`, `redwood3`, `scorpion3`, `whale3`, `bacteria3`, `smallpox3`, `human3`, and the map `MASK3D` (keep `MASK3D` LAST in the file: godtable imports it, and the dev server breaks for everyone if it goes missing). Each `Mask3D` has `sculpt()` (SDF + `paint()` + tubes), `eye` (x, y, z, r, yaw, tilt, aspect, pupil), `jaw` (hinge y, z, max radians), `mouth` (y, lip z, glow), `top`, `chainX`, `look` (colours, engraving freq/lineK, gloss/shin, rimK, crevK, bump), `wave`.
- `src/cinema/heroes/godtable.ts` (mask parts only): `MASKS_3D`, `maskInfo()` (top, chainX, eye incl. z for HUD eye points), `mask3DGeometry()` cache, `makeMask(id, key, …)` builds either kind, `devUniforms()`, the dev branch in `update()` that hides the rest of the table, eye z now used in `maskRest`/`humanRest`/`poseMask`. `poseMask` itself and the `MaskPose` API are unchanged; sections need no edits.

## Paint channels (per vertex) and shader
- `aMat` = (inlay, gilt, eye, mouth), `aMat2` = (secondary, flow1, flow2, flowMix), `aExtra` = (jaw weight, waveU, waveSeed, aux), `ao`.
- `aux`: redwood = moss amount, scorpion = lateral-eye glow (not yet used in the shader), bacteria = membrane (see-through insides via the `interior()` march).
- Jaw: vertex shader hinge about x at (`jaw.hinge`, `jaw.z`), angle `uJaw * jaw.max * aJaw`. The mouth is a carved slot into a "cave"; the cave walls are painted `mouth` and glow `uCol * uLight * uJaw` (replaces the old cavity card; `cavity` mesh is hidden in 3D mode).

## Look-dev
`npx tsx render/frames.ts --video andyet-3d --at 8 --out <dir> --q '&masks3d=1&maskdev=all'`
- `maskdev=tiger` (or a comma list, or `all`) floats those masks in front of the active camera, at the camera's focus distance unless `&maskdist=N`; the rest of the god table is hidden. `&maskyaw= &maskpitch= &masklight= &maskfill= &maskjaw=0..1 &maskopen=0..1`.
- t=8 (the wide crane) has a far focus; t=2.5 focuses at ~0.5 m (useless); t=24 has a near focus (masks blurred) and the thrones in front.
- Film check (with the flag): `--at 2.5,5,8,10.5,13,16` and the later mask shots `36.2,46.8,52,81.6,150.9,154.8,170` (+ `--w 1080 --h 1920`). Before frames: `scratchpad/ay3-masks/before/` (landscape).

## Known issues / next steps (in order)
1. Render the t=8 `maskdev=all` lineup (last render was in flight) and LOOK. Fixed just before handoff, not yet seen: mouth paint test (was painting a dark band across every face; now `Math.abs(slotD) < eps`), AO (SDF probes shortened, mesh-curvature cavity added; the old long probes showed primitive seams on the human).
2. Tiger: muzzle/whisker pads too bulbous (plush look); ruff tufts read as flat cards (thicken, layer more smaller tufts); stripes too faint (radii ~1.6×, deeper); radial fur engraving too busy (lower lineK or freq); whiskers render orange (paint them pale: lower gilt).
3. Redwood: egg-shaped; make it a column (less top taper), deeper bark fissures, a more carved face; moss not visible yet.
4. Scorpion: not yet seen clearly; check tail arch, pincers, plates, lateral eyes (add `aux` glow in the shader for KIND 2).
5. Whale: reads; check baleen when the jaw opens, the eye, the overall blue intensity.
6. Bacteria: reads well; flagella look like cartoon antennae/legs: longer, thinner, more of them, trailing back; make the membrane more see-through.
7. Smallpox: not yet seen clearly; check lattice, grin, teeth.
8. Human: forehead too tall/egg-like; check lids and the mouth after the fix.
9. Then the film rounds (both aspects) against `docs/img/bar/` and the shoggoth: exposure vs the old masks, the rim at the wide (screenshot framing), laughs (v1 52 s smallpox, bridge 150.9 s, ch3 154.8 s), recoil (81.6), peer (24–31).
10. When signed off: flip `MASKS_3D` to default on (or remove the flag), delete the old relief code (`MASK_DEFS`, old `buildMaskGeometry`, `maskMaterial`), move the mid-file imports in table-masks.ts to the top, and ask the director to update `src/cinema/songs/andyet/EDIT.md` lines 55 and 79 (they say the sculpts are height fields).

## Commits
- (this handoff commit) first pass of the 3D heads behind `?masks3d=1`.
