# anim-r3 · eyes (r3-eyes)

## RESUME HERE

**State (after the director's two reviews of the integrated head, 9f33c618 and 86140509).** All landed on `anim-r3`:
- **Review 1** (the eyes were the scariest thing on screen): dark warm irises that read as one disc with the pupil, the
  cool fill and sky reflections all but off; the lids wrap the ball on the new heads (every lid move scaled to the almond,
  `LID_SPAN.k`; the ball shaded warm toward the fold and corners from the opening itself, `HEAD2[id].eye`); a shut eye is
  not flattened; fuller, darker brows (`BROW2` taper in the shading, `BROW_COLOR`).
- **Review 2** (the stare gone, the eyes sleepy and dull): one crisp bright key catchlight on the upper iris that reads at
  the films' framing (`CATCH.level` 1.7, `r` 0.2 x irisA, `lid` 0.025) and a faint warm second one (`fill` 0.11); a 15%
  larger iris (`EYE_IRIS[id].size`, x FACE irisA and pupilA); the upper lid rests over the iris's top fifth
  (`LID_SPAN.restUp` 0.05 over FACE lidUp: the lash line's thickness hangs under the edge); a smile narrows the eye from
  below (`LID_SPAN.upSquint`); the lid shells are socket-toned and matt (`LID_TONE2`), so a narrowed eye is skin with a dark
  lash line, no pale crescents; the ball's shade and the lower rim's paint are lighter (Felix's eye area in 16 was a dark
  hollow).

- **Review 3** (catchlight and awake lids right; the whites glowed): the white is a warm light grey-cream, capped under
  the cheek's highlight (`SCLERA.col`, `SCLERA.cap` 0.42 linear luminance), shaded wider toward the lids and the fold
  (`LIDS_ON_BALL.dark` 0.5 / `soft` 0.42, `SCLERA.foldDark` 0.5 / `foldSoft` 0.34), and the sheen and rim no longer add to
  it; the iris takes less of that shade. The wet line and the lower rim's paint are quieter (a softer lower lid line).
- **A bug to know about:** `5b4f51154` gave the new heads' lids a clear coat of 0 and their program failed to compile, so
  the lid shells were not drawn from then until `f2c4d918d` (the ball showed over the lash line and under lowered lids:
  the "white crescents" of review 3 were partly this). `LID_TONE2.coat` is 0.02; r3-skin also guarded the shader. To
  catch this class of error: any `tools/toyface/*.mts` run prints the page's `[page] error` lines (frames.ts does not).
  The lids are the skin's own colour now (`LID_TONE2.k` 0.97), matt.

- **The must-fix (the lid shells read as pale goggles, worst half or fully shut)**: on the new heads the shells are the
  skin's untouched material (`wear('skin')`; `&toylidmat=matt` draws the old `LID_TONE2`), take the face's shadows
  (`LID_SHADOW`), carry no baked occlusion and no lower-rim paint (`paintLid(..., flush)`). (`LID_FLUSH`, the shells scaled
  out to just under the skin's surface, is OFF: the shell came through the skin as a pale spot by the outer corner;
  `&toylidflush=under` tries it.) r3-skin added `asLid(lidM)` (a flattened shading
  normal, materials.ts TOY_LID) on the same material: keep that line. Measured in 01 9:16 at 60 the lid is now within
  about 10% of the skin beside it (`out/r3/eyes/g8/cmp.png`: no tone step). **What is still visible is the oval outline itself**: a thin
  crease where the face's skin meets the shell (the opening's bevel in sculpt-face.ts `eyeOpening`, `HEAD2.eye.edge`, and
  the face's occlusion round the rim); that edge is r3-face's and r3-skin's. From this side the lever left is feathering
  the shell's own shading into the skin's at the rim (the ball's shader knows the opening: `uOpenA` / `uOpenB`; the lid's
  does not yet).
- **Felix's lower-lid bags** (the lower lid rose with an upward look and filled the opening's lower part): the lower lid
  hardly follows an upward look on the new heads (`LID_SPAN.lowLook` 0.2).
- The lash fringe ends inside the eye's outer corner (`LASH_FRINGE.june.a` to 0.56, shorter outer lashes): past it the
  lashes drew a dark scratch out of June's eye.

**Next, ranked.** (a) The goggle outline that remains (above): check the director's stills again once r3-face's and
r3-skin's edge work is in (`out/r3/qa/sweep/01v/book-01_0060`, `02/book-02_0046`, `05/book-05_0006`, 01 at 46, 19 at 51;
mine after the fix: `out/r3/eyes/g6/sheet.png`, `g8/cmp.png`). (b) Watch a clip, not stills: blinks and the lids' follow at speed (01
36-48, 19 44-53). (c) The white's level against the lit cheek in every light (`SCLERA.cap`). (d) `EYE_READ.a` for June and
Felix is r3-face's 0.03 by eye: re-measure on the almond (`tools/toyface/eyeline.mts`, `eyeread.py`; `&toyeyeid` draws the
iris at FACE irisA, not x `EYE_IRIS.size`). (e) The catchlight is one round dot whatever the source. (f) Ada and Okafor:
untuned entries, the toy's head.

**Files.** `src/cinema/look/toy/eyes.ts` (the eyeball's shader `eyeMaterial` and its numbers `EYE`, each character's iris
`EYE_IRIS`; the lids' paint `paintLid` / `LID_PAINT`; the lashes `lashFringe` / `LASH_FRINGE` / `LASH_VINYL`, `tuckWing`;
the brows `browHair` / `BROW_HAIR` / `BROW_VINYL` / `BROW_COLOR`). `face.ts`: `ToyFace.build` and `skinMaterials` build the
eye from them; `aimEyes` poses the lids (`LID_SPAN`) and feeds the ball's shader (`uLidU`, `uLidD`, `uLidRoll`,
`uLidBend`). `materials.ts` keeps a one-line re-export marked `// r3:eyes`.

**Switches** (`&toyoff=a,b`): `eyeball` the old painted eye; `lidpaint` no lash line or rim paint; `lashes` no fringe;
`browhair` the plain vinyl brow; `lidskin` the lids' old own skin; `lidshadow` the lids take no shadows. `&toylidspan=k` overrides `LID_SPAN.k`; `&toylidmat=matt` the lids' `LID_TONE2` look.
`&toyeye={"IRIS":{"depth":0.1}}` overrides a number in `EYE` for a page (guarded: only EYE's own groups and fields,
finite numbers only).

**Verify.**
```bash
B=http://127.0.0.1:5452
npx tsx render/frames.ts --video book-01 --at 30,41,46,84 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-19 --at 44.4,50.7 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-10 --at 30,50 --out <dir> --base $B --q '&toysamples=4'      # the dark kitchen
npx tsx render/frames.ts --video book-01 --w 1080 --h 1920 --at 41 --out <dir> --base $B --q '&toysamples=4'
# the eyes and brows close (front t 0-19, three-quarter 20-39, profile 40-59; EXPR in the lab's file; &blink=1 shut)
npx tsx render/frames.ts --lab look-toy-face --video easy-3d --at 0,1,2,4,6,9,20 --out <dir> --base $B --q '&who=june&fov=16&dy=0.0'
```
Set the crops next to `ref/anim-ref/ref_073.jpg` (June) and `ref_017.jpg` (Felix). Evidence:
`~/code/iabied-musical/out/r3/eyes/` (`base/` before the round; `v10/` the toy's head with the new eyes, lashes and brows;
`h1/` the new head before the director's reviews; `d1/` before review 2's fixes; `w1/` after review 3; `g1/` the goggles
before the must-fix, `g6/` after it, `g5/zz.png` Felix's lower lids; `h8/all.png` the lab on the new head).

## On the new heads (the re-fit, done)

- The ball's shader takes the almond (`HEAD2[id].eye`: up, down, in, out, tilt, n) and shades toward its edge; the old
  corner numbers (`SCLERA.cornerIn` / `cornerOut`) serve Ada and Okafor only.
- The lashes root on the thinner shell (`LID2.outer`); the old wing is off in the sculpt, `tuckWing` is harmless.
- `paintLid` still reads the shells' rest geometry (edge at y 0).
- `browHair` takes `BROW2` (the new brow's taper) when the head is a `HEAD2` head.
- If the lids stop being half shells turned about the eye's x axis, `lidLocal` in the ball's fragment shader and the four
  lid uniforms' feed in `aimEyes` change.

## The eyeball (eyes.ts)

One sphere, shaded in the ball's own space (+z the gaze). Constants, all in `EYE`:

| group | what | constants |
|---|---|---|
| `SCLERA` | the white: warm, darker toward the ball's edge, the corners and under the lids, a soft pink at the inner corner | `col`, `shade`, `edge`, `cornerIn`, `cornerOut`, `cornerK`, `pink` |
| `IRIS` | set back behind the cornea (the view ray bent at the surface and met with a shallow bowl: depth and parallax), radial fibres, a lighter ring round a large soft pupil, a dark limbal ring, the caustic crescent on the side away from the key | `depth`, `bowl`, `ior`, `pupil`, `pupilSoft`, `inner`, `innerR`, `mid`, `limbal`, `limbalR`, `limbalOut`, `fibre`, `fibreN`, `collar`, `collarR`, `caustic`, `causticR`, `bowlLit`, `lit` |
| `LIDS_ON_BALL` | the upper lid's soft shadow and contact line, the lower lid's occlusion and wet line, measured from the lids' real edges (their angles, roll and crescent bend) | `dark`, `soft`, `keyUp`, `contact`, `contactW`, `lowDark`, `lowSoft`, `wet`, `wetW`, `wetAt` |
| `CATCH` | one crisp key highlight kept on the cornea (within `max` x irisA of the gaze, at least `min` off it, `lid` clear of the lids), a soft low fill reflection on the other side, the screens' blue one, a wet sheen | `r`, `edge`, `glow`, `max`, `min`, `lid`, `push`, `fill`, `fillR`, `fillWide`, `fillAt`, `sheen`, `sheenPow`, `fresnel` |

The iris's outline is still the cap inside `irisA` on the ball, so EYE_READ's calibration (where the iris sits in the
opening) is unchanged; only what is seen inside it moved (the pupil sits in the middle of the limbus from any side).
The lights are look.ts's EyeLights, unchanged.

Cost: the ball's shader is a few dozen instructions more on two small spheres a face; a 1080p frame at `&toysamples=4`
measured the same as before within noise (1.1-2.0 s a still either way).

## Lids, lashes, brows (eyes.ts)

- **`LID_PAINT`** (vertex colours on the lid shells, x the lid's skin): the upper lid's lash line, dark from the edge up
  `w` x r, `wOut` more by the outer corner; the lower lid's rim a shade darker and warmer. The shells' cut faces (which
  faced the lamp and read as a pale hard rim) take the line's colour. The lid material draws with vertex colours
  (`lidM.vertexColors`, face.ts `skinMaterials`).
- **`LASH_FRINGE`** (June only): 72 fine tapered lashes on the upper lid's edge, short at the inner corner, long, dense and
  swept at the outer; child of the upper lid, in its crescent bend list. `LASH_VINYL` keeps them near black and matt.
  Felix has the lash line alone.
- **`BROW_HAIR`**: the brow's sculpt shaded as hair. In the brow's own frame the hairs follow a flow (upright at the inner
  end, laid over toward the tail, rows leaning together), two layers of hairs plus clumps that still read in a mid shot,
  and the outline feathers into hair tips (alpha-blended, no depth write). It reads the rest position, so it rides the
  brow's morphs. `BROW_VINYL` makes the vinyl matt (the moulded bar's long highlight is gone). June: neat (`wild` 0.1);
  Felix: thicker hairs, unruly (`wild` 0.3).

## Run-time (face.ts), as found

Already there from earlier rounds and checked working with the new ball: blinks close in 70 ms and open in 170
(`blinkAt`), the upper lid follows the gaze down (`open` in `aimEyes`: − pitch x 0.75), a smile lifts the lower lid
(`LIDS.lowGain`, `LIDS.cheek`), the pair never crosses or walls (`EYE_AIM`, `EYE_READ`, `EYE_FAR`, `EYE_TURN`). Not
retuned this round.

## Landed

- `5610bdbcf` the eyeball shader
- `d63a945cb` the lids' paint, June's lashes, the brows as hair, the guarded `&toyeye`
- `d92dbe741` the old lash wing tucked in where the fringe makes the wing (`WING_TUCK`, `tuckWing`); first tuning
- `dc8a1bdf8` the brows' ends fade cleanly, a quieter wet line
- `ace217dbc` the lid shells in the face's skin look
- `7425568c8` the director's (1): dark warm irises, reflections cut, the highlight sized to the iris
- `9127ae484` the director's (2) and (3), r3-face's asks: `LID_SPAN`, the almond's shade on the ball, plain-skin lids
- `8c00db8ca` the director's (4): fuller, darker brows on the new heads
- `4d8b9db6a` a smile narrows the eye from below (`LID_SPAN.upSquint`), a matt near-black lash line, whole brows
- `5b4f51154` review 2: the catchlight back and readable, a larger iris, the lid's rest, lighter shade, `LID_TONE2`
- `f2c4d918d` the lid shells drawn again (clear coat 0.02), their tone nearer the skin's
- `ec519ad3b` review 3: the whites capped and shaded, the lids in the skin's own colour, a softer lower lid line
- `d581ad1ce` the must-fix: the lid shells in the skin's untouched look, shadowed, unringed, flush; the fringe trimmed
- `75a4b42f9` the lower lid a thin edge in an upward look (`LID_SPAN.lowLook`)
- (last) `LID_FLUSH` off (the shell came through the skin by the outer corner)

## Asks

- **r3-face:** (1) the ball still stands proud of the socket seen from the side (FACE.eye `proud` 0.16 / 0.15): a little
  deeper would let the lids wrap it; the lid shells and the skin's mound share the eye's centre, so I can't move the ball
  alone without opening a gap. (2) The fold's rim shows as a ring round a shut lid (you are thinning it). (3) The lash tube
  (`lashField`) reads as a moulded bead very close; the painted lash line and the fringe carry the lash now.
- **look.ts's owner:** nothing needed; `catch1` is used as before.

## Left, ranked

See "Next, ranked" under RESUME HERE.

## eyes2 (a 25-minute fix-up of three eye defects; r3-eyes2)

**RESUME HERE.** Two of three landed, on `anim-r3`; the dev server is stopped. Scratch: `out/r3/eyes2/` (main checkout).

- **e2-1 (8cc192c15), a lowered lid's line is dark in every light.** The pale, almost white slit under a lowered or
  nearly shut lid was not the lash line: it was the sliver of BALL between the lids, taking the wet line, a catchlight and
  the screen's glint (10 at 66, 15 at 42). `eyes.ts` **`EYE_SLIT`** `{ from 0.1, to 0.28, dark 0.1 }`: where the opening
  (upper edge to lower edge, rad: `dU + dD` in the ball's shader, the same right across an eye) is under `from` the ball
  is x `dark` and takes no highlight (wet line, both catchlights, the screen's, the sheen); whole from `to` up. An open
  eye is 0.6 rad and a half-lowered lid 0.3: untouched. `&toyoff=eyeslit` off. Evidence: `before/z10_66.png` against
  `a1/z10_66.png` (zooms), `a2/sbs_book-15_0042.jpg`, `a2/sbs_book-12_0030.jpg` (shut lids: as before, clean).
- **e2-2, Felix's under-eye band nearer the cheek's tone (a part fix).** What is left of the "bags" is the LOWER LID'S
  SHELL, risen with the look (`LID_SPAN.lowLook` 2), a band darker and redder than the cheek (it takes the opening's
  occlusion, `LID_AO`, over its whole height), over a soft dark line where the skin's rim meets it. `eyes.ts`
  **`UNDER_EYE.lift`** `{ felix: [1.1, 1.15, 1.17] }`: the lower shell's vertex colour x this (over 1), Felix only (June's
  lower lid is already at or over her cheek's tone). `&toyoff=undereye` off. Evidence: `a4/z10_30.png` (before over
  after), `before/z10_14.png` against `a4/z10_14.png`. The band is nearer the cheek; the dark line under it is still there.

**Tried and backed out:** the lower shell's normals and the seam's (`EYE_SEAM`) under the eye turned straight out of the
face, so the band would not shade as a ball's underside: no visible change at 10 at 14 (`a3/z10_14.png`), so the dark line
is not the normals. Shadows off on the shells (`&toyoff=lidshadow`): no change either (`xA/z.png`).

**Left, ranked:**
1. **The dark line under Felix's lower lid** (10 at 14 and 30): it is on the SKIN at the opening's lower rim, not the
   shell. Next step: `materials.ts` `SKIN_LID_AO_LIFT` (0.5) raised for the rim UNDER the eye only (the fragment's `toyEo.y`
   under 0), then `UNDER_EYE.lift` retuned; or `LID_SPAN.lowLook` per character (Felix about 1.2) so less shell shows.
2. **The thin outline round June's half-lowered lid** (01 at 60 in 9:16, 07 at 18; `a2v/z.png`, the zoom as it stands): not touched this pass. At 01 60 her
   LOWER lid's band is also a shade paler than the cheek (the opposite of Felix's): an `UNDER_EYE.lift` for June under 1
   (about 0.96) is the first thing to try, then the upper shell's edge sunk under the skin (`LID_FLUSH`, off today).
3. A half-lowered eye (opening 0.3 to 0.4 rad) still takes its catchlight on a grey white (01 at 60 in 9:16): legitimate,
   but if it reads as a white dab, the catchlight's own strength under a low lid is the lever (`lit` in the ball's shader):
   `EYE_SLIT` at from 0.12, to 0.34 changed nothing there (the opening is wider than that), so it stayed at 0.1, 0.28.

Verify: `npx tsx render/frames.ts --video book-10 --at 14,30,66 …`, `book-15 --at 42`, `book-12 --at 30`, `book-19 --at 50`.
Frame cost unchanged (one smoothstep in the ball's shader).
