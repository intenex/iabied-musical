# Sweep 10: the shared look (look lead)

Branch `mv10-look` (from `origin/mv9-base`), worktree `out/wt-mv10-look`, dev server 5590.
Files: `src/cinema/cinema.ts` (the renderer), `src/cinema/look.glsl.ts` (new: every sweep 10 shader lives here, so `post.glsl.ts` and the default path stay untouched).

## RESUME HERE

Batch 1 is gated and pushed (see "Gated head"): grounding (`ao`, `contact`) and the film curve (`film`). Everything under "built, not yet proven" in the recipe table compiles and runs without shader errors (one combined smoke frame on `hopes-3d`), but has no judged proof yet, so film builders should wait for its batch.

Next steps, in order:
1. Proofs still owed for batch 1: a third film (quiz-3d 34.49 or icecream), a two-second clip of grounding for shimmer (`render/render.ts`, a moving shot), and the cost per frame against the baseline (time the same frame with and without `&lookdev=ao:0.7,contact:0.6`).
2. Soft lights (`cin.softLight(light, radius)`; debug `&lookdev=softlights:0.35`): it runs, but gohard 80.26 has no clear cast shadow to judge and the tiles came out a little brighter with it on; find out why (the light's mean position should not move) on a shot with a hard shadow edge, then proof.
3. Optics one at a time on a bright frame (world-3d 54.58, hopes-3d 69.82): `bloomThreshold/Knee/Falloff`, `halo` (tight, around hot cores), `grainRate/Size/Soft/Mids` (tone-weighted).
4. Default hash after every change: `Q9=34.49 Q17=120.18 Q12=54.58 bash $S/hash.sh <tag>` and diff against the baseline table below. `hash.sh` (in the session scratchpad; five `render/frames.ts` calls at 1920x1080 and `shasum`) is trivial to rewrite.
5. Then the next batches: `kit/env.ts` (procedural environments for reflections), `kit/surface.ts` (material detail), lyric type materials, DOF fill. Read `references.md` on main first (each shared section ends with "If you only do three things").

Baseline hashes (default path, `origin/mv9-base`, 1920x1080, first 12 hex of sha1):

| frame | sha |
|---|---|
| gohard-3d 80.26 | af1fa41e1175 |
| hopes-3d 69.82 | 213c49bd8f43 |
| ladder-3d 120.18 | d6f8a1b3d3cd |
| quiz-3d 34.49 | 5f7b9e062cdd |
| world-3d 54.58 | 65481ec66c1e |

## Gated head

`20a7f08f8` (batch 1: grounding and the film curve).

- `npx tsc --noEmit -p .` clean; no `look patch not found` and no shader errors in the console with every option on.
- Default path byte-identical: all five baseline frames hashed identical at `d868b596e`. `20a7f08f8` differs from it only inside `groundPass` (three lines: the unset reach), which runs only when `ao` or `contact` is above 0; the re-run of the five hashes on `20a7f08f8` is identical too.
- Not yet done for batch 1: the third film, the shimmer clip, the timed cost (step 1 above). One 9:16 pair is in (gohard).

## Audit: what the renderer does today

One frame = 8 sub-frames (shutter time + thin-lens aperture on a golden-angle spiral + R2 sub-pixel jitter) rendered into a half-float 4x MSAA target and averaged; then a glow overlay, a 7-mip bloom, and one final pass (aberration, bloom, tinted bloom called "halation", exposure, AgX, lift/gamma/gain, contrast, saturation, vignette, sRGB, the HUD, CRT, flash/fade, grain).

| area | today | gap | sweep 10 answer |
|---|---|---|---|
| Grounding | shadow maps only (PCF), no occlusion anywhere | objects float: no contact darkening under pieces, in creases, where props meet tables | `ao` + `contact` (depth-only, per sub-frame, accumulates clean) |
| Shadows | hard-edged PCF at one fixed softness; no penumbra growth | shadows read as CG stickers | `softLight`: the light moves across its own area per sub-frame, so the accumulation is a true penumbra (free: no extra passes) |
| Reflections | films that use Standard/Physical mostly have no environment, so metal and lacquer reflect black | brass, lacquer, glass look like plastic | next batch: `kit/env.ts` procedural PMREM rooms per medium |
| Material detail | flat roughness and colour on most props | surfaces have no scale cues | next batch: `kit/surface.ts` (triplanar bump, roughness breakup, clearcoat/sheen presets) |
| Tone curve | AgX minimal: soft, low contrast, desaturates highlights early | flat mids, weak whites | `film`: a filmic sigmoid with a real shoulder, mid-grey matched to AgX so exposure doesn't shift |
| Bloom | 7 mips of everything, no threshold | bloom greys the whole frame instead of keying on hot pixels | `bloomThreshold`, `bloomKnee`, `bloomFalloff` |
| Halation | a tint on the bloom, not a separate spread | no red-orange fringe around hot edges | `halo`, `haloTint`, `haloRadius` (true tent blur of the hot mip, added before the tone curve) |
| Grain | new noise every frame, luma-flat | sizzles in flat fields, same in shadows and whites | `grainRate`, `grainSize`, `grainSoft`, `grainMids` |
| DOF | thin lens through accumulation, 8 taps | steppy bokeh at wide apertures | later: DOF fill |
| Lyric type | flat emissive | not part of the shot's light | later: opt-in type materials with a highlight crossing the sung word |

## Recipe table

How a film switches an option on: once for the whole film, `cin.filmLook = { ao: 0.7, contact: 0.6, film: 1 }` (laid on the default grade every frame, before the section's `update`), or per shot in a section's `update`, `cin.grade.ao = 0.7`. To look without editing a film: add `&lookdev=key:value,key:a/b/c` to the studio URL, or `--q '&lookdev=...'` to `render/frames.ts`. `&lookdev=groundView:true` shows the grounding term alone on grey.

| option | call | values | cost | status |
|---|---|---|---|---|
| Ambient occlusion | `grade.ao` (0..1.5); `aoRadius` (world units; unset = 0.06 x the focus distance, so it follows the shot's scale); `aoTight` (0.22 of the radius: the dark line at a contact); `aoTint` ([0,0,0]; a warm dark like [0.3,0.2,0.14] for paper and wood); `aoKeep` ([2.5,6]: scene-light range where hot pixels keep their light) | 0.7; 0.5 for flat paper and ink sets; up to 0.9 for toys and boards | two full-screen passes per sub-frame; to be timed | **gated (batch 1)** |
| Contact shadows | `grade.contact` (0..1); `contactLength` (world units; unset = 0.025 x the focus distance); `contactLight` (a light or a world position; unset = the brightest visible shadow-casting light) | 0.6 | inside the same passes | **gated (batch 1)** |
| Film curve | `grade.film` (0..1 mix from AgX to a filmic sigmoid, mid-grey matched so exposure holds); `filmContrast` (1.35); `filmDesat` (0.6: how fast highlights go to white) | 1; 0.6 for pale paper films whose whites are already near clip | none | **gated (batch 1)** |
| Soft lights | `cin.softLight(light, radius)` once at build; radius in world units (the light's size) | 0.15 to 0.5 | a shadow-map redraw per sub-frame | built, not yet proven |
| Keyed bloom | `grade.bloomThreshold` (0.8), `bloomKnee` (0.45), `bloomFalloff` (1) | | none | built, not yet proven |
| Halation | `grade.halo` (0..1), `haloTint` ([1,0.3,0.1]), `haloRadius` (1) | 0.15 to 0.35 | one quarter-res pass | built, not yet proven |
| Grain | `grade.grainRate` (changes per second, 12; 0 = still), `grainSize` (px, 1), `grainSoft` (0..1 crossfade), `grainMids` (0..1: weight to the mids) | | none | built, not yet proven |

Notes for film builders:
- Grounding needs depth: only what writes depth takes part (not additive sprites, not a shader void). Films that are mostly full-screen shaders (easy, grown, world, life) gain from `film` and the optics, not from `ao`.
- An invisible mesh that still writes depth will cast occlusion. If a dark patch appears from nowhere, look at it with `groundView:true` and set `depthWrite: false` on the culprit.
- `contact` picks the brightest shadow-casting light. In a shot with several, name the key: `cin.grade.contactLight = keyLight`.
- On a dark set (gohard's vault) `film: 1` takes the near-black walls down to black: start at `film: 0.6`, or keep 1 and set `filmContrast: 1.2`.
- `film: 1` raises contrast in the mids and holds the blacks; check each film's exposure and `contrast` after switching it on (a film that pushed `contrast` to fight AgX's flatness should come back toward 1).

Proofs (full size, before | after): `out/review/mv10/look/ground-gohard-80.26-before-after.jpg`, `ground-hopes-69.82-before-after.jpg`, `film-hopes-69.82-before-after.jpg`, `ground-film-gohard-80.26-916-before-after.jpg` (9:16, all three on).

Per-film recommendations: to come with the three-film proofs. First read: `film: 1` for every film; `ao` + `contact` for gohard, hopes, icecream, quiz, sixteen, andyet, pc, try, alarm (Standard/Physical materials with shadows).

## Wishes from film builders (for later batches)

- No. 06 (brass compass under a glass dome): an opt-in glass option (a coating tint and an inner reflection), and a per-material cap on what feeds the bloom (anisotropic brass rings mirrored the HDR moon and the bloom veiled the dial, so anisotropy was reverted). Plan: both in `kit/surface.ts` (a glass preset; `capLight(material, max)` that clamps the material's output before it reaches the accumulate), and `bloomThreshold` for the film-wide key.
- No. 11: a per-film environment map. Plan: `kit/env.ts`, the next batch.
- The reference researcher (`references.md` on main), in its order: the key light moved per sub-frame for true soft shadows (`cin.softLight`, built, to prove), contact occlusion (batch 1), tight halation around hot cores (`halo`, built, to prove), tone-weighted grain (`grainMids`, built, to prove).

## Log

- Window 1: the audit, the design, `look.glsl.ts` and the `cinema.ts` hooks (grounding, soft lights, film curve, keyed bloom, halation, grain). First grounding test on `gohard-3d` 80.26: pieces sit on the board and wall seams gain depth, but the single-pass version stippled (dotted rings on the cream pieces). Rebuilt as two passes (a 4x4 ordered rotation, then a 4x4 depth-aware average, shifted half a pixel by sub-frame parity).
- Window 2 (short): the record and the first push.
- Window 2: stipple gone with the two-pass grounding (gohard 80.26). On hopes 69.82 the fixed world-unit reach (0.6) blacked out the table-top set, so the unset reach now follows the focus distance; both films ground cleanly at `ao:0.7,contact:0.6`. The film curve alone on hopes: richer mids, held blacks, cleaner whites. All options together on hopes: no shader errors. Default hash re-run on the final code.
- Window 2, later: the five default hashes identical on `20a7f08f8`. A 9:16 pair on gohard with `ao`, `contact`, `film` on: the lyric reads, the pawns ground, the reds deepen; the black walls go to black at `film: 1` (the note above).
