# Motion engines

Everything lives in `src/motion/`. One core, five "material systems" (engines) that share the CHERENKOV language, and a kit of reusable effects.

## Core principles

- **Pure functions of time.** Every frame is `render(stage, clock)` with no accumulated state. Frames are seekable, renderable out of order across parallel workers, and identical live vs. offline. Particles and growths are closed-form or precomputed with birth times.
- **Musical time.** Scenes ask the `Clock` for bars, beats, sections, lyric lines and words, and audio events (kicks, snares, chops, risers). A new recording re-times everything through the `TimeMap`.
- **Design units.** The short side of the frame is always 1080 units, so scenes lay out against `W/H/cx/cy` and recompose natively at 16:9, 9:16, 1:1, or anything else.
- **Three layers → one compositor.**
  - `ink`: printed matter, composited onto procedural paper.
  - `glow`: emitted light, bloomed. On paper it develops like a **cyanotype** (light turns the sheet Prussian blue); on night stock it's additive.
  - `hud`: crisp overlay type and instruments.
  - The WebGL2 compositor adds paper tooth and fibers, ink grit, a true-color shoulder curve, a warm vignette, 12 fps film grain, gate weave, chromatic aberration, glitch slices, flash and fade.

## Modules

| Module | What it does |
|---|---|
| `stage.ts` | Layers, design units, resize, per-frame post params |
| `post.ts` | WebGL2 compositor (paper, ink, bloom chain, cyanotype/emissive light, finishing) |
| `video.ts` | `VideoDef`, `Clock`, loader (scores, events, aligned timing) |
| `audio.ts` | Event pulses (`kickP`, `snareP`, `impactP`, `chopP`), envelopes, risers, stutters |
| `type.ts` | Glyph layout with real kerning, per-glyph drawing, karaoke word layout, text on paths |
| `fx/kinetic.ts` | **Kinetic type:** 3D fly-ins with motion trails, scramble-decode, outline draw-on, text-as-window masks, extrusion, type walls, glitch/RGB split, slams, math marks |
| `fx/particles.ts` | Sparks, embers, shockwaves, god rays, anamorphic flares, orbs |
| `fx/camera2d.ts` | 2.5D camera over all layers: drift, punch, roll, shake |
| `fx/sdf.ts` | **Organism:** GPU-raymarched SDF sculpture, engraved hatch shading + emissive veins |
| `fx/objects3d.ts` | Voxel number fields, neural nets, DNA helix, gravity-well grid, accretion-disk text |
| `lattice.ts` | 3D camera/projection, polylines with depth fog, grids, planes |
| `growth.ts` | Space-colonization growth with birth times (seekable), batched drawing |
| `contours.ts` | Marching-squares contours (engraved terrain, loss landscapes) |
| `kit/*` | Plate chrome, annotations, stamps, knockouts, probability panels, odometers, typewriter, lyric presenters |

## The five engines (style systems)

| Engine | Material | Used for | Built from |
|---|---|---|---|
| **INK** | Paper: engraving, woodcut, broadside, newsreel, blueprints, stamps | Parables, history, warnings (02, 05, 06, 07, 08, 15, 16, 19) | paper compositor, `contours`, `sdf` engraving, stamps, typewriter |
| **GLOW** | Light: growth, organisms, sparks, rays | The machine mind (03 choruses, 10, 11, 12) | `growth`, `sdf` glow pass, particles |
| **SIGNAL** | Instruments: terminals, probability panels, chat UIs, control rooms, odometers | 03, 04, 09, 11, 14 | `kit/instruments`, kinetic type |
| **LATTICE** | 3D line worlds: terrain, voxels, nets, helices, wells, ladders | 03, 04, 08, 12, 14, 17 | `lattice`, `objects3d` |
| **POSTER** | Giant type: walls, stencils, extrusions, stacked headlines | 01, 09, 17, 18 | `fx/kinetic` |

## Reference-video capabilities, all covered in code

- Per-letter karaoke color sweeps and ghost/lit/settled states → `kit/lyrics`, `sweepColor`
- Words flying in with 3D perspective and motion trails → `flyText`
- Text on curves, orbits, and 3D surfaces → `drawOnPath`, `accretion`, `onPlane`
- Wireframe environments, contour terrain, black-hole grid distortion → `lattice`, `contours`, `wellGrid`
- Line-engraved 3D sculpture → `fx/sdf` hatching
- Token-probability UIs and typing prompts → `probPanel`, `typewriter`
- Odometers, split-flap decoding, glitch slices, RGB split → `odometer`, `scramble`, `glitchText`
- Type walls, text masks, extrusion → `typeWall`, `maskedText`, `extrudeText`
- Sparks, flares, god rays, shockwaves, film grain, bloom, aberration → `fx/particles`, `post`
- Lyric sync from real audio → `tools/align` (Whisper + forced alignment + beat tracking)

## Studio and rendering

- `npm run dev`, then `/studio/?video=<id>` gives a live preview with scrubbing, section timeline, and an aspect switcher (16:9 / 9:16 / 1:1 / 4:5).
- `npx tsx render/frames.ts --video <id> --at b24,b33.5 --sheet` renders stills and contact sheets at any bar.
- `npm run build:render && npm run serve:render`, then `npx tsx render/render.ts --video <id> --base http://127.0.0.1:5179 --workers 4`, renders a full MP4 with parallel headless Chrome workers → x264 → muxed audio. Add `--w 1080 --h 1920` for a native vertical cut.
