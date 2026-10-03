# ft-a resume note (No. 13, intro + v1 + pre; heroes ft-page, ft-gap)

## Done (2026-10-03)
- Heroes: heroes/ft-page.ts (pad, desk, lamp + dimmer, gap, ink, stamps + tool, tape, paper objects, pen, turn, red line in the world, adoptEnv) and heroes/ft-gap.ts (TRIES counters, reaching hand with sleeve + pointer-held wrench, buildWrench). APIs in file headers + EDIT.md › A.
- Sections intro.ts, v1.ts, pre.ts built to the storyboard; a-time.ts, a-art.ts, a-cam.ts. Copy in copy.ts A block. EDIT.md shot table/recipes/commands.
- qa-fit clean 0–35.7 both aspects. Final review frames: scratchpad ft-a/final-l, final-p.

## Next (polish)
- Pre S2: the hand reads as a dark silhouette; better skin light, maybe a closer insert of the wrench slipping into the glow.
- Intro S4 header shot is plain; give it a tighter macro on the ink being laid + a whip between fields.
- More beat-driven camera (crash zooms on kicks) through v1.
- Stamp tool still briefly occludes in low views.

## Commands
SP=<scratchpad>/ft-a
npx tsx render/frames.ts --video try-3d --at 0.6,1.5,2.6,4.0,6.0,8.5,10.4,10.9,12.5,14.3,15.8,17.2,18.8,20.5,22.0,23.5,25.0,26.8,28.5,30.4,32.0,34.1,35.3 --out $SP/rN --sheet   (add --w 1080 --h 1920)
npx tsx render/qa-fit.ts --video try-3d --from 0 --to 35.7  (and --w 1080 --h 1920)
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== A · INTRO + V1 + PRE (builder A)" "\n// =+ B · " <files>
