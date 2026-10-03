# sh-c (builder C) · No. 10 ch1 + ch2, the chorus kit

## Done
- `heroes/sh-chorus.ts` API published (cc2c5d3), grown in b6952c0: AlarmBell, BellRow, sableGlyph/sableLine/sableWrite, CriticalLine, chorusTimes/chorusState/chorusPrints. D and E have it.
- `sections/ch1-world.ts` THE CHORUS WORLD (b6952c0): one world for ch1, ch2 and E's final chorus (stable API, documented in EDIT.md C block; E imports it).
- `sections/ch1.ts` first blocking, 10 shots (round 2 of look-dev done on S2, S4, S8a). `ch1-time.ts`, `ch1-hud.ts`.
- EDIT.md C block (76c1909), copy.ts CHORUS_KIT + CH1.

## Next
1. ch1 look-dev rounds 3+: S1 (tripod lit, hook colour), S3 (bell aisle too dark, rail streams crossing the aisle), S5/S6 (gold glare, fold legibility), S7 (printer framing), S9 (after-glow needs an image: star arcs).
2. Glyph design: make Sable's script read as a real script (stroke vocabulary, consistent ductus), not scribbles.
3. ch2 (`ch2.ts`, `ch2-time.ts`): same world, era ≈ 0.95 violet, hour 4, more bells (rows 10, both sides), taller stack, the line with more zeros, new angles (low floor, skylight arcs, control room from inside).
4. Portrait (9:16) pass on every shot; qa-fit both aspects; rubric scores.
5. Ask the director: SHARED.log `RESULT: MODEST ✓` at 0.676 h and a new `A LITTLE SMART ✓` at 0.696 h so every section's tape agrees with ch1's cues.

## Resume
- Read this note, EDIT.md block C, `git log -- src/cinema/heroes/sh-chorus.ts src/cinema/songs/sixteen/sections/ch1*.ts src/cinema/songs/sixteen/sections/ch2*.ts`.
- Frames: `npx tsx render/frames.ts --video sixteen-3d --at 82.5,83.5,84.7,85.4,86.2,87.3,88.5,90.5,91.2,92.1,93.6,94.4,96.2,97.2,98.5,99.9,100.9,103,106 --out <scratch>/sh-c/rN --sheet` (+ `--w 1080 --h 1920`).
- ch2 review times: 155, 158, 159.3, 160.5, 161.7, 162.6, 163.9, 165.2, 167.4, 168.1, 168.9, 170.3, 171.3, 172.5, 174.0, 175.2, 176.7, 177.6.
