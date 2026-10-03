# sh-e (builder E) · No. 10 br + final + THE DARKROOM: working note

Keep this roughly current; it is the resume point if the session ends.

## Done
- `src/cinema/heroes/sh-darkroom.ts` (shared hero, API in its header; summary in EDIT.md E block): the room, trays + liquids, tongs + ghost hand, drying line, timer, enlarger, two safelights, its own red env map, THE DEVELOPING PRINT (composed long exposure of the hall; darkest tones first, seeds first of all, amber gleam). Commits 0f22c22, 9fe4ef5, f861a64.
- Bridge first pass (f861a64): `sections/br.ts` + `br-time.ts` (word times), `br-seeds.ts` (braids + amber beads + knots), `br-answers.ts` (answer sheets with ✓ stamps), `br-props.ts` (door seam, proof prints, desk calendar, uplink plug + city bokeh), `br-paper.ts` (green-bar + dot-matrix + stamps), `br-hud.ts` (captions, clock chip, tags, THE LOG SEES strip). Words: copy.ts `DARKROOM`, `BR` (E block).

## Next
1. Bridge round 2: S1 door needs light (seam + sign readable), S2 desk lamp on the bench (sheets are unlit), S3 braids too bright/thick at the glass (seeds must read), S4 dev tray darker so the white sheet shows, S6 framing + tag placement, S8 city bokeh too bright near the lens.
2. Final chorus (`sections/final.ts`, `final-time.ts`): asked the director whether to reuse C's ChorusWorld (ch1-world.ts) with a 'final' config; otherwise build from sh-chorus.ts pieces. Hours 12→16, violet + blue trails with amber seeds, skylight paling (hall `dawn`), bells silent, critical line one last time, morning-report tiles on "Just a little smart", first blue of dawn by 221.5.
3. Three review rounds in both aspects; qa-fit both aspects; EDIT.md shot tables; final report.

## Commands
- Frames: `npx tsx render/frames.ts --video sixteen-3d --at 180.5,183.6,186.2,188.2,189.6,191.6,194.6,197.5,199.8,201.6 --out <scratch>/sh-e/bN --sheet` (+ `--w 1080 --h 1920`).
- Fit QA: `npx tsx render/qa-fit.ts --video sixteen-3d --from 177.9 --to 223.6` (+ `--w 1080 --h 1920`).
- Commit copy.ts block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/sixteen/copy.ts "// ============================================================== E · BR + FINAL (builder E)" "\Z" <files>`.
