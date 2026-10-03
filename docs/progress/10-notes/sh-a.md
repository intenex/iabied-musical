# sh-a (builder A) · No. 10 intro + outro, the hall, the trails

Status after the short resume stint (2026-10-03). Everything below is committed and pushed (last: 2845cb3 + this note).

## Done
- **Shared heroes, API published and refined behind it:**
  - `heroes/sh-hall.ts` (hall, LED field, haze volumes, streams, star clock, control room, darkroom door, slots/cams, grades)
  - `heroes/sh-hall-tripod.ts` (field camera, leaf shutter, ground glass, timer with `limit` + `hand`)
  - `heroes/sh-trails.ts` (Trails, lightWrite/STROKE_FONT, raymarched Ghost: continuous per-pixel smear; fixes B's "sausages")
- **Intro, first full pass** (`sections/intro.ts`, `intro-time.ts`, `intro-exterior.ts`, `intro-plate.ts`): 13 shots on word times; B's ShLog at the slots; captions in sh-caption.
- **Outro, first pass** (`sections/outro.ts`, `outro-sheet.ts`): 12 shots incl. E's Darkroom payoff and the end card. Smoke-tested only (renders without errors); NOT yet reviewed at full size.
- copy.ts block A (`INTRO`, `OUTRO`), EDIT.md block A (heroes API, shot table, recipes).

## Resume stint (2026-10-03) done
- sh-c's ask: hall rail/aisle streams now wrap inside their own block and fade at the ends (76fa264), no bars across cross aisles.
- Intro fixes (2845cb3): leaf shutter blades now visible (in front of the housing cap) and swing open about their pivots on 'Begin.'; soft flash sprite; lens framed frontally; banner framed at the print line (block letters legible, could be closer still); plate closer, lamp dimmer (legible gold line and zeros); timer moved up the leg; rising streams gentler.
- FIXED (second stint): the I7 ghost hand. Cause: the arm stopped short of the dial (shoulder too far and too high) and from the close-up the hand landed outside the frame. Now the ghost stands within reach on the close-up's frame-right side (`GHOST_FROM_DIAL`), fainter (`GHOST_OPACITY` 0.3) so the dial reads through it; Ghost box margin 0.32 → 0.22 m. Frame: scratchpad sh-a/g6 (20.9 s). Next polish: the ghost body still fills frame right; a slightly tighter framing or a lower shoulder (crouch) would show more hand and less torso.

## Resume 3 (after the 03:20 reset)
- Outro round 1 (landscape) + all four director notes: end card holds 268.1 → end; O2 engineers as translucent ghosts on long-exposure walk streaks; O8 exterior fixed (the ground shader worked in world coordinates while the set sits at z = 3000: bay lines, lamp pools and shadows had never shown; now first light, sun glow, long analytic shadows, sky inside the far plane); O9 rebuilt (office window, defocused tower, laptop flipping to UPGRADED, paper calendar with curl and shadow); O1/O4b/O5 reframed; hall dawn subtler (tops lit more than fronts, thinner haze/shafts).
- Intro: hall reveal cranes lower over darker vented rack tops; banner/framing shots exposed for the paper; fewer arcs.
- Portrait pass on key frames of both sections; O9 and O4 portrait framings fixed.
- qa-fit: intro and outro pass in both aspects (2c14f9c).

- Then (same session): O2 engineers as smears (never still, 2.2 s smear, fainter, walk streaks only while walking); intro I2 split (medium shot of the printer, then the banner close-up); I5 panel framing (portrait) and the read-along on the wall (landscape); 'Begin.' blades cover when closed and tuck under the rim when open; the blue wave runs at 22 m/s with a flaring front (hall wave.glow). Word-end re-alignment (7be62ec) checked: my t1-keyed hits move by ≤ 0.01 s.

## r1 freeze (2026-10-03)
- Last before the freeze: O8 at first light (three-quarter view, sunrise behind, sign readable, the engineers' cars, blinds, perimeter lamp posts off at dawn, asphalt cracks/patches/puddle glints; 92f0813); rack row-end side panels detailed.
- Tried and reverted (r2): O2 camera down the main aisle from inside the room. From the left, the engineers' walk streaks cross the lens; from the right, the dark rack ends dominate. The committed O2 (from the room's right, ghosts at the printer) stays for r1.

## r2 list (in order)
1. O2 (director note 1): the hall behind the printer still reads grey and flat. Ideas: lower the room light during O2 so the hall through the glass carries; frame so the main aisle (LED rails, tripod) sits behind the printer, with the walk streak path kept off the lens (move exitPath's return route, or shorten WALK_GAIN near the camera).
2. Intro ~9.5 s (director note 2): I3 repeats I1's wide framing. Make I3 a new angle (top-down on the paper feeding, or a raking macro of the head), never the 1.5 framing.
3. I10: dim the overhead banks a touch at "Begin." so the blue wave carries (banks is per section; v1 starts at 1, so ease back up by 45.8 or coordinate with sh-b).
4. I7b skylight shot; O9 slightly soft; a second full portrait sweep.

## Rubric state (honest, landscape; portrait not yet reviewed)
- Intro: I6 reveal / I10 trails ≈ 3 (racks too plain at mid distance, lit hall flat); I8 plate ≈ 3 (lamp was blown out, fixed but unreviewed); I4 exterior ≈ 2–3 (reframed, unreviewed); I1–I3 printer shots ≈ 3 (paper exposure lowered, unreviewed); I7 timer ≈ 3+ (the ghost hand still not visible in frame: check reach target / camera); I9 lens ≈ 2–3 (new tripod model, unreviewed).
- Outro: unreviewed (expect 2–3 everywhere).
- Style: the medium reads (trails, halation, ghosts), but needs more detail and wit per shot.

## Next, in order
1. (Done in resume 3: outro round 1, portrait pass, qa-fit.) Next: outro round 2 (O2 figures still a little mannequin-like; O8 more facade/ground detail; O9 slightly soft), intro round 3 (I2 opening on blank paper; I5 panel tiles crowd the lyric in portrait). Then: I4 exterior (halation flare on the right is large; sign small), I2 banner closer, I9 check the open iris clears fully (blade swing 1.9 rad).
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
