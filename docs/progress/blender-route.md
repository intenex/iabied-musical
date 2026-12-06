# The Blender route: June & Felix scenes built in code

Started 2026-12-05 (the user: "find a way we make Seedance-level animations using Blender and Opus …
try making it as close as you can"). The alternative to generating the dialogue scenes in Seedance:
characters, set, rig, lights and camera are Python run headless in Blender 4.5, rendered in Cycles.
How to run and where everything lives: [blender/README.md](../../blender/README.md).

## Target

The user's reference cut `~/Downloads/scene01-anim-full-phone.mp4` (book-01 scene 1, 93 s). First shot
remade: June's close-up, 72.03-77.30 s, "One in ten. One in five. Then they go back to their desks."
Reference frames for comparison: the cut at 74 s; `show/seedance/bible/june-face.jpg`, `june-full.jpg`.

## Status

- [x] Pipeline: SDF modelling (numpy) -> OpenVDB meshing -> Cycles on Metal; sparse grid for many parts
- [x] June's head: eyes with iris/cornea, almond openings, blink lids, lash line, brows, nose, lips,
      mouth cavity, teeth, tongue; skin masks (lips, blush, lid shadow)
- [x] June's hair: cap with pulled-up grooves, messy bun, side-swept fringe split into strands,
      face-framing strands, flyaways; strand-flow shader
- [x] June's charcoal tee and oatmeal chunky-knit cardigan (stitch and rib shader)
- [x] Rig: neck/head/jaw bones, weights, mouth and brow shape keys, blink, gaze target
- [x] Kitchen set (a builder agent, `blender/sets/kitchen.py`; matches the reference wide, June and
      Felix angles)
- [x] Shot `june_mcu`: lip-sync from Whisper word times, acting curves, camera at the reference angle,
      character lights linked to June only
- [x] Full render of june_mcu (v2, 2026-12-05) and side-by-side with the reference (`blender/shots/finish.sh`);
      outputs in `out/blender/shots/june_mcu/` (`june_mcu.mp4`, `june_mcu_vs_ref.mp4`; v1 in `v1/`)
- [ ] Felix (same method: warm brown skin, dark wavy hair, stubble, chambray shirt over mustard tee)
- [ ] The other shots of scene 1, then the cut

## Known gaps against the reference (next passes)

- Face reads younger and rounder than the reference; cheekbones, nose bridge and lip shapes need work.
- Hair is sculpted-solid; the reference has softer, finer strand groups and a looser bun.
- The cardigan is a stiff shell; the reference drapes and folds (cloth sim or sculpted folds).
- Mouth shapes: no F/V lip tuck yet; corners could pull more on "ee".

## Timings (M1 Max)

Build June ~40 s (head, hair, body, rig). The shot, 127 frames at 1280x720, 32 samples, motion blur: 29 min
(~14 s a frame).
