# gd-a (builder A: intro + v1; the book, the town) — working note

Resume: read this, my EDIT.md block (`## A · INTRO + V1 (builder A)`), and `git log -- src/cinema/heroes/gd-book.ts src/cinema/heroes/gd-print.ts src/cinema/songs/gold/sections/intro*.ts src/cinema/songs/gold/sections/v1*.ts src/cinema/songs/gold/sections/a-*.ts`.

## Done
- `heroes/gd-book.ts` (shared): book on the desk, curved pages, laid paper material, page turns, engraved ink material, keylines, movables (volvelle, flap, pull-tab, fold, piece), candle (an area light by sub-frame jitter) + window rig, framings, the closed book / cover, hand notes written into the paper (`page.note`). `heroes/gd-print.ts` (shared): burin, hatch families, stipple, outline, type, drop cap, fleuron, washes.
- `sections/a-town.ts` (shared): TownPlate (double-page bird's-eye town, pop-up folds, flap, spots, key), townFolk (C's figures in the streets), drawTownView. `a-art.ts`: facades, bird's-eye houses, walls, trees, fields, river, hills, sky, banner, compass, ashlar.
- INTRO (0–18.09) first full pass + 2 polish rounds: cover opens → engraved title page, the King rises on "King" with a purse on "promise" → turn → parable in type + the broadside on the gate (woodcut arms, prize, rule in red, woodcut border of townsfolk), seal on "frauds" → turn on "whole hometown" to the pop-up town with its people → the reader's note under it → glide to the workshop (`introEndCam`). Director approved the town-on-"whole hometown" change.
- `a-time.ts`: introTimes / v1Times (word-keyed).

## Status (final, builder A's run)
- INTRO and V1 complete in both aspects, director notes on v1 (exposure/haze, scrolls in frame, dial + PROTONS together, denser jars) done (33b60c5, 71d7e1b); names under the flap staggered (2a58836); establishing shot with the candle (3373da9, 5ec2c20); town foreground life (5ec2c20).
- qa-fit passes for A's ids (0–45.6, both aspects). EDIT.md block in (6f763dc).
- Final review frames: scratchpad gd-a/FINAL-L (16:9) and FINAL-P (9:16), the brief's review times.

## Would still improve
- 9:16 two-shot (32.3/33.6): the banderoles touch the figures' heads; nudge bandLook's `up`.
- The brother's figure at the furnace is small in the 16:9 furnace shot; a closer cut on "calamine".
- The workshop's left page (the room) could carry more tone in the 9:16 shelf shot.

## Commands
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- Frames: `npx tsx render/frames.ts --video gold-3d --at <t,…> --out <scratch>/gd-a/rN [--w 1080 --h 1920] [--sheet]`
- Debug: `--q '&gdbare=1'` hides every book mesh but the two pages.
- Snapshot server (port 5201): `npx vite build --outDir <scratch>/gd-a/dist --emptyOutDir` then `npx vite preview --outDir <scratch>/gd-a/dist --port 5201 --strictPort --host 127.0.0.1 &`
