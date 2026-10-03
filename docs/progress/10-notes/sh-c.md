# sh-c (builder C) · No. 10 ch1 + ch2, the chorus kit

State after round 5 (2026-10-03 morning). Everything below is committed and pushed (last: 7904a23).

## Done
- **Hero `heroes/sh-chorus.ts`** (API in its header; the EDIT.md C block summarises it). D and E use it.
  - AlarmBell (with `shine` for dark aisles), BellRow.
  - Sable's script as a ductus: sableGlyph / sableLine / sableWrite / glyphColor.
  - CriticalLine: the zero labels fade as the rule folds.
  - chorusTimes (now with hours1/in1), chorusState (pen stop 0.975), chorusPrints.
- **`sections/ch1-world.ts` THE CHORUS WORLD.** Stable API; E's final chorus imports it. `hookLine()` writes the hook word by word in step with the singing.
- **ch1 (10 shots)** and **ch2 (9 shots)**: 5 review rounds in both aspects.
- **qa-fit** is clean for ch1 (81.8–108.2) and ch2 (154–178.7) in 16:9 and 9:16, as of 7904a23.
- **EDIT.md C block**: kit and world APIs, ch1 and ch2 shot tables, recipes.

## Rubric (my scores; rows Form/Light/Depth/Camera/Type/Sync/Idea/Lyrics/Clarity/Style)
- **ch1**
  - About 4 on every row: S1 hook, S2 INTERPRETED through the glass, S3 bell corridor, S5 the whole line, S6 the gap (rides up with the pen), S8a A LITTLE SMART ✓, S8b tile, S9 timer to star arcs.
  - S4 first bell plus stream: 4 (lamp and ALARMS RUNG: 0 ✓ in frame).
  - S7 printer: 3.5–4. The RESULT line is legible but the 16:9 framing is still a little busy.
- **ch2**
  - About 4: C1 tripod and hook under the star arcs, C2 panel through the glass, C3 corridor, C4 card and stream, C5, C6.
  - 3.5: B0 build and C8 crane back (big and readable, but less of a "screenshot" image).
  - C7 green room: about 3.5.
- **Overall:** Style 4 (two real media: light trails against the green panel and dot-matrix paper). Lyrics 4. Clarity 4.

## Next (if more rounds are wanted)
1. ch2 B0/C8: a stronger image, for example the B0 script written onto the hall floor's mirror, or C8 ending on the violet hall with the green window centred and the read-along clear.
2. ch1 S7: cleaner framing.
3. A motion check at 12 fps around the cuts (S5→S6, C5→C6) and the fold.

## Resume
- Read this note, the EDIT.md C block, and `git log --oneline -- src/cinema/heroes/sh-chorus.ts src/cinema/songs/sixteen/sections/ch1*.ts src/cinema/songs/sixteen/sections/ch2*.ts`.
- Commit: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/sixteen/copy.ts "// ============================================================== C · CH1 + CH2 (builder C)" "\n// =+ D · " <files>`, then `git push origin main`. If copy.ts is unchanged, use `git commit -m … -- <files>`.
- Frames: see the EDIT.md C block recipes (ch1 and ch2 review times, both aspects).
- qa-fit: run each command once in 16:9 and once with `--w 1080 --h 1920`. In zsh, pass the size flags literally (a variable holding "--w 1080 --h 1920" doesn't word-split).
