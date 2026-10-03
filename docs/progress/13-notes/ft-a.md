# ft-a resume note (No. 13, intro + v1 + pre; heroes ft-page, ft-gap)

## Done (2026-10-03)
- Heroes: heroes/ft-page.ts (pad, desk + etched steel rule, lamp + dimmer, gap, ink, stamps + tool (`hover`), tape, paper objects, pen + its shadow, turn, red line in the world, adoptEnv, **page.art / artTexture / artLayer**) and heroes/ft-gap.ts (TRIES counters with black wheels and satin steel, `drawFace`, reaching hand with sleeve + pointer-held wrench, buildWrench with a real open jaw). APIs in file headers + EDIT.md › A.
- **Page as an image** (director's round, 15:25): `page.art(t, o)` and `sections/a-pages.ts › aPageArt(ctx, 'v1'|'pre', o)` rebuild A's real page for B's scan and E's final; relayed to main (aba93fc). v1/pre content in `v1Page` / `prePage`; the TRIES history in `a-tries.ts`.
- Round of director notes, all done: pre S2 reworked (the vast rack + glow standing behind it + pool of blue, a crash zoom onto SMARTER THAN US, the reach lit warm, an insert of the wrench slipping into the blue, the empty hand followed back); intro S4 a raking macro on the nib per header field with whips, then the whole header held to read (LINE_T0 now 8.0); v1 cut on the beat (crash zooms, whips to TRIES, a whip onto each loop stamp, kick punches); stamp tools hover lower (6 cm).
- Also fixed: a made-up masthead (THE NARROWS DAILY LEDGER) with a blank top margin for its tape; the cyanotype taped clear of slip 1; checklist titles on one line; the pre caption slip high on the blank side, landing mid-pan, no tape over its words, in frame into S4; counter closes framed above the lyric band per aspect.
- qa-fit clean 0–35.7 both aspects. Final review frames: scratchpad ft-a/r2l, r2p (full set) + r3*/ (fixes).

## Next (polish, if there's time)
- Portrait row-3 shots (v1 S3/S4) keep ~35% dark desk under the page foot (carries the lyrics); fine, but a lower-tilt portrait variant could use it better.
- The header macro's pen strobes in stills at 8 samples (it moves fast); reads as blur in motion.
- The vast glow could carry a faint grown lattice (like the small glow) for the "grown, not built" echo.

## Commands
SP=<scratchpad>/ft-a
npx tsx render/frames.ts --video try-3d --at 0.6,1.5,2.6,4.0,6.0,8.5,10.4,10.9,12.5,14.3,15.8,17.2,18.8,20.5,22.0,23.5,25.0,26.8,28.5,30.4,32.0,34.1,35.3 --out $SP/rN --sheet   (add --w 1080 --h 1920)
npx tsx render/qa-fit.ts --video try-3d --from 0 --to 35.7  (and --w 1080 --h 1920)
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== A · INTRO + V1 + PRE (builder A)" "\n// =+ B · " <files>
Page art check: a node script that opens the render page and evaluates `(await import('/src/cinema/songs/try/sections/a-pages.ts')).aPageArt({ cin: { envMap: null }, clock: { linesIn: () => [] } }, 'v1')` then saves `toDataURL()` (pass the code to page.evaluate as a string; tsx's __name breaks function args).
