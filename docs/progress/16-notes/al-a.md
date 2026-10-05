# al-a (builder A): intro + v1, the film stock, the house — working note

Brief: `docs/progress/16-i-dont-want-to-be-alarmist-briefs.md` › Every builder + al-a. Node 22 first:
`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`. Snapshot port 5211 (build `npx vite build --outDir <scratch>/al-a/dist --emptyOutDir`, preview `npx vite preview --outDir <scratch>/al-a/dist --port 5211 --strictPort --host 127.0.0.1`, then `--base http://127.0.0.1:5211`).

## Done (all committed and pushed)
- `heroes/al-film.ts`: FilmStock (grade with period tints that keep stencil hues; the camera-locked gate overlay: grain, scratches, dust, hair, splices, frame-line slip, hot-spot, rounded gate, cue dot, iris, gate burn; weave, flicker), filmT, silver/ortho/silverMat, stencilDye (drawn last in the opaque pass, 885b5c8), Intertitle (reel/title/fact/dialogue/tiny/programme; `reserve` keeps the lyric card clear), drawCard/drawDecoFrame/drawMonogram, filmScreenMaterial.
- `heroes/al-house.ts` + `heroes/al-house-ornament.ts`: THE TRANQUIL v1: the atmospheric courtyard (facades, eaves, lit windows, shutters, balconettes, cypresses, urns, the cove glow; also across the proscenium wall), gilt patina, bead-and-reel / egg-and-dart / dentils, fluted columns, theatre boxes, stall house lights; named framings incl. 'box' (the box from the stalls) and 'fromBox'; `screenMesh`, `screen.visible`; look-dev `--q "&alhouse=<framing>&alhl=0.35"`.
- intro (`intro.ts`, `intro-set.ts`, `a-calendar.ts`) and v1 (`v1.ts`, `v1-lab.ts`, `v1-art.ts`), word times `a-time.ts`, copy `A_INTRO` / `A_V1`, EDIT.md block A.
- QA: qa-fit 0–41.7 OK in both aspects; qa-contact 30.6–32.4 and 35.6–36.6 OK (the official's glove on the ALARM knob).
- Review rounds: 4 in 16:9, 3 in 9:16; final frames in the scratchpad `al-a/final-l`, `al-a/final-p` (the launching session's).

## Could still improve
- The crooner's and Midgley's faces are C's sculpts (the close-ups at 13.5 and 41.2 depend on them).
- The pipette insert: the drop is small; the engine's purr reads only in motion.
- The house: the proscenium's broad band could take a running acanthus relief; the boxes' canopies are simple.

## Commands
- frames: `npx tsx render/frames.ts --video alarm-3d --at 1,2.5 --out <scratch>/al-a/rN --sheet` (+ `--w 1080 --h 1920`)
- qa-fit: `npx tsx render/qa-fit.ts --video alarm-3d --from 0 --to 41.7 --step 0.5` (+ portrait)
- qa-contact: `npx tsx render/qa-contact.ts --video alarm-3d --from 30.6 --to 32.4`
