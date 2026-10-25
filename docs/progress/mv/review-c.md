# Fresh-eyes review C (review-c2, review-c3): Nos. 11, 19, 06, 04, 08, 05, 01, 02, 03

Round 3 of the music-video polish pass ([brief.md](brief.md), [README.md](README.md)). Each film is watched as a first-time viewer would, from the round-2 renders `out/review/mv/current/NN-<id>-{720p,720x1280}.mp4`, and calibrated against Nos. 01–03 and `docs/img/bar/`.

**How:** 1 fps contact sheets of both aspects; 15–30 fps strips and full-size frames around cuts, fast moves, lyric hand-offs and every spot the per-frame motion pass (review-c's `m-l.txt` / `m-p.txt`: pops, one-frame blends, luma flicker) flagged.

Times are in seconds. L = 16:9, P = 9:16.

**Status (review-c3, 2026-10-26):** No. 11 done (below). Next in order: 19, 06, 04, 08, 05, 01, 02, 03; each section is pushed as soon as it is written.

---

## No. 11 "Sable-Mini" (renders in `current/` from 2026-10-24; review-c2 began it, review-c3 finished it)

**Verdict:** close to Nos. 01–03, just under them. The cameras are calm, the phone reads as a real object, and the medium switches (route map, thermal label, stained glass, tractor-feed end card) are witty. What a first-time viewer would catch is a handful of glitches: the frame-rate flicker on "Barely", the orb's snap shrink (twice), lyric lines that cross-dissolve on top of each other, a smeared status bar through the orb (twice) and a flickering LED.

### Defects (worst first)
1. **"Barely" looks like a render glitch (165.4–166.0, L and P).**
   - In the JOBS close-up, the Night nurse slot flips between FILLED / "0 open" and Apply / "1 open" every 2 frames. In 9:16 it flips at 165.63, 165.70, 165.77, 165.83, 165.90, 165.97 and 166.03.
   - 16:9: the "Barely" lyric sits on the Bus driver row, touching the FILLED · ANDROID chip.
   - 16:9: the caption box ("A YEAR ON, FACTORIES TURN OUT ANDROIDS…") covers the "Jobs near you" header, which the frame top also cuts off.
   - 9:16: the same caption is a strip of ~6 px mono at the frame top that can't be read. 513ad92a (the bridge's captions drawn bigger in 9:16) may already fix this.
   - **Fix:**
     - If the flicker is the "barely" joke, make it one slow, readable flip: FILLED, then open for ~0.5 s, then FILLED again.
     - Set "Barely" on clear black.
     - Keep the caption clear of the header.
2. **The orb's shrink into the phone is a snap, both times (51.75–52.1 and 111.30–111.57, L and P).**
   - In ch2 (`Lshrink2`), the orb goes from filling the frame to a quarter of its width in 5 frames.
   - The motion pass flags blends through both shrinks.
   - **Fix:** start the shrink earlier and spread it over ≥0.6 s, peaking under ~5 %/frame (`SHRINK_*` in `ch1-hook.ts` and its ch2 twin).
3. **Lyric lines pre-roll and cross-dissolve on top of each other.**
   - 62.0–62.63 L: "EVERYBODY KNOWS THAT AIS ARE JUST TOOLS" fades in as a dark, motion-blurred smear beneath "just a tool", then jumps to the top left after the cut.
   - 177.47–177.53 P: "I'M JUST A TOOL" and "EVERYBODY KNOWS…" overlap in the same spot for 3 frames, both blurred.
   - **Fix:** the old line goes before the new one comes in (or a quick wipe), and the new line appears only in the shot where it's sung.
4. **A smeared status bar sweeps through the orb (59.97–60.07 L, 119.40–119.60 L).**
   - A stretched, doubled "2:14 AM … LTE" strip crosses the orb's middle.
   - At 119.7–119.9 the read-along "I'M JUST A TOOL" is pale grey on the pale orb, low contrast.
   - **Fix:** hide the phone's status bar while the camera is inside the orb, and give the in-orb lyric a dark backing or a darker ink.
5. **The LED flickers at the start of the rack pull (25.63–25.90, L and P).**
   - The blue LED's bokeh disc changes size from frame to frame.
   - Mean luma swings ±11 levels a frame in 16:9 and ±15 in 9:16.
   - **Fix:** keep the LED steady through the pull, with defocus that doesn't step.
6. **9:16: the chorus line touches the top edge (63.0–64.6 P, 122.0–123.5 P).** "EVERYBODY KNOWS…" is ~20 px from the frame top, inside the 64 px margin. **Fix:** lower that shot's 9:16 lyric spot.
7. **The banknote cut-in is an unreadable flash (93.9–94.8 L).** It's a 0.9 s full-frame cut to bright cream microprint in a dark film, and a layperson can't tell what it is. **Fix:** hold it ≥1.5 s with one readable phrase, or drop it.
8. **A one-frame blank screen on the cut to ROUTES (21.20 L).** The phone screen is black on the cut frame, then the UI draws in. **Fix:** draw the screen's first state on the cut frame.
9. **Minor:**
   - **v2 hand-offs** show two whole stanzas in grey for ~0.15 s (85.0, 96.4, 104.5 L).
   - **Small payoff lines:** the outro's "I'm sorry." / "You have cancer." are plain ~22 px lines (191.6–194.5 L).
   - **"IN YOUR POCKET"** hangs ~4 frames over the city after the 169.13 cut.
   - **9:16 deck:** at 47.6–48.6 P the message deck streams off the left edge.
   - **Lock screen (184.20–184.27 P):** the incoming Sable-mini notification is drawn over the "2:14" clock digits for 2 frames as the stack slides.
   - **End card (205–211):** its last two lines ("continued in No. 12…", "IF ANYONE BUILDS IT…") are faint grey on pale green, ~10 px at 720p.

### Clean
- No interpenetration seen. The thumb taps on arcs (196.0–196.4).
- **Cuts:** clean at 1.87/1.90, 51.15, 85.27, 96.63, 109.97 and 112.40 P (to the pocket, lyric held).
- **Motion that only looks like a flag:**
  - The 72.3–73.3 P DRIFT "blends" are windows lighting up in a slow, even drift.
  - The 145.83 P pop is the day tabs scrolling.
  - 188.13–188.27 is the app-open dissolve (acceptable).
- The end card holds still and is legible at full size.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | phone, hand, orb, pocket, printout read as made things |
| Light & material | 4 / 4 | screen-lit hand, denim, the orb's glass, thermal paper |
| Depth & optics | 4 / 4 | the LED's stepped bokeh (25.6) is the one slip |
| Camera | 4 / 4 | calm holds and cut-ins; the two orb shrinks snap |
| Type | 4 / 3 | 9:16 bridge caption a 6 px strip (maybe fixed by 513ad92a) |
| Sync | 4 / 4 | |
| Idea | 4 / 4 | |
| Lyrics | 3 / 3 | cross-dissolving lines (62, 177), "Barely" on a chip, 9:16 top edge, low contrast in the orb |
| Clarity | 4 / 4 | the banknote flash is the one unreadable beat |
| Style | 4 / 4 | |

---
