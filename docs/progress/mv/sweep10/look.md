# Sweep 10: the shared look (look lead)

## Recipe (film builders: read this section; use only what is marked gated)

Every option is off by default: a film that sets nothing renders exactly the frames it rendered before.

**How to switch an option on**
- For the whole film, once at build: `cin.filmLook = { ao: 0.7, contact: 0.6, film: 1 }`. It is laid on the default grade every frame, before the section's `update`.
- For one shot, in the section's `update`: `cin.grade.ao = 0.7` (the grade is reset every frame, so set it every frame the shot runs).
- To look without editing a film: add `&lookdev=ao:0.7,contact:0.6,film:1` to the studio URL, or `--q '&lookdev=...'` to `render/frames.ts`. Vectors are `a/b/c` (`aoTint:0.3/0.2/0.14`). `&lookdev=ao:0.7,groundView:true` shows the grounding alone on grey.

**Gated options (batch 1, on main since `7f76f4405`)**

| option | call | start value | notes |
|---|---|---|---|
| Ambient occlusion | `grade.ao` (0..1.5) | 0.7 (0.4 to 0.5 on dark props and on flat paper sets; up to 0.9 for toys and boards) | `aoRadius` in world units (unset: 0.06 x the focus distance, so it follows the shot's scale; set it to pin it through a focus pull). `aoTight` (0.22: the dark line at a contact, as a fraction of the radius). `aoTint` ([0,0,0]; a warm dark like [0.3,0.2,0.14] reads as bounce on paper and wood). `aoKeep` ([2.5,6]: scene-light range where hot pixels keep their light) |
| Contact shadows | `grade.contact` (0..1) | 0.6 | `contactLength` in world units (unset: 0.025 x the focus distance). `contactLight`: a light or a world position. Unset, it takes the brightest visible light with `castShadow`; with no such light it does nothing (quiz 34.49), so name the key: `cin.grade.contactLight = keyLight` |
| Film curve | `grade.film` (0..1: a mix from the old curve to a filmic one with a real shoulder; mid-grey holds) | 1 (0.6 on dark sets and on pale paper films) | `filmContrast` (1.35; 1.2 is gentler in the blacks). `filmDesat` (0.6: how fast highlights go to white) |

**Which films gain from what** (counted in each film's own folder; shared heroes are not counted, so check with `groundView:true`: if the view shows your objects in grey with dark creases, grounding works on that shot)

| No. | id | class | use |
|---|---|---|---|
| 01 | easy-3d | shader-only | `film` |
| 02 | andyet-3d | mesh | `ao`, `contact`, `film` |
| 03 | grown-3d | shader-only (a few meshes) | `film`; `ao` only where `groundView` shows it |
| 04 | gohard-3d | mesh | `ao`, `contact`, `film: 0.6` (dark set) |
| 05 | icecream-3d | mesh | `ao`, `contact`, `film` |
| 06 | nest-3d | mostly shader, some meshes with shadows | `film`; `ao` where `groundView` shows it |
| 07 | hopes-3d | mesh | `ao`, `contact`, `film` |
| 08 | stick-3d | mixed (few materials of its own) | `film`; check `groundView` |
| 09 | quiz-3d | mesh | `ao: 0.5`, `contact` with `contactLight` named, `film` |
| 10 | sixteen-3d | mesh | `ao`, `contact`, `film` |
| 11 | mini-3d | mixed (meshes, no shadow lights of its own) | `ao`, `film`; `contact` needs `contactLight` |
| 12 | world-3d | shader-only | `film` |
| 13 | try-3d | mesh | `ao`, `contact`, `film` |
| 14 | pc-3d | mesh | `ao`, `contact`, `film` |
| 15 | gold-3d | mesh | `ao`, `contact`, `film` |
| 16 | alarm-3d | mesh | `ao`, `contact`, `film` |
| 17 | ladder-3d | mesh (few shadow lights) | `ao`, `film`; `contact` with `contactLight` named |
| 18 | shut-3d | mixed (few materials of its own) | `film`; check `groundView` |
| 19 | life-3d | shader-only (a few meshes) | `film`; `ao` only where `groundView` shows it |

**What to watch for**
- Grounding needs depth: only what writes depth takes part (not additive sprites, not a full-screen shader void).
- An invisible mesh that still writes depth casts occlusion. If a dark patch appears from nowhere, find it with `groundView:true` and set `depthWrite: false` on the culprit.
- On a dark prop whose only detail is a faint rim light in a recess (quiz's speaker ring), the occlusion sits right on that rim and the detail goes: use `ao: 0.4` to `0.5`, or `aoTint: [0.3, 0.3, 0.3]`.
- On a dark set (gohard's vault) `film: 1` takes near-black walls down to black: start at `film: 0.6`, or keep 1 with `filmContrast: 1.2`.
- After switching `film` on, check the film's own `exposure` and `contrast`: a film that pushed `contrast` to fight the old curve's flatness should come back toward 1.
- Judge every change at full size in 16:9 and 9:16; the lyric must read as before.

**Not gated yet: do not use** (in the code, run without errors, not judged): `cin.softLight(light, radius)`, `bloomThreshold`/`bloomKnee`/`bloomFalloff`, `halo`/`haloTint`/`haloRadius`, `grainRate`/`grainSize`/`grainSoft`/`grainMids`. Coming in batch 2, in this order: the depth of field's ghost copies (`dofFill`), a per-material bloom cap with halation and grain, a per-film environment with light cards, a glass option.

Proofs (full size, before | after) in `out/review/mv10/look/`: `ground-gohard-80.26-before-after.jpg`, `ground-hopes-69.82-before-after.jpg`, `film-hopes-69.82-before-after.jpg`, `ground-film-gohard-80.26-916-before-after.jpg` (9:16, all three on).

## RESUME HERE

Branch `mv10-look` (from `origin/mv9-base`), worktree `out/wt-mv10-look`, dev server 5590. Files: `src/cinema/cinema.ts` (the renderer), `src/cinema/look.glsl.ts` (every sweep 10 shader, so `post.glsl.ts` and the default path stay untouched).

Batch 1 (`20a7f08f8`) is merged to main as `7f76f4405`. Batch 2, one gated commit at a time, each reported to the director (`SendMessage` to `main`) with its sha:

1. **Depth of field ghost copies** (`grade.dofFill`). The lens is 8 pinhole renders on a spiral, so an out-of-focus object shows as 8 copies (No. 05's tubs at 32.3, `out/review/mv10/05/a1/pair_0032.300.jpg`; No. 11's pocket drop). Design: a fill pass per sub-frame that blurs each sub-frame by the gap between lens points (radius = 1.05/sqrt(n) of the circle of confusion at that pixel's depth, read from the depth texture grounding already has), so the 8 copies melt into one disc and what is in focus stays untouched. State: designed, being built (`LENS_FILL_FRAG` in `look.glsl.ts`, `fillPass` in `cinema.ts`, through a sanitised mip-mapped copy `rtMid`).
2. A per-material bloom cap; halation and grain judged (pairs and a two-second clip).
3. `kit/env.ts`: a per-film environment with light cards (soft window, warm bounce); an opt-in glass option.
4. Owed from batch 1: a third film's pair (quiz renders exist in the session scratchpad; findings are in the recipe), a two-second grounding clip for shimmer, the timed cost per frame (time the same frames with and without `&lookdev=ao:0.7,contact:0.6`).
5. Soft lights (`cin.softLight`): it runs and leaves the picture's level alone (gohard 80.26, equal patch means), but that shot has no hard shadow edge to judge; prove it on a shot with one.
6. Later: `kit/surface.ts` (material detail), lyric type materials.

Default hash after every change: render the five frames below at 1920x1080 with `render/frames.ts` and compare `shasum` (first 12 hex) to this table:

| frame | sha |
|---|---|
| gohard-3d 80.26 | af1fa41e1175 |
| hopes-3d 69.82 | 213c49bd8f43 |
| ladder-3d 120.18 | d6f8a1b3d3cd |
| quiz-3d 34.49 | 5f7b9e062cdd |
| world-3d 54.58 | 65481ec66c1e |

## Gated head

`20a7f08f8` (batch 1: grounding and the film curve; on main as `7f76f4405`).

- `npx tsc --noEmit -p .` clean; no `look patch not found` and no shader errors in the console with every option on.
- Default path byte-identical: the five baseline frames hash identical on `20a7f08f8`.
- Not done for batch 1: the shimmer clip and the timed cost (step 4 above). 9:16: one pair (gohard).

## Audit: what the renderer does today

One frame = 8 sub-frames (shutter time + thin-lens aperture on a golden-angle spiral + R2 sub-pixel jitter) rendered into a half-float 4x MSAA target and averaged; then a glow overlay, a 7-mip bloom, and one final pass (aberration, bloom, tinted bloom called "halation", exposure, AgX, lift/gamma/gain, contrast, saturation, vignette, sRGB, the HUD, CRT, flash/fade, grain).

| area | today | gap | sweep 10 answer |
|---|---|---|---|
| Grounding | shadow maps only (PCF), no occlusion anywhere | objects float: no contact darkening under pieces, in creases, where props meet tables | `ao` + `contact` (depth-only, per sub-frame, accumulates clean) |
| Shadows | hard-edged PCF at one fixed softness; no penumbra growth | shadows read as CG stickers | `softLight`: the light moves across its own area per sub-frame, so the accumulation is a true penumbra |
| Reflections | films that use Standard/Physical mostly have no environment, so metal and lacquer reflect black | brass, lacquer, glass look like plastic | `kit/env.ts`: procedural rooms with light cards |
| Material detail | flat roughness and colour on most props | surfaces have no scale cues | `kit/surface.ts` (triplanar bump, roughness breakup, clearcoat/sheen presets) |
| Tone curve | AgX minimal: soft, low contrast, desaturates highlights early | flat mids, weak whites | `film` |
| Bloom | 7 mips of everything, no threshold | bloom greys the whole frame instead of keying on hot pixels | `bloomThreshold`, `bloomKnee`, `bloomFalloff`, a per-material cap |
| Halation | a tint on the bloom, not a separate spread | no red-orange fringe around hot edges | `halo`, `haloTint`, `haloRadius` |
| Grain | new noise every frame, luma-flat | sizzles in flat fields, same in shadows and whites | `grainRate`, `grainSize`, `grainSoft`, `grainMids` |
| Depth of field | thin lens through accumulation, 8 lens points | 8 ghost copies of anything far out of focus | `dofFill` |
| Lyric type | flat emissive | not part of the shot's light | later: opt-in type materials with a highlight crossing the sung word |

## Wishes from film builders

- No. 05, No. 11: the depth of field's ghost copies (batch 2, first). A per-film environment with light cards (soft window, warm bounce).
- No. 06 (brass compass under a glass dome): an opt-in glass option (a coating tint and an inner reflection), and a per-material cap on what feeds the bloom (anisotropic brass rings mirrored the HDR moon and the bloom veiled the dial, so anisotropy was reverted).
- The reference researcher (`references.md` on main), in its order: the key light moved per sub-frame for true soft shadows (`cin.softLight`, built, to prove), contact occlusion (batch 1), tight halation around hot cores (`halo`, built, to prove), tone-weighted grain (`grainMids`, built, to prove).

## Log

- Window 1: the audit, the design, `look.glsl.ts` and the `cinema.ts` hooks (grounding, soft lights, film curve, keyed bloom, halation, grain). First grounding test on `gohard-3d` 80.26: pieces sit on the board and wall seams gain depth, but the single-pass version stippled (dotted rings on the cream pieces). Rebuilt as two passes (a 4x4 ordered rotation, then a 4x4 depth-aware average, shifted half a pixel by sub-frame parity).
- Window 2: stipple gone with the two-pass grounding (gohard 80.26). On hopes 69.82 the fixed world-unit reach (0.6) blacked out the table-top set, so the unset reach now follows the focus distance; both films ground cleanly at `ao:0.7,contact:0.6`. The film curve alone on hopes: richer mids, held blacks, cleaner whites. All options together on hopes: no shader errors. The five default hashes identical on `20a7f08f8`. A 9:16 pair on gohard with `ao`, `contact`, `film` on: the lyric reads, the pawns ground, the reds deepen; the black walls go to black at `film: 1`.
- Window 2, later: quiz 34.49 split by option. `film: 1` alone is fine. `ao: 0.7` takes the speaker's ring away: the ring only read through a faint rim light in its recess, and the occlusion sits on it (the term itself is clean in `groundView`). `contact` alone does nothing there: no visible shadow-casting light, so it needs `contactLight`. Soft lights on gohard 80.26: patch means equal to the baseline, no hard edge in the shot to judge.
- Window 6: the recipe moved to the top with each film's class; batch 2 order from the director (depth of field first).
