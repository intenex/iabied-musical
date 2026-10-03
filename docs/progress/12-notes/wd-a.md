# wd-a (builder A) · No. 12 intro + v1, the view, the woodblock look

## Done
- `src/cinema/heroes/wd-print.ts` (THE WOODBLOCK LOOK) and `src/cinema/heroes/wd-view.ts` (THE VIEW): APIs published (header comments, EDIT.md › A). First working cut: inverse-AgX print colours, washi texture, fill/key materials, keyLine ribbons, outline hull, the frame overlay (margin, border, cartouche, seal, publisher, edition); the view's sky, sun, clouds, hills, ground (parcels, road, sea), factory, reactor, fusion plants, poles + wires + row poles, swallows + notes, androids + humans, steam curls.
- `sections/intro.ts`: a test placeholder showing View 1 with the frame.

## Next
1. Look-dev rounds on the view (style fidelity vs ref/styles 02/20): composition (near pole in frame, bird size), clouds (karazuri), sun halo (flat bokashi ring), Prussian top band, ground parcels less CG, hills width.
2. Build the intro (passes) and v1 shots per docs/storyboard-12.md; `intro-time.ts` word times.
3. copy.ts block (A_INTRO, A_V1), EDIT.md shot table, qa-fit both aspects.

## Exact next step
Render `npx tsx render/frames.ts --video world-3d --at 12 --out <scratch>/wd-a/rN` and keep refining wd-view.ts.
