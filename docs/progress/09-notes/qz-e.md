# No. 09 · builder E (qz-e) resume note

**STATUS: SIGNED OFF by the director at a3f5a94** (ch2, final, outro; rubric 4+ on every row, Style 4, Camera 5). No further changes unless the director asks.

Sections ch2 (75.1–85.9), final (151.0–170.4) and outro (170.4–191.6). Shared hero: `heroes/qz-plaques.ts` (the proof plaques and THE FLOOR). Everything is committed and pushed. Round 4 is done (see the end); the last commit is f8fd805.

## Done (commits, oldest first)
- **0824b4d, 736c4b6, 424f1c8** · qz-plaques: API published, a warm brass env, and the style pass (wax-filled engraving with a meniscus, burnish halo, buffing swirls, patina).
- **cc49b05** · word-time modules (`ch2-time.ts`, `final-time.ts`, `outro-time.ts`) and the outro storeroom (`outro-plinths.ts`).
- **c3bebc7** · ch2 first pass on A's studio and chorus kit, plus `ch2-stage.ts` (EStage: set + row on studio.stage + B's puppets, podium, lectern).
- **824100f, fb8e931** · the final:
  - the set rides up the tower on six rams (`final-lift.ts`)
  - the held "try" camera drops back into the house and lets the lit set climb; it never faces the ceiling sign (director: that's D's br2 shot)
- **7ddacd9, 16a1871** · the outro: one spot; the track along the plaques lighting in turn; A's RuleCard held up again; the storeroom with the bare bulb; the podium riffling to HUMANITY; the audience lit as the contestant; APPLAUSE; the CRT switch-off (`outro-tv.ts`, using the director's grade.crt and grade.scanlines).
- **eb76702** · the E copy block (OUTRO only, plus a map of where the other words live).
- **1388a7c** · the E block of EDIT.md (API summary, shot table, recipes, commands).
- **d57b1dd** · the plaques' slot lamps moved to the slot ends; slots moved toward the front (`ROW.slotZ`). B, C and D were told.
- **7fd64b5** · ch2: DING framing, the skeptic's squirm as a medium shot.
- **d0f7cc7** · final: the G read-along echo kept off the logo in 9:16.
- **21c9976** · shots are chosen by **frameT** (fixes double exposure on cut frames); outro C is a whip-pan, then a push held to "next"; plinths appear only in C; D1 reframed.

## Checks already passed
- qa-fit, both aspects, 74.5–86 and 151.5–191.6: no overflow.
- `npx tsc --noEmit -p .`: clean for E's files.
- Portrait pass done for all three sections. Fixed in it: lyric bands over engraved type, the logo clash in the final G, the storeroom framing.

## Next, in order
1. **Review round 3.** Look at full size at the frames already rendered in the scratchpad, if they're still there: `r3l` and `r3p` under `/private/tmp/claude-501/.../scratchpad/qz-e/`. Otherwise re-render them with the commands below.
   - Score every rubric row (Form, Light, Depth, Camera, Type, Sync, Idea, Lyrics, Clarity, Style) for each shot, in both aspects.
2. **Known weak spots** to polish:
   - **ch2 A (the pit):** plaque 1 is cut by the left edge. Nudge `CAM.a` p0/p1 x by −0.3 or widen the fov.
   - **ch2 D (DING):** only 0.7 s, and it reads as the board's bell lamps. Acceptable; could be a tighter close-up of one bell flashing.
   - **outro C (storeroom):** strong, but only about 5 plinths read. Could show more rows (lamp `distance`/`intensity` in `outro-plinths.ts`; `DarkStudio.create` rows/cols/pitch in `outro.ts`; keep x ≥ 10.9 and z ≤ −2.8, per `DARK_AT`'s comment).
   - **outro D1 (podium):** dark. A visible spot pool on the podium would help: the follow radius, or a `special` spot on the podium during D.
   - **outro E (back of house):** big audience-head silhouettes bottom right. Fine, but could lift `CAM.e` y by 0.3.
   - **final E (the climb, 160–162.6):** check a 12 fps strip of the hand-off from the board to the climb. `E_CLIMB` holds the end position.
3. **CRT strength report to the director.** As rendered, grade.crt and grade.scanlines read well: tube curvature, scanlines, and the squeeze to a line, then a dot. No change requested yet. Confirm on a 24 fps strip, 188.7–189.4 (`CRT` timings are in `outro-tv.ts`).
4. **Motion strips (12 fps):** ch2 C (the crane down, 77.8–79.8), final A (the lift-off jolt at 152.05), outro B (the track, 173–176).
5. If B's puppets change again, re-check ch2 F and G2, outro A and B, and final G.

## Files and constants
- **Sections:** `src/cinema/songs/quiz/sections/{ch2,final,outro}.ts` (constants at the top: `LEAD`, `CAM`, `BOARD_CAM`, `RISE`, `E_CLIMB`, `G_END`, `TV_CAM2`, `MARK`, `PLAQUE_WORDS`, `C_PAN`, `C_PUSH`, `DARK_AT`, `WORK_LIGHT`, `AUDIENCE_SPOT`, `E1_LEN`, `APPLAUSE_HZ`, `OFF_LAG`).
- **Helpers:** `ch2-stage.ts`, `ch2-time.ts`, `final-time.ts` (`TRY_GAP`, `WHY_GAP`), `final-lift.ts` (`RAMS`, `STAGES`), `outro-time.ts` (`BUZZER`, `LAUGH`), `outro-plinths.ts` (`DRAPES`, `CLOTH`, `TAG`, the lamp), `outro-tv.ts` (`CRT`).
- **Hero:** `src/cinema/heroes/qz-plaques.ts` (`PLAQUE`, `ROW`, `DROP`, `PLAQUE_CUES`). Its API is in the file header and the EDIT.md E block.
- **Words:** copy.ts `OUTRO` (E block). Everything else comes from SHARED or A's words.

## Review commands
```bash
npx tsx render/frames.ts --video quiz-3d --at 75.4,77.4,78.3,80.0,81.2,82.3,83.6,84.3,85.2,152.3,154.3,155.4,157.0,158.4,159.5,161.5,163.5,164.2,165.0,166.5,168.8,170.2,171.4,173.5,175.0,177.0,178.0,179.5,181.5,183.6,185.5,188.0,189.5,190.5 --out /tmp/qz-e/r --sheet
```
Run the same command with `--w 1080 --h 1920 --out /tmp/qz-e/p`, then:
```bash
npx tsx render/qa-fit.ts --video quiz-3d --from 74.5 --to 86
```
```bash
npx tsx render/qa-fit.ts --video quiz-3d --from 151.5 --to 191.6
```
Run both qa-fit commands again with `--w 1080 --h 1920`. In zsh, pass these flags literally; an unquoted `$var` holding them won't word-split. If qa-fit dies at `openRenderPage`, retry it: another builder's work-in-progress was mid-reload.

## Known issues and notes
- The first frame of each section takes 2–5 s (shader compile). The steady state is 0.2–0.45 s per frame.
- The final starts at the bar line 151.0, a hard cut from D's br2 tower crane to E's low frontal view of the plaque floor. The jolt and rise start on "Could" (152.05).
- A's house walls are at x = ±11.5 (from z −2 forward), and the set's back wall spans x < 10.5 at z −6.65. Anything off stage must stay outside both.

## Round 3–4 (after the limit reset)
- **3fbbf68** · outro C: the whip swings out in front of the podium on a short shutter with 16 samples (no stepped ghosts); the storeroom moves upstage beyond A's house wall (`DARK_AT` (11.5, −1, −4.6)) and is seen from above, rows on rows under the bulb, the line set high.
- **e3e25f5** · ch2 C: the crane starts tilted down, so the logo sits above the read-along; in 9:16 the words stay low until the crane lands.
- **60bbbf9** · ch2 A: a wider pit lens (42°) keeps plaque 1 whole; 14 samples for the rack's bokeh.
- **de38642, 0f0260d** · final: 12 samples on E and G; a harder lurch on "Could" (`RISE.jolt` 0.11, power 1.35).
- **f8fd805** · EDIT.md updated.
- Motion strips checked:
  - ch2 crane (77.7–79.6)
  - final lift-off (152.0–152.6)
  - held-try climb (159.9–162.4)
  - outro track (173–176)
  - outro whip (176.7–177.6)
  - CRT switch-off (188.7–189.4)
- qa-fit passes in both aspects. Round-4 frames: `scratchpad/qz-e/r4l` and `r4p`.
- CRT strengths need no change: the tube curvature, scanlines, squeeze to a line, dot and afterglow all read.

## Director round 2 (done)
- **691ee86** · the final shows the rise in every shot:
  - `final-shaft.ts`: chasing marquee bulbs on the fly tower's side walls, fixed to the tower; riding shots open the shutter, `RIDE_SHUTTER`
  - the scrim from below against the streaking shaft
  - the conditions with the shaft behind the board
  - YES from below as the apron and the skeptic rise past the lens (`F1_HANG`)
  - the WOULD IT? flip in a wide of the whole set in the shaft (`F2_WIDE`)
  - the crane back to the set at about half the frame in the blazing shaft, the ceiling sign at the top (`G_END`)
  - `RISE.max` 52 (the set's top stays under the sign)
- **8af30e3** · outro:
  - the storeroom push ends close on the first row's readable `?` tags (`DARK_AT` z −6, bulb in front, bigger tags, focus on the tags)
  - the podium in a hard spot with a visible haze cone (`PODIUM_SPOT`, `PODIUM_BEAM_DENS`)
- **8307a1f** · ch2:
  - the scrim on a long lens past plaque 2
  - the skeptic from low under YES
  - the WOULD IT? flip from the audience past the TV camera (`G1_AIM`)
- **24ea6c9** · EDIT.md.
- qa-fit passes in both aspects. Round-5 frames: `scratchpad/qz-e/r5l` and `r5p`.
