# pc-a (builder A: intro + v1; the room, the sparks) · resumable note

**Owns:** `src/cinema/heroes/pc-room.ts` (SHARED hero: the control room), `src/cinema/heroes/pc-sparks.ts` (SHARED hero:
the chain-reaction engine), `src/cinema/songs/pc/sections/intro.ts`, `v1.ts` (+ `intro-*.ts`, `v1-*.ts`, `a-*.ts`),
copy.ts block `A · INTRO + V1 (builder A)` (PC_ROOM, PC_INTRO, PC_V1), EDIT.md block `## A · INTRO + V1 (builder A)`.

## Done
- 2026-10-03: both hero APIs committed (d74f4d5) and relayed to main, pc-d and pc-e (APIs in each file's header).
- Room: env control (cin.envMap on every material, scaled by the hall's light: dark is dark), extra tiles per phrase
  (`extraPhrases`, pc-e's ask).

## Asks from peers (all covered; keep honouring)
- pc-d: rods.out per rod, rods.counter, rods.rule/ruleGlow, estop guard/press, per-tube lights, needles override, lamps 0, alarm.
- pc-e: ai.power, worse[4], extraPhrases, specimen slot with clear glass, OFF anchors, chart pens, dark room after the drop
  (lights 0 + emergency 1 must be truly dark, the AI panel's blue the brightest thing).
- pc-b: gauge slots in metres, origin = the gauge's back centre on the face plane; scale its cm hero by 0.01.

- Room look: painted enamel (seams, screws, chips, finger marks, soft shadows), lino floor, ceiling tiles, annunciator
  band, wall clock, chairs, plant mimic, door, poster, phone, binders, mug; real recessed CRT/chart windows; specimen
  hole; overhead shadow-casting key (renderer shadows on); room.adopt(obj) for peers' heroes.
- intro round 3 and v1 round 2 committed (intro.ts, v1.ts, a-time.ts, a-art.ts, a-crt.ts, a-cam.ts); EDIT.md block
  written; qa-fit clean for my canvases (the remaining setup overflow is pc-d's digitStrip, told them).

## Next
- More review rounds at full size, both aspects (rubric 4+ on every row incl. Style, Lyrics, Clarity).
- Ideas: v1 S1 instrumental stretch (36.4–41) could use more motion; CRT portrait framing (CRT a touch higher).

## Commands (Node 22 first: export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH)
- frames: `npx tsx render/frames.ts --video pc-3d --at 2.0,6.0,10.5,15.5,19.8,22.0,24.5,28.0,32.0,35.4 --out <scratch>/pc-a/rN --sheet` (+ `--w 1080 --h 1920`)
- v1: `--at 41.2,42.6,44.5,47.0,49.5,52.0,54.0,56.5,60.0,62.5,65.5,70.0,74.5,78.2`
- fit QA: `npx tsx render/qa-fit.ts --video pc-3d --from 0 --to 79.1` (+ portrait)
- commit: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/pc/copy.ts "A · INTRO + V1 (builder A)" "\n// =+ B · " <files>`
