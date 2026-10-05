# wl-a (builder A, No. 19): intro + v1, the needlework kit (wl-stitch), the hall and the dawn (wl-hall, wl-light)

Resume prompt: "You are resuming builder A; read your note docs/progress/19-notes/wl-a.md, your EDIT.md block and `git log -- src/cinema/heroes/wl-stitch.ts src/cinema/heroes/wl-hall.ts src/cinema/heroes/wl-light.ts src/cinema/songs/life/sections/intro.ts src/cinema/songs/life/sections/v1.ts` for what is already done."

## Done
- 2ea97aef: wl-stitch.ts (kit), wl-light.ts (dawn clock + HALL_GLSL lighting, analytic sunMask through the windows, sunAt in JS), wl-hall.ts (room, windows, outside sky/land, hanging in runs R1/R2/R3 with PANELS map, rail + tapes, motes, Hall.addWork/hangLabel, FRAMINGS). API summary sent to the director.
- Geometry pinned and told to wl-b/c/d/e: hanging 0.50 m, borders 0.08, bottom hem y 1.30; R1 north wall x 3.5–27.5 (p1 5.5–10, p2 10–16.5, p3 16.5–21, p4 21–26), R2 crossing screen x 29.0 z 0.5–5.5 front faces WEST, R3 p6 31–36.5, p7 36.5–42.5; frame (46.4, 0, 5.5) facing west; sampler south wall x 37.5.
- Dawn steps (DAWN_STEPS in wl-light): lived / rise1 / here / notAlone / ch2 / bridge / keyChange (end of "nothing." + 0.30 = 239.26, wl-d) / rise3 / win. Sun azimuth chosen so the east window lights the crossing screen's back at "You're not alone!" and Panels 6–7 in ch2/bridge (checked with a sunAt map).

## Done since (2026-10-05, later)
- Kit fixes/features (all pushed): inside-out tubes (colour bug), NaN guards, ink quads (black frames), long threads in 6 mm pieces, timed no-stacking (a later fill hides what's under it while stitched), continuous ink with pressure swell + per-work ink opacity, backThread + backlit ramps (w.backlit, hall.linenOf(run).backlit), w.fade, gilt warm env + bold gilt strokes (width = stroke), stem irregularity, 2-row caption lettering, linen tone at distance.
- Light: room-bounce fill, irrAt + hallGrade meter (key 0.46 pre-dawn → 0.72), hallFog (hall air), rise1 at az 6° (raking sliver on the west half of the north wall for wl-b), pre-dawn east glow rakes along the hanging.
- Hall: addBorders(run, {x0,x1,bands,skip}) with wl-d's BORDER_PANEL (skips p7), R1 starts at x 3.0 (c0 2.5 m), corner AO, benches by the south wall.
- Sections: intro.ts (S1 floor view, S2 title board, S3 glide along c0), intro-chronicle.ts, v1.ts (S1–S8), v1-panel.ts (panel4()), a-time.ts, copy A_INTRO, EDIT.md block A.

## Next (if resumed)
1. Review rounds (both aspects) of intro and v1 against docs/img/bar and the style refs; known: the fall's cabins read a bit like planks; pre-dawn wide (intro S1) still flat/CG (walls); the intro S1 window hairline faint.
2. Kit polish: Roman letterforms with serifs; baked LOD for far panels; shafts in the air (hallAir with a depth pre-pass).
3. qa-fit both aspects: `npx tsx render/qa-fit.ts --video life-3d --from 0 --to 44.7` (+ `--w 1080 --h 1920`).
4. Final report (SubagentHandback).

## Render setup
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- Snapshot: `npx vite build --outDir <scratch>/wl-a/dist --emptyOutDir` then `npx vite preview --outDir <scratch>/wl-a/dist --port 5251 --strictPort --host 127.0.0.1 &`; frames with `--base http://127.0.0.1:5251`.

## Next
1. Fix ambient (room bounce), colour, wool fuzz/ply softness, laid fill look; commit.
2. backThread, backlit ramp, fade(k), border wiring into Hall (hall.borders()), chronicle filler + baked LOD for far panels.
3. Build intro (title board via wl-label titleBoard, E's WlFrame silhouette, glide) and v1 (Panel 4 plan in sections/v1-panel.ts, the fall flipbook, verdict tag, SHE LIVED, the walk, dog & lion, label), copy.ts A block, EDIT.md A block, review rounds both aspects.
