# pc-e (builder E) · No. 14 v3 + outro · resumable note

**Sections:** v3 (190.82–235.60 on screen) `src/cinema/songs/pc/sections/v3.ts`; outro (261.66–292.0) `outro.ts`.
**Copy:** `copy.ts` › `E · V3 + OUTRO (builder E)` (V3, OUTRO). **Edit map:** `EDIT.md` › `## E · V3 + OUTRO (builder E)`.

## Files (all mine)
- `v3.ts` shots S1–S7b, room state, cameras, HUD, lyrics; `v3-time.ts` word times (+ findLine/wordT helpers)
- `v3-chart.ts` strip-chart paper (Chart) and grease-pencil glass marks (ChartMarks); `v3-race.ts` CRT race
- `v3-slips.ts` the reactor's typed answer slips; `v3-plans.ts` blueprint machines; `v3-grown.ts` the specimen
- `v3-hand.ts` the operator's hand (ay-hand) + OFF lever geometry/hook; `e-art.ts` canvases, fonts, plates, handwriting
- `outro-time.ts` outro words + envelope events (hush 271.35, slam 271.95, gap 273.75, groove 274.25, fade 288.85)

## Built on
- A's room via B's `hook-set.ts` `buildSet(ctx)` (room + both gauges on the film-wide timeline; B darkens the gauges for v3).
- A's API used: reactor/ai lamps, worse, extraPhrases, power; specimen slot; chart canvas (setCanvas + texture.dispose, inks, penRows); CRT; OFF; levers.

## Status (2026-10-03)
- v3 first full pass committed (e5d7953). Round 1–6 reviews at 16:9 done for most shots.
- NEXT: outro (engraved teakettle catalogue page + end card); EDIT.md block; 9:16 review of all v3 shots; qa-fit and qa-contact; polish rounds.

## Commands (Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`)
- frames: `npx tsx render/frames.ts --video pc-3d --at 191.8,194.6,... --out <scratch>/pc-e/rN --sheet` (add `--w 1080 --h 1920`)
- debug side view for the lever hover: add `--q "&pcedbg=1"`
- fit QA: `npx tsx render/qa-fit.ts --video pc-3d --from 190.8 --to 235.6` (and outro 261.6–292; both aspects)
- contact QA: `npx tsx render/qa-contact.ts --video pc-3d --from 232.4 --to 235.6`
