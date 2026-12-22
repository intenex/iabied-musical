# blender/: the June & Felix scenes as code-built 3D (Blender + Cycles)

**An early experiment, not in use.** June and Felix are made in [`show/june-felix`](../show/june-felix/README.md). Nothing here ships; don't build on it.

The dialogue scenes built entirely in code: every character, set, rig, light and
camera is Python run headless in Blender 4.5 (`/Applications/Blender.app`), rendered in Cycles on the
Metal GPU. No downloaded assets. The look target is the user's reference cut
`~/Downloads/scene01-anim-full-phone.mp4` (book-01 scene 1, the animated version).

## Run

```bash
bash blender/run.sh blender/characters/lookdev.py -- --who june [--views front,3q,side,bust]  # character turnaround
bash blender/run.sh blender/characters/rigtest.py                                            # expression sheet
bash blender/run.sh blender/sets/kitchen_test.py -- --view june                               # the set alone
bash blender/run.sh blender/shots/june_mcu.py -- --still 40                                   # one frame of the shot
bash blender/run.sh blender/shots/june_mcu.py -- --frames 1-127 --samples 32                  # the whole shot
bash blender/shots/finish.sh june_mcu 72.033 5.267                                            # mp4 + side-by-side
```
Everything renders to `out/blender/...` (gitignored). `run.sh` is `blender -b --factory-startup -P`.

## Map

| What | File | Where to change it |
|---|---|---|
| SDF modelling, meshing (OpenVDB), sparse part grid, snapping, flat tubes | `lib/sdf.py` | primitives at the top, `Grid` for many small parts |
| Render settings, cameras, lights, colour management | `lib/scene.py` | `render_setup(look=, exposure=)` |
| Shared materials (skin, knit, fabric, hair...) | `lib/mat.py` | one function per material |
| June's head: proportions, eyes, lids, lashes, brows, nose, mouth, skin colours | `characters/june.py` | `P` (sizes in metres), `COL` |
| June's hair: cap, bun, fringe and strands, flyaways, hair shader | `characters/june_hair.py` | `CAP`, `BUN`, `LOCKS` (control points + radii), `COL` |
| June's tee and cardigan | `characters/june_body.py` | `BODY`, `NECKLINE`, `CARD`, `COL` |
| June's rig: bones, skin weights, mouth/brow shapes, teeth, blink, gaze | `characters/june_rig.py` | `JAW_MAX_DEG`, `BLINK_DEG`, `SHAPES`, `BONES` |
| The kitchen set and its practical lights | `sets/kitchen.py` | constants block at the top |
| The June close-up (72.03-77.30 s of the cut) | `shots/june_mcu.py` | `WORDS` (lip-sync), `VISEMES`, `HEAD`, `BROWS`, `BLINKS`, `GAZE_SHIFTS`, camera and light constants |

## How the pieces work

- **Modelling.** Shapes are signed distance functions in numpy, combined with smooth unions, and
  meshed through Blender's bundled `openvdb`, so a proportion is a number, not a sculpt. Hair locks are
  flat-section tubes along Catmull-Rom paths, snapped onto the skull, merged in a sparse grid so each
  lock only costs its own box.
- **Shading.** Per-vertex attributes carry what the shaders need: `masks` (lips, blush, lid shadow,
  mouth inside) on the skin, `hair_uv` / `hair_dir` (strand coordinates and flow) on the hair,
  `knit_uv` on the cardigan (stitch columns, rows and the front band).
- **Rig.** Armature (root, chest, neck, head, jaw) with computed weights; shape keys for wide / round /
  smile / frown and three brow poses; blink lids on pivots; the eyes track an empty (`june_gaze`).
  `Rig.head / jaw / shape / blink` key everything.
- **Lip-sync.** Word times from Whisper (large-v3-turbo, the align venv) are split into visemes, each
  keyed at its share of the word, `LEAD` seconds early. Audio is the reference cut's own.

## Recipes

- Change a line's timing: edit its `(start, end)` in `WORDS` in the shot file.
- Mouth too open or shut overall: `JAW_SCALE` in the shot; one shape: its row in `VISEMES`.
- Bigger eyes: `eye_r` and `open_*` in `june.P` (keep `iris_frac` about 0.57).
- Move the fringe: edit the points of `fringe_a`...`fringe_d` in `june_hair.LOCKS`; they re-snap to the skull.
- Brighter face or darker room: `CHAR_LIGHTS` powers and `ROOM_LIGHT_SCALE` in the shot.
- Frame tighter: `CAM_DIST`, `CAM_LENS`, `CAM_SHIFT`; the background behind her: `CHEAT` and `CAM_ANGLE`.
