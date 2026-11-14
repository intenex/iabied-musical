# r3-face: June's and Felix's heads and faces

Brief: [brief.md](brief.md). Mine: `sculpt-face.ts`, `face-rig.ts`, the mouth and morph parts of `face.ts`, `labs/look-toy-face.ts`,
`tools/toyface/` sculpt tools, the `FACE` anchors in `rig.ts`. From the first landing on, **r3-lips owns the mouth's speech
morphs** in `sculpt-face.ts` / `face-rig.ts` (JAW, TEETH, TUCK, PUCKER, SEAL, closures, F/V, the tongue, the viseme map): I leave
those blocks alone. Branch `r3-face`, dev server :5451. Scratch: `~/code/iabied-musical/out/r3/face/` (`lab.sh <name> [times]
[query]` renders June and Felix in the face lab and makes `<name>/sheet.jpg`).

## RESUME HERE

**State:** thirteen landings on `anim-r3`: June and Felix have human heads (`HEAD2` in `sculpt-face.ts`, the masses in `rig.ts`
FACE), every existing morph and channel working on them, the smile reworked, the necks tapered. r3-eyes re-fit the lids to
the new almond (`LID_SPAN` in `face.ts`); r3-skin and r3-hair re-fit to the new head. Ada and Okafor are untouched (no
`HEAD2` entry: the toy's head; the director's call: June and Felix only this round). Next, in order:

0. **The lids' rim**, if the integration check still sees it: geometry is at a 0.25 mm step (landing 12); what remains is
   the lid shells' tone against the face (r3-eyes / r3-skin). The next step in geometry would be lids that ARE the face's
   skin (blink and lid morphs on the face mesh, the shells gone): a rebuild of `aimEyes`' lids with r3-eyes.
1. **June against `ref_073` / `ref_030`, at book-01 41, 46 and 58** (`out/r3/face/l5/cmp58.jpg` is a side-by-side from
   landing 6). Still short of the reference: the upper lip's bow barely reads in a close (`HEAD2.lips.bow` amp / dip, or a
   thinner blend `upper.k`), the resting mouth is a plain line (a fuller lower lip's middle), the jaw's underside meets the
   neck with no jaw line under the ear (a soft mass at the jaw's angle, never a carve), the forehead is tall and flat
   under the fringe.
2. **Felix against `ref_081` / `ref_017`** (`out/r3/face/l9/cmpF.jpg`). His face is still rounder and shorter than the
   reference's long face: the jaw's angles want a soft mass each side low on the jaw (squarer), the chin longer; the ears
   larger; the nose a touch longer.
3. **The brow's region.** `browDown` at 1 leaves a small dark notch under the brow's inner end (the lab, `&ch={"browDownL":1,
   "browDownR":1}`): the ramp from the fold to the brow (`eyeTop` in `faceFields`) is only ~1 cm tall; ease it.
4. **Expression range** on the new forms: the lab's sheet (t 0..19, both) after any change. Worry, surprise, tired, smile
   and laugh read; the angry face (t 5) and the skeptical one (t 7) are untested on the new heads; the cheek's apple in a
   smile is broad (`SMILE_CHEEK.appleR`), June's lower cheeks widen with it.
5. **The neck:** a trapezius flare at its foot (r3-body's ask; `neckField` is a straight taper, `NECK_THICK`).
6. **Bake cost:** what is left of the head's bake is the mesh itself, its occlusion (5 taps of head + hair + neck per
   vertex: Felix's is slower, his hair's field) and `bakeMorphs` on the face piece's 53 k vertices.

**Landed**
- landing 13: June's lower face 5 mm shorter with the chin still small (FACE jaw c.y 0.102, chin c.y 0.046, mouth y 0.077: the
  director's "the jaw is long and wide below the mouth and the mouth sits low"). `out/r3/face/w34/sheet.jpg` (rest, a soft
  smile, profile; book-01 9:16 at 60 and 41, where the goggles were).
- landing 12 (the integration check's MUST-FIX: pale "goggles", an oval rim round every half-shut or shut eye): the rim is
  the skin's step down to the lid shell at the opening's edge. It was 2 to 4 mm: the skin's blend onto the lids' mound
  (`HEAD2.eye.k` 0.4) swelled the skin over the ball's sphere there. Now `k` 0.2 (at the upper and lower edges the skin is the
  sphere itself) and the shells' outer face is 0.25 mm under the skin (`LID2.outer` 1.05, `lowerOuter` 1.046, skin 1.056): a
  lowered lid lies almost flush in the opening. Past the eye's corners the shells sink further (`LID2.under`, `side`) and
  the lash piece stops at the corners. The lids no longer bake occlusion from the face round them (in the opening every far
  tap met the surround and the whole lid baked near its floor: a darker lid in a paler rim). The brows' shapes begin just
  under the fold (`BROW2.lid`), so the fold comes down a little with the brow instead of the skin between creasing.
  Checked in the films at bb4ce73bc: book-05 at 6 (Felix laughing, eyes shut) beside the check's frame, `out/r3/face/chk/cmp05.jpg`:
  lash lines, no pale ovals; book-01 9:16 at 60 (June, lids low): `w34/sheet.jpg`.
  **For r3-eyes / r3-skin:** what was left of the goggles in the lab, `out/r3/face/w33/sheet.jpg` (lids at blink 0.6) is tone, not
  step: the lid shells' skin is darker and more saturated than the face round them (the face material has the new head's
  lighter zones, the lids' `wear('skin')` has not). Tried and backed out: shells just OVER the skin (1.068) to cover the rim:
  where they stood out they read as hard-edged darker patches (`w30/sheet.jpg`).
- landing 11 (the director's third review: June's "lower face still reads puffy with a small pout pushed forward", "the cheek
  on the shadow side bulges out past the eye" at book-01 41, "the forehead tall and flat"): her cheek's mass smaller, higher
  and further back, the jaw narrower and less deep, a smaller chin: from the cheekbones the face tapers to a small soft chin;
  the orbit slimmer (the far eye sits near the outline in three-quarter); the muzzle flush (`HEAD2.muzzle` 0.011) and the
  lips on the face's front plane (in profile they barely pass the line from the nose's tip to the chin); the mouth wider
  (hw 0.034); the skull's top lower so the forehead rounds back (FACE.cranium r.y 0.123). The closed-mouth rest, a smile
  and a tender look checked: `out/r3/face/w26/sheet.jpg`; book-01 at 41 and 46: `w26/film.jpg`.
- landing 10: Felix against `ref_017`: his eyes larger and nearer each other (x 0.047, r 0.037; the first review's smaller
  eyes were for June), a bigger rounded nose tip on a broader bridge (FACE.nose r, `HEAD2.nose.proj` 0.033), longer brows.
  `out/r3/face/w24/sheet.jpg`, `out/r3/face/l9/cmpF.jpg` (book-01 at 16 and 84 beside `ref_017`).
- landing 9: the head bakes in about half the time: `headPieces` no longer asks all 44 morph fields at the vertices
  behind `MOVES_BACK` (z -0.045: no shape reaches there, the jaw's mask ends at -0.04). The same mesh, vertex for vertex
  (June 88 222 / 53 164 before and after).
- landing 8: June's nostrils smaller and further under the tip, a clearer cupid's bow (`HEAD2.lips.bow` amp 0.0026, dip
  0.0022); Felix's chin broader (FACE.chin r.x 0.052). The expression sheet checked on both (sad, worried, angry, surprised,
  skeptical, tender: `out/r3/face/w21/sheet.jpg`; smile, laugh, tired: `w17/sheet.jpg`): all read, no tears.
  `out/r3/face/w22/sheet.jpg` (the closes).
- landing 7 (the director's second review: June "too wide and flat, a broad disc with the eyes out at its edges", "a small
  pursed mouth low on a puffy lower face", "a button nose"; Felix's "sockets dark hollows, menacing" at 16 31): June's skull,
  cheeks and jaw about 10% narrower, her orbit nearer the middle and further back (the face turns toward the ears from the
  eyes' outer corners), the eyes one eye-width apart and a little larger (r 0.0395) in a pointed, tilted almond (`HEAD2.eye`
  n 1.8, tilt 0.11, `down` 0.385: the lower lid is the skin's own edge, no pale shelf); her mouth wider (hw 0.032, the
  corners under the irises' inner edges) and higher with slimmer lips set back and a clearer bow; a slightly longer soft
  bridge; longer brows. Felix: the brow ridge and the nose root's valleys shallower, the ball back at proud 0.15.
  `out/r3/face/w20/sheet.jpg`, `out/r3/face/l7/sheet.jpg` (book-01 at 41, 58, 30; book-16 at 31).
- landing 6: June's lower cheeks slimmer (the face widest at the cheekbones in three-quarter); the eyeballs a little deeper
  (FACE.eye.proud 0.135 / 0.125, r3-eyes' ask: the lids wrap them in profile); the necks taper from their foot
  (`NECK_THICK` june 1.12, felix 1.1). `out/r3/face/w18/sheet.jpg`, `out/r3/face/l5/sheet.jpg` (book-01 at 41, 16, 84, 58;
  19 at 51; 16 at 33.7: no skin through a collar).
- landing 5: June's jaw narrower into a smaller chin (the heart shape); Felix's face longer with a stronger chin, his
  mouth a little lower (`rig.ts` FACE jaw, chin, mouth). `out/r3/face/w16/sheet.jpg`.
- landing 4: the smile on the new heads (`SMILE2`, in `lipCornerPull`): the whole lip line curves up to the corners, wider
  and back on the teeth, the lips thinner (the toy's lifted a bump at each corner: a curl at each end of a straight mouth);
  Felix gets `SMILE_CHEEK`. `out/r3/face/w15/sheet.jpg` (smile and laugh, front and three-quarter). The eyes shut in a smile
  there: that is the lids' run-time gains, sized for the toy's aperture (asked of r3-eyes, below).
- landing 3: a shut eye reads as a closed lid with its lash line (was an empty socket: `face.ts` flattened the shut eye,
  `LID_SHUT`, and the lid sank under the opening's rim; off for `HEAD2` heads, marked `// r3:face`); the skin over the lid
  shells thinner (`HEAD2.eye.skin` 1.056, `edge` 0.0022), so the rim round a shut lid is a faint fold. `out/r3/face/w14/sheet.jpg`.
- landing 2 (the director's review of landing 1: June "stares", "a protruding muzzle with hollow cheeks", "wide flat discs"):
  the eyes smaller and nearer each other (June x 0.044 r 0.037, Felix x 0.049 r 0.034) with lower rest lids (FACE `lidUp` 0.25,
  `lidDown` -0.36 / -0.34: the lid over the top fifth of the iris) in smaller openings (`HEAD2.eye` up / down 0.42); June's
  cheeks fuller and lower and her muzzle flush (`HEAD2.muzzle`: how far back of the toy's it sits), her mouth higher and smaller,
  smaller lips set back, a rounder nose tip, a soft valley each side of the nose's root (`HEAD2.nose.root`); both skulls and
  orbits narrower so the face turns back at the cheekbones; brows thicker and nearer the eye; a softer, taller brow ridge;
  the lip line's corners lifted a little at rest (`HEAD2.lips.lift`, through `mouthFrame().lift`). Evidence:
  `out/r3/face/w12/sheet.jpg`, `w12/film.jpg` (book-01 at 41 and 46).
- landing 1 (67265a576): `rig.ts` FACE (june, felix) and `sculpt-face.ts`:
  - **Proportions** (`rig.ts` FACE): a narrower skull (June 0.119 half-width, was 0.135), the eyes at y 0.146 (was 0.127:
    mid-height now) and larger (r 0.040 / 0.036), a heart-shaped jaw and a small forward chin for June, a broader jaw and chin
    for Felix, ears at brow-to-nose height, the mouth a third of the way from nose to chin. The old numbers are in comments.
  - **`HEAD2[id]`** (head units; a character without one keeps the toy's head):
    `orbit` (the flesh round each eye: the face's front flat across the eyes, turned back at the temple, so the ball sits in
    the face), `ridge` (the brow ridge), `nose` (`proj`, `bridge`, `ala`, `nostril`, `col`), `lips` (fuller volumes, the cupid's
    `bow`, `tubercle`, `philtrum`), `eye` (the lids' skin: a mound over the ball opened in an almond), `ear` (helix rim, bowl,
    antihelix, lobe, tragus).
  - **The eye is built differently.** The face's skin rises over the eyeball (`HEAD2.eye.skin` 1.07 × the ball) and is
    carved open in an almond (`eyeOpening`: `up`, `down`, `in`, `out`, `tilt`, `n`, `edge`). The lid shells are thin (`LID2`)
    and turn INSIDE that skin: at rest their edges are the lash line and the lower lid's rim, inside the opening (FACE
    `lidUp` 0.45 / 0.38, `lidDown` -0.43 / -0.38); the opening's own edge is the fold over the lid; a blink comes down out of
    the fold. The iris is smaller on the larger ball (`irisA` 0.37, `pupilA` 0.155), white either side.
  - `BROW2`: the brow full at its head, tapering to its tail (was a bar). `frontZ` unchanged.
  - The brows' region (`faceFields` `eyeTop`) now starts at the fold over the eye, not the ball's top: with the larger eye
    the old start lay over the brow, the ramp ran backwards and every brow shape tore the face down each side of the nose.
  - `HEAD2_CELL` 1.5 mm (the toy's 1.9): lids' edges, nostrils and lips without stair-steps in a 1080p close.
- **Bake cost** (`npx tsx tools/toyface/bakecost.mts june`, one core, a quiet machine; with eight builders rendering the
  numbers double or worse): head + face 3.3 s since landing 9 (6.0 s at landing 1; the toy's head 2.7 s at 1.9 mm), 141 k
  vertices (the toy's 97 k); lids 0.21 s each, 35 k vertices (the toy's shells on the larger ball: 0.66 s, 140 k each, bent on the
  CPU every frame). The whole face 6.8 s (was 4.7 s); it bakes in a worker beside the other pieces. Frame time unchanged.

**Small edits in files I don't own (marked `// r3:face`)**
- `rig.ts` DIMS: `head` 0.342 (June), 0.338 (Felix), was 0.358 / 0.355: r3-body raised the pivot so the eye level held for
  eyes at 0.127; they are at 0.146 in the new head, so the pivot comes back down by the difference × `headScale`. Eye level
  as before; the neck shows about 8 cm.
- `face.ts` `aimEyes`: `LID_SHUT`'s flattening off for `HEAD2` heads (landing 3).
- `face.ts` `EYE_READ.a` june and felix 0.03 (was 0.25 / 0.253, measured on the toy's round opening): by eye in the lab.
- `sculpt.ts` `hairFelix`: the sideburns' x and y on the narrower head.

**Ada and Okafor** (no `HEAD2` entry) still bake and play the toy's head and morphs: `out/r3/face/others/sheet.jpg` (the lab,
neutral and laugh, at f5e15f106). They want the same treatment: a `HEAD2` entry and FACE numbers each, on this approach.

**Verify**
- `~/code/iabied-musical/out/r3/face/lab.sh x` (front, three-quarter, profile, both); the 20 expressions: the lab at t 0..19.
- Tears and steps: `&ch={"lipPucker":0.8,"jawOpen":0.3,"mouthSide":0.5,"jawSide":0.5,"fleshY":1,"cheekPuff":1,"chinRaise":1,
  "browDownL":1,"browDownR":1}` at t 20, 24, 25 must show one unbroken skin.
- Films: book-01 at 30, 41, 46, 84 and 9:16 at 60 (lids low); book-16 at 31, 33.7; book-19 at 37, 51 (`out/r3/face/l1/sheet.jpg`
  is landing 1's; `out/r3/face/before/` the balloon heads; `w34/sheet.jpg` the last landing's).
- The scratch folder keeps only the sheets this note cites (21 MB; the frames behind them were removed).

**Switches:** delete a character's `HEAD2` entry and put FACE's old numbers back (in the comments) for the toy's head.
`HEAD2_CELL` 0.0019 for the old density.

## Asks

- **r3-eyes** (done at 9127ae484, 8c00db8ca: `LID_SPAN`, no flattening, plain skin on the lids, the ball's shader reads
  `HEAD2[id].eye`): the eye's construction changed (above). (1) `EYE_READ.a` for June and Felix wants re-measuring on the almond
  (I set 0.03 by eye). (2) `LID_SHUT.flat` should be 0 for `HEAD2` heads: flattened, a shut lid sinks under the fold's rim.
  (3) FACE `lidUp` / `lidDown` are the rest lash line and lower rim now; the opening is `HEAD2.eye.up` / `down` (June 0.58 /
  0.5 rad, Felix 0.5 / 0.44): a lid past those is hidden under the skin. (4) June's lash wing is off (`lashField`): it poked
  through the fold. (5) `LID_TONE` darkens the lids against the face; they now sit flush in the skin, so a tone nearer 1
  will hide the seam.
- **r3-hair:** the skull is narrower and lower (FACE.cranium), the ears higher (FACE.ear); `headExact` includes the orbit and
  brow ridge. Hairlines in `hairJune` / `hairFelix` are hard-coded heights: the brows sit at y 0.188 / 0.184 now.
- **r3-body:** DIMS `head` changed as above. The neck's taper and trapezius flare are on my list (item 4).
- **r3-lips:** the mouth is at FACE.mouth y 0.068 / 0.058, hw 0.029 / 0.036; lips are `HEAD2[id].lips` (rest shape, mine).

## face2 (the second face sculptor; continues the above)

Branch `r3-face2`, dev server :5465, scratch `~/code/iabied-musical/out/r3/face2/` (`lab.sh` as above; `b0/c41.png`, `b0/s46.jpg`
and `a0/sheet.jpg` are the state I started from; it keeps only the sheets cited here, 23 MB, the frames behind them removed).
The dev server is stopped. `eyes.ts` and the lid run-time in `face.ts` have no owner now (the director): small edits there are marked
`// r3:face2`.

**RESUME HERE (face2).** Landed, in order:
- **f2-1, June's eyes taller and brighter, and the eye's seam.** The ball larger (FACE.june.eye r 0.042, was 0.0395) in an
  opening of the same width (`HEAD2.june.eye` in 0.6 / out 0.64, were 0.64 / 0.68): the eye is taller, not wider, still one
  eye-width from the other, and the iris is larger with it (irisA 0.375, pupilA 0.16). The fold higher (`up` 0.5), the lash
  line just under the iris's top (lidUp 0.31; + `LID_SPAN.restUp`), the lower edge at the iris's bottom (`down` 0.345, lidDown
  -0.325): no pale band under the iris at rest, no white over it. `EYE_SEAM` (sculpt-face.ts, `eyeSeamNormals`): the skin's
  normals at the almond's edge are set to the lid shell's shading normal (the radius turned `flat` 0.7 toward the eye's forward
  axis: materials.ts `LID_FLAT`, keep the two equal) and ease back over `band` 6 mm: a lowered lid and the skin round it
  shade as one surface (the oval ring round June's lowered lids at 01 60). `EYE_SEAM.on` false for the mesh's own normals.
  Evidence: `out/r3/face2/a2/film.png` (01 at 41, 46, 60) against `b0/c41.png`; `a4/blink.png` (the lab, lids at 0.6, and 01 at
  60) against `a1b/blink.png`; `a4/others.jpg` (16 at 24 and 34, 19 at 51 and 60, 10 at 30, 01 9:16 at 60).
- **f2-2, June's face a softer heart.** FACE.june: the cheeks fuller, higher and forward under the eyes (cheek c [0.034, 0.112,
  0.061] r [0.037, 0.038, 0.04]; forward, not outward: the far cheek must not pass the eye in three-quarter), the jaw narrower
  to the chin (r.x 0.066); the brow's arch 0.0105. `HEAD2.june`: the nose's bridge thinner and further back (`rise` -0.003, r0
  0.0046: lit, it read as a long nose), the nostrils forward and up on the tip (they show from the front); the lips fuller
  (upper r 0.0049, lower 0.006) and 0.5 mm further back, so the profile keeps its line. Heights unchanged: measured against
  `ref_073` in eye-widths, the nose's base, the mouth and the chin already sat where the reference's do. Evidence:
  `out/r3/face2/f1/june.png` (the lab: front, three-quarter, profile), `f2/film.png` (01 at 41 and 46, 19 at 51).
- **f2-3, Felix's lower face longer, a stronger chin.** FACE.felix: jaw c.y 0.081 r [0.094, 0.088, 0.092], chin c [0, 0.02, 0.073] r
  [0.05, 0.033, 0.04] (7 mm lower and forward), the cheek 2 mm narrower, the mouth at y 0.052. The stubble follows (it is
  measured off FACE). Evidence: `out/r3/face2/g1/felix.png` (the lab: before, then front, three-quarter, profile), `g1/film.jpg`
  (01 at 16 and 84, 16 at 24, 10 at 30), `ref/felix.jpg` (`ref_081`, `ref_017` over the head before).
- **f2-4, June's chin up, her lower lid higher.** Measured in eye-widths against `ref_073`, her chin hung about a centimetre
  low under a mouth a little high: a long narrow lower face. FACE.june: jaw c.y 0.104 r.y 0.071, chin c [0, 0.053, 0.07] r [0.024,
  0.024, 0.028], mouth y 0.075. The lower lid's edge over the iris's lower sixth (`HEAD2.june.eye.down` 0.305, lidDown -0.285).
  Evidence: `out/r3/face2/h2/ba.png` (01 at 46 and 58, before and after), `h2/june.png` and `h2/diff.png` (the lab), `h2/cmp.png`
  (beside `ref_073`).
- **f2-5, the lower lid follows an upward look; June's lash line thicker.** `face.ts` `LID_SPAN.lowLook` 0.55 (was 0.2: in an
  upward look a pale crescent of ball showed under June's iris, 01 at 46 and 58; at 0.55 the lid's edge stays at the iris and no
  bag shows under Felix's eyes at 01 16); `eyes.ts` `LID_PAINT.upper.june` w 0.045, wOut 0.06 (the upper lid a clean dark arc,
  thicker outward). Both marked `// r3:face2`. Evidence: `out/r3/face2/k1/faces.png` (01 at 41, 46, 58 June; 16 Felix).
- **f2-6, June's lips fuller.** `HEAD2.june.lips`: upper r 0.0056 at y 0.0043, lower r 0.0068 at y -0.0058, each set back by what
  its radius grew (z -0.005 / -0.0058), so the lips are taller with their fronts on the same plane: no pout in profile. The
  smile and the open mouths checked. Evidence: `out/r3/face2/m1/june.png` (the lab: front, three-quarter, profile, smile),
  `m1/faces.png` (01 at 41, 46, 58 beside `ref_073`), `x1/sheet.jpg` (smile, laugh, sad, worried, angry, surprised on both
  after f2-5: all read, one unbroken skin).
- **f2-7, June's lower cheeks rounder.** With the chin up the jaw at r.x 0.066 made a straight V from cheekbone to chin in
  three-quarter; jaw r.x 0.07, the cheek's mass down to the mouth's level (c.y 0.109, r.y 0.042): the outline rounds into the
  chin. Evidence: `out/r3/face2/n1/june.png` (the lab, before and after, front and three-quarter), `n1/faces.png` (01 at 46, 58).

**State after f2-7** (all on `anim-r3`; the director's set at this state: `out/r3/face2/z1/sheet.jpg`: 01 at 41, 46, 60; 16 at 24,
34; 19 at 51, 60 (Ada); 10 at 30; 01 9:16 at 60. `z1/cmp.jpg`: 01 at 41 and 46 before and after, beside `ref_073`; the camera
moved between the two, another builder's). tsc clean. Frame cost unchanged; the bake adds one pass over the head's vertices
near the eyes (`eyeSeamNormals`), and June's lid shells are 6% larger with the ball.

**Next, ranked (face2's view at the stop):**
1. **June's eyes against `ref_073` are still narrower on the face** (an eye is 0.24 of the face's width, the reference's 0.31).
   The director's call this pass was taller, not wider. The next step if that call changes: FACE.june.eye r up with
   `HEAD2.june.eye` in / out held (wider and taller together), x out by half the gain so the eyes stay one eye-width apart.
2. **The lower lid's band in an upward look** (01 at 46): with `LID_SPAN.lowLook` 0.55 it is lid, not ball, and near the skin's
   tone; what is left is the shell's shading against the cheek under it (materials.ts `TOY_LID`, `LID_FLAT`).
3. **June's lips are pale** beside the reference's rose: the colour is materials.ts `SKIN.june.lip` / `lipAmt` (0.65), the skin
   owner's. The volumes are there now (f2-6).
4. **June's nose in a high three-quarter** (01 at 46) reads long. Tried and backed out: the bridge further back with a wider
   blend (`HEAD2.june.nose.bridge` rise -0.0045, k 0.03): no visible change at 01 41 or 46; the lit form is the tip and the
   wing on the key's side, not the bridge. Its length matches the reference in eye-widths: a smaller tip (FACE.june.nose r)
   or the key's angle is the next thing to try.
5. **June's jaw line under the ear** (a soft mass at the jaw's angle, never a carve): not started.
6. **Felix** is still wider across the cheekbones than `ref_081` (cranium r.x 0.118: the hair is fitted to it, so narrow
   the cheek and orbit first); his ears larger.
7. **The expression sheet** is checked at the final state on June (`out/r3/face2/v1/sheet.jpg`: skeptical, tender, tired, the ten
   visemes, and the tear pose at t 20, 24, 25: all read, one unbroken skin); on both after f2-5 (`x1/sheet.jpg`: smile, laugh,
   sad, worried, angry, surprised). Felix's visemes on his lower mouth (f2-3) were seen only in the films (01 at 16, 84).
8. `EYE_READ.a` (face.ts) for June was set by eye on the old opening: re-measure on the taller one (`tools/toyface/eyeread.py`).
9. r3-face's items 3 (the notch under a lowered brow's inner end), 5 (the neck's trapezius flare) and Ada and Okafor
   (no `HEAD2` entry) stand as written above.

**Switches (face2):** `EYE_SEAM.on` false (the mesh's own normals at the eye's opening). Every changed number keeps its old
value in a comment beside it (`rig.ts` FACE june / felix marked `r3:face2`; `HEAD2.june` eye, nose, lips).

**Asks (face2)**
- **materials.ts' owner:** `EYE_SEAM.flat` (sculpt-face.ts) must equal `LID_FLAT` (0.7): the skin's rim is given the lid
  shell's shading normal. June's lip colour (item 3).
- **r3-lips:** June's mouth is at FACE.mouth y 0.075 (was 0.077) with fuller rest lips (`HEAD2.june.lips`); Felix's at y 0.052
  (was 0.055). The speech morphs ride `mouthFrame`, untouched.
- **r3-hair:** Felix's jaw and chin are 7 mm lower (the stubble follows FACE); June's chin 7 mm higher.

## face3 (the third face sculptor; continues face2's "next" list)

Branch `r3-face3`, dev server :5469 (stopped), scratch `~/code/iabied-musical/out/r3/face3/` (`set.sh <name>` renders the judging
set, `lab.sh <name>` June in the lab: neutral, laugh, surprised, three-quarter, blink 0.55 and 1; `crop.sh <before> <after>` June's
face at 01 41 and 46 beside `ref_073`). Edits outside `sculpt-face.ts` are marked `r3:face3` (`rig.ts` FACE june eye / brow,
felix cheek; `materials.ts` SKIN.june lip, `LID_AO`, `TOY_LID2`; `face.ts` `asLid`'s call, `LID_SPAN.lowLook`).

**RESUME HERE (face3).** Landed on `anim-r3`, in order:
- **f3-1 (7bc93842a), June's eyes wider, one step: 0.24 to 0.26 of the face's width.** FACE.june.eye r 0.045 (was 0.042), x 0.047
  (was 0.044: the gap between the eyes stays nine-tenths of an eye-width); `HEAD2.june.eye` in 0.62 / out 0.67 (were 0.6 / 0.64);
  the brow and `HEAD2.june.orbit` out 3 mm with the eye. The lids, lash line and seam follow (all are × the ball's radius).
  **The stop:** at 0.28 (x 0.0505, r 0.047, in 0.64 / out 0.7) the far eye's outer corner lay on the face's outline in
  three-quarter and the shut lid's mound stood past it (`s2/lab.jpg`, `s4/tq.jpg` panels 3 and 5); at 0.27 (x 0.0485, r 0.046,
  0.63 / 0.68) the shut lid still bulged the outline (`s4/tq.jpg` panels 2 and 4) for a gain nobody would see in a film frame.
  Both backed out. No white over the iris at rest or in surprise, no gap or crease in a blink or the laugh's squint
  (`s4/lab.jpg` is the 0.27 sheet; the 0.26 state in the films: `z/sheet.jpg`). To go wider the face must be wider at the eyes
  first (cranium r.x 0.103, the hair is fitted to it) or the eyes nearer than nine-tenths apart: a director's call.
- **f3-2 (da60cc088), June's lips a soft rose.** `materials.ts` SKIN.june lip 0xc8706a at lipAmt 0.92 (was 0xcc7a6e at 0.65: on
  the fuller lips it read as skin). Felix's (0xb9735a at 0.45) is near his skin already: unchanged. `s3/ba.jpg` (01 at 41 and 46,
  before and after, beside `ref_073`).
- **f3-3 (685eb3ff9), June's jaw line.** `HEAD2[id].angle` (new, optional: c, r, k): a soft mass each side at the jaw's angle
  under the ear, added in `headForms`; June's c [0.047, 0.066, -0.006] r [0.016, 0.017, 0.03] k 0.025. The side of her head ran
  from the ear to the neck as one bowl; now the lower face turns in to the neck along a soft line from the chin to under
  the ear. `j1/ba.jpg` (the lab: front, three-quarter, profile; before above, after below). Off: delete `angle`.
- **f3-4 (3aa8a0fea), Felix's mid-face a little narrower.** FACE.felix.cheek c.x 0.047 r.x 0.042 (were 0.05 / 0.044),
  `HEAD2.felix.orbit` c.x 0.055 r.x 0.041 (were 0.058 / 0.043): 3 to 5 mm a side at the cheekbone; the stubble and sideburns
  sit on it (`s4/felix.jpg`: the lab front and three-quarter, 01 at 16; `s4/felix16.jpg`: 16 at 24 before and after beside
  `ref_081`). The cranium (r.x 0.118) is untouched: the hair is fitted to it.

- **f3-5 (bb35c254e), the lowered lid is the skin round it (the last of the goggles, and the "spectacle arm").** Two causes.
  (a) Tone: measured in the lab at a full blink the shell was 3 to 7% brighter than the skin over the fold and pinker; its
  albedo was the same, its lighting was not. The face's skin right round an opening keeps about 0.84 of its baked occlusion
  (after `SKIN_LID_AO_LIFT`) and is matt there (`SKIN_RIM_MATT`); the shells baked no occlusion and kept the full sheen.
  `materials.ts` `LID_AO` 0.84 and the rim's matt on a HEAD2 head's shells (`TOY_LID2`, set by `asLid(m, true)` in `face.ts`):
  after, lid and skin above it measure (214, 169, 140) against (215, 172, 144) (`L0/lid.jpg` before, `L1/lid.jpg` after: full
  blink and half-shut, June front and three-quarter, Felix, 01 at 60 in 9:16). (b) The pale strip from the eye's outer
  corner to the temple, and the pale edge over a half-lowered lid: the SHELL coming through the skin. The shells are rigid,
  0.25 mm under the mound over the eyeball; the brows' and cheeks' shapes moved that skin straight down or up, so on the
  mound's curve it sank under the shell (`m0/sheet.jpg`: the lab at blink 0.55 with browDown, browOuterUp, squint + cheekRaise,
  browInnerUp: the strips). `sculpt-face.ts` `EYE_SLIDE` (in `bakeMorphs`): no shape brings a vertex within `band` (12 mm) of
  the mound nearer the eye's centre than it rests, so the skin slides over the ball with the brow (`m1/sheet.jpg`).
  `EYE_SLIDE.on` false for the shapes as they were. Films: `F1/june01.jpg` (01 at 41, 46, 60 and 9:16 at 60), `F1/07z.jpg` (07
  at 18, 26).
- **f3-6 (1af41dd3b), the lower lid follows an upward look.** `face.ts` `LID_SPAN.lowLook` 2 (was 0.55). Felix's "dark bags" with
  his head bowed were the white of the eye under the iris, grey in the brow's shade (`F1/felix13.jpg`: 13 at 14, the checker's
  still over the lid fix alone). The shell is the skin's tone now, so the lid can rise with the look and cover it
  (`G1/felix.jpg`: 13 at 14 and 38, before and after; June at 01 46: `G1/june.jpg`, no band under her iris).
- **f3-7 (660d01f26), a frown is a gentle fold.** `sculpt-face.ts` `BROW_SOFT` (HEAD2 heads only; the toy's heads keep BROW's
  numbers): the frown's drop × 0.83 and its pull to the middle × 0.7, eased to nothing over 20 mm at the middle (was 14); the
  brows' region begins 0.2 of the eye's radius under the fold (was `BROW2.lid` 0.12) and 14 mm lower again past the eye's
  outer corner. A full drop was 7.5 mm over the 12 mm between the fold and the brow: the skin squeezed by nine-tenths at
  its middle, a carved crease over each eye and to the temple. `m4/bd.jpg`: the lab (rows 1, 2) and 14~warning at 10 and 14
  (rows 3, 4), before left or above, after right or below.
- **The eye's width by the gap: tried, left at 0.26.** x 0.046, r 0.047, in 0.63 / out 0.68 (each eye 0.276 of the face, the gap
  0.78 of an eye): in three-quarter the far eye's corner and its shut lid's mound sit on the outline (`E1/tq.jpg`: 0.26 then
  the trial, neutral and shut, and the trial from the front), and beside `ref_030` she is not more appealing, the eyes read
  close-set (`E1/ba.jpg`: 01 at 41 and 46, 0.26 then the trial). Backed out.

**Not done / next, ranked:**
1. **A thin outline round a half-lowered lid** (01 at 60 in 9:16, `Z2/zoom.jpg`: the start of this pass, then the final state):
   the 0.25 mm step from the skin's edge to the shell, lit from above. The tone is matched; the next step is geometry (the
   shell flush with the opening's edge, or the lids as the face's own skin: r3-face's item 0). The dark wedges between each
   brow's inner half and the eye (01 at 46 and 60, r3-face's item 3) went with `EYE_SLIDE`: they were the shell uncovered.
2. **A thin level line across the nose's bridge between the eyes' tops with both brows fully down** (the lab only,
   `m4/bd.jpg` rows 1 and 2; not seen in a film frame). Not traced.
3. **The white of the eye is grey in the brow's shade** (`eyes.ts` SCLERA): with the lids fixed it is what still reads dull
   round the iris (01 at 46, 13 at 14).
4. Felix: ears larger; a second narrowing step only with the hair's owner (cranium r.x).
5. June's eyes past 0.26: needs a wider face at the eyes (cranium r.x 0.103, the hair is fitted to it).

**The final state** (at 3d9cc5571, Ada's and Okafor's new heads in): `Z2/sheet.jpg` (01 at 41, 46, 60; 16 at 24, 34; 19 at 51; 19 at 60 with Ada;
10 at 30; 01 9:16 at 60; 12 at 30 and 19 at 50, eyes shut), `Z2/june.jpg` (June at 01 41, 46, 60 and 19 51), `Z2/laugh.jpg` (19 at 51, her squint).

**Verify:** `out/r3/face3/set.sh x` then look at `x/` (01 at 41, 46, 60; 19 at 51; 16 at 24, 34; 01 9:16 at 60); `lab.sh x`.
Ada and Okafor (no `HEAD2` entry, untouched code paths): 19 at 60 and 10 at 30 in `z/sheet.jpg`. tsc clean at 660d01f26.
Frame cost unchanged; the head's bake adds two ellipsoids for June and one pass over the vertices near the eyes per shape (`EYE_SLIDE`).
`out/r3/face3/` also has `lid.sh` (the lids' sheet), `m.sh` (the brows' shapes over a half-shut eye), `films.sh` and `g.sh` (the checker's frames).
