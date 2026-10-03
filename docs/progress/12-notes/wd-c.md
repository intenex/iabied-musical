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

## Known problems from the first frames (r0, 124.0): fix first
1. The plate camera frames too tight. The ribosome fills half the frame and the labels overlap the figures. Either raise every `cam` rect's `h` in v3-plate.ts (about ×1.6) or scale the figures down.
2. The `added` label is far too big. Make its box smaller, or set a maxSize relative to the rate label.
3. The RNA strand runs across the alga. Clip it to about ±1.6 local (currently ±2.9) in `Ribosome.pose`.
4. The lumpy subunits read as faceted crystals. Lower the `lumpy()` amplitude and wave frequency so they read as soft blobs, and add a small noise displacement.
5. Not yet looked at:
   - 117 (the push) and 118.3 (the cut)
   - the full plate at 119.5
   - the week, tools, machine, compare, swarm and coils
   - OUT at 151–156
   - portrait

## Next
- Look at r0 in full. Fix 1–4, then review rounds at the brief's v3 times in both aspects.
- Write ch2.ts. Plan agreed with wd-b; the kit has the opt-in `drawCounters(cin, s, { heat })` and `words: { caption: C_CH2.caption }`.
  - Start View 2.9 → 3, with the cartouche reprinting as No. 3.
  - `chorusState(T, t, { dayArrive: T.l5 (171.34), hourArrive: T.hour (170.50) })`.
  - `chorusView(s, viewState(3), { grow: 0.35, fieldLoss: 0.25, heatKick: 0.25 })`.
  - Own camera: drift toward 'hills' on the echoes, push to the birds on l5 (reuse s.push).
  - Possibly one bird flies off on "longer". Tell wd-d and the director about the end state first, since br starts from View 3.
  - Lift the inset off (hideAt) in the 181.9–185.3 tail.
- EDIT.md › C block (shot table, recipes, commands). qa-fit in both aspects.

## Exact next step (resume)
```bash
S=/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/3977edae-7df7-43dd-a0db-bbbc85ed4d10/scratchpad/wd-c
npx tsx render/frames.ts --video world-3d --at 117.0,118.3,119.5,121.0,124.0,126.0,129.0,131.5,134.5,137.0,139.5,141.8,144.5,147.5,149.6,151.5,155.6 --out $S/r1 --sheet
```
Then fix the framing (item 1) in `sections/v3-plate.ts` LAND/PORT `cam` rects.
