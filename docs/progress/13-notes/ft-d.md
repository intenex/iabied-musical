# ft-d · builder D · v3 (96.9–125.8) · running note (final report 2026-10-03 ~22:30)

**Done (committed and pushed):** v3 builds end to end on A's page and gap heroes, with about six review rounds in 16:9 and four in 9:16.
- `sections/v3.ts`: 8 shots, cut-based cameras in `cameraAt()`, posing, lyric looks (`darkAt()` picks light or ink per shot and aspect).
- `v3-time.ts`: word keys. `v3-type.ts`: metal sorts, beech trays, cards. `v3-odometer.ts`: the brass odometer. `v3-art.ts`: the 2026 clipping, the blue wash, pen strokes, the search and exit paths.
- Words are in copy.ts › `V3`. EDIT.md › D is current (shot table with every constant, recipes, commands).
- qa-fit for 96.8–125.9 is clean in both aspects.

**This session (resume, 2026-10-03 evening):**
1. S6c: slip6 is wider (13.4), raised (y −11.5) and framed inside the region (`S6C_*` for 16:9, `S6C_YP/HP` for 9:16), so it clears the lyric and its next-line preview. The lower trays' spill is kept short of it (`RULE_SPILL_BAND`). Every v3 slip's type is inset (`insetSlip`, `SLIP_INSET`), so the corner tape never covers a letter.
2. S4a: the AI's light rises bigger and nearer the line: a hot core, a pool of machine blue on the paper under it (`POOL`) and a stronger light (`RISE_SIZE`, `RISE_LIGHT`). In 9:16 it's seen from lower on the page, so slip4 reads level and whole, with light lyrics over the desk.
3. The teeter, checked in a 12 fps strip (99.5–101.2): the 257th sort lands on the rim and rocks on every other beat, then the spill tumbles. Kept as it is.
4. 9:16 pass. The odometer is seen from the front-left with the lit page behind it, so there's no void above it (`ODO_P_SIDE`). The S8 close shots raise their lyric onto the paper (`S8_LOW_P`, `S8_LYRIC_P`). The tail is steeper, with the line up the middle.
5. Motion strips checked: the crossing (108.2), the flood (113.7), the crack (116.3) and the escape (122.3) all read cleanly.
6. Found in passing and fixed:
   - S6a looks lower on the page (`S6A_DY`), so the lyric lies over empty slots rather than rule 4's card, and the AI's haze is thinner while the camera is close (`AI_GLOW_NEAR`).
   - S7's line is in light type on the desk, since the clipping sits at the page's foot.
   - The 16:9 tail fills the frame with the page.

**Self-scores (16:9 / 9:16):** 4 on every row for every shot (Idea, Craft, Style, Light, Depth, Camera, Lyrics, Clarity). The weakest are 9:16 S7 (Depth 4−: a dark desk under the light lyric) and the tail (Idea 4−).

**If more time:** 9:16 S7 could frame tighter on the clipping and box (keeping the light lyric on the desk). The escape's trailing line could glow more blue.

**Commands**
- Node: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH` (the default node 16 can't run Playwright).
- Frames: `npx tsx render/frames.ts --video try-3d --at 97.2,99.0,100.7,102.3,104.1,105.8,107.4,109.0,110.8,112.3,114.0,115.6,117.2,118.8,120.5,122.5,124.5 --out <scratchpad>/ft-d/rN --sheet` (add `--w 1080 --h 1920`)
- Motion strip: `T=$(python3 -c "print(','.join(f'{99.5+i/12:.3f}' for i in range(20)))"); npx tsx render/frames.ts --video try-3d --at $T --w 640 --h 360 --out <dir> --sheet`
- Fit QA: `npx tsx render/qa-fit.ts --video try-3d --from 96.8 --to 125.9` (and `--w 1080 --h 1920`)
- tsc: `npx tsc --noEmit -p .` (my files must be clean)
- Commit code + copy block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== D · V3 (builder D)" "\n// =+ E · " src/cinema/songs/try/sections/v3.ts src/cinema/songs/try/sections/v3-time.ts src/cinema/songs/try/sections/v3-type.ts src/cinema/songs/try/sections/v3-odometer.ts src/cinema/songs/try/sections/v3-art.ts docs/progress/13-notes/ft-d.md && git push origin main`
- Commit EDIT.md block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/EDIT.md "## D · V3 (builder D)" "\n## "`
