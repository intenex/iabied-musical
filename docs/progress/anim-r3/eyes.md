# anim-r3 · eyes (r3-eyes)

## RESUME HERE

**State.** Landed on `anim-r3`: the new eyeball shader, the lids' paint (lash line, lower rim), June's lash fringe, the
brows as hair. Next in order: the re-fit to r3-face's new head when it lands (see "Re-fit"), then run-time polish, then
the eyeball's fine tuning against `ref_073` / `ref_017`. June and Felix only this round (the director's call: Ada and
Okafor share the code and are not to be broken; they have entries in every table, untuned).

**Files.** `src/cinema/look/toy/eyes.ts` (new: the eyeball's shader `eyeMaterial` and its numbers `EYE`, each character's
iris `EYE_IRIS`; the lids' paint `paintLid` / `LID_PAINT`; the lashes `lashFringe` / `LASH_FRINGE` / `LASH_VINYL`; the brows
`browHair` / `BROW_HAIR` / `BROW_VINYL`). `face.ts` builds the eye from them (in `ToyFace.build` and `skinMaterials`) and
hands the ball's shader the lids' roll and crescent bend each pose (`uLidRoll`, `uLidBend`, in `aimEyes`). `materials.ts`
keeps a one-line re-export marked `// r3:eyes`.

**Switches** (all `&toyoff=a,b`): `eyeball` the old painted eye; `lidpaint` no lash line or rim paint; `lashes` no fringe;
`browhair` the plain vinyl brow. `&toyeye={"IRIS":{"depth":0.1}}` overrides a number in `EYE` for a page (guarded: only
EYE's own groups and fields, numbers only).

**Verify.**
```bash
B=http://127.0.0.1:5452
npx tsx render/frames.ts --video book-01 --at 30,41,84 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-16 --at 9.9,31.4 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-19 --at 29,44.4,50.7 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-10 --at 30,50 --out <dir> --base $B --q '&toysamples=4'      # the dark kitchen
npx tsx render/frames.ts --video book-01 --w 1080 --h 1920 --at 41 --out <dir> --base $B --q '&toysamples=4'
# the eyes and brows very close (front t 0-19, three-quarter 20-39, profile 40-59; EXPR in the lab's file)
npx tsx render/frames.ts --lab look-toy-face --video easy-3d --at 0,4,20 --out <dir> --base $B --q '&who=june&fov=9&dy=0.035'
```
Set the crops next to `ref/anim-ref/ref_073.jpg` (June) and `ref_017.jpg` (Felix). Evidence:
`~/code/iabied-musical/out/r3/eyes/` (`base/` before; `v2/` the ball alone; `v7/`, `v8/` with lids, lashes and brows;
`v6/`, `v7/` the lab's closes).

## Re-fit (when r3-face's head lands)

- The ball's shading reads the lids from `uLidU`, `uLidD`, `uLidRoll`, `uLidBend`: if the lids stop being half shells
  turned about the eye's x axis, `lidLocal` in the ball's fragment shader and the four uniforms' feed in `aimEyes` change.
- `EYE.SCLERA.cornerIn` / `cornerOut` are where the opening's corners are (rad of azimuth round the socket): re-measure on
  the new opening (the white should darken into each corner, not before it).
- `paintLid` reads the lid shells' rest geometry: y up from the edge at 0, the cut face's normal across the opening. A lid
  with another edge needs its own distance-to-edge there.
- `lashFringe` roots the lashes on a circle of radius `LID.outer` x r at the lid's edge; `LASH_FRINGE.june.a` is the arc.
- `browHair` reads `FACE.brow` (len, th, arch, tilt), `BROW_FIT.taper` and the frame `faceAnchors` gives (browL, browYaw,
  browPitch): the same numbers `browField` / `browHead` build the brow from. If the brow's sculpt changes shape, feed the
  new spine and half height (the fragment's `byr`, `bhh`).
- EYE_READ / EYE_AIM (gaze reads) were left alone: the iris's outline is unchanged. If the opening changes, re-run
  `tools/toyface/eyeline.mts --orbit` + `eyeread.py` for `EYE_READ.a`.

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
- (next) a warmer, lighter white, a darker limbal ring, a stronger fill reflection, a wider lid shadow; the old lash wing tucked in where the fringe makes the wing (`WING_TUCK`, `tuckWing`)

## Asks

- **r3-face (sculpt-face.ts / rig.ts FACE.brow):** the brows' sculpt is thin against the reference (June's `th` 0.0066,
  Felix's 0.0082; the reference's are about 1.5x that at the inner half, Felix's nearly 2x). The hair shading follows
  whatever `th` is. Also: the lash tube (`lashField`) could go once the lash line is painted (it reads as a moulded
  bead in a very close shot), and June's wing cone (`LASH_WING`) with it: the fringe makes the wing.
- **r3-look / whoever owns look.ts:** `catch1` is used as before; nothing needed. A closer framing in the closes would show
  the iris and brow hairs (at today's close a brow is ~60 px long).

## Left, ranked

1. Re-fit to the new head (above).
2. The white is still a touch grey next to `ref_073`; the limbal ring could be darker; the lid's shadow on the ball wider
   in the warm closes.
3. The key highlight's shape (a round dot): a soft window shape would sit better in the day scenes (19).
4. Ada and Okafor: untuned entries.
