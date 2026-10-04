# gd-c (builder C: v2; the paper figures) — working note

Resume: read this, my EDIT.md block (`## C · V2 (builder C)`), and `git log -- src/cinema/heroes/gd-figures*.ts src/cinema/songs/gold/sections/v2.ts src/cinema/songs/gold/sections/c-*.ts`.

## Done
- `heroes/gd-figures.ts` (API), `gd-figures-costume.ts` (12 roles), `gd-figures-art.ts` (drawing kit: fields → shader hatching, strokes, washes, raster-traced cut). Commits 81381d4, 2f7b0c1, 312dbe0 (bosses as modern lecturers: mortarboard, open black gown over suit + tie, clicker, new lectern; more engraved faces).
- v2 (71.44–97.22): 87c1c9f first pass, b8ee160 round 2. Three spreads: council (sister, 5 elders behind a table fold, chamber-wall fold, chest + padlock, the row of alchemists folding flat, the brother last + red 'you included', reader's note; heads turning on a pull-tab), scales (ledger vs the whole town in a 3D engraved balance; slam on 'wrong'), principles (a card CANNOT / CAN, both blank; notes).
- Files: sections/v2.ts (shots, tweakables at top), c-time.ts (word times by text), c-art.ts (pages + LAYOUT), c-props.ts (Chest, Balance, PrinciplesCard), c-figlab.ts (figure look-dev bed; swap v2.ts to `export { default } from './c-figlab.ts';` locally, never commit that). Words: copy.ts › GD_V2.

## Next
- Full-res review round 3 (16:9) and the 9:16 pass; qa-fit both aspects; EDIT.md shot table + recipes; contact check of the town in the pan and the card's base.
- Figures: more character per role if time (elders' faces at council distance).

## Commands
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- Frames: `npx tsx render/frames.ts --video gold-3d --at 72.2,73.5,75.6,77.3,78.4,81.6,82.5,83.6,85.3,86.6,88.2,92.2,93.4,95.5 --out <scratch>/gd-c/rN --sheet [--w 1080 --h 1920]`
- Snapshot server (port 5203): `npx vite build --outDir <scratch>/gd-c/dist --emptyOutDir` then `npx vite preview --outDir <scratch>/gd-c/dist --port 5203 --strictPort --host 127.0.0.1 &` and add `--base http://127.0.0.1:5203`
- qa-fit: `npx tsx render/qa-fit.ts --video gold-3d --from 71.4 --to 97.2` (+ `--w 1080 --h 1920`)
