# ay3-human notes: r2 items 5 and 6 (the modern human)

## Done (first commit: see `git log -- src/cinema/heroes/pieces-human.ts`)
- **New hero `src/cinema/heroes/pieces-human.ts`**: a slim modern person carved like the other pieces (pieceMaterial family: hall reflections, crevice patina, glow rim, brain glow). Ivory skin, bone-porcelain shirt (collar stand + points, placket, buttons, cuffs, armhole seams), navy trousers with engraved bone pinstripes over twill, pressed crease, hem break, front pocket slits, gold-buckled leather belt, black derby shoes on welted soles, short dark hair with a side part and sideburns, eyebrows, inlaid irises and drilled pupils.
  - Three SDF sculpts (`bodySculpt` 1.2 mm, `headSculpt` and `handSculpt` 0.6 mm; right hand = mirror), skinned to one 17-bone rig (`HUMAN_J`). Meshed once per page (~3.5 s, ~160k verts; logs `[pieces] modern human meshed`).
  - Regions: every primitive is tagged (skin/shirt/trousers/hair/shoe/belt/gold/sole); `bakeRegions` stores per-vertex signed distance to each region boundary, the shader thresholds with fwidth, so edges stay crisp. Palette in `HUMAN_LOOK`.
  - AO baked against all parts together (`bakeAO`, `AO_SCALE`): small reach + soft strength, else the face goes black (the ape's 0.55-strength AO was why faces read dark).
  - Brain glow: own ellipsoid falloff `BRAIN_GLOW` (crown, kept off the face), wiring scale `uBrainScale 0.016`. `'brain'` anchor = `BRAIN_C`.
  - Stance `STANCE` (contrapposto, loose arms, breath, `headScale 1.08`), `sag`, `look` (new PieceParams field: head turn), `holding: 'tools'` = a book in the right arm (untested visually).
- **The swap (`withHuman`)**: `Piece('ape')` now holds both figures. `evolve` < `HUMAN_SWAP.from` (0.72) = ape; 0.72–0.97 = a Cherenkov seam (`SEAM`) climbs feet→crown, human below / ape above (both materials double-sided, the cut filled with light); ≥ 0.97 = human only. So every `evolve: 1` caller (ch1 tail, v2, ch2, bridge statues, ch3, outro) gets the modern human with no change to their files. Anchors blend across the swap. In ch1 the swap lands in the iron→Moon dash, ~77.24–77.47 s.
- **pieces.ts** (surgical): imports `withHuman`, `BUILD.ape = () => withHuman(buildApe())`, an export block of shared helpers, `look?` in PieceParams, header doc.
- **ch-one.ts**: `NOW_FACE = 0.75` — on the last step onto NOW the human turns to face the ape-god's seat, so the recoil wide and the tail push see the face.
- **v2-river.ts**: the human casts the board's shadow (it has no base there).
- **v2-power.ts**: beams start at the human's `anchor('brain')` (was a fixed 0.66).

## Round 5–6 (2026-10-05, resumed)
- Face: equal thirds (chin up 1.8 mm), wider head (+5%), thicker neck, eyes = paler white + warm brown iris + pupil inlaid in the shader (`EYE_LOOK`; no drilled pupil), brows = thin arches on the brow ridge (`BROW`), nostrils tucked under the tip. Body: elbow-crook cut removed (read as a slash), knees flatter.
- Brain glow `BRAIN_GLOW.base` 0.1 (wiring over dark hair, not a blue cap). v2-river `HUMAN_THINK` 0.45 (was 0.6).
- The swap in ch1 is now timed by ch-one's `HUMAN_SWAP_T` (from "done" + 0.04 to the Moon landing − 0.02 = 76.86–77.62) via the new `PieceParams.human` (0..1, overrides evolve's swap). The seam climbs over ~0.75 s instead of 0.23 s. Other callers still use `evolve` (HUMAN_SWAP).
- Renders this session: scratchpad `c5056e79-…/scratchpad/ay3-human/r5` (before these fixes), `r6`.

## In progress / next (in order)
1. LOOK at the round-4 renders (not yet reviewed): `/private/tmp/claude-501/-Users-intenex-Dropbox-code/2c15b3d9-b642-4358-b4d8-a7d4457c6133/scratchpad/ay3-human/r4/` — 88.3 (face close-up, new mouth mound + bigger iris), 96.5 (v2 full figure), 77.2–77.62 (the swap). Check the swap reads and has no holes/ghosts at 12 fps.
2. Face at the ch1 tail close-up (88.3) is still the weakest: round 3 read cartoonish (muzzle/mustache shadow, dot eyes). Round 4 added a muzzle mound and quieter lips. If still weak, consider ending the tail push a little wider / more 3/4 (camera in ch-one 'tail' branch: `near = head + (0.05, 0.03, 0.14)`), so the glowing crown leads and the face is smaller.
3. Portrait pass (`--w 1080 --h 1920`) at 77.4, 81.6, 85.5, 88.3, 96.5, 111.8.
4. Check other evolve:1 shots: ch2 123.6 (yaw π, may face away), bridge 126.5 and statues 143.0 (marble skin over the human; book for 'tools'), ch3 170, outro 188.
5. v2-power 111.8: the glow rim (gold) over dark trousers reads as a gold wireframe; consider lowering `glow` there or accept.
6. v2-river shadow: confirm it actually shows (key light frustum `aimKey` half 0.9).
7. Update `src/cinema/songs/andyet/EDIT.md` (v2 line still says "the human = ape piece at evolve: 1"; add a recipe: "change the human's look → pieces-human.ts HUMAN_LOOK / sculpt").
8. Before/after frames: before = `.../scratchpad/ay3-human/before/` (+ `before/p/` portrait).

## Review commands
```
npx tsx render/frames.ts --video andyet-3d --at 77.3,77.36,77.42,81.6,85.5,88.3,96.5,111.8 --out <dir>
npx tsx render/frames.ts --video andyet-3d --at 77.4,81.6,88.3,96.5,111.8 --w 1080 --h 1920 --out <dir>
```
Key times: ch1 run 73.2–77.68 (swap ~77.24–77.47), recoil wide 81.35–81.92, tail push 82.74–89.26, v2 human 95.28–97.84, power 110.65–113.2, ch2 NOW 123.3, bridge S1 124–128.6, statues 141.9–144, ch3 154–173, outro 184–194.

## Known issues
- Debug-only `export` on `humanGeometry`/`bodySculpt`/`headSculpt`/`handSculpt` (used by node probes; harmless).
- The shader patch relies on pieceMaterial's exact GLSL lines; `need()` logs `[pieces-human] shader patch ... not found` if pieceMaterial changes.
