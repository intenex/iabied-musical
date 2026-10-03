# sh-d (builder D) · No. 10 v2 + pre2 · running note (WRAP UP, 2026-10-03)

Brief: `docs/progress/10-sixteen-hours-briefs.md` (Every builder + sh-d). Edit map: `src/cinema/songs/sixteen/EDIT.md` › D (shot tables for v2 and pre2, recipes, commands). Words: `copy.ts` `V2`, `PRE2`.

## Done (all committed and pushed; last code commit 7c932f5)
- **v2, all shots built** on A's hall/trails, B's log/panel, C's AlarmBell/glyphs:
  - A1 and A2: the first hour. Lines of C's script are light-painted across the main aisle and pile up, with the era rising from 0 to 1. A2 shows three hero lines whose eras step from old to new.
  - B: the guard on rack (1,0,0,5). Its ear follows the nearest pen; the camera pushes onto its LISTEN FOR card on "escape".
  - C: the screen-printed safety poster on the control room's back wall (whole poster, then panel 2, then panel 3, with a red beacon sweep).
  - D: the woodcut storm god becomes the weather chart on "language".
  - E1: violet new-era script streams past the silent guard, with tags LISTENS FOR THIS / HEARS THIS.
  - E2a: the panel shows MONITOR: ALL QUIET.
  - E2b: the printer close-up reads `01:38:44 MONITOR: NO ESCAPE THOUGHTS DETECTED ✓`, cued onto "them" and fed up.
  - F: six brass padlocks with manila tags. Three spring open and flicker as a double exposure; the hasp repeats on other racks.
  - G: cables of thought-light with chain cuffs that slip on "chains" and "hold".
- **pre2 plan map**:
  - Light-paths fan out from one point on the floor strip in front of the glass.
  - Floor tape marks GALVANIC'S BOX. Inside paths stay dim; outside paths brighten.
  - The goal grows into a box of light with a light-painted `?`. The tape thins on the beats.
- **House caption look** `heroes/sh-caption.ts` (a8d4d6b): the director relayed it to A, B, C and E.
- **qa-fit** passes in both aspects over 108.3–154.4 (step 0.5).

## Rubric state (my scores; round 3 of full-size review, landscape, portrait checked once)
| shot | Form | Light | Depth | Cam | Type | Sync | Idea | Lyrics | Clarity | Style |
|---|---|---|---|---|---|---|---|---|---|---|
| A1/A2 first hour | 3 | 4 | 4 | 3 | 4 | 4 | 4 | 4 | 4 | 4 |
| B guard | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| C poster | 4 | 3 | 4 | 4 | 4 | 4 | 4 | 3 (lyric over poster text) | 4 | 4+ |
| D woodcut → chart | 4 | 4 | 3 | 3 | 4 | 4 | 5 | 4 | 4 | 3–4 (god's face cartoonish) |
| E1 deaf guard | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| E2a/E2b all-clear | 4 | 3 | 4 | 3 | 4 | 4 | 4 | 3 (lyric on bright paper) | 4 | 4 |
| F locks | 4 | 4 | 4 | 3 | 4 | 4 | 4 | 4 | 4 | 4 |
| G chains | 3 | 4 | 3 | 3 | 3 | 4 | 3 | 4 | 3 | 3 |
| pre2 P1/P2/P4 | 3 | 3 | 3 | 3 | 3 | 4 | 4 | 4 | 3 | 3 |
| pre2 P3 `?` box | 3 | 4 | 3 | 3 | 4 | 4 | 4 | 4 | 4 | 3 |

## Next, in order
1. **pre2 P1/P2/P4** read dark and tangled. Make the inside-dim / outside-bright contrast unmistakable: fewer paths, wider outside ones, and the inside endpoints dimmer. Show more floor (A's floor and the spill light), and frame so the tape edge splits the frame. P3: make sure the `?` finishes and reads before "want" ends (`MARK`).
2. **G chains**: make it clearer that a slipped cuff frees and brightens its cable (swell plus a brightness bump where it's freed). Use bigger links, or a closer camera.
3. **D woodcut**:
   - Give the god of thunder a better face: a profile or a three-quarter view, a fuller beard, and gouge hatching on the cloud.
   - Add more native broadside detail.
4. **C poster / E2b lyrics**:
   - Find calmer ground behind the read-along: frame higher, or use a darker grade under the lyric band.
   - The whole-poster shot crops in portrait. Widen it, or start on the title.
5. **Portrait pass**: F at 141.2 shows only three locks (`CAM.Fa.p` was widened but not re-checked). Also re-check every shot in 9:16.
6. A 12 fps motion strip over each cut (the C pans, the D change at 130.98, the F spring-open at 141.46, the P3 swell). Check the timing (ms per frame) stays under 1.2 s.
7. Full rubric rounds until every row is 4+. Then the final report.

## Resume
```bash
npx tsx render/frames.ts --video sixteen-3d --at 109,112,115,118,119.8,121,123,124.2,126,127.5,129,130.1,131.5,133,134,136,138,139.5,141 --out <scratch>/sh-d/v2 --sheet
npx tsx render/frames.ts --video sixteen-3d --at 142.2,143.5,144.6,145.8,147.1,148.6,149.7,151,152,153.5 --out <scratch>/sh-d/pre2 --sheet
npx tsx render/frames.ts --video sixteen-3d --at 112,121,126,130.1,134,138.9,141.2,143.3,145.8,147.6,151.4,153.5 --w 1080 --h 1920 --out <scratch>/sh-d/p --sheet
npx tsx render/qa-fit.ts --video sixteen-3d --from 108.3 --to 154.4 --step 0.5   # and --w 1080 --h 1920 (retry if HMR interrupts)
```
Commit my copy block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/sixteen/copy.ts "// ============================================================== D · V2 + PRE2 (builder D)" "\n// =+ E · " <files>`. Commit my EDIT block: start `"## D · V2 + PRE2 (builder D)"`, end `"\n## "`.

## Open asks
- None blocking.
- Possible SHARED tweak: the hour-one monitor line is cued onto "them" in v2 only, so its stamp reads 01:38:44 there. Other sections print it at 01:00:00. If the director wants every section's tape to agree, either cue it the same way everywhere or move SHARED.log's `at` to ≈1.64.
