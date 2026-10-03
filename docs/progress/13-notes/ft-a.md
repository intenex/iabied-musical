# ft-a resume note (No. 13, intro + v1 + pre; heroes ft-page, ft-gap)

## Done
- ft-page.ts and ft-gap.ts first pass, APIs documented (file headers, EDIT.md › A). Committed e116073.
- a-time.ts (word times for intro/v1/pre). intro.ts = test bed only.

## Next
- Look: exposure/haze on the page, desk wood detail, lamp pool falloff.
- Build intro, v1, pre per storyboard; copy in copy.ts A block; EDIT shot tables.
- Reviews at full size both aspects; qa-fit.

## Commands
SP=<scratchpad>/ft-a
npx tsx render/frames.ts --video try-3d --at 0.6,1.5,2.6,4.0,6.0,8.5,10.4 --out $SP/rN --sheet   (add --w 1080 --h 1920)
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== A · INTRO + V1 + PRE (builder A)" "\n// =+ B · " <files>
