# Sweep 10: the shared look (look lead)

Branch `mv10-look` (from `origin/mv9-base`), worktree `out/wt-mv10-look`, dev server 5590.
Files: `src/cinema/cinema.ts` (the renderer), `src/cinema/look.glsl.ts` (new: every sweep 10 shader lives here, so `post.glsl.ts` and the default path stay untouched).

## RESUME HERE

State at the last push: see "Gated head" below; anything listed under "Built, not yet proven" compiles (`npx tsc --noEmit -p .` clean) but has no proof frames yet.

Next steps, in order:
1. Grounding (`ao`, `contact`): confirm the two-pass version shows no stipple on `gohard-3d` 80.26 (`--q '&lookdev=ao:0.8,contact:0.7'`, and `groundView:true` to see the term alone), then proofs on three films, 16:9 and 9:16, into `out/review/mv10/look/` and a two-second clip.
2. Soft lights (`cin.softLight(light, radius)`; debug `&lookdev=softlights:0.3`): first run, then proofs.
3. Optics (`film`, `bloomThreshold/Knee/Falloff`, `halo`, `grainRate/Size/Soft/Mids`): first run (watch the console for `look patch not found` and GLSL errors), then proofs.
4. Default hash after every change: `Q9=34.49 Q17=120.18 Q12=54.58 bash $S/hash.sh <tag>` and diff against the baseline (table below). `hash.sh` renders the five frames below at 1920x1080 through `render/frames.ts` and prints `shasum` of each PNG.
5. Then the next batches: `kit/env.ts` (procedural environments for reflections), `kit/surface.ts` (material detail), lyric type materials, DOF fill.

Baseline hashes (default path, `origin/mv9-base`, 1920x1080, first 12 hex of sha1):

| frame | sha |
|---|---|
| gohard-3d 80.26 | af1fa41e1175 |
| hopes-3d 69.82 | 213c49bd8f43 |
| ladder-3d 120.18 | d6f8a1b3d3cd |
| quiz-3d 34.49 | 5f7b9e062cdd |
| world-3d 54.58 | 65481ec66c1e |

## Gated head

None yet. The first push is work in progress: the default path is designed to be byte-identical (every new field is optional and undefined by default, so the default GL calls and shader programs are the ones on `mv9-base`), and it hashed identical once on an earlier revision; the re-run on this revision is step 4 above.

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

How a film switches an option on: either once for the whole film, `cin.filmLook = { ... }` (laid on top of the default grade every frame, before the section's `update`), or per shot in a section's `update`, `cin.grade.ao = 0.7`. To look without editing a film: add `&lookdev=key:value,key:a/b/c` to the studio URL, or `--q '&lookdev=...'` to `render/frames.ts`.

| option | call | values | cost | status |
|---|---|---|---|---|
| Ambient occlusion | `grade.ao` (0..1), `aoRadius` (world units, 0.6), `aoTight` (0.22), `aoTint` ([0,0,0]), `aoKeep` ([2.5,6]: luma range where hot pixels are left alone) | start 0.7 | two full-screen passes per sub-frame | built, proof pending |
| Contact shadows | `grade.contact` (0..1), `contactLength` (world units, 0.25), `contactLight` (a light or a world position; default: the brightest shadow-casting light) | start 0.6 | in the same passes as `ao` | built, proof pending |
| Soft lights | `cin.softLight(light, radius)` once at build; radius in world units (the light's size) | 0.15 to 0.5 | a shadow-map redraw per sub-frame | built, not yet run |
| Film curve | `grade.film` (0..1 mix from AgX), `filmContrast` (1.35), `filmDesat` (0.6) | 1 | none | built, not yet run |
| Keyed bloom | `grade.bloomThreshold` (0.8), `bloomKnee` (0.45), `bloomFalloff` (1) | | none | built, not yet run |
| Halation | `grade.halo` (0..1), `haloTint` ([1,0.3,0.1]), `haloRadius` (1) | 0.15 to 0.35 | one quarter-res pass | built, not yet run |
| Grain | `grade.grainRate` (changes per second, 12; 0 = still), `grainSize` (px, 1), `grainSoft` (0..1 crossfade), `grainMids` (0..1: weight to the mids) | | none | built, not yet run |

Per-film recommendations: to come with the proofs.

## Log

- Window 1: the audit, the design, `look.glsl.ts` and the `cinema.ts` hooks (grounding, soft lights, film curve, keyed bloom, halation, grain). First grounding test on `gohard-3d` 80.26: pieces sit on the board and wall seams gain depth, but the single-pass version stippled (dotted rings on the cream pieces). Rebuilt as two passes (a 4x4 ordered rotation, then a 4x4 depth-aware average, shifted half a pixel by sub-frame parity).
- Window 2 (short): the record and the first push.
