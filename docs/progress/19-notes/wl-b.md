# wl-b (No. 19 v2 + ch1; the stitched people): live note

Brief: `docs/progress/19-where-theres-life-briefs.md` › Every builder, wl-b. Node 22 for everything:
`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`. My port 5252.

## Done
- `src/cinema/heroes/wl-figures.ts` (080badb0): the stitched people as StitchPlans in wl-a's schema (types
  declared locally until wl-stitch.ts lands), roles, poses, held props, banderoles, flipbook, airliner (parts
  behind the wing), fuselage, cloud, waves, place/merge, planToSVG / drawPlan2D preview stand-ins. API relayed
  to the director.

## Next
1. wl-figures props for C (destroyer, depth charges, submarine cutaway + torpedo + warhead, seated officers,
   the raised-hand arm as its own id), houses with a window + person, procession helpers and pole banners,
   horse + rider (E), D's props (ballot box, pillar box, tub, net, dartboard, table, teletype).
2. `sections/v2-panel.ts`: Panel 1 (1945 two bombs; the second sun; the ship's watchers) and Panel 2 (the war
   stitched in advance; the fire, the fallout, the dead; the work that replaced it), exported plans.
3. `sections/v2.ts`, `sections/ch1.ts` (+ `b-time.ts`), copy.ts block B, EDIT.md block B.

## How to look at a plan without the browser
Write a tiny tsx script that imports wl-figures by absolute path and writes `planToSVG(plan)`, then
`rsvg-convert x.svg -o x.png` (scratchpad only; nothing committed).
