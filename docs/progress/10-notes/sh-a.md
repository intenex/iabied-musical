# sh-a (builder A) · No. 10 intro + outro, the hall, the trails

Status at WRAP UP (2026-10-03, ~06:55 PDT, 5-hour window spent). Everything below is committed and pushed (last: 4d20836 + this note).

## Done
- **Shared heroes, API published and refined behind it:**
  - `heroes/sh-hall.ts` (hall, LED field, haze volumes, streams, star clock, control room, darkroom door, slots/cams, grades)
  - `heroes/sh-hall-tripod.ts` (field camera, leaf shutter, ground glass, timer with `limit` + `hand`)
  - `heroes/sh-trails.ts` (Trails, lightWrite/STROKE_FONT, raymarched Ghost: continuous per-pixel smear; fixes B's "sausages")
- **Intro, first full pass** (`sections/intro.ts`, `intro-time.ts`, `intro-exterior.ts`, `intro-plate.ts`): 13 shots on word times; B's ShLog at the slots; captions in sh-caption.
- **Outro, first pass** (`sections/outro.ts`, `outro-sheet.ts`): 12 shots incl. E's Darkroom payoff and the end card. Smoke-tested only (renders without errors); NOT yet reviewed at full size.
- copy.ts block A (`INTRO`, `OUTRO`), EDIT.md block A (heroes API, shot table, recipes).

## Rubric state (honest, landscape; portrait not yet reviewed)
- Intro: I6 reveal / I10 trails ≈ 3 (racks too plain at mid distance, lit hall flat); I8 plate ≈ 3 (lamp was blown out, fixed but unreviewed); I4 exterior ≈ 2–3 (reframed, unreviewed); I1–I3 printer shots ≈ 3 (paper exposure lowered, unreviewed); I7 timer ≈ 3+ (the ghost hand still not visible in frame: check reach target / camera); I9 lens ≈ 2–3 (new tripod model, unreviewed).
- Outro: unreviewed (expect 2–3 everywhere).
- Style: the medium reads (trails, halation, ghosts), but needs more detail and wit per shot.

## Next, in order
1. Render intro review times in both aspects; fix I4 exterior (trails as visible curves, sign legible), I7 (ghost hand into frame), I8 (plate legible, lamp pool), I9 (lens close-up: blades, flash), I1–I3 (banner legible at the print line: use `log.paperPoint(sMm, col)` / `log.feed(2, t)` after B's pass 2).
2. Outro review round 1 (times in the brief): check E's darkroom framings, the ghosts at the printer, loupe magnification, windows wall, end card legibility; continuity at 223.6 with E's final (E's end state is in FROM_FINAL).
3. Hall polish for everyone: rack detail at mid distance (door perforation reads as flat), lit-hall contrast, LED variety; stars denser; fixture glow.
4. qa-fit both aspects: `npx tsx render/qa-fit.ts --video sixteen-3d --from 0 --to 46` and `--from 223 --to 274` (+ `--w 1080 --h 1920`).
5. Three review rounds per shot, both aspects; rubric to 4+.

## Resume commands
- Frames: `npx tsx render/frames.ts --video sixteen-3d --at 1.5,3.4,5.0,7.5,9.5,11.0,13.5,15.5,17.0,19.0,20.5,22.5,24.5,27.0,29.5,31.2,32.0,35,39,43,45 --out <scratch>/sh-a/rN --sheet` (+ `--w 1080 --h 1920`)
- Outro: `--at 225.4,227,229.8,232,234,236,238.5,241,243,244.5,246.5,249,251,253,254.2,256,260,265,270,273`
- Commit copy block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/sixteen/copy.ts "// ============================================================== A · INTRO + OUTRO (builder A)" "\n// =+ B · " <files>`; EDIT.md: start `"## A · INTRO + OUTRO (builder A)"`, end `"\n## "`.

## Open asks / notes for others
- Everyone: captions via `heroes/sh-caption.ts` (I switched off C's ch1-hud.ts after it changed under me).
- B: in my intro the 'status' tile flickers on at 0.9 s (my own cue) before SABLE LOADED; my outro relabels 'staff' to OUTRO.staff when the engineers return.
- E: the outro starts from your end state (dawn 0.42, violet 1, seeds 0.22, shutter open).
