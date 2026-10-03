# wd-a (builder A) · No. 12 intro + v1, the view, the woodblock look

## Done (commits: dda0ec0 API, ec04bba intro+v1 first cut, afb9e7c/37f4da3 view look-dev)
- `heroes/wd-print.ts` THE WOODBLOCK LOOK: inverse-AgX pigments, washi texture (screen space), wood grain, bokashi with wipe streaks, tooth/goma speckle, registration slip, karazuri bands; key lines (pressure, ragged edge, voids, uWide/uWobble); outline hull; frame overlay (margin, border, cartouche, seal, publisher, edition, sheet on the bench); slip(); baren() + path-following coverage; PRINT_GLSL for custom shaders.
- `heroes/wd-view.ts` THE VIEW: sky (ichimonji bokashi, heat shimmer), sun (halo ring, swarm dots), clouds, hills (ridge bokashi, machine hex tiling), ground shader (parcels, road, sea, solar glass), factory (halls by size, chimneys, smoke bands, window glow, clumsy keylines), reactor, tokamaks, poles + 3 wires, 5 swallows (sing, notes, land, fly off), androids + humans, pines, boats, shore crests, grass, steam billows; 7 print states; anchors; cameras (viewCam, shotOn, pose helpers); passes for the intro; look-dev hook ?wdview=N.
- `sections/intro.ts`, `intro-print.ts`, `intro-time.ts`, `v1.ts`: the print being printed (key proof, seal on "prediction", five baren passes, AFTER NO. 11 slip) and View 1 (S1–S6). qa-fit clean 0–61.3 both aspects. EDIT.md › A complete.

## Next
1. Review rounds 2–3 at full size vs docs/img/bar and ref/styles 02/20; rubric per shot, both aspects.
2. Polish ideas: paper-gap misregistration slivers along keylines; finer glass glint; androids' print character; intro key proof timing vs piano.

## Exact next step
`npx tsx render/frames.ts --video world-3d --at 1,3.5,6,8.5,10.2,12.5,15,18,21,24,27,30,31.8,32.6,35,37.5,39.1,42,45,47.2,50,52.5,54.6,57,60 --out <scratch>/wd-a/r3 --sheet` (and --w 1080 --h 1920), score, fix.
