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

## Round 7–10 (2026-10-05, resumed; committed in the round-11 commit)
- Collar carved with the head at 0.6 mm (`COLLAR` band: a tilted stand round the neck, open at the front; `LEAF`: two leaves laid onto the shirt's surface, `collarLeaf`). The body only cuts the neck hole.
- Eyebrows painted in the shader on the brow ridge (`BROW`, `BROW_LOOK`), not sculpted (sculpted ones read as a slash).
- Per-region glow rim (`Look.glow`): low on trousers/shoes/belt/hair, so the gold rim doesn't read as a wireframe on dark cloth (v2-power 111.8).
- Flatter chest, slightly wider waist, smaller deltoids, thicker neck. v2-river `HUMAN_THINK` 0.3.

## Round 11–12 (2026-10-05, this session)
- **Bug fixed:** `sdTri2` never reported "inside" (its sign test was inverted), so the collar leaves had never existed (the round-10 "bib" was a smin artefact). Fixed; the leaves now show.
- **Open-neck shirt:** the top button undone. `OPEN_NECK` = a V cut down the shirt front in the body (`openNeckCut`), filled with skin carved with the head (`openNeckSkin`: the shirt's surface pushed in by `inset`, kept to the V grown by `margin`). The band opens wider at the front (`COLLAR.open` 0.5) and the two leaves (`LEAF`) spread from its ends to points on the chest. Placket and buttons start at the V's bottom.
- **Face, painted like a porcelain figure:** lips (`LIPS`: a bowed upper lip, fuller lower lip, rose), a little warmth in the cheeks (`BLUSH`), an upper lash line on each eye (`LASH`). Ears: a smaller bowl and a low forward opening instead of a cup.
- Reviewed both aspects: 77.3/77.4 swap, 81.6, 85.5, 88.3, 96.5, 111.8, 123.6, 143.0, 188 (r12c, r12cp). All read as a modern person; 126.5 and 170 don't show the human.

## Round 13–14 (director's notes on 88.3, 2026-10-05)
- **Brain glow** = faint threads inside the hair, weighted to the crown, gone before the hairline/temples/ears, paler blue (`BRAIN_GLOW`: c/r crown falloff, fade above the hairline, side fade, thin, strand = follows the hair grooves, col). Hair: finer combed strands (`HAIR_COMB`), lower sheen, subtler grooves.
- **Neck and jaw:** a thicker neck (cone 0.0134/0.0124, nape, throat, neck muscles), the head sits lower on it (`STANCE.neckDrop` 0.0035, a rig offset on the head bone), a wider jaw with a jaw angle and a broader chin, a fuller trapezius. Collar band, neck hole, V and leaves resized round the thicker neck.
- **Skin:** less yellow base (0xeed6c4), a soft sheen on forehead/nose bridge/cheekbones and a faint cool rim (`SKIN_MODEL`), a painted catchlight in each eye (`CATCH`), wider eye opening, smaller iris with a lighter middle and darker ring (`EYE_LOOK.ring`), lips more defined (`LIPS`).
- **Shirt:** soft folds (`SHIRT_FOLDS`: a shoulder drape, two armpit pulls, drape over the belt); the weave at lower contrast and fading sooner (no moiré).
- **Bug fixed:** the collar leaves' and V-skin SDFs returned the xy distance only far from their triangle, so the occlusion bake saw phantom geometry in front of the chest (dark blotchy shirt front). Now exact.
- Renders: r14e (16:9) / r14ep (9:16): 77.3/77.4, 81.6, 85.5, 88.3, 96.5, 111.8, 123.6, 143.0, 188.
- 96.5's lyric line crossing the trousers is v2.ts's `lyrics()` placement (not mine): told the director.

## Round 15 (director's last notes; the final round)
- Shirt folds are now few broad raised ridges (convex, blended wide: one tension fold from the armpit, two over the belt), no troughs; shirt cavity 0.25. The chest reads clean in 9:16 (r15p/chest2.png: before above, after below).
- Face: skin cavity 0.22 and fine AO 0.1 (the moustache-like smudge under the nose is lifted), the forehead sheen smaller and lower, the hairline down (`HAIRLINE.frontY` 0.4518) so the face sits in thirds at 88.3's angle.
- Renders: r15 / r15p at 81.6, 88.3, 96.5. The director's EDIT.md rows (a–h) were sent in the round-14 report and the director is applying them.

## Status
Done: items 5 and 6 signed off by the director after round 15. Nothing open. (96.5's lyric placement over the trousers is the director's, in v2.ts.)

## Review commands
```
# own snapshot (other builders hot-reload the shared 5178):
npx vite build --outDir $S/dist && npx vite preview --outDir $S/dist --port 5262 --strictPort --host 127.0.0.1
npx tsx render/frames.ts --video andyet-3d --base http://127.0.0.1:5262 --at 77.3,77.36,77.42,81.6,85.5,88.3,96.5,111.8 --out <dir>
npx tsx render/frames.ts --video andyet-3d --base http://127.0.0.1:5262 --at 77.4,81.6,88.3,96.5,111.8 --w 1080 --h 1920 --out <dir>
```
Scratchpad (this session): /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/3977edae-7df7-43dd-a0db-bbbc85ed4d10/scratchpad/ay3-human ($S); r11 = the committed round-7–10 state; r12c/r12cp = round 12; r14e/r14ep = round 14; r15/r15p = round 15 (final).
Key times: ch1 run 73.2–77.68 (swap ~77.24–77.47), recoil wide 81.35–81.92, tail push 82.74–89.26, v2 human 95.28–97.84, power 110.65–113.2, ch2 NOW 123.3, bridge S1 124–128.6, statues 141.9–144, ch3 154–173, outro 184–194.

## Known issues
- Debug-only `export` on `humanGeometry`/`bodySculpt`/`headSculpt`/`handSculpt` (used by node probes; harmless).
- The shader patch relies on pieceMaterial's exact GLSL lines; `need()` logs `[pieces-human] shader patch ... not found` if pieceMaterial changes.
