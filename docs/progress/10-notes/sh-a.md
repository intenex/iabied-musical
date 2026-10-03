# sh-a (builder A) · No. 10 intro + outro, the hall, the trails

## Done
- `src/cinema/heroes/sh-hall.ts` API published (e099f02), slots fitted to B's printer/panel (9fa1358).
- `src/cinema/heroes/sh-trails.ts` API published (e099f02).
- `sections/intro.ts` is a TEST BED (hall + trails), not the real intro yet.

## Next
1. Hall look-dev (racks, LEDs, haze, floor, skylight, tripod) to the bar.
2. Real intro (storyboard INTRO shots) with `intro-time.ts`, B's ShLog for the printer shots, building exterior helper.
3. Real outro with E's Darkroom (`new Darkroom(cin.envMap)`, placed at x=40) for "Prepare for release."
4. copy.ts block A, EDIT.md block A.

## Resume
- Read this note, EDIT.md block A, `git log -- src/cinema/heroes/sh-hall.ts src/cinema/heroes/sh-trails.ts src/cinema/songs/sixteen/sections/intro*.ts src/cinema/songs/sixteen/sections/outro*.ts`.
- Frames: `npx tsx render/frames.ts --video sixteen-3d --at <t> --out <scratch>/sh-a/rN` (+ `--w 1080 --h 1920`).
