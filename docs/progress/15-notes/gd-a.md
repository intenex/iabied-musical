# gd-a (builder A: intro + v1; the book, the town) — working note

Resume: read this, my EDIT.md block (`## A · INTRO + V1 (builder A)`), and `git log -- src/cinema/heroes/gd-book.ts src/cinema/heroes/gd-print.ts src/cinema/songs/gold/sections/intro.ts src/cinema/songs/gold/sections/v1.ts src/cinema/songs/gold/sections/a-*.ts`.

## Done
- 4ab3edb: `heroes/gd-book.ts` first API (spread, paper material, page turn, ink material, movables, light rig, framings). API summary sent to the director for relay.

## Plan (my shots; aligned starts in `public/timing/lead-into-gold.json`)
- INTRO 0–18.09: closed book, cover opens (0–1.26); engraved architectural title page with the King enthroned atop (1.26 "Long ago, a King made a promise."); page turn on 4.56 to the King's plate (left) + the broadside on the town gate (right): prize clause on "gold/fortune"; the seal stamps on "frauds" (8.86); the camera travels the broadside's border of townsfolk on 9.90–15.5, a reader's hand-written manicule note writes on at "whole hometown" (14.28); page turn ≈15.6 to the town plate whose pop-up houses rise as the leaf lands; glide to the brother's window (→ v1 at 18.09).
- V1 18.09–45.64: the workshop plate with B's GdCrucible (dial BRASSY on "brassy" 21.22, A YELLOW SHEEN on "yellow" 23.76, CLOSE! on "close" 28.48), jars SULPHUR / AGED URINE, the decree on the wall + fortune purse (25.14), the note on PROTONS "The colour changes. The atom doesn't." (≈30), sister/brother answering (31.94 / 33.28; C's figures), the town flap lifting (34.12 → 38.88), names in italic as sung (Me 38.88 · washing-woman 39.90 · baby 41.66 · you 42.78).

## Next
- gd-book look: ink crispness, block edges that follow the page curve, the closed-book cover state for the intro, hand-written notes (`page.note`), print kit (`heroes/gd-print.ts`).
- Town + decree in `sections/a-town.ts` (exported for gd-b, gd-d, gd-e).

## Commands
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- Frames: `npx tsx render/frames.ts --video gold-3d --at <t,…> --out <scratch>/gd-a/rN [--w 1080 --h 1920]`
- Snapshot server (port 5201): `npx vite build --outDir <scratch>/gd-a/dist --emptyOutDir` then `npx vite preview --outDir <scratch>/gd-a/dist --port 5201 --strictPort --host 127.0.0.1 &`
