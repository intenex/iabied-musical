# anim-r3 · cloth (June's and Felix's clothes as fabric)

## RESUME HERE

**State (landing 14: the director's review of the cardigan applied, the outline re-checked on the QA's frames).** `src/cinema/look/toy/cloth.ts` dresses June's cardigan (chunky knit, fuzz), tee (charcoal jersey,
a ribbed neckline) and trousers (dark twill), and Felix's overshirt (chambray weave with placket, pocket and hem stitching,
buttonholes, worn pale edges), tee (mustard jersey), jeans (indigo twill, felled seams in tan thread, faded thigh fronts,
a stitched hem) and buttons (horn, four holes, thread). Shoes, Ada and Okafor keep the wardrobe's vinyl (the director's
cut-down, 2026-11-13).

**Next, in this order:**
1. Stitching still missing on the shirt: the collar's edge, the shoulder and armhole seams, the cuff rolls (see Asks).
2. The knit: after the director's review it is a soft small stockinette. If it now reads too faint in a wide, the levers
   are `CARDIGAN.color2` (the valley's tone, 0.74 now), `gauge[2]` (relief), `KNIT.gap/cavA/cavR`; keep it soft.
3. The fuzz is deliberately faint now (`Fabric.fuzz`: never brighter than the cloth); `&toycloth=nofuzz` to compare.
4. Ada's and Okafor's clothes, shoes (not started; the director cut them from this round).

**How to verify.** `npx tsx render/frames.ts --video book-01 --at 12,30,41,46,53,84 --out <dir> --base http://127.0.0.1:5455 --q '&toysamples=4'`,
then crop the garments and put them next to `ref/anim-ref/ref_030.jpg` (cardigan) and `ref_017.jpg` (shirt). 9:16: add
`--w 1080 --h 1920`. Other light: book-12 at 11 (moon), book-16 at 24, book-19 at 60. A/B: `&toycloth=off`.

## How it works

- **Hooks** (`// r3:cloth`, character.ts: the import, `kit()`, and the shells after a piece is added): `kit()` asks `clothFor(id, piece, geometry, mk)` first; null means the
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
| `CARDIGAN`, `jersey()`, `CHAMBRAY`, `JEANS`, `TROUSERS`, `BUTTON` | a fabric: colours, vinyl base options, `gauge` (column/thread width, row height, relief depth, figure metres), `off`, `open`, `rib`, `neck`, `wear`, `thread`, `sewing`, `weft`, `fade` |
| `FABRICS` | which piece of whom wears what (drop an entry and the piece is vinyl again) |
| `KNIT` | the stitch's profile: `slant`, `round`, `mid`, `valley`, `base`; the cavity's colour reach `cavA`, `cavR`, `gap`; ribs `ribRound`, `ribCav` |
| `WEAVE` | `weft` (the pale thread's share), `slubL`, `slub`, `mottle` |
| `TWILL` | `round`, `weftTo`, `slubL`, `slub` |
| `STITCH`, `PLACKET`, `POCKET_IN`, `HEM_UP`, `HOLE`, `FELL` | the sewing: thread width, stitch length and gap, relief, the rows' offsets, buttonholes, the jeans' felled seams |
| `WEAR` | curvature (1/m) from which an edge or fold counts as worn (`clWear` attribute, computed on the page from the mesh) |
| `Fabric.fuzz`, `FUZZ_BAND` | the knit's fuzz: the grazing lift on the cloth (`amt`, `pow`), the shells (`shells`, `len`, `alpha`) and the facing band they show in |
| `Fabric.drop`, `DROP` | the cardigan's dropped-shoulder seam: how far down the arm, the welt's width and relief |
| `YOKE` | the shirt's back yoke seam |
| `&toycloth=nofuzz` | no shells (the grazing lift stays) |
| `BODY_CORNER`, `LIMB_ARC` | the coordinates' rounded rectangle and the elbow's and knee's arc |
| `&toycloth=off` | the wardrobe's vinyl on everything (A/B) |
| `&toyclothdbg=1/2/3` | the coordinates, the footprint's fades, the wear |

## Landed

- **1** cardigan knit + chambray weave (this commit). Cost: none measurable. 24 frames of book-01 at 41 s, 1080p,
  `toysamples=4`, alternating on/off twice on a busy machine: medians 391 / 216 ms on, 240 / 227 ms off; minima 192-223 on,
  190-199 off. Evidence: `~/code/iabied-musical/out/r3/cloth/base` (before), `v4` (after), `ref` (reference crops).

- **2** tees (jersey), trousers and jeans (twill, seams), the shirt's stitching, buttonholes and worn edges, horn buttons
  (hook unchanged: `kit('trim')` already goes through `clothFor`). Evidence: `out/r3/cloth/v6`.

- **3** the cardigan's fuzz (a grazing lift + three blended shells, a second 4-line hook in character.ts after the piece is
  added: meshes named `outer-fuzz`, no shadow, no depth write), columns straight over the shoulder, the collar roll ribbed
  round the neck, softer stitches. A 2 s wide (book-01 30-32, 1080p) stepped through: frame-to-frame luma change on the
  cardigan 0.7-1.4/255 with the actors moving, no flicker (`out/r3/cloth/clip`). Cost re-measured with the shells: medians
  212 / 374 ms on, 310 / 353 ms off (the machine's other renders swamp it).

- **4** the shirt's shoulder seam and back yoke (`YOKE`), a calmer halo, a more oatmeal cardigan.
- **5** the trunk's coordinates on a stadium section (`BODY_CORNER` 1, the half-width between waist and hips: the columns
  under the arm no longer draw 40% narrower), rows and columns fade a little earlier (a foreshortened side read as a net of
  zigzags in the wide). Evidence: `out/r3/cloth/v14` (after), `base` (before).

- **6** the cardigan a size chunkier (11.5 x 6.4 mm columns and rows, 2.7 mm relief: next to ref_030 the 9.5 mm gauge still
  read fine), deeper darker valleys, an oatmeal yarn; the limb arc 0.11 (no fan of rows in the crook of the arm). Evidence:
  `out/r3/cloth/v16/cmp.png` (ours left, the reference right), `v17/two.png` (close and wide).

- **7** darker jeans (less weft, less fade: the lamp-lit thigh read pale grey-blue), calmer slubs on the chambray (white
  scratches in an extreme close), the shoulder seam taken out (see Asks), the back yoke kept. A 1.5 s close stepped through
  (book-01 46-47.5, `out/r3/cloth/clip/close46.mp4`): the stitches ride the cloth, nothing swims.

- **8** the cardigan's dropped-shoulder seam (a welt round each sleeve 6 cm down the arm, as ref_030's). Evidence: `out/r3/cloth/v21/two.png`.

- **9** the knit softened for the closes: 1.5 mm of relief (2.7 gave every strand a lit and a dark side: chevrons pressed in
  plastic), darker valleys and softer gaps so the stitches read by the dark between them, the slope taken over 1/25 of a
  column, a nap mottle on the yarn. Evidence: `out/r3/cloth/v22/p41.png` (before), `v23/p41.png` (after), `v24/three.png`
  (close, wide, the reference).

- **10** the ribbed bands finer and beaded (a rib is a row of stitches: `KNIT.bead`), less relief on them. Evidence: `out/r3/cloth/v25/p41.png`.
  The landed state checked in book-01 (30, 41, 46, 53, 84; 9:16 at 41, 53), book-12 at 11, book-16 at 24, book-19 at 60:
  `out/r3/cloth/final/six.png`.

- **11** the knit's relief settled at 1.7 mm (2.1 tried: crisper again). Evidence: `out/r3/cloth/v27/c41.png`.

- **12** re-fit to r3-body's garments (235809126, 96311e958): the cardigan's front band and collar are the sculpt's `knit`
  attribute now (my in-shader mask is gone; ribs across the band, by the height down the front and by the angle round the
  neckline: `CARDIGAN.bands`); the tees' necklines from `TEE_NECK` (`jersey(...)` in FABRICS); the shirt's placket rows on
  the band's two edges, the buttons and buttonholes on its middle, the patch pocket, the shirt-tail hem and the back yoke
  from `FRONTS.felix` and `FELIX_SHIRT` (`CHAMBRAY.open`, `CHAMBRAY.sewing`). The fuzz's shells: five, one noise through
  all of them (tufts). Evidence: `out/r3/cloth/v29/c41.png`, `c84.png`.

- **13** the director's review (2026-11-14, `out/r3/director/1812d238-w3a/pair-june.jpg`): the white outline round the
  cardigan is gone (the shells: two, 2.2 mm, alpha 0.2, 0.7 of the cloth's tone, no sheen; the grazing lift 0.1); the
  stitch is a soft small stockinette (6 x 3.4 mm, 0.8 mm relief, valleys at 0.7 of the yarn: it had been a 11.5 mm
  herringbone with dark grooves); the front band and collar are ribbed upright, along the band, by the sculpt's own
  phase (`knit.y`), shallow. The shirt's collar edge is stitched from the sculpt's own distances (`CHAMBRAY.collar`).
  Evidence: `out/r3/cloth/v31/s46.png`, `v31/p60.png`. LESSON: judge the stitch size at the film's shot sizes next to
  the reference still at the same size, not in a 3x crop of the reference.

  After it: book-01 at 30, 41, 53, 84 (`out/r3/cloth/final3/quad.png`) and a 1.2 s clip stepped through (book-01
  31.2-32.4, 1080p, `out/r3/cloth/clip/wide31b.mp4`): frame-to-frame luma change on the cardigan 0.8-4.9/255 with June
  moving, no flicker; the fine stockinette and the band's ribs hold still on the cloth.

- **14** the integration check's outline (qa.md: book-02 18-46, 16 22-42): re-rendered book-02 at 30, book-16 at 30 and
  book-01 at 46 on the landed state: no outline (`out/r3/cloth/chk/h02.png`); then the cardigan's sheen 0.6 -> 0.4, the
  grazing lift 0.1 -> 0.04 and the shells fainter and darker (alpha 0.16, tone 0.62) so nothing at the rim is brighter
  than the cloth (`out/r3/cloth/chk2/both.png`). If an outline still shows somewhere: `CARDIGAN.fuzz.shells: 0`, or
  `&toycloth=nofuzz` to prove it is the shells.

## Seen, not mine

- The hole in Felix's overshirt at the left shoulder from behind (qa.md, book-06 at 2) is in the mesh, not the cloth: it is
  there with `&toycloth=off` too (`out/r3/cloth/chk/b06.png`: cloth left, vinyl right). The chambray has no discard, no
  alpha and no shells (only a knit with `fuzz` gets shells). r3-body's.
- anim-r3's skin shader failed to compile for a while (materials.ts, the oily lobe on a skin material with coat 0). Told
  r3-skin, who fixed it at af764ecb5.

## Asks (for other owners)

- **r3-body (sculpt.ts):** these mirror your numbers and must move with them (fitted to 96311e958): `FRONTS.felix.open`
  and `band.w` -> `CHAMBRAY.open`; `FELIX_SHIRT.tail`, `.pocket` (y, w, h, gap, 2 x hem), `.yoke.y` and trimPiece's button
  heights -> `CHAMBRAY.sewing`; `TEE_NECK` and `TEE_RIB.r` -> `jersey(...)` in FABRICS; `FRONTS.june.hole.x`, `.down`, the
  hem rib's top -> `CARDIGAN.bands`; the legs' end (0.94 of the shin) -> `coordUniforms`. The cardigan's bands come from
  your `knit` attribute's mask (thank you); I ignore its phase and rib across the band, as the reference's.
- **r3-body:** the shirt's collar: its edge needs stitching. `withBands`' `cd` (the distance from the collar's edge) as a
  per-vertex attribute would do it; I can also rebuild it in the shader from `FRONTS.felix.collar` if it stays analytic.
- **r3-body:** a shoulder seam needs the shoulder's own line (it slopes; my coordinates only know a level shoulder
  axis). A per-vertex attribute with the distance from the shoulder seam (and from the collar's edge, for its stitching)
  would let me draw both; the `knit` attribute's slot pattern (mask, phase) would do.
- **r3-body:** the `part` attribute (0 body, 1 sleeves) is what tells a sleeve from the body. Keep it on parted garments.
