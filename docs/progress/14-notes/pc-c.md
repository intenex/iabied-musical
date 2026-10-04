# pc-c (builder C: v2 + the core) · resumable note

**Owns:** `src/cinema/heroes/pc-core.ts` (SHARED hero: the core cutaway), `src/cinema/songs/pc/sections/v2.ts` (+ `v2-*.ts`),
copy.ts block `C · V2 (builder C)` (PC_CORE, V2), EDIT.md block `## C · V2 (builder C)`.

## Done
- 2026-10-03: pc-core API committed (86a95d5), relayed to main and pc-d.
- 100ea27: CORE_AT (agreed with pc-d: x 4.4, z 1.8, scale 0.01, stand 60); rods as the book tells it (out = tip in the
  top of the core); v2's eight shots (S1 lamp, S2 water, S3 manual fire, S4 lamp, S5 rods, S6 tip, S7 manual FIG. 7,
  S8 slam), tags (v2-art.ts), the manual binder (v2-manual.ts), V2 copy.
- 5064e38: EDIT.md block. f8d6bf3: pc-d's asks (felt xenon, pooled embers, frame param, white-hot structure), water
  resin + case light; v2 lyrics low throughout, shots composed above the band.

## Next
- Round 3 review at full size, both aspects; rubric scores; fit QA both aspects; final report.

## Commands (Node 22 first: export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH)
- frames: `npx tsx render/frames.ts --video pc-3d --at 117.3,118.2,119.5,121.8,124.0,126.2,128.1,129.0,130.5,133.0,135.5,139.0,142.2,144.6 --out <scratch>/pc-c/rN --sheet` (+ `--w 1080 --h 1920`)
- fit QA: `npx tsx render/qa-fit.ts --video pc-3d --from 115.7 --to 145.3` (+ portrait)
- commit: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/pc/copy.ts "C · V2 (builder C)" "\n// =+ D · " <files>`
