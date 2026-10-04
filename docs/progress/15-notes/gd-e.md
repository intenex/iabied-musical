# gd-e (builder E: final + outro) — working note

Resume: read this, my EDIT.md block (`## E · FINAL + OUTRO (builder E)`), and `git log -- src/cinema/songs/gold/sections/final.ts src/cinema/songs/gold/sections/outro.ts src/cinema/songs/gold/sections/e-*.ts`.

## How it's built
- One gd-book (`at` 0.56) for both sections, built once in `ctx.shared.gdE` (`sections/e-book.ts`), re-parented into whichever section is on screen; the page turn split → fold-out crosses the final → outro cut. Spreads: `e-pre` (glimpsed) · `e-split` (e-split.ts) · `e-fold` (e-fold.ts) · `e-r1…e-r5` (e-riffle.ts) · `e-dials`, `e-end` (e-dials.ts).
- Camera: `e-cam.ts` › `shotKeys()` (one key list for both sections; cuts by frameT, moves by sub.t). Times: `e-time.ts` (word lookups by text). Art helpers: `e-art.ts`.
- Heroes used: gd-book (pages, fold, piece, note, light, candleOut), gd-figures (brother, sister, alchemists 1 and 3), gd-death (free group raised on my own hinge), gd-crucible (GdProtons free slip in the gutter; GdProtons on the fold-out page with `nucleus: false` and `click()`; GdDial gold + safe with `flip(…, { rest: true })`), gd-b-paper `engraveRender` (the tunnel cutaway), a-town `drawTownView`, intro-art `paragraph`.
- Facts on the fold-out: CERN facts and figures (27 km, 1,232 dipoles 15 m long at 1.9 K, 4,332 MCHF), ALICE 2025 (Run 2: 86 billion gold nuclei = 29 pg, a fraction of a second). Sources in copy.ts comments.

## Done
- 3fff5f6: first pass of both sections, every line has its shot.

## Next (round 2)
- Final: red ink much stronger on the brother's page; lyric scroll clear of Death / the backdrops (frame with headroom); the cloud → two parting cloud doors and a better-drawn vision; the grave pit; the woodcut sky (varied, tapered cuts, white-cut edges round the tower and yew); 'point' not 'boast' on "If".
- Outro: the end with the candle out is blown out (exposure / moon); the end card framing must include the catchword; the fold-out landscape reads as bricks (fewer, bigger fields, bolder ring, readable town); retime click → note → bill; riffle page layout (IT LOOKS under the dial); the errata slip's shadow halo.
- Portrait pass; qa-fit both aspects; EDIT.md block.

## Commands
```
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video gold-3d --at 173.8,175.5,179.6,182.0,185.9,188.5,190.8,193.5 --out <scratch>/gd-e/rN
npx tsx render/frames.ts --video gold-3d --at 197.0,199.8,202.6,204.8,207.6,210.0,212.6,219.8,222.0,226.5 --out <scratch>/gd-e/rN
# portrait: add --w 1080 --h 1920 ; qa: npx tsx render/qa-fit.ts --video gold-3d --from 173.5 --to 227.6
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/gold/copy.ts "// ============================================================== E · FINAL + OUTRO (builder E)" "\Z" <my files>
```
