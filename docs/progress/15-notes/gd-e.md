# gd-e (builder E: final + outro) — working note

Resume: read this, my EDIT.md block (`## E · FINAL + OUTRO (builder E)`: files, shot table, recipes), and `git log -- src/cinema/songs/gold/sections/final.ts src/cinema/songs/gold/sections/outro.ts src/cinema/songs/gold/sections/e-*.ts`.

## How it's built
- One gd-book (`at` 0.56) for both sections, built once in `ctx.shared.gdE` (`sections/e-book.ts`), re-parented into whichever section is on screen; the page turn split → fold-out crosses the final → outro cut. Spreads: `e-pre` (the dialogue's argument, glimpsed) · `e-split` (e-split.ts + e-vision.ts) · `e-fold` (e-fold.ts) · `e-r1…e-r5` (e-riffle.ts) · `e-dials`, `e-end` (e-dials.ts).
- Camera: `e-cam.ts` › `shotKeys()` (one key list for both sections; cuts by frameT, moves by sub.t). Times: `e-time.ts` (word lookups by text). Art helpers: `e-art.ts`.
- Heroes used: gd-book (pages, fold, piece, note, light, candleOut, morning shaft), gd-figures (brother, sister, alchemists 1 and 3), gd-death (free group raised on my own hinge), gd-crucible (GdProtons free slip on an easel in the gutter; GdProtons on the fold-out page with `nucleus: false` and `click()`; GdDial gold + safe with `flip(…, { rest: true })`), gd-b-paper `engraveRender` (the tunnel cutaway), intro-art `paragraph`.
- Facts on the fold-out: CERN facts and figures (27 km, 1,232 dipoles 15 m long at 1.9 K, 4,332 MCHF), ALICE 2025 (Run 2: 86 billion gold nuclei = 29 pg, each gone in a fraction of a second). Sources in copy.ts comments.

## Done
- 3fff5f6 first pass · c0d8c8a round 2 (vision, churchyard, fold-out country, colophon device, candle arc) · 25d3e1a (cloud bank slides, qa-fit labels, EDIT.md) · 668d4c9 (grave in perspective, note in F6, easel foot, total timing) · 767ac24 (scroll centred from F6, twin's back held, slip after landing, end card 4.7 s in 9:16).
- 983836d director round 2: every banderole wholly in frame (e-scroll.ts `scrollIn`), the bill and its whole total framed and held, the end's window light softened (no lattice on the end card), the 9:16 dial captions above the scroll.
- qa-fit 173.5–227.6: 0 overflows in both aspects (and 0 at setup). Review frames: scratchpad gd-e/r2-16x9, gd-e/r2-9x16.

## Could still improve
- The vision's diners are simple; the fold-out plain is busy at a distance; the P2 'A FOLDING PLATE' back is plain.

## Commands
```
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video gold-3d --at 174.5,176.0,178.2,179.8,181.2,183.0,184.6,186.0,187.5,189.0,190.4,192.0,193.0,194.5,196.0 --out <scratch>/gd-e/rN
npx tsx render/frames.ts --video gold-3d --at 197.5,199.5,202.0,204.5,207.0,209.0,211.0,213.0,214.5,216.5,218.5,220.5,223.0,225.5,227.4 --out <scratch>/gd-e/rN
# portrait: add --w 1080 --h 1920 ; qa: npx tsx render/qa-fit.ts --video gold-3d --from 173.5 --to 227.6
# if someone else's file breaks the dev build: a scratch worktree at HEAD (git worktree add --detach <scratch>/gd-e/wt HEAD; ln -s node_modules), copy my files in, vite build there, preview on 5205
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/gold/copy.ts "// ============================================================== E · FINAL + OUTRO (builder E)" "\Z" <my files>
```
