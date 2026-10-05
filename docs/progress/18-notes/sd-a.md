# sd-a · builder A note (No. 18 intro + v1; the stadium, the seals)

Resume: read `docs/progress/18-shut-it-down-briefs.md` › Every builder + sd-a, this note, `src/cinema/songs/shut/EDIT.md` › A, and `git log -- src/cinema/heroes/sd-stadium*.ts src/cinema/heroes/sd-seals.ts src/cinema/songs/shut/sections/intro.ts src/cinema/songs/shut/sections/v1.ts src/cinema/songs/shut/sections/a-*.ts`.

## Done
- a5cf6bcd THE SEAT MAP (`heroes/sd-stadium-map.ts`) + floodlights/shared light (`sd-stadium-light.ts`) + blocked-out bowl and views (`sd-stadium.ts`). API summary sent to the director (and sd-b, sd-c, sd-e).
  - Layout decision: 100 sections in three bands (0: lower front 1–27, 1: lower back 28–61 behind the promenade, 2: upper tier 62–100) so seats keep a real 0.45–0.6 m pitch round a real athletics bowl (two rings of 50 would need a 1 km bowl). Sections are equal arcs at row 3.5 of their band; pitch ≥ 0.45 m everywhere.
- 42dff6fb THE NATIONS (`heroes/sd-seals.ts`): twelve emblems, banners, wax seals, badges, sealPixels. Sent to the director.

## Next
1. The bowl's look behind the same API: aisle stairs (half steps, yellow nosings, handrails), tunnel mouths (vomitory pits with painted section numbers), railings (front wall, promenade, fascia, rim), the nation banners on the fascia and front wall, the upper tier's shadow on band 1's back rows (baked per seat/vertex), the outside facade (ribs, ramps) and the pylon's ladder, the beams' look, the sky's light dome.
2. `sections/a-time.ts` (word times by text), copy.ts block A, intro.ts, v1.ts, EDIT.md block A.
3. Review rounds (both aspects) at the brief's review times.

## Commands
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- Frames: `npx tsx render/frames.ts --video shut-3d --at <t,...> --out <scratch>/sd-a/rN [--w 1080 --h 1920] [--sheet]`
- Snapshot for long runs: `npx vite build --outDir <scratch>/sd-a/dist --emptyOutDir` then `npx vite preview --outDir <scratch>/sd-a/dist --port 5241 --strictPort --host 127.0.0.1 &`, pass `--base http://127.0.0.1:5241`.
