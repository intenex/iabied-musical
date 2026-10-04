# gd-c (builder C: v2; the paper figures) — working note

Resume: read this, my EDIT.md block (`## C · V2 (builder C)`), and `git log -- src/cinema/heroes/gd-figures*.ts src/cinema/songs/gold/sections/v2*.ts src/cinema/songs/gold/sections/c-*.ts`.

## Done
- 81381d4: `heroes/gd-figures.ts` first API (+ `gd-figures-costume.ts` roles, `gd-figures-art.ts` drawing kit). API summary sent to the director for relay; EDIT.md block written.

## Next
- Refine the drawings at full size (arms too lozenge-like, hatching too heavy, faces, hands), then build v2's shots.

## Commands
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- Frames: `npx tsx render/frames.ts --video gold-3d --at <t,…> --out <scratch>/gd-c/rN [--w 1080 --h 1920]`
- Snapshot server (port 5203): `npx vite build --outDir <scratch>/gd-c/dist --emptyOutDir` then `npx vite preview --outDir <scratch>/gd-c/dist --port 5203 --strictPort --host 127.0.0.1 &`
