# Fresh-eyes review C (review-c2, review-c3): Nos. 11, 19, 06, 04, 08, 05, 01, 02, 03

Round 3 of the music-video polish pass ([brief.md](brief.md), [README.md](README.md)). Each film is watched as a first-time viewer would, from the round-2 renders `out/review/mv/current/NN-<id>-{720p,720x1280}.mp4`, and calibrated against Nos. 01–03 and `docs/img/bar/`.

**How:** 1 fps contact sheets of both aspects; 15–30 fps strips and full-size frames around cuts, fast moves, lyric hand-offs and every spot the per-frame motion pass (review-c's `m-l.txt` / `m-p.txt`: pops, one-frame blends, luma flicker) flagged.

Times are in seconds. L = 16:9, P = 9:16.

**Status (review-c3, 2026-10-26):** Nos. 11, 19 and 06 done (below). Next in order: 04, 08, 05, 01, 02, 03 (1 fps sheets and motion passes for 04 are in review-c3's scratch, `rc3/04`); each section is pushed as soon as it is written.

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

## No. 19 "Where There's Life" (renders in `current/` from 2026-10-24)

**Verdict:** at Nos. 01–03's level in look and wit. A real embroidery hangs in a real gallery; history is stitched, unpicked and re-stitched; the museum placards explain each panel in plain words (legible at full size in both aspects). The cameras are calm almost everywhere. What a first-time viewer would catch: one strobing beat, two 9:16 placard jumps, a tiny final payoff on phones, and a few macros that don't read.

### Defects (worst first)
1. **"Fade away, forgotten" strobes (227.8–229.3, L and P).**
   - The sampler flips between full colour and sun-bleached every 1–2 frames for 1.5 s, while "FADE AWAY · FORGOTTEN" and the family stitch in (strip `19/Lsun`).
   - In 16:9 it's dark at 227.8, faded at 227.9, dark at 228.0, faded at 228.1–228.2, dark at 228.3…
   - The motion pass shows luma jumping 10–18 levels a frame in both aspects.
   - **Fix:** one smooth, monotone fade (the sun bleaching it over ~1.5 s), with no per-frame toggle. Most likely the sun band or the fade is keyed to something that alternates.
2. **9:16: the placards jump in one frame, mid-shot (216.73→216.80 and 234.73→234.80 P).**
   - The placard (Panel 7, then the Sampler) leaps ~400 px up in a single frame.
   - Its text is sliced off by the frame top, leaving its last three lines over empty wall (strip `19/Pall`, rows 3–4).
   - **Fix:** hold the whole placard (it fits, as at 216.6), or one slow, eased scroll that keeps the text inside the frame.
3. **9:16: the final payoff "THE REST IS NOT STITCHED YET" is ~10 px tall (272–277 P).** The loom is framed wide, and the film's last idea can't be read on a phone. **Fix:** a 9:16 framing close on the line, as in 16:9.
4. **The pull back from the stitched line stutters (277.87–278.00 L).**
   - The frame jumps to a near-identical, slightly wider framing in one frame, then tilts fast for 3 frames before the slow rise.
   - Round 3's `RISE_OFF` retime may already fix this: check 277.8 on main.
   - **Fix:** one continuous eased move, or a clean cut to a clearly different framing.
5. **The final chorus opens on the empty hall for 4.5 s (240.1–244.6, L and P).** This is the builder's L5, still in this render. After the key change nothing happens on screen. **Fix:** start on the IF (245) or a slow move toward the tapestry.
6. **The long-table macro doesn't read (252.2–254.9 L).** A yellow scalloped cloth and blue legs are cut by the frame top above the outlines of the dead (the builder's L7). 9:16 reads better: a figure at a desk. **Fix:** frame the table whole, or drop to the outlines alone.
7. **The hall shots are blown out (132.2–135.1 and 278–283, L and P).** The window glare washes the frame to haze and the tapestry is a sliver (K1, K2). **Fix:** less window bloom or exposure in those shots.
8. **Clarity (minor, each brief):**
   - **65–71 L:** the push into "…NUCLEAR WAR / AS ANYONE COULD SEE" crops it to "AR·WAR / SEE", so the line being unpicked doesn't read.
   - **84–86 L:** a macro of huge stitched letters ("IT E…") with needles, under "But nobody's built it yet". A layperson can't tell what is being stitched or unpicked.
   - **62–64 L:** "right about the dead": the dead are tiny grey lozenges along the hem in a wide shot.
   - **143–147, L and P:** the back of the tapestry, with mirrored "THEY ARE THE ONLY ONE". Nothing says we're behind it, so the mirrored text can read as a glitch. A caption or a visible turn round would help.
   - **212–213:** "Let what comes find us doing human things". Nothing in the vignette is the thing that comes (the bomb in Lewis's line), and the shelf of balls over the couple is ambiguous.
   - **7.2–8.0 L:** the placard comes in on the cut with its title touching the top, then eases down.
   - **161–162 L:** THEY WERE NOT ALONE is a thin gold strip across the far wall in the wide (the builder's L3; a landed fix may change it).
   - **9:16:** the long stitched captions are cut by both edges (24–29 P, "…GHT ATTENDA…"). The lyric label carries the meaning, so this is acceptable.

### Clean
- **Cameras:** no whips or pops in the 16:9 motion pass apart from 277.9. In 9:16 the only pops are the two placard jumps.
- **The walk (35–37)** is a still frame with figures stitched one after another.
- **The bridge vignettes (191–209)** are one calm glide with cuts.
- **Flagged blends that are fine:**
  - 147.87 is a lyric label's fade.
  - 163.9 and 165.4 P are figures stepping out during a slow pan.
  - 132.2 is the cut to the hall.
- **Lyrics:** the lyric labels are readable at full size with a clear read-along. The key change's plain strip (236–239) is a deliberate switch.
- **End card (286–291):** legible in both aspects.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | stitched figures, appliqué gold, the loom, the gallery |
| Light & material | 4 / 4 | wool, linen, gilt read as real; the hall's window glare blows out (132, 278) |
| Depth & optics | 4 / 4 | |
| Camera | 4 / 3 | calm; 277.9 stutter; 9:16 placard jumps (216.8, 234.8) |
| Type | 4 / 4 | placards legible at full size both aspects |
| Sync | 4 / 4 | |
| Idea | 5 / 5 | history stitched, unpicked and left unfinished: the film's argument in one object |
| Lyrics | 4 / 4 | |
| Clarity | 4 / 3 | a few macros don't read; 9:16 final payoff tiny |
| Style | 5 / 5 | reads as a real embroidery in a real gallery |
| Crispness | 3 / 3 | the 228 strobe |

---

## No. 06 "Correct Nest" (renders in `current/` from 2026-10-24)

**Verdict:** at Nos. 01–03's level in idea and clarity. The prime-nest parable is set up inside the song with ticks and crosses; the 91 stones joke pays off (13 in a row, 91 = 7 × 13 ✗); KNOWS ✓ / CARES ✗ says the thesis in two chips; the outro of two birds under the Milky Way is lovely. Below them on craft: four one-frame dissolves at cuts, a chorus read-along that vanishes on bright and blue backgrounds, a fast title truck and a stiff second bird.

### Defects (worst first)
1. **One-frame dissolves at cuts (both aspects).** The cut frame shows both shots at once:
   - **175.43:** the datacentre corridor → the ribbons close-up.
   - **193.27:** the heart and compass → the starfield. At 193.23 the next line is already a ghost over the compass.
   - **198.20:** the house constellation → the birds (strip `06/A3`).
   - **199.98:** the birds → the Earth.
   - **Fix:** pick shots on `sub.frameT` (No. 02 r2's lesson), so every cut frame is one shot.
2. **The chorus read-along vanishes on bright and blue backgrounds (both aspects).**
   - The unsung words are dim navy caps, nearly invisible on the white compass face and the blue hologram: 82–84, 147–149, 205–210. It's worst in 9:16 at 208–209.
   - The hand-offs around 81, 84, 147 and 205 show two lines ghosted over each other for a few frames. In 9:16 at 84 three lines jumble at the bottom.
   - The dim upcoming line shows as an empty dark box at 226.8–227.5.
   - (84.0 itself is clean at full size: "IT'S NOT WHERE YOU STEER TO" reads well.)
   - **Fix:** unsung words in a lighter grey with the same dark outline as the sung ones, and the old line cleared before the new one comes in.
3. **The title reveal is a fast truck (28.5–29.1 L).** "CORRECT NEST" rises from the grass while the frame slides ~50 px a frame at 720p, and the motion pass sees a cut-like change on every frame (strip `06/A1`). **Fix:** hold the frame and let the letters rise, or ease the truck over ≥1.5 s.
4. **The grey (female) bird looks stiff and unfinished (23–28, L and P; `l-25.5`).**
   - Flat, faceted, paper-plate wings with a tan stripe.
   - Her head is turned away.
   - She lands in a motion-blurred blur at 23, then sits without moving, next to the orange bird's soft, round form.
   - **Fix:** the orange bird's treatment (round body and wing), and a small head turn or breath while she sits.
5. **HUD type is too small and too close to the edge (both aspects).**
   - **The top-left slate** ("No. 06 × CORRECT NEST / CHORUS · …") is ~7 px tall and ~40 px from the corner, inside the 64 px margin, in every chorus shot.
   - **Lines that carry the argument are ~8 px mono,** unreadable on a phone:
     - "too far for any message from Earth to reach" (7–8)
     - "every star: a world, a mind / all heading for our nest?" (41–42)
     - "stones counted: 0 · built instead: rings · spirals · lattices" (62–66)
     - RIGHT's footnotes (TRUE 2+2=4, GOOD) (47–49)
   - **Fix:** drop the slate or move it in, and set the argument's HUD lines at ≥14 px (720p).

### Clean
- **Cameras are calm.** The 16:9 motion pass has no whips. The small pops at 43.8, 44.6 and 50.8–51.0 are a smooth dolly. In 9:16 the only pops are cuts (8.8, 169.77).
- **The Earth zoom to the datacentre (173.4–174.3)** is one motivated move into a 2-frame dissolve.
- **Light, not glitches:** the ring nests drawing on (84.8, 150.5 P) and the comet streaks (88.6, 154.3 P).
- **Cuts:** 8.8 (to the moon) and 10.3 (to the grass) are clean.
- **The birds** sit in the grass with no interpenetration seen. The nests, stones and 91 grid read crisply.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | the grey bird is the weak model |
| Light & material | 4 / 4 | brass compass, glowing nests, night grass |
| Depth & optics | 4 / 4 | |
| Camera | 4 / 4 | calm; the title truck (28.5) is the one fast move |
| Type | 4 / 3 | HUD lines and slate too small for phones |
| Sync | 4 / 4 | |
| Idea | 5 / 5 | nests as values: knowing isn't caring |
| Lyrics | 3 / 3 | unsung words vanish on bright or blue backgrounds; ghosted hand-offs |
| Clarity | 4 / 4 | |
| Style | 4 / 4 | |
| Crispness | 3 / 3 | four one-frame dissolves at cuts |

---

