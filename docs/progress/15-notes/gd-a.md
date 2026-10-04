# gd-a (builder A: intro + v1; the book, the town) — working note

Resume: read this, my EDIT.md block (`## A · INTRO + V1 (builder A)`), and `git log -- src/cinema/heroes/gd-book.ts src/cinema/heroes/gd-print.ts src/cinema/songs/gold/sections/intro*.ts src/cinema/songs/gold/sections/v1*.ts src/cinema/songs/gold/sections/a-*.ts`.

## Done
- `heroes/gd-book.ts` (shared): book on the desk, curved pages, laid paper material, page turns, engraved ink material, keylines, movables (volvelle, flap, pull-tab, fold, piece), candle (an area light by sub-frame jitter) + window rig, framings, the closed book / cover, hand notes written into the paper (`page.note`). `heroes/gd-print.ts` (shared): burin, hatch families, stipple, outline, type, drop cap, fleuron, washes.
- `sections/a-town.ts` (shared): TownPlate (double-page bird's-eye town, pop-up folds, flap, spots, key), townFolk (C's figures in the streets), drawTownView. `a-art.ts`: facades, bird's-eye houses, walls, trees, fields, river, hills, sky, banner, compass, ashlar.
- INTRO (0–18.09) first full pass + 2 polish rounds: cover opens → engraved title page, the King rises on "King" with a purse on "promise" → turn → parable in type + the broadside on the gate (woodcut arms, prize, rule in red, woodcut border of townsfolk), seal on "frauds" → turn on "whole hometown" to the pop-up town with its people → the reader's note under it → glide to the workshop (`introEndCam`). Director approved the town-on-"whole hometown" change.
- `a-time.ts`: introTimes / v1Times (word-keyed).

## Status (after review round 4)
- INTRO and V1 complete end to end in both aspects; qa-fit passes for A's ids (0–45.6, both aspects); EDIT.md block in (6f763dc).
- gd-book: candle is inverse-square-ish (decay 1.8) area light; bookGrade richer; washes stronger; morning = a window shaft; leaf glows mid-turn; mounts hide under/over a turning leaf; notes written into the paper.
- Director has been asked to review (frames: scratchpad gd-a/R4L, R4P).

## Next
- Polish: town foreground (the flap face / meadow), names under the flap legible (washing-woman label), the broadside's border in its 9:16 shots, the people's faces at 40–43.
- Rubric scores into the final report; final full-size frames both aspects.

## Commands
- Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- Frames: `npx tsx render/frames.ts --video gold-3d --at <t,…> --out <scratch>/gd-a/rN [--w 1080 --h 1920] [--sheet]`
- Debug: `--q '&gdbare=1'` hides every book mesh but the two pages.
- Snapshot server (port 5201): `npx vite build --outDir <scratch>/gd-a/dist --emptyOutDir` then `npx vite preview --outDir <scratch>/gd-a/dist --port 5201 --strictPort --host 127.0.0.1 &`
