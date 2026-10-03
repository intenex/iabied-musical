# wd-c (builder C) · No. 12 v3 + ch2 (the plate; View 3)

Spans on screen (video.ts screenSpan): v3 115.73–156.76 (first sung word 122.74), ch2 156.76–185.34.

## Done (first build, paused for the usage window)
- copy.ts C block: `C_PLATE`, `C_FIGS`, `C_V3`, `C_CH2`.
- `sections/v3-time.ts`: every v3 word by line text, plus `downbeatNear()`.
- `sections/v3-litho.ts`: THE CHROMOLITHOGRAPH LOOK.
  - Black stone ground; figures in reserve; three colour stones in litho crayon grain (lgCover), plus stipple.
  - Shading is fixed on the paper; figures are flattened onto the sheet (uFlat about uPlateZ 0.3).
  - Includes the reserve-line hull, the plate sheet (cream margin, foxing) and printed labels (canvas → wdToHDR, printing on with grain).
- `sections/v3-figs.ts`:
  - grass blade, Alga (divides 1→2→4)
  - Ribosome (RNA beads read through it, the protein chain ticking out)
  - machineGeo (a hex geodesic radiolarian with spines, inner shell and C/H/O/N atoms; `regular` 0..1 for the tool generations)
  - birdWing, planeWing
  - coilTorus (a stellarator plasma plus 50 non-planar coils)
- `sections/v3-plate.ts`: Plate (layouts LAND/PORT: figure places, label boxes, camera rects; furniture; figure labels; dynamic labels) and WeekPad (7 leaves).
- `sections/v3.ts`: the whole timeline.
  - IN: the push into the grass; ch1's counters lift off.
  - PLATE: camera keys over the figures; prints keyed to words; the swarm doubles to 128, then flies in to build the coils.
  - OUT: the view, fusion plants rising on Fusion/power/like/sun's, the FUEL/HEAT gauges inset, the caption on "heat's".
  - tsc clean. It renders: frames exist for 117–129 (r0).

## Session 2 (2026-10-03)
- v3 known problems 1–4 fixed (commits "relaid the plate", "OUT: HEAT LIMIT…", "portrait: upright plate relaid in rows"):
  figures scaled into columns (LAND) / rows (PORT), the plate camera clamps to the sheet and drops its lift on the full plate,
  the read-along on the plate sits in the bottom fifth (PLATE_LYRIC), soft ribosome lobes (welded icosphere), RNA tapered at ±1.6,
  the protein folds into a ball, a new spread swallow's wing, smooth stellarator coils, OUT caption a full-width slip under the gauges.
- ch2.ts written (View 2.9 → 3, cartouche No. 3; counters with hourArrive 'hour', dayArrive 'l5', hideAt l6End; small lean to the
  hills on the echoes; push to the birds on l5; heat to 0.6 by the end; all four birds on the wire at the end, per the director).
- Done: review rounds (v3 r2–r6 landscape, p1–p3 portrait; ch2 c1, final-ch2-land/port), qa-fit clean in both aspects
  (115.73–185.34), EDIT.md › C written. The lean to the hills in ch2 is off (HILLS = 0): it swung the frame off the birds.
- Open (for the director): the lyric kit's hand-over between two choir lines briefly grows the poem slip to two stacked
  lines (ch1 and ch2 alike: kit/lyrics.ts). The Fig. 7 bird wing still reads a little comb-like at the trailing edge.

## Status: complete (final report sent). Next work only on the director's notes.
