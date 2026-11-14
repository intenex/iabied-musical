# anim-r3 · cloth (June's and Felix's clothes as fabric)

## RESUME HERE

**State (landing 1).** `src/cinema/look/toy/cloth.ts` is in and dresses two pieces: June's cardigan (`outer`, a chunky
knit) and Felix's overshirt (`outer`, a chambray weave). Everything else still wears the wardrobe's vinyl.

**Next, in this order** (the director's cut-down, 2026-11-13: June and Felix only; no shoes, Ada or Okafor):
1. June's tee (charcoal jersey), Felix's tee (mustard jersey), Felix's jeans (indigo twill), June's trousers (dark twill):
   add a `jersey` and a `twill` kind to `FABRICS` in cloth.ts (the pattern is `clField` + `clShade` per kind).
2. Stitching on the chambray (placket, pocket, hem, cuffs: lines in the garment's coordinates), buttons (the `trim`
   piece: brown, four holes), the worn edges (the `clWear` attribute is already computed; `WEAVE.wear`).
3. The cardigan's fuzz (a grazing-angle lobe after `#include <lights_fragment_end>`, or a shell).

**How to verify.** `npx tsx render/frames.ts --video book-01 --at 12,30,41,46,53,84 --out <dir> --base http://127.0.0.1:5455 --q '&toysamples=4'`,
then crop the garments and put them next to `ref/anim-ref/ref_030.jpg` (cardigan) and `ref_017.jpg` (shirt). 9:16: add
`--w 1080 --h 1920`. Other light: book-12 at 11 (moon), book-16 at 24, book-19 at 60. A/B: `&toycloth=off`.

## How it works

- **Hook** (`// r3:cloth`, character.ts, 3 lines): `kit()` asks `clothFor(id, piece, geometry, mk)` first; null means the
  piece keeps the wardrobe's vinyl. `mk` is character.ts's own `look()`, so the material is a `vinyl()` and every uniform the
  look drives (fill, key, env, direct) still reaches it. cloth.ts chains its shader onto vinyl's `onBeforeCompile`.
- **Coordinates, no UVs.** In the fragment shader, from the rest position:
  - body (`part` 0): x = the distance round a rounded rectangle about the trunk (`clBody`, `BODY_CORNER`), from the back's
    middle, mirrored; y = height, curling over the shoulder line (`clYokeK`). Half the way round is a whole number of
    columns, so a column going over the shoulder meets itself.
  - sleeve (`part` 1, the sculpt's own attribute): x = the angle round the arm's centreline (a whole number of columns
    round it), y = the distance along it; the centreline rounds the bind pose's elbow on an arc (`ARM_ARC`).
  - They come from `DIMS` and `bindJoints`, so they follow r3-body's proportions. `Fabric.off` must match the sculpt's
    `addTorso` offset for that garment, `Fabric.open` the opening sculpt.ts cuts (`openW`).
- **Calm in wides.** Each scale of a pattern fades to its own mean as the pixel's footprint on the cloth
  (`max(|dFdx(vRest)|, |dFdy(vRest)|)`) nears it: rows, then columns, then only the yarn's drift. The means are computed
  from the same profiles (`KNIT_MEANS`), so close and wide have the same tone.
- **Relief.** The height is evaluated three times in rest space (finite differences along the rest tangent plane), its
  gradient is taken to the screen with `dFdx/dFdy(vRest)` and bumps the shading normal. No parallax yet.

## Constants (cloth.ts)

| name | what |
|---|---|
| `CARDIGAN`, `CHAMBRAY` | a fabric: colours, vinyl base options, `gauge` (column/thread width, row height, relief depth, figure metres), `off`, `open` |
| `KNIT` | the stitch's profile: `slant`, `round`, `mid`, `valley`, `base`; the cavity's colour reach `cavA`, `cavR`, `gap`; ribs `ribW`, `ribH`, `ribDepth`, `cuffRibs` |
| `WEAVE` | `weft` (the pale thread's share), `slubL`, `slub`, `wear`, `mottle` |
| `WEAR` | curvature (1/m) from which an edge counts as worn (`clWear` attribute, computed on the page from the mesh) |
| `BODY_CORNER`, `ARM_ARC` | the coordinates' rounded rectangle and elbow arc |
| `&toycloth=off` | the wardrobe's vinyl on everything (A/B) |
| `&toyclothdbg=1/2/3` | the coordinates, the footprint's fades, the wear |

## Landed

- **1** cardigan knit + chambray weave (this commit). Cost: none measurable. 24 frames of book-01 at 41 s, 1080p,
  `toysamples=4`, alternating on/off twice on a busy machine: medians 391 / 216 ms on, 240 / 227 ms off; minima 192-223 on,
  190-199 off. Evidence: `~/code/iabied-musical/out/r3/cloth/base` (before), `v4` (after), `ref` (reference crops).

## Asks (for other owners)

- **r3-body (sculpt.ts):** when the cardigan's front band or collar roll moves, either keep `openW` as
  `o0 + o1 * smoothstep(hy + y0, hy + y1, y)` and tell me the numbers (`CARDIGAN.open`), or mark the band in the `knit`
  attribute (mask 1 on the band and collar roll) and I drop the in-shader mask. Same for Felix's placket when stitching lands.
- **r3-body:** the `part` attribute (0 body, 1 sleeves) is what tells a sleeve from the body. Keep it on parted garments.
