# wl-b (No. 19 v2 + ch1; the stitched people): live note

Brief: `docs/progress/19-where-theres-life-briefs.md` › Every builder, wl-b. Node 22 for everything:
`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`. My port 5252.

## Done (all committed and pushed)
- `src/cinema/heroes/wl-figures.ts`: the stitched people as StitchPlans (types re-exported from wl-stitch):
  roles, poses, held props, banderoles, flipbook, place/merge/asInk; props for everyone (airliner, fuselage,
  cloud, waves, destroyer, depthCharge, torpedo, submarine, house, bust, horse, rider, tree, town, flames, sun,
  island, secondSun, bomb, missileArc, longTable, teletype, treaty, poleBanner, procession); planToSVG /
  drawPlan2D previews. API relayed to the director (080badb0, 19ce00f6, a606d001, d9532a2c).
- `sections/v2-panel.ts`: Panel 1 (1945; 1952 as the Bayeux comet) and Panel 2 (base / war / work / voices),
  positions in `P1`, `P2X`. `sections/b-time.ts` word times. `sections/b-shot.ts` region framing + METER.
- `sections/v2.ts` (5 shots) and `sections/ch1.ts` (8 shots), first pass on A's kit and hall (1aa888d2, 03cbb46b).
- copy.ts block B (`B_PANELS`: the war caption's split), EDIT.md block B (shot table, recipes, API, commands).

## Review rounds so far
- r4–r6 (scratch): v2 and ch1 render on the kit in both aspects. Fixed: blank frames (A's ink decals, fixed in the
  kit), framing too wide (regions per beat), the war caption too small (two lines, cap 0.038), the work's ink
  showing before it's stitched (the work is its own StitchWork without ink), the fire's ghost over city B (fire
  stitched first: panel2Fate), tags overlapping, the dead pairing head to head, the label washing out.
- A added a raking sun sliver along the north wall after "Rise" (Panel 2 panel-local x 0–4): L8's macro meters on it.

## Next (exact)
1. Look at r7 / r7p (55.2–69.9, 91–115.5); then a full-pass render of both sections at the brief's review times.
2. Rubric scores per section and aspect; three rounds minimum against docs/img/bar and the style refs.
3. Still open: the Rise shot's floor band (ask wl-a if it doesn't show), Panel 1's 1945 scene density, figure look.
4. qa-fit for 44.6–71.7 and 86.9–121.6 in both aspects.

## Rendering (the machine is loaded: use the snapshot)
```
npx vite build --outDir <scratch>/wl-b/dist --emptyOutDir
npx vite preview --outDir <scratch>/wl-b/dist --port 5252 --strictPort --host 127.0.0.1 &
npx tsx render/frames.ts --video life-3d --base http://127.0.0.1:5252 --at 45.8,49.6,51.6,55.2,57.4,60.2,61.5,64.0,69.9,71.4 --out <scratch>/wl-b/rN
npx tsx render/frames.ts --video life-3d --base http://127.0.0.1:5252 --at 87.4,91.0,94.9,97.4,99.6,100.9,104.3,108.4,110.5,114.7,117.7,121.2 --out <scratch>/wl-b/rN
```
Look at a plan without the browser: a scratch tsx script importing wl-figures / v2-panel by absolute path,
`planToSVG(plan)` → `rsvg-convert x.svg -o x.png`.
