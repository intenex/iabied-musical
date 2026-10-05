# ld-c (builder C: boss + v2, THE CLIMBERS) — working note

Brief: `docs/progress/17-ladder-in-the-dark-briefs.md` › Every builder + ld-c. Node 22 first:
`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Done
- `src/cinema/heroes/ld-figures.ts` (+ `ld-figures-shape.ts`): THE CLIMBERS, API in the header (Figure, Bubble,
  Badge, climbAt, stepDownAt, standOn, POSES). On A's ld-neon; the badge turns on D's SignMount. Outline figures
  from a posed 2D skeleton (silhouette, head circle, inner lines, tube gaps), roles climber / boss / leader /
  scientist, eleven poses fitted to B's 1.0 m pitch (soles on rung i, fists on rung i+2 or a rail).
- `sections/boss.ts` v1 (six shots S1–S6), `sections/v2.ts` v1 (W1–W4), helpers `c-time.ts` (word times by
  text), `c-row.ts` (A's row towers + B's ladders + figures + D's company signs; rungs lit as reached),
  `c-signs.ts` (stencil neon NATIONAL SECURITY, THEY WILL! arrow signs). copy.ts › C block (BOSS, V2, C_FIGURES).
- Review rounds: boss r2–r9, v2 v1–v4, r7–r9 (both aspects). Director's first notes (6cb19e29 log) addressed in
  round 3 (52dedbb5) and round 4: S2 redesigned (big upright bubble, arrows landing on the rival via a projection
  onto the bubble's plane, LIAR? tags), S1 opens with the whole $10B plate, flip square-on by 82.5, S6 caption
  whole (lyric high), W1 = level on the foot sign turning into its flag, then crane up to the leader with his
  pennant; the calculator in the dark gap (16:9) and stacked large (9:16); the scientist's head and shoulders.
- EDIT.md › C block written (766f1529, 4d81847d). Round 5 after the crash (2026-10-05): full both-aspect review
  (f1/f1p), the badge's red back fully lit on "five," (BACK_LEAD, f42b11f6), S1's 9:16 pull-back along the row
  (f736d738). qa-fit clean in both aspects for 68.6–87.9 and 112.8–124.8 (step 0.5).

- qa-contact clean: boss 68.7–87.8 (77 frames at 4 fps) and v2 112.9–124.7 (48 frames), no interpenetration,
  min clearance 35 mm (the figure sign's plane in front of the rung tubes).
- Reported to the director with rubric scores (all rows 4+, both aspects).

## Next
1. The director's round-2 notes.

## Commands
- snapshot + frames (my port 5233; the scratchpad is wiped by a reboot, so by hand):
  `npx vite build --outDir <scratch>/ld-c/dist --emptyOutDir` then
  `npx vite preview --outDir <scratch>/ld-c/dist --port 5233 --strictPort --host 127.0.0.1 &` then
  `npx tsx render/frames.ts --video ladder-3d --base http://127.0.0.1:5233 --at 69.9,76.9 --out <scratch>/ld-c/rN --sheet` (+ `--w 1080 --h 1920`)
- review times: boss 68.9, 69.9, 70.6, 71.3, 72.3, 73.6, 74.7, 75.6, 76.9, 78.5, 80.0, 80.9, 82.0, 82.6, 83.3,
  84.5, 85.6, 87.1 · v2 113.0, 114.3, 115.0, 116.0, 116.8, 118.0, 119.1, 120.6, 121.6, 122.5, 123.4, 124.0, 124.7
- qa-fit: `npx tsx render/qa-fit.ts --video ladder-3d --from 68.6 --to 87.9 --base http://127.0.0.1:5233` (and 112.8–124.8; + `--w 1080 --h 1920`)
- commit copy block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/ladder/copy.ts "// ============================================================== C · BOSS + V2 (builder C)" "\n// =+ D · " <files>`
- commit EDIT block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/ladder/EDIT.md "## C · BOSS + V2 (builder C)" "\n## " <files>`
