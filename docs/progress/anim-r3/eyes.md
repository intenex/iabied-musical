# anim-r3 · eyes (r3-eyes)

## RESUME HERE

**State.** The new eyeball shader is landed on `anim-r3` (see "Landed"). Next in order: lid shading and lashes, brows as
hair, then the re-fit to r3-face's new head when it lands, then run-time polish. June and Felix only this round (the
director's call: Ada and Okafor are not to be broken, and get no work of their own).

**Files.** `src/cinema/look/toy/eyes.ts` (new: the eyeball's shader, every number in `EYE`, each character's iris in
`EYE_IRIS`); `face.ts` builds the eye from it and hands the shader the lids' roll and crescent bend each pose
(`uLidRoll`, `uLidBend`); `materials.ts` keeps a one-line re-export marked `// r3:eyes`.

**Switches.** `&toyoff=eyeball` draws the old painted eye (A/B). `&toyeye={"IRIS":{"depth":0.1}}` overrides any number
in `EYE` for a page.

**Verify.**
```bash
B=http://127.0.0.1:5452
npx tsx render/frames.ts --video book-01 --at 30,41,84 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-16 --at 9.9,24,31.4 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-19 --at 29,44.4,50.7 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-01 --w 1080 --h 1920 --at 41,84 --out <dir> --base $B --q '&toysamples=4'
```
Crop the eyes (`ffmpeg -i f.png -vf crop=560:260:560:380,scale=1680:-1 o.png` for 01 at 41) and set them next to
`ref/anim-ref/ref_073.jpg` (June) and `ref_017.jpg` (Felix). Evidence: `~/code/iabied-musical/out/r3/eyes/` (`base/` before,
`v2/` the landed ball).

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

## Landed

(see git log on `anim-r3` for `r3-eyes` commits)

## Asks

(none yet)
