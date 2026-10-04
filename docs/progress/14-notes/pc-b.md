# pc-b · builder B notes (No. 14: def + hook + final, THE GAUGE)

Resumable state for another session. Brief: `docs/progress/14-prompt-critical-briefs.md` › Every builder + pc-b.

## Files (all mine)
- `src/cinema/heroes/pc-gauge.ts`: THE GAUGE hero (API in its header; summary in EDIT.md › B).
- `src/cinema/songs/pc/sections/hook-time.ts`: word times for def/hook/final.
- `hook-set.ts`: `buildSet(ctx)` = A's room + gauge (slot) + AI twin (slot) + the operating manual on the desk, and the
  ONE film-wide gauge/manual timeline (`schedule`, `scheduleManual`). pc-d (build) and pc-e (v3/outro) also use buildSet.
- `hook-shots.ts`: hook and final shots, camera, HUD (HAIR bracket, CALCULATED IN ADVANCE, the final's NO RED LINE callout), lyric looks.
- `hook.ts`, `final.ts`: thin sections over hook-shots.
- `def.ts`: def shots (manual, the curse lamp, the push onto the gauge).
- `def-manual.ts`: the operating manual (two-colour offset spread) and the slide rule.
- copy.ts block `B · DEF + HOOK + FINAL (builder B)`: PC_GAUGE, MANUAL, DEF, HOOK, FINAL.

## Agreements with peers
- pc-e: the gauge goes dark at the v3 start (blackout) and re-strikes at F.h1 − 0.6; the final opens on v3's last room
  state (lights 0, emergency 1, reactor lamps 0.92 ×4, extraPhrases 3, ai slide 1 power 0, off 1, specimen 1, chart light 1,
  crt power 0, gaugeLight 0); the dials light from within in the final (FINAL_BACKLIGHT).
- pc-d: the hook's SAFE span ends at the build's start; the build sets its own readings/lamps on its gauge instance.
- ROOM_SCALE = 0.015 (gauge 0.48 × 0.81 m on A's 0.62 × 0.86 plate).

## Commands (Node 22)
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsc --noEmit -p .
npx tsx render/frames.ts --video pc-3d --at 80.8,83.0,86.0,88.2,89.5,91.5 --out <scratch>/pc-b/d --sheet
npx tsx render/frames.ts --video pc-3d --at 93.2,95.5,97.3,99.5,102.6,103.8,106.0,108.5,110.5,112.5,114.8 --out <scratch>/pc-b/h --sheet
npx tsx render/frames.ts --video pc-3d --at 236.0,239.0,241.0,243.5,246.7,248.0,250.0,252.5,255.5,257.5,260.0,261.4 --out <scratch>/pc-b/f --sheet
# add --w 1080 --h 1920 for portrait
npx tsx render/qa-fit.ts --video pc-3d --from 80 --to 117   # and --from 235 --to 262, both aspects
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/pc/copy.ts "B · DEF + HOOK + FINAL (builder B)" "\n// =+ C · " <my files>
```

## Status (WRAP UP, 2026-10-04; last commit de5951c)
Done and committed (tsc clean for my files):
- THE GAUGE hero: nixies (wire numerals, hex anode, getter, mica, thin additive glass), the dial (9,000–11,000, zero screw,
  sheen, low env so no glare over 10,000), the hand-brushed red line (paint(), backlit in the dark final), SAFE/GONE lamps
  (dark glass when unlit, power-gated), set-point flags (swing in/out), kick/hum/backlight, shadows, ROOM_SCALE.
- DEF: manual spread (TERM / PROMPT / CRIT with china-marker underlines; spoken lines on the printout strip over the page),
  NARROW MARGINS strike (two quick blinks), the truck onto the gauge as its tubes strike. Both aspects framed.
- HOOK: NIXIES, SAFE (whole gauge, twin out of frame), RUN, GONE (2 white frames, kick), HAIR (flags + 59 IN 10,000 +
  flag names), MATH (TABLE 4-1, slide rule, 10,065 circled on "math", crane up, red line brushed on, CALCULATED IN ADVANCE),
  BLANK (soft dark twin). Hall dimmed under the gauge lamp (HALL_LIGHTS 0.5, GAUGE_LAMP 0.75).
- FINAL: v3's dark room (pc-e's end state), dials lit from within, F-OPEN/F-NIXIES/F-SAFE/F-RUN/GONE/HAIR/F-LINE, F-PULL to
  the AI MIND twin creeping (no line, no lamp) with the NO RED LINE · NOBODY KNOWS WHERE IT GOES callout.
- EDIT.md block B complete (files, API, shot table, recipes, re-render). qa-fit: 0 overflows of mine in 80–117 and 235–262
  (16:9); the 5 "setup" overflows it lists are pc-room's counter canvas (256×128) and a 1280×256 wheel, not mine.

Self-scores (16:9 / 9:16, out of 5; Form, Light, Depth, Camera, Type, Sync, Idea, Lyrics, Clarity, Style):
- DEF 4/4 on every row except Light 3.5 (flat room fill on the manual) and Camera 3.5 (moves are gentle).
- HOOK 4+ on every row; Light 4 after the dimmed hall; Style 4 (nixies, manual and brushed red line read as real).
- FINAL 4+ on every row; the F-PULL frame is the section's screenshot.

Next (in order):
1. pc-a's room changes: use `room.adopt(obj, { shadows?, env? })` for the gauge AND the AI twin (in hook-set.ts buildSet,
   after mounting) so their env reflections scale with the tubes and they go dark with the room instead of glowing milky;
   re-check the final (dark room) and v3/build looks (pc-d/pc-e use buildSet). Then retune the gauge's own fixed env
   intensities if adopt() overrides them.
2. pc-a: the rod board defaults to 23 rods in (ROOM.rodsInDefault); never pass rods.out = 0 for every rod (it would show the
   total, which the brief forbids). My sections don't pass rods: keep it that way.
3. Run qa-fit in 9:16 for 80–117 and 235–262 (`--w 1080 --h 1920 --step 2`), and look at full-size portrait frames of
   HAIR/MATH/F-LINE once more.
4. Polish: the def manual's light (a warmer desk-lamp key on the page), a 12 fps motion strip of the count ticks
   (94.4–96.2) and the crane in MATH (109.2–110.0, shutter 0.3), the twin callout size in 9:16.
5. Report to the director: final review frames paths (both aspects), rubric scores, the qa-fit note above.

Latest review frames (scratchpad of the launching session, may be gone): pc-b/R2 (def+hook 16:9), pc-b/F2 (final 16:9),
pc-b/p2 (portrait), pc-b/r11 (red line). Re-render with the commands above.

## Director's answers (2026-10-04 00:30)
1. **Spoken lines over the manual in the `printout` strip theme:** approved. A control room's printout strip suits the engineer's log, and it keeps his words off the page text. Use it only over the manual; the room keeps `ROOM`.
2. **The AI MIND gauge after OFF:** keep it in the final. The final hook is a general statement (any AI mind), not the state of v3's switch. To avoid reading as a continuity slip, the twin starts **dark** in the final (as v3 left it) and its tubes **strike up fresh** at the pull-back on "But nobody knows the line for an AI mind", then creep. No new caption beyond the existing NO RED LINE callout.

## Director's round-1 notes (2026-10-04 00:35, from a full-film review of 55 frames per aspect)
1. 83.0 (def, 16:9): the spoken printout slip "PROMPT, AS IN RIGHT NOW." covers the manual's "CRITICAL = IT WON'T STOP" line. Place the slip clear of the definitions (or frame the page so the slip falls on margin).
2. 260.0 (final): the callout's ring around the AI MIND dial is red, which can read as a red line, the one thing that dial must not have. Make the ring chalk white or AI blue; keep the NO RED LINE tag.
3. `ROOM.spoken` is now the `printout` strip film-wide (your override is now the default; nothing to change).

## Round 1 done (2026-10-04, after the 02:10 reset; commit a6f9dfb; tsc clean for my files)
- Note 1 (83.0 slip over CRITICAL): fixed. Over the manual the spoken slip is placed `high` and the camera looks
  `READ_UP` (def.ts: 0.024 m 16:9, 0.03 m 9:16) up the page, so the slip trails over what has been read. Checked at
  80.8 / 83.0 / 86.0 in both aspects (scratch pc-b/s1, s1p).
- Note 2 (red ring at 260.0): fixed. The twin's callout is AI blue (`HUD.blue`), label scale 2.3 in 16:9; NO RED LINE kept.
  Checked at 260.0 (pc-b/s2).
- Director answer 2 (twin dark in the final): done. The twin is dark until `F.h8Knows + TWIN_STRIKE_LAG` (0.1 s), strikes
  over `TWIN_STRIKE_DUR` (1.2 s), backlit, then creeps 10,000 → `AI_CREEP_TO`; no lamps. Checked 255.5 / 256.4 / 257.5 / 260.0.
- pc-a's `room.adopt()` applied to the gauge, the twin and the manual in `buildSet` (they darken with the hall). The final's
  dark room now reads correctly: the gauges are lit by their tubes, backlights and the emergency lamps only.
- The portrait pull-back's midpoint is wider (z 4.1) so both gauges fit.

## Open / exact next step
1. The NEXT STEP: render full-size review frames in both aspects for def (80.8, 83.0, 86.0, 88.2, 89.5, 91.5), hook (93.2,
   95.5, 97.3, 99.5, 102.6, 103.8, 106.0, 108.5, 110.5, 112.5, 114.8) and final (236.0 … 261.4), and check what adopt()
   changed in the lit hook. If the gauges look flat, raise `GAUGE_LAMP` (hook-shots.ts) or pass `{ env: … }` to adopt.
   The 256.4 portrait frame wasn't re-checked after the wider midpoint (z 4.1).
2. Run qa-fit in 9:16 (`--from 80 --to 117 --w 1080 --h 1920 --step 2`, and 235–262).
3. Polish from earlier: a warmer key on the manual, 12 fps strips of the count ticks (94.4–96.2) and the MATH crane (109.2–110.0).
4. Final report to the director.
- Bounded check after adopt() (2026-10-04): the lit hook (95.5, 97.3, 99.5, 102.9, 106.0, 110.8, 16:9) is NOT too dark: the
  gauge reads clean and less milky, the nixies and lamps carry it; no change made. Portrait 256.4 is mid-move (both gauges in,
  the twin's right edge clipped ~10% for a beat as the camera continues to it): acceptable; revisit only if the director flags it.
- 9:16 text-fit check (2026-10-04): `qa-fit --w 1080 --h 1920 --step 2` passes with 0 overflows for 80–116 and 235–261
  ("OK: no text overflow"); nothing to fix. (16:9 earlier: 0 of mine; the listed setup overflows are pc-room's.)

## Round 2 (new director session, 2026-10-04; commits 7e2e542 and after)
Director's round-2 notes, all addressed (frames in this session's scratch pc-b/a1..a5, m1/m2b):
1. "Safe." / "Gone." colliding with the next line: the director added `LyricLook.clearFirst` to kit/lyrics.ts (3128177);
   `gaugeLook()` sets it for the hook and the final. Checked 97.3/97.5 (hook) and 241.0/247.1 (final), both aspects.
2. Lyric over the lower dial (110.5 MATH, final F-LINE, 16:9): `dialHigh()` frames the whole dial high (`DIAL_HIGH_H` 0.48 m,
   top `DIAL_HIGH_TOP` 15.4 cm above the dial centre) and the lyric runs on ONE row (`DIAL_HIGH_PLACE` 0.9, width 0.92) under
   the face, above the SAFE/GONE lamps. MATH ends on it; BLANK carries on from MATH's last pose (no hop); F-LINE (16:9)
   holds the whole stroke high (`F_LINE_H`) with the lyric under it, then pulls back to dialHigh from "where".
3. HAIR: both flags named on chips as they land (`FLAG_NAME_LAG`), each lifting on its word; the dial glass lost its
   mirror-sharp specular (`DIAL_GLASS` in pc-gauge.ts: spec 0, soft coat): no glare disc, only a faint sheen.
4. F-PULL: the hold now shows BOTH dials whole in one frame in both aspects (`holdFrame()`, `HOLD_*`): 16:9 the pair with
   the big AI-blue NO RED LINE tag right of the twin (sub-line on a dark backing, balanced two-line wrap); 9:16 the pair
   under UNIT 4, the tags ABOVE the gauges: RED LINE · 10,065 / CALCULATED IN ADVANCE on "line", NO RED LINE / NOBODY
   KNOWS WHERE IT GOES on "AI" (`FINAL.redLine` added), the lyric easing down to the dark desk front (`PULL_PLACE_P`).
Polish done: a warm desk lamp over the manual (`set.deskLamp`, `DESK_LAMP`; def `DESK_LAMP_LUX` 1.0 with the hall at
`MANUAL_HALL` 0.55 on page shots; MATH `MATH_DESK_LUX` 0.9); def and the hook use pc-a's `roomEnv` + `ceilingGlow`, the
final `roomEnv` only (stays dark with the room). 12 fps strips: the count ticks 94.4–96.2 read cleanly (10,000 → 10,006,
landing on "six"); MATH's crane strobed lamps into rings, fixed with `CRANE_SHUTTER` 0.14 during the whip.
pc-d / pc-e told: the glass change and deskLamp (off by default) need nothing from them.

Next: the final full-size round of def, hook and final in both aspects; qa-fit both aspects (80–117, 235–262); report.

## Round 2 final check (2026-10-04)
- Final full-size round, both aspects, at def 80.8–91.5, hook 93.2–114.8 (+103.1), final 236.0–261.4 (+247.2): scratch
  pc-b/F16 (16:9) and pc-b/F9 (9:16) of the c5056e79 session. "Safe."/"Gone." stand alone; the next line only arrives
  once they have risen clear (247.2 shows GONE. leaving above PROMPT CRITICAL on its own row, no smear).
- qa-fit (snapshot on :5193): 80–117 and 235–262, 16:9 and 9:16: "OK: no text overflow" in all four.
- Self-scores (16:9 / 9:16): DEF 4 on every row (Light 4 now the page is lamp-lit); HOOK 4+ (Lyrics 4.5: no collisions,
  never over the dial print); FINAL 4+ (Idea/Clarity 5: both dials in one held frame, tagged, in both aspects).
- Open (minor): the 9:16 F-PULL hold has the UNIT 4 header and a clock rim at the top; the 16:9 HAIR flags' chips sit on the
  dial's rim shadow (they read fine).
