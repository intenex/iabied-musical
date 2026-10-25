# Fresh-eyes review C (review-c2): Nos. 11, 19, 06, 04, 08, 05, 01, 02, 03

Round 3 of the music-video polish pass ([brief.md](brief.md), [README.md](README.md)). Each film is watched as a first-time viewer would, from the round-2 renders `out/review/mv/current/NN-<id>-{720p,720x1280}.mp4`, and calibrated against Nos. 01–03 and `docs/img/bar/`.

**How:** 1 fps contact sheets of both aspects; 15–30 fps strips and full-size frames around cuts, fast moves, lyric hand-offs and every spot the per-frame motion pass (review-c's `m-l.txt` / `m-p.txt`: pops, one-frame blends, luma flicker) flagged.

Times are in seconds. L = 16:9, P = 9:16.

**Status (2026-10-26, wrapped for the 5-hour window):** No. 11 is PARTIAL (below, with what's left to check). Nos. 19, 06, 04, 08, 05, 01, 02, 03 are not started.

---

## No. 11 "Sable-Mini" (PARTIAL; renders in `current/` from 2026-10-24)

**Verdict:** close to Nos. 01–03. The cameras are calm, the phone reads as a real object, and the medium switches (route map, thermal label, stained glass) are witty. A handful of glitches would catch a first-time viewer's eye: the frame-rate flicker on "Barely", a smeared lyric ghost before a cut, the orb's snap shrink and a flickering LED.

### Defects (worst first)
1. **"Barely" looks like a render glitch (165.4–166.0 L; also in P).**
   - In the JOBS close-up, the Night nurse slot flips between FILLED / "0 open" and Apply / "1 open" every 2–3 frames (165.65, 165.72, 165.75, 165.85, 165.88, 165.98).
   - The "Barely" lyric sits on the Bus driver row, touching the FILLED · ANDROID chip.
   - The caption box ("A YEAR ON, FACTORIES TURN OUT ANDROIDS…") covers the "Jobs near you" header, which is also cut off by the frame top.
   - **Fix:**
     - If the flicker is the "barely" joke, make it one slow, readable flip: FILLED, then open for ~0.5 s, then FILLED again. Or leave one slot visibly open.
     - Set "Barely" on clear black beside or below the phone.
     - Keep the caption clear of the header.
2. **The next line pre-rolls as a smeared ghost, then jumps (62.0–62.63 L; the same pattern at 177 L/P).**
   - "EVERYBODY KNOWS THAT AIS ARE JUST TOOLS" fades in under the orb as a dark, motion-blurred purple smear beneath "just a tool", from 62.0 (full size: `l-62.5.png`).
   - After the cut at ~62.63 it reappears at top left.
   - **Fix:** show the line only in the shot where it's sung (from the cut), in its own place. No pre-roll across a cut to a different position.
3. **The orb's shrink into the phone is still a snap (51.75–52.1, L and P).**
   - The frame-filling orb halves in size in about 5 frames (51.83 → 52.00, ~13 %/frame).
   - The motion pass flags blends through the shrink in both aspects (51.70–51.90).
   - ch2 shows the same blends at 111.23–111.47 (not yet checked frame by frame).
   - **Fix:** start the shrink earlier and spread it over ≥0.6 s, peaking under ~5 %/frame (`SHRINK_*` in `ch1-hook.ts`).
4. **The LED flickers at the start of the rack pull (25.63–25.90, L and P).**
   - The blue LED's bokeh disc changes size frame to frame (big, small, small, big, big…).
   - Mean luma swings ±11 levels per frame in 16:9 and ±15 in 9:16 (`l-25.633.png` vs `l-25.667.png`).
   - **Fix:** a steady LED through the pull (or a blink on the beat), with defocus that doesn't step.
5. **9:16: the chorus line touches the top edge (63.0–64.6 P and 122.0–123.5 P).** The first row of "EVERYBODY KNOWS THAT AIS ARE JUST TOOLS" is ~20 px from the frame top, inside the 64 px safe margin (`p-63.5.png`). **Fix:** lower that shot's 9:16 lyric spot.
6. **The banknote cut-in is an unreadable flash (93.9–94.8 L).**
   - It's a 0.9 s full-frame cut to bright cream microprint ("…ALL FAVOURS", "CALENDAR") in a dark film.
   - It's too short and too cropped for a layperson to tell what it is (a lobbyist's calendar paid in favours).
   - **Fix:** hold it ≥1.5 s with one readable phrase that says what it is, or drop the cut-in and stay on the three notes.
7. **A one-frame blank screen on the cut to ROUTES (21.20 L).** The phone screen is black on the cut frame, then the UI draws in (luma −13 → +13). **Fix:** draw the screen's first state on the cut frame.
8. **Minor:**
   - **v2 hand-offs** show two whole stanzas in grey at once for ~0.15 s, a jumble beside the phone (85.0–85.1, 96.4–96.5, 104.5 L).
   - **The payoff lines are small:** the outro's "I'm sorry." / "You have cancer." are plain ~22 px lines in the dark void (191.6–194.5 L, full size `C.jpg`). The film's payoff deserves a bigger, warmer read-along.
   - **"IN YOUR POCKET" carries across a cut:** it hangs ~4 frames over the city after the 169.13 cut.
   - **A smeared status bar:** at 59.97–60.07 L, a stretched, doubled "2:14 AM … LTE" status bar smears across the orb.
   - **9:16 deck shot:** at 47.6–48.6 P the message deck streams off the left edge (the builder's Left #3).

### Clean
- No interpenetration seen. The thumb taps on arcs and clears "No suggestions" (196.0–196.4).
- Cuts are clean: 1.87/1.90, 51.15, 85.27, 96.63, 109.97.
- The 145.83 P "pop" is the scan report's day tabs scrolling, not the camera. The 188.17–188.30 blend is the screen's own app-open dissolve (5 frames, acceptable).

### Left to check (not done)
- 15 fps strips already made but not read: 72.3–73.3 P (DRIFT blends), 183.6–184.4 P, 188.0–188.5 P, 112.2–112.5 P.
- Frame by frame: ch2's orb shrink (111.2–111.5) and the 119.3–119.8 blends.
- Full size: the pocket (53.5 L, frame grabbed), the end card's small lines (205–212), 9:16 at 165–166 and 177.
- Rubric scores.
