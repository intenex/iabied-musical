# ft-d · builder D · v3 (96.9–125.8) · running note

**Done (committed):** v3 builds end to end on A's page/gap heroes: `sections/v3.ts` (8 shots), `v3-time.ts` (word keys), `v3-type.ts` (metal sorts, beech trays, cards), `v3-odometer.ts` (brass odometer), `v3-art.ts` (2026 clipping, blue wash, pen strokes, paths). Words in copy.ts › `V3`.

**Next:** review rounds in both aspects (portrait framings of S3/S4 odometer shots, S8 macro), qa-fit both aspects, EDIT.md › D block, final report to main.

**Commands**
- Frames: `npx tsx render/frames.ts --video try-3d --at 97.2,99.0,100.7,102.3,104.1,105.8,107.4,109.0,110.8,112.3,114.0,115.6,117.2,118.8,120.5,122.5,124.5 --out <dir> --sheet` (add `--w 1080 --h 1920`)
- Fit QA: `npx tsx render/qa-fit.ts --video try-3d --from 96.8 --to 125.9` (and `--w 1080 --h 1920`)
- Commit: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== D · V3 (builder D)" "\n// =+ E · " src/cinema/songs/try/sections/v3*.ts docs/progress/13-notes/ft-d.md`
