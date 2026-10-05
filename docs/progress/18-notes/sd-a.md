# sd-a · builder A note (No. 18 intro + v1; the stadium, the seals)

Resume: read `docs/progress/18-shut-it-down-briefs.md` › Every builder + sd-a, this note, `src/cinema/songs/shut/EDIT.md` › A, and `git log -- src/cinema/heroes/sd-stadium*.ts src/cinema/heroes/sd-seals.ts src/cinema/songs/shut/sections/intro.ts src/cinema/songs/shut/sections/v1.ts src/cinema/songs/shut/sections/a-*.ts`.

## Done
- a5cf6bcd THE SEAT MAP (`heroes/sd-stadium-map.ts`) + floodlights/shared light (`sd-stadium-light.ts`) + blocked-out bowl and views (`sd-stadium.ts`). API summary sent to the director (and sd-b, sd-c, sd-e).
  - Layout decision: 100 sections in three bands (0: lower front 1–27, 1: lower back 28–61 behind the promenade, 2: upper tier 62–100) so seats keep a real 0.45–0.6 m pitch round a real athletics bowl (two rings of 50 would need a 1 km bowl). Sections are equal arcs at row 3.5 of their band; pitch ≥ 0.45 m everywhere.
- 42dff6fb THE NATIONS (`heroes/sd-seals.ts`): twelve emblems, banners, wax seals, badges, sealPixels. Sent to the director.

- 592369bf/2b19d3c8/ba9957cb the bowl's details (aisle stairs + nosings + handrails, vomitories with lit mouths and painted section numbers, rails, banners, facade ribs + wash, ladders, GATES for D's march, per-seat/per-vertex overhang shadow `seatVisibility`, `sdlShadeV`), the city re-laid, beams, haze.
- 36639815 → 1094b4df intro + v1 first versions and three review rounds (both aspects): pictures black on white paper (dark grounds read as crowd), chant over two bands, banners in two lines, labs redesigned, NOs held a bar, portrait money shots from an aisle (a-cams.ts), the shared CardSection with layers built once in setup.
- ff2612c4 EDIT.md block A. qa-fit 0–40.2 passes in both aspects (2026-10-05).

## Next
1. More review rounds at full size, both aspects (the brief's review times), 12 fps strips over the flips (race strides, the horse's gallop, DIES).
2. Polish: S5 (inside the stand) composition, DIES as the screenshot image, the map's wall/wind readability, the facade at the rise.

## Commands
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- Frames: `npx tsx render/frames.ts --video shut-3d --at <t,...> --out <scratch>/sd-a/rN [--w 1080 --h 1920] [--sheet]`
- Snapshot for long runs: `npx vite build --outDir <scratch>/sd-a/dist --emptyOutDir` then `npx vite preview --outDir <scratch>/sd-a/dist --port 5241 --strictPort --host 127.0.0.1 &`, pass `--base http://127.0.0.1:5241`.
