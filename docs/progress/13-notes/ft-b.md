# ft-b resume note (No. 13 ch1 + ch2, the chorus kit)

## Done
- 484304f: `heroes/ft-chorus.ts` (the kit, API in its header), `sections/ch1.ts`, `sections/ch1-set.ts`, copy.ts › B block (CHORUS_KIT, CH1, CH2), EDIT.md › B.
- ch1 renders end to end on stand-ins (desk, red line, counters marked STAND-IN in ch1-set.ts).

## Next
- r2/r3 look-dev of ch1 (zine material, copier, the under-glass shot, portrait framing), then ch2.ts (reuses ChorusSet with cards: true, one stamp at 94.82).
- Swap the stand-ins for A's ft-page / ft-gap once they're committed.

## Commands
- Frames: `npx tsx render/frames.ts --video try-3d --at 36.2,37.5,40,43.5,45.8,48.6,52.3,55.6 --out <scratch>/ft-b/rN --sheet` (add `--w 1080 --h 1920`)
- Fit QA: `npx tsx render/qa-fit.ts --video try-3d --from 35.6 --to 56.6` (and 82.2–96.9; both aspects)
- Commit copy block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== B · CH1 + CH2 (builder B)" "\n// =+ C · " <files>`
