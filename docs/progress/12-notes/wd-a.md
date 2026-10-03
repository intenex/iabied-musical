# wd-a (builder A) · No. 12 intro + v1, the view, the woodblock look

## Done (key commits: dda0ec0 API publish · ec04bba intro+v1 · afb9e7c / 37f4da3 / e4b9e8d view look-dev · 123f499 EDIT.md · 9be4853 beats + landing)
- `heroes/wd-print.ts` THE WOODBLOCK LOOK: inverse-AgX pigments (colours exact under printGrade), washi texture in screen space, wood grain, bokashi with wipe streaks, tooth speckle, registration slip, karazuri bands; keylines (pressure, ragged edge, voids, uWide/uWobble); outline hull; frame overlay (margin, border, cartouche (reveal clips), seal, publisher, edition, sheet on the bench with deckle and kento); slip(); baren() + barenAt(), and a baren coverage that follows the pad; PRINT_GLSL + PRINT_SHARED for custom shaders.
- `heroes/wd-view.ts` THE VIEW: the sky (ichimonji bokashi, heat shimmer, swarm dim); the sun (printed halo ring, swarm dots); karazuri clouds; hills (ridge bokashi, machine hex tiling); the ground shader (parcels by `field`, the road, the sea, solar glass); the factory (halls by size, chimneys, smoke bands, window glow, clumsy keylines); the reactor; tokamaks on the hills; poles with 3 wires; 5 swallows (sing with notes, land, fly off, inkBirds); androids and travellers; pines; boats and shore crests; grass that dries in the heat; steam billows. Also: 7 print states, anchors (incl. window, reactor), cameras (viewCam, shotOn, pose helpers), passes, and the look-dev hook ?wdview=N.
- `sections/intro.ts`, `intro-print.ts`, `intro-time.ts`, `v1.ts`: the print being printed (sheet on the bench, key proof on beats, the seal on "prediction", five baren passes on beats, AFTER NO. 11 slip, settle) and View 1 (S1–S6). qa-fit clean 0–61.3 in both aspects. EDIT.md › A complete. Three-plus review rounds done in both aspects, including a motion strip of the landing.

## If more time
- paper-gap misregistration slivers along colour outlines (opt-in key option)
- the androids' figure style; the smoke bands' shape; a finer glass glint

## Exact next step (resume)
Wait for director polish notes; re-render with
`npx tsx render/frames.ts --video world-3d --at 8.5,16.7,24,31.8,39.1,45,50,57,60 --out <scratch>/wd-a/rN` (+ `--w 1080 --h 1920`).
