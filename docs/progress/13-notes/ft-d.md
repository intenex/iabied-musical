# ft-d · builder D · v3 (96.9–125.8) · running note (WRAP UP 2026-10-03 ~17:00)

**Done (committed and pushed):** v3 builds end to end on A's page and gap heroes, and has had about four review rounds in 16:9 and two in 9:16.
- `sections/v3.ts`: 8 shots, cut-based cameras in `cameraAt()`, posing, lyric looks.
- `v3-time.ts`: word keys. `v3-type.ts`: metal sorts, beech trays, cards. `v3-odometer.ts`: the brass odometer. `v3-art.ts`: the 2026 clipping, the blue wash, pen strokes, the search and exit paths.
- Words are in copy.ts › `V3`. EDIT.md › D is written (shot table, recipes, commands).
- qa-fit for 96.8–125.9 is clean for my text in both aspects. The 3 overflows it reports are E's reactor gauge numbers "0/50/100" in `br-art.ts:249`, not mine.

**Self-scores (16:9 / 9:16), current:**
- S1, S2, S3a, S4c, S5, S6a/b, S7: 4 on every row.
- S4a (the light rising) and S8c (the tail wide): 3–4 on Idea and Depth.
- The odometer shots in 9:16: 4 on Type and Lyrics, 3–4 on Depth (black above the instrument).

**Next (in order):**
1. **S6c (looking → Twenty):** the last edit tightened the 16:9 framing, but slip6 (EVERY RULE GETS IN THE WAY…) now sits under the lyrics. Either raise slip6 (`SLIP6.y` ≈ −10.3, clear of the bottom trays' spill) or use h ≈ 17 in the 16:9 S6c frames. Check 116.3 and 116.8 in both aspects.
2. **S4a:** the AI's light rising right of the line still reads small. Bigger hover halos (`SIZES` / `size` in `orbAt`, `poseAI`), maybe a brief blue wash on the page there.
3. **S1c/S2a teeter:** it now rocks on every other beat (`TEETER`, `TEETER_PERIOD`). Check a 12 fps strip from 99.5 to 101.2.
4. **9:16 pass:** check S5 (new 16:9 framing; 9:16 has its own branch), S6c, S8b and the tail (124.5).
5. **Motion strips:** 108.2–109.2 (the crossing), 113.7–114.6 (the flood), 116.3–117.1 (crack, then the cut to the clipping), 122.3–123.8 (the escape).
6. Final report to main: files, rubric, frames.

**Commands**
- Frames: `npx tsx render/frames.ts --video try-3d --at 97.2,99.0,100.7,102.3,104.1,105.8,107.4,109.0,110.8,112.3,114.0,115.6,117.2,118.8,120.5,122.5,124.5 --out /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/<session>/scratchpad/ft-d/rN --sheet` (add `--w 1080 --h 1920`)
- Motion strip: `T=$(python3 -c "print(','.join(f'{99.5+i/12:.3f}' for i in range(20)))"); npx tsx render/frames.ts --video try-3d --at $T --w 960 --h 540 --out <dir> --sheet`
- Fit QA: `npx tsx render/qa-fit.ts --video try-3d --from 96.8 --to 125.9` (and `--w 1080 --h 1920`)
- tsc: `npx tsc --noEmit -p .` (my files must be clean)
- Commit code + copy block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== D · V3 (builder D)" "\n// =+ E · " src/cinema/songs/try/sections/v3.ts src/cinema/songs/try/sections/v3-time.ts src/cinema/songs/try/sections/v3-type.ts src/cinema/songs/try/sections/v3-odometer.ts src/cinema/songs/try/sections/v3-art.ts docs/progress/13-notes/ft-d.md && git push origin main`
- Commit EDIT.md block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/EDIT.md "## D · V3 (builder D)" "\n## "`
