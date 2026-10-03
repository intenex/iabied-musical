# ft-b resume note (No. 13 ch1 + ch2, the chorus kit)

## Done (all committed and pushed; last 26076ef)
- `heroes/ft-chorus.ts`: the chorus kit (API in its header; summary in EDIT.md › B). E reuses it in the final.
- `sections/ch1.ts`, `sections/ch2.ts`: each is one `chorusSection(cfg)` with its own tweakables at the top.
- `sections/ch1-shots.ts`: the five shared shots (S1 SCAN, S2 HOOK, S3 TAPE, S4 PILE, S5 GANG), cameras, grade, lyric places.
- `sections/ch1-set.ts`: the desk set, built on A's `ft-page` (desk and pad) and `ft-gap` (counters), scaled from cm to m.
- copy.ts › B block (CHORUS_KIT, CH1, CH2); EDIT.md › B (shot table, recipes, commands).
- Seven review rounds in both aspects; qa-fit passes for 35.6–56.6 and 82.1–97 in both aspects.

## Next (if resumed)
- The director's polish notes. Open ideas: the copy sliding out of the slot at the start of S2; a less crude rubber-stamp handle seen from above; S1 uses the stand-in `notebookArt` rather than A's page print (A's page doesn't expose its canvas).

## Commands
- Frames: `npx tsx render/frames.ts --video try-3d --at 35.9,37.0,38.6,39.3,41.0,42.8,44.5,46.0,46.9,47.8,48.6,50.3,52.2,53.8,55.4,56.3 --out <scratch>/ft-b/rN --sheet` (add `--w 1080 --h 1920`); ch2: `--at 82.4,83.6,85.0,85.7,87.3,89.2,91.0,93.3,94.2,95.0,96.3`
- Fit QA: `npx tsx render/qa-fit.ts --video try-3d --from 35.6 --to 56.6` (and `--from 82.1 --to 97`; both aspects)
- Commit the copy block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== B · CH1 + CH2 (builder B)" "\n// =+ C · " <files>`
