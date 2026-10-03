# sh-b (builder B) · No. 10 v1 + pre1 + THE LOG · notes

## Done (committed and pushed)
- **THE LOG** `src/cinema/heroes/sh-log.ts` (API in the file header and in EDIT.md › B), with `sh-log-font.ts` (9-pin font, banner page), `sh-log-printer.ts` (the printer's body), `sh-log-panel.ts` (the annunciator panel, 5 × 3, INTERPRETED readout). The paper is a shader: a tape of strike times drawn dot by dot. Canonical program: prehistory (copy LOG.before) + form feed, the intro's spoken lines (banner A STORY.), SHARED.log by night hour (E's entries keyed to br/final words), the outro's spoken lines. Panel canonical: ripple at "Begin.", STAFF ON SITE 3 → 0 on v1's "lab"/"on"/"tonight", E's morning-report tiles, NETWORK: CONNECTED (needs E's BR.network committed).
- **v1** `sections/v1.ts` (+ v1-time, v1-world, v1-trails, v1-hud): S1 ghosts through the glass, S2a printer, S2b STAFF tile, S3 banks off (crane), S4 rail macro (100 Hz dashes, server bezel), S5 pull back with nerves, S6 the sum on the printer + counter.
- **pre1** `sections/pre1.ts` (+ pre1-trails): P1 gold cluster + light-painted maths, P2 pull back + wake on "free", P2b printout of the split, P3 curls + caption, P4 rise to the skylight.
- Captions use the house kit `heroes/sh-caption.ts` (through v1-hud.ts caption()/tag()); `ledger()` (green-bar strip) is mine.

## Next
- Round 2/3 reviews in both aspects (v1 47…66.5, pre1 68.1…81); fix: P1 cluster read (gold not strong), S1 ghost look (A's Ghost), S5/P3 trail clutter, the counter in-world?, portrait framings.
- EDIT.md B block: shot table + recipes; qa-fit both aspects.

## Resume
```
npx tsx render/frames.ts --video sixteen-3d --at 47,48.6,50.2,52,53.7,55.5,57.2,59.2,60.5,62.2,63.5,65,66.5 --out <scratch>/sh-b/rN --sheet
npx tsx render/frames.ts --video sixteen-3d --at 68.1,69.5,70.3,72,73.8,75.1,76.4,77.2,79,81 --out <scratch>/sh-b/rN --sheet
(add --w 1080 --h 1920 for portrait)
npx tsx render/qa-fit.ts --video sixteen-3d --from 45.7 --to 81.8   (and --w 1080 --h 1920)
```
