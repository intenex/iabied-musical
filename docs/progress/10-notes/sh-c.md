# sh-c (builder C) · No. 10 ch1 + ch2, the chorus kit

State at the WRAP UP of the first 5-hour window (2026-10-03 ≈ 02:00 PDT). Everything below is committed and pushed (last: 8409105).

## Done
- **Hero `heroes/sh-chorus.ts`** (API published cc2c5d3, grown since; header documents it; EDIT.md C block summarises it). D (v2 guard, script evolution) and E (final) use it.
  - AlarmBell: turned-brass gong, ear trumpet on a swivel, jewel lamp, clapper, MONITOR plate, LISTEN FOR: card on an arm.
  - BellRow.
  - Sable's script, rebuilt as a real ductus (073904f): sableGlyph / sableLine (with per-letter `glyphs`) / sableWrite (penAt) / glyphColor.
  - CriticalLine, plus chorusTimes, chorusState and chorusPrints.
- **`sections/ch1-world.ts` THE CHORUS WORLD.** One world for ch1, ch2 and E's final chorus. Its API is stable and E imports it.
  - It holds A's hall and streams, glyph streams, the light-painted hook, the bells across cross aisle 0, the critical line over the task cluster, and B's log and panel.
  - Lights: pen lights that ride the writing, plus fills.
  - Update options include dawn, streams and hall overrides for E.
- **`sections/ch1.ts`**: 10 shots, 3 review rounds, both aspects looked at. Also `ch1-time.ts`, and `ch1-hud.ts` (THE LOG's green tag; plain captions use D's house `heroes/sh-caption.ts`).
- **`sections/ch2.ts` + `ch2-time.ts`**: first blocking, 9 shots (8409105). Round 2 of fixes is done in landscape only.
- **copy.ts C block**: CHORUS_KIT, CH1, CH2. **EDIT.md C block**: kit API, world API, ch1 shot table, recipes. ch2 rows are still to add.
- **Director asks closed:** SHARED.log RESULT: MODEST ✓ is at 0.676 h and A LITTLE SMART ✓ at 0.696 h (91e28e6). ch1 now relies on SHARED for both and only feeds the lines up into view.

## Rubric state (my honest scores, 1–5; target 4+ everywhere)
Rows: Form / Light / Depth / Camera / Type / Sync / Idea / Lyrics / Clarity / Style.
- ch1
  - S1 hook (tripod, aisle, light-painted SIXTEEN HOURS): about 4. Portrait is very good (stacked hook, floor reflection, star arcs).
  - S2 the green INTERPRETED 30% through the glass, script written above: 4.
  - S3 bell aisle: 2–3. Too dark, bells small, and A's rail streams cross the cross aisle as bars.
  - S4 first bell close with the stream: 3.
  - S5 the whole line from foot to Q.E.D.: 4.
  - S6 the stop: 3. The fold reads as a glare blob; needs a cleaner wide.
  - S7 printer: 3. S8a paper: 3+ (RESULT: MODEST ✓ and A LITTLE SMART ✓ legible). S8b tile: 3+.
  - S9 after-glow: 2. Needs a real image.
  - Style overall: 3+. Lyrics: 4 (placed per shot). Clarity: 4 (alarm caption, INTERPRETED tag, Riemann tag, unsolved caption).
- ch2
  - B0, C1, C5, C8: about 3.
  - C3: 2 (dark).
  - C4: 2. The card sits at the frame edge and is defocused; the tags point off-frame.
  - Portrait not reviewed yet.

## Next, in order
1. **ch2 fixes.**
   - C4: frame the card left-third and sharp (C4_CAM look/offset; the card anchor is `st.bell.anchor('card')`), with the stream above it in front of the ear.
   - C1: the hook is cut at the right in 16:9. Shrink C1_HOOK.height or widen the fov.
   - C3: light the bells (fills, nearer camera).
   - EDIT.md ch2 shot table.
   - Portrait pass.
2. **ch1 look-dev.**
   - S3: a stronger bell-row image and more light. Ask A, via the director, to stop the rail streams at block ends so they don't cross the cross aisles.
   - S6 and the fold: a wider, cleaner zig-zag, less bloom.
   - S9: a real after-glow image (the star clock, or the crane over the violet-blue field).
   - S7: framing.
3. **Glyph polish.** Defocused thin script lines step into 8 copies under the lens. Keep the aperture small where script is out of focus, or thicken the lines when they're defocused.
4. **QA.**
   - `npx tsx render/qa-fit.ts --video sixteen-3d --from 81.8 --to 108.2` and `--from 154 --to 178.7`, each in both aspects (add `--w 1080 --h 1920`).
   - Rubric to 4+, then the final report.

## Resume
- Read this note, the EDIT.md C block, and `git log --oneline -- src/cinema/heroes/sh-chorus.ts src/cinema/songs/sixteen/sections/ch1*.ts src/cinema/songs/sixteen/sections/ch2*.ts`.
- Typecheck against HEAD (the shared tree often holds other builders' half edits): copy `check.sh` from the last session's scratchpad (`sh-c/check.sh`), or run `npx tsc --noEmit -p .` and ignore errors in files that aren't mine.
- Commit: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/sixteen/copy.ts "// ============================================================== C · CH1 + CH2 (builder C)" "\n// =+ D · " <my files>`, then `git push origin main`.
- ch1 frames: `npx tsx render/frames.ts --video sixteen-3d --at 82.5,83.5,84.7,85.4,86.2,87.3,88.5,90.5,91.2,92.1,93.6,94.4,96.2,97.2,98.5,99.9,100.9,103,106 --out <scratch>/sh-c/rN --sheet`. Add `--w 1080 --h 1920` for 9:16.
- ch2 frames: `--at 155,158,159.3,160.5,161.7,162.6,163.9,165.2,167.4,168.1,168.9,170.3,171.3,172.5,174.0,175.2,176.7,177.6`.

## Open asks
- (A, via the director) The hall's rail streams continue across the cross aisles, which reads as bars floating in the bell aisle (ch1 S3/S4, ch2 C3/C4). They should break at block ends. Meanwhile I turn `streams.rail` down in those shots.
- (Director) THE LOG's voice in ch1/ch2 uses a green-on-black mono tag (`ch1-hud.ts` logTag) for ALARMS RUNG: 0 ✓. Every plain caption and label uses the house sh-caption look. Say if you'd rather that tag be an edge-print drawTag too.
