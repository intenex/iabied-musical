# wl-a (builder A, No. 19): intro + v1, the needlework kit (wl-stitch), the hall and the dawn (wl-hall, wl-light)

Resume prompt: "You are resuming builder A; read your note docs/progress/19-notes/wl-a.md, your EDIT.md block and `git log -- src/cinema/heroes/wl-stitch.ts src/cinema/heroes/wl-hall.ts src/cinema/heroes/wl-light.ts src/cinema/songs/life/sections/intro.ts src/cinema/songs/life/sections/v1.ts` for what is already done."

## Done
- 2ea97aef: wl-stitch.ts (kit), wl-light.ts (dawn clock + HALL_GLSL lighting, analytic sunMask through the windows, sunAt in JS), wl-hall.ts (room, windows, outside sky/land, hanging in runs R1/R2/R3 with PANELS map, rail + tapes, motes, Hall.addWork/hangLabel, FRAMINGS). API summary sent to the director.
- Geometry pinned and told to wl-b/c/d/e: hanging 0.50 m, borders 0.08, bottom hem y 1.30; R1 north wall x 3.5–27.5 (p1 5.5–10, p2 10–16.5, p3 16.5–21, p4 21–26), R2 crossing screen x 29.0 z 0.5–5.5 front faces WEST, R3 p6 31–36.5, p7 36.5–42.5; frame (46.4, 0, 5.5) facing west; sampler south wall x 37.5.
- Dawn steps (DAWN_STEPS in wl-light): lived / rise1 / here / notAlone / ch2 / bridge / keyChange (end of "nothing." + 0.30 = 239.26, wl-d) / rise3 / win. Sun azimuth chosen so the east window lights the crossing screen's back at "You're not alone!" and Panels 6–7 in ch2/bridge (checked with a sunAt map).

## In progress (look-dev; intro.ts is a TEMPORARY look-dev scaffold, uncommitted)
- intro.ts reads query params for look-dev: `--q "&wlt=200&wlp=p7&wlx=2.0&wld=0.62&wldx=-0.25"` (light time, panel, x, distance, lateral offset).
- Known look issues: wool too plastic/regular at macro (need fuzz, softer ply); laid fills look like a lattice; weave moiré at mid distance; dark ambient on surfaces facing away from the windows (wl-d's sampler on the south wall reads brown) → add a room-bounce fill term to hallIrr; gilt too dull.
- Requests outstanding: wl-c backThread(path) + backlit ramp; wl-d StitchWork.fade(k) (sun-faded sampler: toward WL.samplerFaded, browns change least, fuzz too); wl-d border wiring: BORDER_PANEL from wl-border.ts per run (borderPlan once per run and band, specials x + PANELS[id].x0); dogLion under p4 at panel-x 2.5 (decide in v1's shot).

## Render setup
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- Snapshot: `npx vite build --outDir <scratch>/wl-a/dist --emptyOutDir` then `npx vite preview --outDir <scratch>/wl-a/dist --port 5251 --strictPort --host 127.0.0.1 &`; frames with `--base http://127.0.0.1:5251`.

## Next
1. Fix ambient (room bounce), colour, wool fuzz/ply softness, laid fill look; commit.
2. backThread, backlit ramp, fade(k), border wiring into Hall (hall.borders()), chronicle filler + baked LOD for far panels.
3. Build intro (title board via wl-label titleBoard, E's WlFrame silhouette, glide) and v1 (Panel 4 plan in sections/v1-panel.ts, the fall flipbook, verdict tag, SHE LIVED, the walk, dog & lion, label), copy.ts A block, EDIT.md A block, review rounds both aspects.
