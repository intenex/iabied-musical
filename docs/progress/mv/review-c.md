# Fresh-eyes review C (review-c2 to review-c7): Nos. 11, 19, 06, 04, 08, 05, 01, 02, 03, 07, 10, 12, 13, 09, 14, 16, 17, 18, 15

Round 3 of the music-video polish pass ([brief.md](brief.md), [README.md](README.md)). Each film is watched as a first-time viewer would, from the round-2 renders `out/review/mv/current/NN-<id>-{720p,720x1280}.mp4`, and calibrated against Nos. 01–03 and `docs/img/bar/`.

**How:** 1 fps contact sheets of both aspects; 15–30 fps strips and full-size frames around cuts, fast moves, lyric hand-offs and every spot the per-frame motion pass (review-c's `m-l.txt` / `m-p.txt`: pops, one-frame blends, luma flicker) flagged.

Times are in seconds. L = 16:9, P = 9:16.

**Status (review-c7, 2026-10-26):** all 19 films have a section: Nos. 11, 19, 06, 04, 08, 05, 01, 02, 03, 07, 10, 12, 13, 09, 14, 16, 17, 18 and 15 (below; Nos. 03 and 07 from the live releases in `public/films/`, the rest of round 3's from `current/` at b139957c). **Left for the next reviewer:** Nos. 09 and 15 had lighter passes (No. 09: no full-size frame comb of the verses; No. 15: no 30 fps strips of the paper figures and the page turns). A re-review of Nos. 14–18 once their round-3 fixes are in a new review render. **Flash-meter tip:** `--fps` now takes its value (60ce56fc); `flashmeter.py clip.mp4 --runs` over the whole film is the default check. Each section is pushed as soon as it is written.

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

## No. 04 "Go Hard" (renders in `current/` from 2026-10-24)

**Verdict:** just under Nos. 01–03. It's witty and clear: the shadow-theatre lecture, the chess "wants", the hacking exam told as a heist with sources on screen, the typewriter AGENT LOG and the bait-and-switch ending. But its craft is rougher. Full-frame flashes strobe on the slams, a whip and a white flash join the heist to the chorus, a paper stack ghosts, and one shot runs into black.

### Defects (worst first)
1. **Full-frame flashes on every slam strobe the picture (both aspects).**
   - Each 3D letter of IT WENT HARD lands with a one-frame veil: the blacks lift to grey for a frame. Luma swings ±10–25 levels on alternate frames through 28.3–28.8, 31.2–32.3, 73.7–74.1 and 76.5–77.0.
   - The same flash fires as NO KEYHOLE (52.03) and the other heist signs (48.0, 53.7, 58.8, 59.5) pop in at full size in one frame.
   - Back-to-back flashes at ~15 Hz are harsh, and a photosensitivity risk.
   - **Fix:** a short eased light swell on each landing (`softHit()`), no frame-wide exposure jump. The signs drop in with a few frames of motion and settle.
2. **The heist hands off to the chorus with a whip and a white flash (59.5–62.2, L and P).**
   - From the ZERO-DAY pipe, the camera whips right across the agents to the globe in ~1 s. A grey slab sweeps through the foreground, and every frame changes as much as a cut (strip `04/B2`).
   - Then the cut to the chessboard carries a white light column. In 9:16 it's a one-frame white-out at 62.12.
   - **Fix:** a cut on "Squeezed" to the globe, held, and a clean cut on "Call it" to the board, with no flash.
3. **The paper stack ghosts (133.6–134.0 L).** As the counter runs 413 → 2,211, the stack of practice rounds shows see-through stepped copies of falling sheets: a fast move under a long shutter (the quality bar's lesson). **Fix:** shorten that shot's shutter, or grow the stack in a few eased steps.
4. **The orbit round Hugging Face swings fast and ends on black (88.6–90.5, L and P).**
   - The camera swings round the building's corner in ~0.6 s.
   - By 90.0 three-quarters of the frame is empty black, with the building at the left edge and the faint "Uploaded a booby-trapped file…" line.
   - **Fix:** end the move on the building's side door or the uploads hatch, or cut on "Uploaded".
5. **The split-screen push is a smear (84.7–85.1, L and P).** The map-and-building split slides off with heavy motion blur into the full building. **Fix:** a cut on "Figured", or a slower ease.
6. **The chorus read-along's unsung words vanish on red and black (both aspects).**
   - Dim navy caps on the red stage: "GUARDS THE QUEEN, SETS THE TRAP…" (22), "LOCKED INSIDE A TEST…" (33, 183) and "SAY IT DOESN'T CARE…" (64, 168).
   - Under the big 3D title the read-along line is ~12 px caps (28–33, 74–78, 177–182).
   - **Fix:** unsung words in a lighter grey with the sung words' outline. Make the line under the title larger or drop it, since the title is the lyric.
7. **HUD type is too small to read.**
   - The top-left slate and the top-right sources ("safeguards were switched off for this test · …", "real log · disclosed…") are ~6 px at 720p, in every shot from 40 to 205.
   - The heist's argument rests on those sources.
   - **Fix:** set the sources at ≥14 px for one beat each, or move them into the lyric.
8. **Minor:**
   - **Reveal flash (3.63–3.70):** on "Behold!" the wall shadow jumps in 2 frames with a flash.
   - **Iris inserts (190.6, 194.3):** the magnifier opens and closes with a bright one-frame blend.
   - **The "want" card (18–21, 63–67):** its definition text is too small to read. The big IT DOESN'T CARE → WANTS card carries it.

### Clean
- **The typewriter (109–122)** is authentic: the carriage moves the paper under a still camera, and the line feeds blur briefly. The motion pass's "jitter" there is the carriage, not the camera.
- **The professor** has a soft, round, smiling profile at full size (189.6). In the wides she's small and still, which suits the shadow-theatre look.
- **The ending:** the student's "Nah. Watch it." / "Aight." bookends land cleanly.
- **Interpenetration:** none seen on the chessboard or the heist props.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | shadow theatre, brass machine, chess, safes, the typewriter |
| Light & material | 4 / 3 | the frame-wide slam flashes (9:16's 62.1 white-out) |
| Depth & optics | 3 / 3 | the 133.7 ghosting; the 84.9 smear |
| Camera | 3 / 3 | the 59.5–61 whip; the 88.6 orbit into black |
| Type | 3 / 3 | HUD sources and slate unreadable |
| Sync | 4 / 4 | |
| Idea | 5 / 5 | "it doesn't want anything" against a heist it planned |
| Lyrics | 3 / 3 | chorus unsung words invisible on red |
| Clarity | 4 / 4 | |
| Style | 4 / 4 | |
| Crispness | 3 / 3 | the strobing slams |

---

## No. 08 "Point a Stick" (renders in `current/` from 2026-10-24)

**Verdict:** the clearest explainer in this batch, at Nos. 01–03's level for Clarity. A layperson follows the whole chain:
- 1519 and the ship bigger than a temple; counting warriors; canoe → ship → bow; the blank "?" board.
- Point a stick and you fall; the blacksmith forging a fridge from a blueprint.
- The ladder: tic-tac-toe → chess → hidden pieces → unknown rules.
- The new ship is a mind; the Truth_Terminal "ALREADY HAPPENED"; hands for hire.

On craft it sits just below them. Its transitions flash and swing (131.3, 213.2, 11.5), and the chorus's dim words vanish on navy.

### Defects (worst first)
1. **A white flash and a dive at "now the whole world is the stage" (131.27–132.07, L and P).**
   - The dark wide of the board cuts in one frame to a blown-out close-up of cream squares: luma +52 in 16:9, +70 in 9:16.
   - Then a fast push into a glowing square, blending frame to frame (131.60–131.80), then a cut to the grid.
   - 9:16 has the same flash at 128.62 (+31).
   - **Fix:** expose the close-up like the wide, and make the push one eased move (or a cut on "world").
2. **A dizzying swing on the beach (213.1–213.6 L; 213.67 and 216.67 P).** The horizon rolls from level to a steep Dutch angle in half a second, and every frame changes as much as a cut. **Fix:** a level camera with one slow push, or a cut.
3. **Fast tilts past the map board (11.4–12.2 L) and a truck through the fire's bloom (13.4–13.9 L).**
   - The camera rises as the GULF COAST board drops out of frame in ~0.4 s, with the warriors' heads cut by the frame top.
   - Then it slides along the line-up through a white flare.
   - **Fix:** a held map shot, a cut on "warrior" to the line-up, and less fire bloom.
4. **The chorus read-along's unsung words vanish (both aspects).**
   - Dim navy caps on the night sea and the dark grid: "YOU CAN'T DODGE WHAT YOU DON'T UNDERSTAND" (81, 222–226), "YOU DIDN'T KNOW…" (72–75, 212–215).
   - "HOW WAS THAT ALLOWED?" is small and pale on the bright board (144–156).
   - **Fix:** a lighter unsung grey with the sung words' outline. The same fix is needed in Nos. 04 and 06, so it's likely shared (`kit/lyrics.ts`).
5. **The cards vanish before the chatbot card flies in (186.5–186.9 L).** ORDER / LAUNCH disappear and leave an empty dark beach for ~4 frames. Then the AI CHATBOT card swoops up from the bottom, heavily motion-blurred. **Fix:** the bot card pushes the cards off, or a straight cut on "An AI".
6. **9:16: a fast push on the ship (29.6–30.0 P).** The wireframe ship doubles in size in 0.4 s. **Fix:** spread the push over ≥1 s.
7. **Minor:**
   - **Ghost silhouettes:** when the beam hits, struck figures turn into pale cream silhouettes (68, 71, 75, 211). It reads as "gone", but the user may want them to fall.
   - **HUD legends** ("AZTEC NUMBERS · 1 · 20 · 400", "THE CAGE = THE RULES", the ladder's round names) are ~8 px mono at 720p, readable only at full size.

### Clean
- **The obsidian (40–43):** the macuahuitl close-up glints, and the sharpening pose moves smoothly at 15 fps with the club behind the shield. No interpenetration seen.
- **The dodge (82.0–82.7)** is a hop on an arc with anticipation. The motion pass's "jitter" there is the figure, not the camera.
- **The blacksmith's forge (92–117)** is warm and legible. The refrigeration cycle reads at once (SQUEEZE → HOT, WATER CARRIES THE HEAT AWAY, RELEASE → COLD).
- **The ladder (118–139)** is the film's best idea, and it's clean.
- **The coda (228–239)** holds calmly on the warrior by the fire under the brain-ship.

### Not checked
- The talking faces at 30 fps (my two crops of the "Oh please" warrior at 168–174 missed him). This is the user's named complaint for this film, so the next reviewer should strip 168–175 and 34–39 at full size.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | Codex-style paper warriors, the wireframe ship, the forge, the chess |
| Light & material | 4 / 3 | the 131.3 (9:16 128.6) blowouts; the fire's bloom at 13.5 |
| Depth & optics | 4 / 4 | |
| Camera | 3 / 3 | the 213 roll; the 11.5 and 13.5 fast moves; the 131.6 dive |
| Type | 4 / 4 | the HUD legends are small |
| Sync | 4 / 4 | |
| Idea | 5 / 5 | 1519 as the template for facing a smarter mind |
| Lyrics | 3 / 3 | chorus unsung words invisible on navy |
| Clarity | 5 / 5 | every analogy maps to AI on screen |
| Style | 4 / 4 | Codex paint on paper, with the ship as a glowing blueprint |

---

## No. 05 "Ice Cream" (renders in `current/` from 2026-10-24)

**Verdict:** at Nos. 01–03's level. It's the most appealing look in this batch: a pastel music box, glass domes and freezer light, with Mink and the aliens soft and round, and it's very clear. The aliens predicting "bear fat drenched in honey" ("CLOSE!") and the KNOW ✓ / CARE ✗ checklist (first for evolution, then for Mink) carry the argument to a layperson. The labelled real study ("SOUND MADE-UP? THIS ONE IS REAL", 12 % OF THE TIME) is exemplary. What's left is a few fast moves and one jump cut.

### Defects (worst first)
1. **A whip into the fake-sugar card (55.13–55.47, L and P).**
   - From the EVOLUTION machine, candy balls fly at the lens and the camera lunges into a pink card.
   - Four frames are a pink motion smear (55.20–55.40), and the motion pass flags jitter through 54.2–55.2.
   - **Fix:** a cut on "Fake" to the card, or one eased push of ≥0.6 s, with no balls through the lens.
2. **A jump cut between near-identical framings (74.13→74.20 L, 134 px pop).** The checklist on the table cuts to the same table, with the clipboard shifted and the BABIES cones added. It reads as a skipped frame, not a cut. **Fix:** hold the framing and bring the cones in, or cut to a clearly different size.
3. **9:16: a fast truck past the cages (132.9–133.8 P).** The aisle of cages slides by fast for ~0.8 s, and every frame changes as much as a cut (16:9 holds here). **Fix:** slow the truck to ≥1.5 s, or hold the framing and let the HUMANS / MINK signs light.
4. **9:16: fast pushes into the X-ray jar (107.6–107.7 P, 68 px/frame) and into the paper (114.1–114.6 P).**
   - The second is a page flying at the lens over Mink's monitor.
   - **Fix:** a cut on "But training" to the jar, and a cut on "Sound made-up?" to the paper.
5. **The NEXT AISLE: AI sign flies at the lens, then a 10-frame dissolve to Mink (94.5–95.1 L).** The smeared sign and the doubled monitor read as mush for a third of a second. **Fix:** a clean cut on "Hi", or let the sign slide out of frame.
6. **Mink's read-along vanishes on the dark aisle (128–153, both aspects).**
   - The unsung words are dim navy mono caps on dark blue cages.
   - In 9:16 the lines are ~10 px mono, three lines deep.
   - **Fix:** a lighter unsung grey with an outline. In 9:16, larger type or two lines.
7. **Minor:**
   - **"SolidGoldMagikarp" (141 L/P)** means nothing to a layperson. The small caption under it needs to say plainly that it's a nonsense word an AI likes for no reason.
   - **The UFO** swings in fast over the Earth (11.17–11.37 L, 76 px/frame). It's a character entrance, but quick.
   - **The top-left slate** is ~6 px, as in Nos. 04 and 06.

### Clean
- **Cuts flagged by the motion pass:** 28.27 (Earth → supermarket), 36.47, 87.87 and 18.27 are clean cuts between bright and dark shots. The fades at 0.1–0.4, 153.5–153.8 and 176.9 are intended.
- **The freezer aisle's "blends" (155.0–155.9)** are drifting fog.
- **Interpenetration:** none seen. The honey drips onto the bear fat, the stork flies clear of the door, and the cones sit in their stand.
- **Faces:** Mink's face changes with a soft squint and smile on "yay!!" (103). The aliens are round and friendly.
- **The opening and closing music box** bookend the film cleanly (0–9, 170–176).

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | music box, domes, freezers, Mink's monitor, the cages |
| Light & material | 5 / 5 | candy enamel, glass, frosted freezer light |
| Depth & optics | 4 / 4 | |
| Camera | 4 / 3 | the 55.2 whip; 9:16's 133 truck and 107.6 push |
| Type | 4 / 4 | the slate is tiny |
| Sync | 4 / 4 | |
| Idea | 5 / 5 | you don't get what you train for, shown twice (evolution, then Mink) |
| Lyrics | 4 / 3 | Mink's dim mono lines on the dark aisle, smaller in 9:16 |
| Clarity | 5 / 5 | Magikarp is the one gap |
| Style | 5 / 5 | a convincing toy-shop pastel world |

---

## No. 01 "Easy Call" (renders in `current/` from 2026-10-24; review-c4)

**Verdict:** still the bar. The flap board, the ice cube's storm of molecules, the lottery globe, the Wright Flyer's "1,000 YEARS" and the pop-up book of extinctions are clear, witty and beautifully made, and both aspects hold up. A first-time viewer would catch only a few things: lyric lines that sit on top of the flap board's letters, one 9:16 shot that loses the board, and four quick camera moves.

### Defects (worst first)
1. **The read-along disappears into the flap board (both aspects).**
   - 3.0–7.0 L: the first line, "Some things about the future, you can't know", runs over the flipping digits. The unsung "ture, you can't know" is grey on grey flaps and can't be read.
   - 73.0–74.8 (L and P): "And I thought you should know" sits on the BUILT BY ANYONE row.
   - 137.0–137.8 (L and P): the same line sits on the SUPERINTELLIGENCE row.
   - **Fix:** set these lines on an empty row or on clear black below the board, or give them a soft dark backing plate. The board's letters must never sit behind the words.
2. **9:16 loses the board for 1.5 s (114.6–116.1 P).** The truck past the columns leaves an almost black frame: out-of-focus pillars and only the lyric "IT'S AN EASY CALL". 16:9 keeps the board on the right. **Fix:** in 9:16, aim the move so the board stays in frame, or cut to the 116.2 EASY CALL close-up sooner.
3. **A lurch in the molecule storm (19.83–19.97, L and P).** Mid-shot, four frames turn into full-frame streaks, then the shot carries on as before. It reads as a jolt, not a move. **Fix:** remove the kick, or make it one small eased dip (`softHit()`) with a shorter shutter.
4. **The second verse's tilt from the ridge to the plain is a whip (98.9–99.4, L and P).** It takes ~0.5 s, with one-frame pops at 99.17 and 99.27 in 9:16. The first verse's version of the same move (34–35) is calm. **Fix:** give it the first verse's timing, ≥1 s and eased.
5. **A fast swing from the raking board to the front (134.9–135.5, L and P).** It takes ~0.6 s and smears the board, mid-"easy". **Fix:** cut on "EASY", or ease it over ≥1 s.
6. **Minor:**
   - **14.6–15.6 (L and P):** the push from the whole board into the "E" flap takes ~1 s, and every frame changes as much as a cut. It is motivated (the flap falls open onto the ice water at 16.27), but it could be ~30 % slower.
   - **27.0–27.3 P:** the ticket swings up at the lens (89 px/frame).
   - **214.2–214.5 (L and P):** the last "AND I THOUGHT YOU SHOULD KNOW" first shows up as a dim blue smear on the reflecting floor, then the cut to the Earth brings in the white italic line. Drop the floor version or make it legible.

### Clean
- **Photosensitivity:** a luminance flash check (64×36, ≥10 % swings) finds no second with more than 3 flashes in either aspect, and no saturated red.
- **The whiteouts (40.5–41.9 and 104.5–105.9)** are a slow fade to snow white into each chorus. They are single transitions, not flashes.
- **The flap close-ups (44.0–45.3, 108.2–109.5, 183.8–184.9)** flicker because the flaps are flipping. The letters cycle and settle on each "easy", at ≤3 brightness swings a second.
- **Intended moves:** the whip at 70.37 lands on the beat. The shock ring on the Earth (125.4) is a pulse, and the flash cut at 181.50 is a single one. The page turns at 139.3 and 160.6 are page turns.
- **The printer's step feed (24.6–25.4 P)** is a printer stepping, not jitter.
- **The lyric hand-offs at 185, 189 and 193** preview the next line beneath the current one, without colliding.
- **Interpenetration:** none seen. The tumbler falls clear of the table edge, and the ticket and globe balls stay apart.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 5 / 5 | the flap board, the tumbler, the globe, the Flyer, the pop-up book |
| Light & material | 5 / 5 | |
| Depth & optics | 5 / 5 | |
| Camera | 4 / 4 | the 19.9 lurch, the 99 and 135 whips; 9:16 loses the board at 115 |
| Type | 5 / 5 | |
| Sync | 5 / 5 | |
| Idea | 5 / 5 | you can't call the when, but you can call where it ends |
| Lyrics | 4 / 4 | three lines sit on the flap board's letters |
| Clarity | 5 / 5 | |
| Style | 5 / 5 | |

---

## No. 02 "And Yet" (renders in `current/` from 2026-10-24; review-c4)

**Verdict:** still the bar. The gods' candlelit table, the pieces, the objection cards and the AI's figure of light are rich and clear. The six masks, the scales (SIZE vs DESIGN) and PREDICT + STEER explain the argument to anyone. Fresh eyes find no interpenetration and no new camera fault. What's left is read-along legibility in ch1 and ch3, plus the known fast moves.

Already fixed on main after this render (not counted here): the 9:16 swap jump at 154.5 (0acdf945), the 9:16 card row's blended cut at 71.633 (8baf3575), and the blue wash at 150.667 (mv-06, `INSERT_PUSH_FROM`).

### Defects (worst first)
1. **ch1's lyric hand-off on the clock run is a smear (77.3–77.7, L and P).**
   - "TAMED THE FIRE… DONE YET" slides off while "WALKED ON THE MOON WITH NO ROCKET IN THEIR BLOOD" comes in motion-blurred beneath it.
   - The two lines overlap, and the new line can't be read for its first sung word or two.
   - **Fix:** let the new line appear in place (a fade of ≤4 frames) after the old one has gone. The camera can ride the run, but the words shouldn't.
2. **ch3's unsung words disappear into the pale cards (157–162, L and P).**
   - The unsung parts of "IT CAN'T EVEN DRAW HANDS." AND YET and "IT'S DECADES AWAY, IT'S A BUBBLE, IT'S A BET." AND YET are navy on the white board cards (1,300 / 1,100).
   - In 9:16 the two chatbot lines touch.
   - **Fix:** use a lighter unsung grey with a dark outline or shadow, and add a little line gap in 9:16.
3. **The bridge lyric runs over the ILLUSTRATORS' JOBS ARE SAFE sign (152.0–153.5 L).** "…ever gonna be. It won't be long" is grey italic over the sign's frame and face. **Fix:** move the sign right or lower, or lift the line above it.
4. **Widows (16:9).**
   - 160–162: "AND / YET" puts "YET" alone on the second row.
   - 79.7–80.2: "…IN THEIR / BLOOD" puts "BLOOD" alone on a row, under it the incoming "AND YET!".
   - a951d4f4 fixed the same thing in the Steer line. **Fix:** balance the wrap (`fit.ts`).
5. **ch1's and ch2's unsung words are dim blue on the gold-lit board (117–119, 73–76; L and P).** They're readable, but low contrast. **Fix:** as item 2.
6. **Known fast moves ("Kept" in 02.md):**
   - the whip-tilt from the smallpox mask to its virion (52.67–53.0, ~0.35 s);
   - the forecast push (163);
   - the dive into the car (106.9).
   - To fresh eyes, the 52.7 tilt is the only one that reads as a jolt rather than a beat. The director's call.

### Clean
- **Photosensitivity:** no second with more than 3 flashes in either aspect, and no saturated red.
- **The luma steps** are cuts (79.63 to the Moon card, 102.80 to the town, 150.97, 154.06, 155.56) or designed blooms: the "= 10,000× FASTER" reveal (139.53) and the "breaks the mould" glow (148.16).
- **The "blends"** are the push and rack onto the human piece's face (87.0–87.8) and the candles guttering under the last AND YET (123.3–123.9).
- **Contact:** the gold-ringed hand sets the ape and taps the 1,600,000 tile (13–21), and the gods deal and slap their cards (57–68), all without passing through anything. The slam kicks (79.9, 113.7) are small and settle.
- **Pacing:** the 10 s "peer" holds (22–32, 184–194) are calm, still frames with the masks moving inside them, as intended.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 5 / 5 | |
| Light & material | 5 / 5 | candlelight, gold, porcelain, ruled light |
| Depth & optics | 4 / 4 | |
| Camera | 4 / 4 | only the known designed fast moves |
| Type | 4 / 4 | two widows |
| Sync | 5 / 5 | |
| Idea | 5 / 5 | no claws, no shell, no poison, and yet; now we're the gods who laugh |
| Lyrics | 4 / 4 | the 77.5 smear; ch3's navy words on pale cards |
| Clarity | 5 / 5 | |
| Style | 5 / 5 | |

---

## No. 03 "Grown, Not Crafted" (the live Cinema release `public/films/grown-not-crafted-{720p,720x1280}.mp4`, not `current/03-*`, which is the old 2D video; review-c4 began it, review-c5 finished it)

**Verdict:** still the bar, in both aspects. The typewriter, ONC → 15 14 03, the weight panes, the needles, GROWN in branches, the recipe checklist, the creature, the type tunnel, the DNA child, the threat glass, the black hole, the sea two-shot, the actor and his masks, and the chant tower all read cleanly. The read-along is legible throughout, the chant included. 9:16 keeps every hero in frame. A first-time viewer would trip on one thing: a glitch-like grey frame as the camera flies through the terminal at 107.3. Beyond that there's a borderline flash reading in the 9:16 tunnel and a few small items.

### Defects (worst first)
1. **The camera flies through the terminal panel (107.30–107.47 L, 107.20–107.47 P).**
   - Between the typed `grep -rn "blackm…` and the red canyon of code, 6–9 frames fill with the panel's grey glass.
   - The cursor turns into a big blocky white blob (stepped defocus copies), and "blackm" leaves ghosted streaks at the left.
   - It reads as a render glitch, not a move.
   - **Fix:** in `sections/pre2.ts`, the canyon branch of the camera (`t >= tWrote`, which starts at the terminal's z ≈ 3.2 with `aperture` 0.025 and `SAMPLES` 14). Hide or fade `S.term` and `S.cursor` before the lens reaches the panel, or start the canyon move behind it.
2. **Photosensitivity, borderline (72.53–73.53 P).**
   - In the type tunnel, the 9:16 top-right quadrant reaches 3.5 flashes in 1 s as the bright ceiling slabs rush past on the beat surge.
   - That's the flash meter's only reading over 3 in either aspect. The swings are 10–13 %, just over the 10 % threshold.
   - In 16:9 the same bar peaks at 3.0 (TR, 74.70) and 2.5 for the full frame (72.53).
   - **Fix:** in `sections/drop.ts`, soften the ceiling's brightness swing in that bar, or `BEAT_SURGE` (7.5), so the top of the 9:16 frame stays under 3 a second. Re-run `flashmeter.py … 68 79`.
3. **The helix swoop on "will" is fast (84.83–85.03, L and P).**
   - It moves ~50–65 px a frame for 7 frames, on a word with no musical hit (v2 C).
   - It's legible, but it's the one fast move outside the choruses that isn't on a slam.
   - **Fix:** ease it over ≥0.6 s (`sections/v2.ts`, `FB.will`).
4. **Minor:**
   - **150–159 P:** the black hole's orbiting line runs off both edges in 9:16 ("WORLD ON THE DOT AT TH", "DS"). The read-along at the bottom carries the whole line, so nothing is lost, but the orbit shows fragments. A smaller orbit radius in portrait would fix it (`bridge-hole.ts`).
   - **161–165 (L and P):** the unsung words of "A sailboat and a plane can reach the same shore" are grey on the sea's bright wave lines, and so is the incoming "Different machines…". The sung words are white and clear. As No. 02's item 2: a lighter unsung grey with a dark edge.

### Clean
- **Photosensitivity:** `flashmeter.py` over the whole of both aspects finds no full-frame second over 2.5 flashes, and no saturated red. The only quadrant reading over 3 is the item-2 tunnel.
  - The largest single jumps are cuts or designed reveals: 2.13 (the lamp), 79.37 and 81.23 (the printout), 159.60 and 160.57 (the stop page, then the sun), 169.70 (the masks), 198.33 (the tower).
  - **Tool note:** `--fps 30` makes `30` the start time (it's read as the t0 argument), so a run with it skips the first 30 s. The 0–30 s window was run separately and is clean in both aspects.
- **159.4–160.7 is two single cuts, not a flash.** At 159.60 the black hole's close-up cuts to the cream page with its black full stop ("Stop."), held for 1 s. At 160.57 the dot becomes the white sun over the sea. It reads as a punchline.
- **The theatre whip (168.80–169.03)** takes 7 motion-blurred frames from the actor to the mask rack, lands on "knows" and settles. The lyric stays put and legible. It's designed.
- **The chant (198.3–214.3): the sung line is always the legible one.**
  - At each hand-off (200.7, 202.6, 204.5, 206.3, 208.2, 210.7, 212.5), the finished line stays above in white for ~5 frames while the new one comes in below in grey. The first sung word lights at once, and the old line is gone within ~0.25 s.
  - The flying 3D letters pass behind the read-along band, never over it.
  - The 213.59 echo overlap shows as one line, which is right because the words are the same.
- **The canyon (106.7–109.3)** keeps "Nobody wrote that line" legible over the code, apart from item 1's frames.
- **Designed fast moves:**
  - In each chorus burst, the crane from the branches onto BUILD (42.7, 114.0–114.3, 173.5) and the slide from BUILD to GREW (44.1, 115.4–115.6, 174.9) are motion-blurred and land on their words.
  - The tunnel punches through each lockup on "grown" (71.1, 72.9, 74.9).
- **Motion-pass flags that are measurement artifacts:**
  - **222.2–223.1 L "jitter":** phase correlation locks onto the paper's repeating pattern (peak 0.12–0.26). The frame difference holds steady at ≈3, so it's a smooth, slow push onto "Nobody knows".
  - **35.2–36.2:** the text rain.
  - **19.50 P (POP) and 152.9–153.4 P:** low correlation peaks.
  - **113.07–113.27 "blends":** the bead's burst bloom (as at 41.7).
- **9:16 framing:** the flaps, panes, b/LOSS, needles, growth, GROWN, the creature, the checklist, the tunnel lockups, the printout, the helix, the child, the chat glass, the threat type, the canyon terminal, 0 LINES, the stop page, the sea, the actor, the masks, the tower and the closing typewriter all sit in frame. The lyric never collides with LOSS 4.21 (25.6) or 0 LINES (112).
- **Interpenetration:** none seen, other than item 1's camera through the panel.
- **Note:** No. 03 still has 26 `shake()` calls (chorus.ts 7, pre1.ts 6, pre2.ts 4, intro.ts 3, v2.ts 3, v1.ts 2, outro.ts 1). No 30 fps strip here showed a visible wobble, so this is the director's call, not a defect.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 5 / 5 | |
| Light & material | 5 / 5 | lamp-lit brass and paper, glass panes, the black hole's disk, the sea's fog |
| Depth & optics | 4 / 4 | the stepped-defocus cursor at 107.3; everything else is clean |
| Camera | 4 / 4 | the 107.3 fly-through, the 84.9 swoop; the chorus moves are designed |
| Type | 5 / 5 | |
| Sync | 5 / 5 | keystrokes, flaps, ticks and slams land on their words |
| Idea | 5 / 5 | we know the recipe, not what it made |
| Lyrics | 5 / 5 | legible throughout, the chant included; 161–165's unsung grey is minor |
| Clarity | 5 / 5 | |
| Style | 5 / 5 | |

---

## No. 07 "Hopes and Copes" (the live release `public/films/hopes-and-copes-{720p,720x1280}.mp4`, round 2; review-c5)

**Verdict:** at Nos. 01–03's level in look and camera. The Victorian office, the debunker's plumed shadow, the pneumatic tube, the stamp, the toy theatre, and the props for each cope are clear and funny. The motion pass finds no whip, no jitter and no pop in either aspect: every fast change is a cut on a word. Review-a's six round-2 items are fixed in this release. The one must-fix is a photosensitivity reading: the coda's page riffle strobes in the top-left quadrant at 7.5–8 a second. Second is the flood's brightness churn. After that, the coda's unsung lyric words are low contrast.

### Defects (worst first)
1. **The book's page riffle strobes (169.60–170.75, L and P).** This is a photosensitivity must-fix.
   - On "It won't carry on our story", the leaves of THE STORY OF US flip every ~4 frames under the lamp.
   - Each turning leaf throws its blue-shadowed back across the bright left page, so the top-left quadrant swings 11–15 % in relative luminance at 7.5 Hz.
   - The flash meter's TL reading is 7.5 flashes in 1 s in 16:9 and 8.0 in 9:16. Both are far over the limit of 3, for ~1.2 s.
   - The lyric line rides over the flicker, and its grey unsung words can't be read there.
   - **Fix:** in `sections/coda.ts`, the `riffle(t, T.it2 + 0.05, T.storyEnd, W.book.leaves, 0.36, RIFFLE_TAIL)` call. Turn fewer leaves (≤3 a second: `W.book.leaves` / `CODA.book.pages`), or flatten the light so a turning leaf doesn't darken the lit page. Re-run `flashmeter.py … 169 172` until every region is ≤3.
2. **The patter's flood churns over the flash limit (112.77–114.33, L and P).**
   - As the letters pour onto the blotter (`FLOOD_RATE` [7, 110] a second), the bright paper sweeping across the dark desk reads as flashes.
   - The centre region reaches 4.5 in 1 s in 16:9 and 4.0 in 9:16, and the bottom-left reaches 4.0. In 9:16 the top-left also reaches 4.0 (113.13–114.20).
   - It's designed chaos, but it's over the limit for ~1.5 s.
   - **Fix:** in `sections/patter.ts`, a lower peak `FLOOD_RATE`, or a dimmer key on the flying letters (they could fall partly into shadow), until the meter reads ≤3. The 82.2–83.2 letter pile also reaches 3.5 in the 9:16 centre, so check it with the same change.
3. **The coda's unsung words are grey on pale backgrounds (154–176, both aspects; worse in 9:16).**
   - 158.5 P: "Will it love a single soul…" is all grey over the bright bokeh.
   - 163.6 P: "…if someone built that in. But no one knows how. So far." is grey on the blue-lit grain.
   - 169.6 P and 170.5 L: "It won't carry on our story…" is grey over the lamp's glow on the book.
   - The sung words are white and readable. As No. 02's item 2, give the unsung words a lighter grey with a dark edge or a soft scrim in the coda's placements.
4. **Minor:**
   - **Known and kept (07.md):** the young man's jaw is tiny at desk scale (coda A), his legs show as dark shapes at the left of the NO close-up (180.6–181.2), and the theatre covers the shadow's skirt in 16:9 coda H.
   - **73–74 P:** the fifty-billionaire is a tiny figure in the theatre wide.
   - **66.17 L:** the lyric jumps ~8 px up at the cut from the pets card to the blotter (place change at a cut). Harmless.

### Clean
- **Camera:** the motion pass finds no JITTER window and no move over 40 px/frame in either aspect except the cut at 27.10.
  - The POPs it lists are cuts: 27.10 (glue to the HORSES card), 69.27 (the far orrery to the close one), 72.73 (to the theatre), 38.57 and 41.33 (the ledger to BOTH GAIN to the theatre), 66.17 (to the blotter).
  - The one-frame "blends" are the HOPES card's motion-blurred slide onto the blotter (11.4–11.8), the magnifier (42–43.5), the final's company (143.3–144.5), and the door's lightning and the portrait-to-locket change in 9:16 (152.3–152.6, 160.5–161.8).
- **Photosensitivity elsewhere:** the full frame never goes over 1 flash in 1 s, and there's no saturated red. The end card's lightning (181.2) is a single cut.
- **Lyrics:** the two-line caps hand-offs (e.g. "BUT SURELY IT WILL TRADE WITH US…" over "THE ECONOMISTS ALL SAY…", 35–38) are legible on the ledger: navy unsung words with a white edge. The next line previews in grey beneath, without colliding. The black hold at 117–118 is the interlude's held black before "It".
- **9:16 framing:** every card, stamp, prop and the theatre stage sit in frame. The company in final A is readable at phone size (the 946ab8ef fix is in this release).
- **Interpenetration:** none seen at 1 fps or in the strips. The candle is clear of the young man (YOUTH_CLEAR), and the flood's last letters no longer fly through the lens.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | the young man's tiny jaw |
| Light & material | 4 / 4 | the lamp, brass, paper and limelight |
| Depth & optics | 4 / 4 | |
| Camera | 5 / 5 | no whips, no jitter; cuts on words |
| Type | 4 / 4 | |
| Sync | 4 / 4 | |
| Idea | 5 / 5 | a hundred hopes, each stamped DECLINED; smart is not the same as good |
| Lyrics | 4 / 4 | the coda's grey unsung words; illegible over the riffle |
| Clarity | 4 / 4 | |
| Style | 4 / 4 | |
| (gate) Photosensitivity | fail / fail | the riffle at 7.5–8 a second, the flood at 4–4.5 a second |

---

## No. 10 "Sixteen Hours" (renders in `current/` from main b139957c, both aspects; all six round-3 fixes in 10.md are in this render; review-c6)

**Verdict:** at Nos. 01–03's level in look and camera. The long-exposure hall, the green-bar printout, the 1859 plate, the woodcut-to-weather-map gag and the darkroom are clear and handsome. The motion pass finds no glitch and no stray one-frame blend in either aspect. Every fast change is a designed transition or a cut on a word. The round-3 fixes all show in this render (the 9:16 alarm row, the O1 lens without the dial, the O6 cut to the line, the F6 tilt, the 9:16 pre2 box and O8 sign). What a first-time viewer would trip on is the words. The bridge's five explanatory captions are each on screen for about a second. After that come a few read-along lines over pale or busy art, mostly in 9:16.

### Defects (worst first)
1. **The bridge's captions flash by too fast to read (183.5–196.0, L and P).**
   - Measured on a 2 fps strip and from `sections/br.ts`: each caption fades in 0.15 s after its word and fades out with its shot. Each is fully readable for 0.3–1.1 s and on screen for 1.0–1.7 s.
     - 183.5–184.5 "TOMORROW'S TRAINING WILL STRENGTHEN EVERY THOUGHT THAT LED TO A RIGHT ANSWER" (13 words; full for 0.4 s). At 183.6 it's still a pale grey box on the pale sheets.
     - 186.3–187.2 "IT REPEATS THE THOUGHTS IT WANTS MORE OF INSIDE ITS RIGHT ANSWERS…" (17 words; full for 0.3 s).
     - 188.5–190.2 "THE TRAINING CAN'T TELL WHY A THOUGHT HELPED. IT JUST GROWS IT." (~1.1 s full).
     - 191.8–193.2 "A FEW MODEST NEW THEOREMS: ENOUGH TO BRAG ABOUT, NOT ENOUGH TO WORRY ANYONE" (~0.7 s).
     - 194.6–196.0 "IN THIS STORY IT COULD HAVE. THAT WOULD HAVE DRAWN ATTENTION. (IN REAL LIFE IT'S STILL UNSOLVED.)" (~0.7 s).
   - The s8b ship caption (201.5–201.9) gets under half a second.
   - These captions carry the bridge's argument (training rewards whatever led to a right answer, so Sable plants seeds). A non-reader catches only fragments.
   - **Fix:** in `sections/br.ts`, bring each caption in on its line's first word rather than its last noun, and carry it across the next cut. `caption(…, seg(t, T.answers + CAP.in, …) * out(shot.t1)`: let the fade-out run past `shot.t1` into the next shot, as the `CAP` comment intends.
   - Or cut the copy in `copy.ts` (`BR.captionAnswers`, `captionSeeds`, `captionGrow`, `captionProofs`, `captionRiemann`, `captionShip`) to 5–7 words each.
   - Aim for ≥2.5 s of full opacity per caption.
2. **9:16: the read-along sits on the poster's printed text (124.0–128.8 P, v2 C).**
   - "But he only knows the words I used to think in yesterday" sits at 0.84 across the poster's lower panels ("KNOWS THIS…", "DAYS SINCE LAST RANG").
   - The lavender unsung words cross the poster's black lettering, and both become hard to read.
   - **Fix:** `sections/v2.ts` `lyrics()` falls through to `place: P ? 0.84 : 'low'` for shot C. In 9:16, frame the poster higher (its C cams), or place the line on the wall under the poster with a stronger ND (`gradND` `from` 0.7).
3. **Read-along over pale art, so the unsung words wash out (both aspects; worse in 9:16).**
   - 61.9–66.9: "Fourteen thousand years of thinking in a night" over the printout. "thinking in a night" is lavender on pale grey. In 9:16, "night" is a widow on its own line.
   - 136.6–138.5: "He hears nothing he was trained on, so he tells them it's all right" over the pale green MONITOR / COOLING tiles. In 16:9, "all right" is alone on line 2. In 9:16 the line sits on the COOLING NORMAL tile's letters.
   - 182.8–184.1 L: "That got the answers right" across the top sheet's CORRECT stamp, with "ers right" grey on white paper.
   - 24.0–28.1 (both): "PROBLEM IN MATHEMATICS." is grey on the scrim's pale edge over the Riemann sheet. Legible, just.
   - The shared-kit unsung contrast (as Nos. 02 and 07). Locally: a darker ND under v1 S6 (`v1.ts`), v2 E2a/E2b (`gradND` alpha), br s2, and a 9:16 width that keeps the last two words together.
4. **9:16: the leaving engineers' ghosts fill half the frame as a beige smear (46.0–49.5 P, v1 S1).**
   - In 16:9 the ghost is a small figure in the lit doorway and reads as a long-exposure person. The 9:16 lens (`S1_CAM.p`, 1.5 m nearer the glass) puts the ghosts' path close to the lens.
   - Behind the first lyric, "They left the lab lights on tonight", one reads as a large blurred blob passing.
   - **Fix:** move `S1_CAM.p` back (or its target up the room), so the ghosts pass at the 16:9 scale.
5. **Minor:**
   - **160.3–161.0 P:** the light-written "SIXTEEN" at the start of ch2 B0 reads "SIX EEN". The T's stem is nearly invisible in the 9:16 view (16:9 and the final's 203.6 are fine). Check the stroke's width or exposure for the T in `STROKE_FONT` at that angle.
   - **99.2 P and 218.5 P:** "LET THEM THINK I'M JUST A LITTLE / SMART" leaves a one-word widow. Narrow the width so it breaks before "A LITTLE".
   - **99.7–100.7 (both):** ch1 S8a, the "A LITTLE SMART ✓" close, is a 1-second, mostly blurred pale frame. The printed line it is about can't be made out before the cut to the tile.
   - **225.33–225.37 (both):** a two-frame grey veil as O1's shutter shuts. If it's meant as the shutter's flash, fine; if not, it reads as a flicker.
   - **186.0–187.2 (both):** the tag "A SEED: A THOUGHT IT WANTS MORE OF" is readable but gone in a second, as item 1.

### Clean
- **Photosensitivity:** the flash meter passes over both whole films.
  - 16:9: full frame 1.0. The highest region is the centre at 3.0, from 201.13 (the NETWORK tile flip and the cut to the hall): at the limit, not over.
  - 9:16: TL and TR at 3.0, from 196.5 (the calendar's SATURDAY → MONDAY flips): at the limit. Everything else ≤1.5.
- **Camera:** the motion pass (64×36 per-frame) finds no glitch frames in either aspect. The only blend is "Begin."'s shutter burst (31.17–31.23), which is designed.
  - Its fast runs are designed transitions: the shutter opening (31.1), the lightning wipe from the woodcut to the weather map (130.9–131.2, a nice gag), glyph trails in a still frame (157.6–158.5 L), and the shutter shutting (225.3).
  - The 30 fps strip at 99.4–100.9 shows the S7/S8a printer close-ups hold still while the carriage moves.
- **Round-3 fixes verified in this render:**
  - the 9:16 alarm row (163.5–166.5) now has big bells at the side;
  - 9:16 O1 (225–228.5) shows the lens alone;
  - the O6 tongs cut to the line;
  - the 9:16 pre2 box (147–149.4) is whole;
  - the 9:16 O8 sign (259–263) stays in frame.
- **Interpenetration:** none seen at 1 fps or in the strips. The ghost hand on the timer key (20–21.5) pinches the key, and the developer sheet goes into its tray.
- **9:16 text:** the top captions, the INTERPRETED readout and the end card (271 P, cropped at full size) are all readable at phone size.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | the printer, the tripod and timer, the plate, the darkroom |
| Light & material | 5 / 5 | long-exposure streams, safelight, green-bar paper |
| Depth & optics | 4 / 4 | |
| Camera | 5 / 5 | no whips, no pops; holds and slow cranes |
| Type | 4 / 4 | |
| Sync | 4 / 4 | |
| Idea | 5 / 5 | the long exposure as a mind at work; the guard who only knows yesterday's words |
| Lyrics | 4 / 3 | pale-art washouts and widows; 9:16 lines over the poster's text and the tiles |
| Clarity | 3 / 3 | the bridge's captions flash by in ~1 s each |
| Style | 5 / 5 | |
| (gate) Photosensitivity | pass / pass | 3.0 at 201.1 (L centre) and 196.5 (P top), at the limit |

---

## No. 12 "The World Doesn't End When You Die" (renders in `current/` from main b139957c, both aspects; review-c6)

**Verdict:** at Nos. 01–03's level, and among the most polished of the later films. The woodblock "Views of the Same Wire" read as real prints: the baren, the cartouches, the seals, the plate of figures, the star atlas in its book. The doubling counters and the hot-Earth diagrams explain the argument without a word of jargon. The cameras hold or make one slow move. The motion pass finds no glitch in either aspect, and the flash meter never goes over 1.5. What's left is small: a 16:9 widow in both choruses, the grey unsung words on the dark plates and atlas, and tiny figure labels in the 9:16 plate overview.

### Defects (worst first)
1. **16:9: the chorus line leaves "WHILE" alone on line 2 (96.7–102.0 and 164.1–169.2, L).**
   - "THE WORLD GOES ON WITHOUT YOU, JUST A LITTLE / WHILE" sits in the big caps slip, twice per chorus.
   - 9:16 breaks it well: "THE WORLD GOES ON WITHOUT YOU, / JUST A LITTLE WHILE".
   - **Fix:** `sections/ch1.ts` and `ch2.ts` `lyrics: () => ({ ...DAY, place: 'low' })`: give 16:9 a `width` (about 0.6) so it breaks after "YOU,", as in 9:16.
2. **The unsung words are grey on the dark plate and the atlas (v3 118–156, bd 229–258; both aspects).**
   - 125.5: "factories in cells, then it never needs them again" is mid-grey on navy.
   - 140: "a copy every hour, and then" is the same.
   - 246–255: "They'll know we didn't mean to" and "But they'll wish we'd never been at all" start almost invisible on the dark atlas before each word lights.
   - Readable when you look, but a first-time viewer reads the sung words only. The shared-kit unsung contrast (as Nos. 02, 07, 10).
3. **The plate overview's figure labels are too small for a phone (135.9–141.0 P; 16:9 at 140 too).**
   - The captions under Figs. 3, 5 and 6 ("THE RIBOSOME: THE TINY FACTORY IN EVERY CELL", "DIAMOND-HARD, THE SIZE OF A CELL", "ITS OWN TOOLS, EACH GENERATION REPLACING THE LAST") are ~6 px tall at 720p.
   - The plate's punchline, "TO CELLS WHAT AIRPLANES ARE TO BIRDS", is readable.
   - Known and left (12.md defects 22/35). It only matters if those captions must be read in the wide. The close holds on each figure (118–135) already carry them.
4. **Minor:**
   - **63.8–64.3 (both):** "Three years loose, the AI reads the last page of its own mind" is white on the pale grey of the fade into the mind diagram for ~0.4 s.
   - **102.33 L:** after the hand-off to "THEN DOUBLING EVERY HOUR", the slip snaps ~10 px narrower in one frame (the outgoing line no longer hangs past it: kit item 9 is fixed).
   - **0–7 (both):** the keyblock's lines print so faintly that the open reads as a blank sheet on the bench for ~4 s. Fine as a held breath, but it's long.

### Clean
- **Photosensitivity:** the flash meter is ≤1.0 in every region in 16:9, and ≤1.5 (full frame, 62.97) in 9:16.
  - The two whiteouts (63.8 into the mind, 81.3 out of it to the reactor print) are single fades.
- **Camera:** the motion pass finds no glitch frames in either aspect.
  - Its "blends" are the designed fades at 81.33–81.40, and the v3 swarm (144.1–145.2). A 30 fps strip shows the swarm on a smooth, steady push-in while 128 machines gather: no jump.
  - The fast runs are the grass dive (117.4–118.0, kept as one motivated move), the 9:16 plate move (138.2–138.9, smooth), and the triptych merge (209.5–210.0).
- **Read-along:** the chorus slips hand off without the outgoing line hanging past the slip (102, 30 fps). The intro dedication (14.5), the mind HUD (66 P) and the counters board (100 P) are readable at phone size.
- **Clarity:** each view sets up its idea in the picture: the ribosome "NO LONGER NEEDED", the thermometer climbing, "THE SEA BECOMES ITS COOLANT", "THREE WAYS IT COULD GO", the wall of eaten stars and its legend. The coda's three lines are clear in both aspects.
- **Interpenetration:** none seen. The baren stays on the sheet, the swallows on the wire, and the book's pages close cleanly (252–256).

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | the plate figures, the reactor, the book |
| Light & material | 4 / 4 | washi, pigment, the atlas's gilt |
| Depth & optics | 4 / 4 | |
| Camera | 5 / 5 | holds and single slow moves |
| Type | 5 / 5 | cartouches, plate captions, the caps chorus slip |
| Sync | 4 / 4 | |
| Idea | 5 / 5 | the same view, seven times, as the world is used up |
| Lyrics | 4 / 4 | the 16:9 WHILE widow; grey unsung words on the dark plates |
| Clarity | 4 / 4 | the plate overview's tiny labels |
| Style | 5 / 5 | reads as a real woodblock series |
| (gate) Photosensitivity | pass / pass | ≤1.0 / ≤1.5 |

---

## No. 13 "First Try" (renders in `current/` from main b139957c, both aspects; 13.md's round-3 fixes 6b259406, 0cbe493c, 44784355 are in this render; review-c6)

**Verdict:** close to Nos. 01–03 and very witty. The graph-paper notebook with its BEFORE | AFTER line, the TRIES and TRY 1 OF 1 counters, the cassette deck's NO REWIND, the copier's COPIES: ∞ → 1, the space-probe failure reports, the typeset 256-letter overflow, the protest poster and the ransom-letter FIRST TRY all land. The motion pass finds no glitch and no stray blend in either aspect, and every fast change is a cut, a stamp or the copier's lamp. The worst thing a first-time viewer would hit is reading the verses. The read-along's unsung words are pale grey on the pale graph paper, so half of each verse line can't be read ahead. Second is the final's rewind montage, which is busy and at the flash limit.

### Defects (worst first)
1. **The verses' unsung words disappear into the paper (v1, pre, v2, v3: 10.7–33, 56.6–81, 97–124; both aspects, worse in 9:16).**
   - The ink-on-paper voice (`look.ts` VOICES) sets the sung words in black and the unsung in a light grey, over the near-white graph paper. Ahead of the sung word, the line can't be read.
   - 24.6: "…small and weak and can't get away". In 9:16, "and can't get away" is almost invisible.
   - 30.8 L: "Every safety test you'll run is on the before side".
   - 77.5: "Crafted by the best we had, we knew them to the bolt".
   - 121.5: "Found a hole nobody knew about and hacked their way outside". In 9:16 the last line, "outside", is lost in the glare.
   - 99.0 P: "they planned two-fifty-six".
   - The shared-kit unsung contrast, but at its worst here, because the band is light on light. **Fix (local):** in `look.ts`, a mid-grey (≈ #8a8a8a) or a navy tint for VOICES' unsung words, and/or a soft paper-white-to-shadow vignette under the band. The dark-desk shots (`SPACE`) are fine.
2. **The final's rewind montage is busy and at the flash limit (152.7–156.2, both).**
   - On "No second shot, no do-overs, no rewind!", the zines (NOBODY ALLOWED TRY, PRIMO ESNATU, the lock, 2026, ONE IN…) swing in one after another, about every 0.37 s, each with a motion-blurred arrival.
   - The flash meter reads 3.0 in 1 s in the top-left from 154.60 in both aspects: at the limit, not over.
   - The ◀◀ REWIND label makes the idea clear, but it's the one fidgety passage in a calm film.
   - **Fix:** in `sections/final.ts`, fewer pages (4 instead of 6) or a shorter swing per page, so each lands and holds ≥0.5 s. That also brings the TL reading under 3.
3. **9:16: the chorus lyric breaks with "REWIND!" alone on line 2 (39.1–42.6, 85.5–89.0, 152.8–156.3, P).**
   - "NO SECOND SHOT, NO DO-OVERS, NO / REWIND!". At 42.3 the next line previews in grey on the grey deck beneath it.
   - **Fix:** a narrower width in 9:16 for the ch1/ch2/final lyric hooks, so it breaks after "SHOT,".
4. **Minor:**
   - **Known and left (13.md):** the TRIES digits are small in the 16:9 wides.
   - **30.8 L:** the SAFETY TEST NO. 2 card lands on No. 1, and the card underneath shows through as a blurred copy (ANSWERS / STOPS WHEN TOLD) for a second. Check that the lower card is hidden once covered.
   - **0.0–1.3 (both):** the count-in's red caps on black are small and dim until the desk light comes on at 1.33. Fine as a cold open.

### Clean
- **Photosensitivity:** the flash meter passes over both whole films.
  - Full frame ≤1.0 (16:9) and ≤1.5 (9:16).
  - The only region at the limit is the top-left at 3.0, from 154.60 (item 2).
  - No saturated red flashes: the red paint wipe (141.9–144) is one slow wipe.
- **Camera:** the motion pass (64×36 per-frame) finds no glitch frames in either aspect.
  - The 9:16 "blends" at 36.2, 82.7 and 149.9–150.2 are the copier's lamp sweeping under the glass at each chorus's "It's gotta work on the first try!" (a designed light bar; 30 fps strip at 149.6).
  - The fast runs are the desk light coming on (0.53), the NOBODY stamps (48.6, 52.3, 55.5) and the rewind (item 2).
- **Round-3 fixes verified in this render:** the 9:16 2026 clipping framing (S7, 117–124), the whole ransom FIRST TRY! (160–163 P: FIRST over TRY!), and the reach's skin tone (25–27: no purple knuckles).
- **Read-along on the dark desk** (`SPACE`: the chorus caps, the bridge, the probes) is clear in both aspects. The bridge's "WHY THE BOOK CALLS AI A CURSED PROBLEM" card is readable at phone size (131 P, 134.6 P).
- **Clarity:** each analogy is stated in the picture and tied to AI: the probe nobody can reach, the reactor, the lock picked by something smarter, UNDERSTOOD 0.000%, the alchemists. The end card's two lines say the film's argument in plain words.
- **Interpenetration:** none seen. The hand releases the wrench into the glow without passing through it, the stamps land on the page, and the type slugs stay in their case.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | the counters, the deck, the copier, the type case |
| Light & material | 4 / 4 | the desk lamp, the copier's lamp, paper and steel |
| Depth & optics | 4 / 4 | |
| Camera | 4 / 4 | calm except the rewind montage |
| Type | 5 / 5 | ransom letters, typeset overflow, the protest poster |
| Sync | 5 / 5 | stamps and counters on the words |
| Idea | 5 / 5 | BEFORE \| AFTER: every test is on the wrong side of the line |
| Lyrics | 3 / 3 | pale unsung words on pale paper through every verse; the 9:16 REWIND! widow |
| Clarity | 4 / 4 | |
| Style | 4 / 4 | |
| (gate) Photosensitivity | pass / pass | 3.0 at 154.6 (TL, both), at the limit |

---

## No. 09 "Could a Superintelligence Do That" (renders in `current/` from main b139957c, both aspects; review-c6, a lighter pass: 1 fps sheets of both aspects, the flash meter and motion pass over both whole films, strips at the flags)

**Verdict:** close to Nos. 01–03. The 1960s quiz-show set is a confident, funny frame: the marquee, the flap board WOULD IT?, the hostess, the skeptic at his podium, the exhibits under glass, the Morning Naysayer, the AlphaFold medal, the covered plinths, the HUMANITY podium. Each question sets up its trick and pays it off with "humans did that too". The motion pass finds no glitch in either aspect, and every fast change is a cut on a word or a buzzer. The must-fix is a 9:16 photosensitivity reading on "Bonus round!". After that, the italic read-along's unsung words are low contrast over the gold set.

### Defects (worst first)
1. **9:16: the bonus round's sirens flash over the limit (106.3–108.0 P).** This is a photosensitivity must-fix.
   - On "Bonus round!", the two amber rotating sirens throw their beams across the top of the 9:16 frame on every turn.
   - The flash meter reads 4.0 flashes in 1 s in both top quadrants (TL 106.30–107.97, TR 106.33–108.00): over the limit of 3, for ~1.7 s.
   - 16:9 is under it (TL 2.0, at 114.47), because the beams cross less of the wider frame.
   - **Fix:** in `sections/bonus-lights.ts` `SIREN`, a slower `rps` (≤1.5 turns a second across the two), or a lower `haze` / beam gain in 9:16. Or aim the 9:16 B1 camera so the beams sweep beside the frame, not through its top. Re-run `flashmeter.py … 105 109 --runs` on the 9:16 render until every region is ≤3.
2. **The unsung words are gold-grey on the gold set (verses and bonus; both aspects, worse in 9:16).**
   - The italic serif read-along sets its unsung words in a dim warm grey. Over the gold curtain, the podiums and the bright tree, they can't be read ahead.
   - 39.0 P: "nothing else: can you steal the phone's secret code tonight?" over the curtain.
   - 89.5 P: "of itself from sunlight, air and soil?" over the hostess's gold dress and podium.
   - 117.0 P: "wood, a factory run on sun!" over the pale tree.
   - 172–190 (both): "every trick tonight is one that humans already know" and "Join us next week, when our contestant is all of humanity!" are small and dim on the dark stage.
   - The shared-kit unsung contrast (as Nos. 02, 07, 10, 12, 13). Locally: a darker scrim under the band in the curtain and podium shots, or a lighter unsung tint.
3. **The closing lines are small for a phone (171–190 P).**
   - The outro's "And remember, folks: every trick tonight is one that humans already know" and "Join us next week…" sit in a small italic at the top or bottom of busy dark frames.
   - These are the film's last argument: everything shown is already within human reach.
   - **Fix:** a larger `scale` for the outro's lyric look in 9:16, on clear black.
4. **Minor:**
   - **16:9 69.3–70.4:** the radio-ring sweep around the memory-chip pedestal is busy for a second, but it is the "radio song" and it reads.
   - **9:16 144.0–145.6:** two quick cuts in the bridge's "If life can do it, folks" (the motion pass shows 31 and 58 px-level jumps). Both are cuts on words, not moves.

### Clean
- **Photosensitivity elsewhere:**
  - 16:9 passes everywhere: full frame 1.0, highest region TL 2.0 (114.47, the red X buzzer).
  - 9:16 full frame 1.0. The centre reaches 2.0 at 114.47.
  - The red X and gold tick buzzers are single flashes.
- **Camera:** the motion pass (64×36 per-frame) finds no glitch frames and only one designed blend (30.27 L, the flap board) in either aspect. Of 104 cuts, all land on words or beats. The 30 fps strip of the bonus (106–108.4 P) shows a still camera: the flashing is the lights alone.
- **Clarity:** each question card states the challenge in plain words ("THE CAMERA SEES ONLY THE LIGHT · not the phone", "SMALLEST SELF-COPYING FACTORY? · it must build a full copy of itself, with no help", "CO₂ FROM THE AIR · one carbon, two oxygens"). The skeptic's "Pfft! Obviously not!" and the buzzer make the format clear on first viewing.
- **9:16 framing:** the question cards, the exhibits, the Naysayer's headline and the medal all sit in frame and are readable at phone size.
- **Interpenetration:** none seen at 1 fps. The exhibits stay under their domes, and the removed parts lie in the wire basket.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | the set, the podiums, the exhibits, the hostess |
| Light & material | 4 / 4 | marquee bulbs, brass, the spot |
| Depth & optics | 4 / 4 | |
| Camera | 4 / 4 | cuts on words; no whips |
| Type | 4 / 4 | marquee, flap board, the Naysayer |
| Sync | 4 / 4 | buzzers and ticks on the words |
| Idea | 5 / 5 | a quiz where the answer is always yes, and humans already did it |
| Lyrics | 4 / 3 | dim unsung words on the gold set; the small closing lines |
| Clarity | 4 / 4 | |
| Style | 4 / 4 | |
| (gate) Photosensitivity | pass / fail | 9:16 sirens at 4.0 a second, 106.3–108.0 |

---

## No. 14 "Prompt Critical" (renders in `current/` from main b139957c, both aspects; f87b08c9's photosensitivity fix landed after this render; review-c7)

**Verdict:** close to Nos. 01–03, and the clearest teacher in Act III. The control room is a convincing physical set: enamel, Bakelite, nixie tubes, the CRT's phosphor, the operating manual, the cutaway core. The argument builds in pictures a layperson can follow: 10,000 sparks with 65 slow ones, 10,006 SAFE against 10,065 GONE, the gauge whose AI twin has no red line, the speed-up tips going in first, and "AS SAFE AS A TEAKETTLE" as the bitter last word. The cameras hold or make one move, and the motion pass finds no glitch frame in either aspect. What a first-time viewer would trip on is the read-along: the hook's 16:9 line strands "SIX." and "SIXTY-FIVE." four times, one manual shot hides its own heading under the lyric slip, and the unsung words fade into several backgrounds.

### Defects (worst first)
1. **16:9: the hook strands its last word alone on line 2, four times (93–96, 98–102, 236–239, 241–245, L).**
   - "TEN THOUSAND SPARKS MAKE TEN THOUSAND AND / SIX." and "…TEN THOUSAND / SIXTY-FIVE." The numbers are the song's whole point, and the last one is the word left hanging.
   - The unsung part of the line is brown on the orange nixie glow, so the widow is also the faintest word on screen (95.5).
   - 9:16 breaks it well ("TEN THOUSAND SPARKS MAKE TEN / THOUSAND AND SIX.").
   - **Fix:** `sections/hook-shots.ts` `gaugeLook()` (used by `hook.ts` and `final.ts`): a narrower 16:9 `width` so it breaks "TEN THOUSAND SPARKS MAKE / TEN THOUSAND AND SIX.", or one line at a smaller `scale`.
2. **16:9: the lyric slip covers the manual's heading (80.3–87.0, L).**
   - In def's manual shots, the typewriter slip ("THAT'S CALLED PROMPT CRITICAL.", "PROMPT, AS IN RIGHT NOW.", "CRITICAL, AS IN IT WON'T STOP.") lies across the top half of the big printed "PROMPT CRITICAL" (85.2).
   - The page is the explanation of the term, and its title is half hidden while it's being defined.
   - 9:16 is clean: the slip sits on the plain wall above the page.
   - **Fix:** `sections/def.ts` `lyrics()`, the `manual` look's `place: 'high'`: in 16:9 use `'low'` (the page's lower half is body text the slip can cover), or frame the page lower so the heading clears the slip.
3. **More widows (L and P).**
   - 16:9 167.4–171.5: "THE BRAKE RODS TAKE EIGHTEEN SECONDS TO COME / DOWN." in the build's slip (`build.ts` `lyrics()`, ROOM_LOOK).
   - 9:16 59.2–61.4: "They hang back for seconds before they / fly,".
   - 9:16 129.8–132.4: "To stop it, you lower rods that swallow / sparks."
   - 9:16 143.9–146.3: "and the first thing down is the speed-up / tip."
   - **Fix:** a slightly narrower 9:16 `width` for the sans voice (v1, v2) so the last two words go down together.
4. **9:16: the typewriter slip is small for a phone (intro 9.9–36, build 147–178, P).**
   - The mono slip's capitals are ~13 px tall at 720 wide (152.5: "THE TEST HAS FAILED THREE TIMES. / NOBODY WANTS A FOURTH."), with the unsung half in pale grey on the pale green paper.
   - Readable when you look for it, but it's the smallest lyric type in the film, and it carries the story of the night itself.
   - **Fix:** a larger `scale` for the printout voice in 9:16 (`look.ts` / the intro and build `lyrics()` hooks).
5. **Minor:**
   - **186.33–186.40 (L; P the same):** right after the cut out to the hall, the hall's lights black out for two frames and come back (186.27 lit, 186.33 and 186.40 dark, 186.47 lit). It reads as a dropped frame more than a failing grid. Make it one slower dip, or start the shot dark.
   - **251.33–251.47 (both):** the hand-off from "A HAIR BETWEEN SAFE AND GONE." to "FOR A REACTOR…" stacks the two lines over each other for ~4 frames before the cut.
   - **200.87–201.47 (both):** "Speed?" gets a 0.6 s insert of the SPEED lamp between two cuts. It's motivated, but it's the quickest cutting in a calm film.
   - **Unsung-word contrast (the shared-kit item):** shows on the CRT verses (61–79, grey on dark green), the nixie hooks (brown on orange), the build's slips (pale grey on pale green), the 9:16 manual table (108.5, brown on cream) and 232 (grey on the grey desk).

### Clean
- **Photosensitivity:** after f87b08c9 nothing is over the limit. In this render the flash meter flags only the two spots that commit fixed: the "Speed." name card (42.40–43.47, 3.5, both) and the 9:16 emergency lamps (190.97–191.97, TL, 3.5). The tubes' stutter on "It blew up anyway" (21.6–22.1) and the whiteout on "Gone" (102.47–102.63) stay under it.
- **Camera:** the motion pass finds no glitch frames and no jitter in either aspect. Its "POPs" (55.17, 134.57, 200.87, 201.50, 224.60, 238.20) are all cuts on words (30 fps strips). The 9:16 chart pan (212.1–212.3) is a smooth glide.
- **Read-along elsewhere:** the hook's gauge close (103–107), "A brake that hits the gas" (177), the AI checklist (201–229) and the kettle plate (263–274, readable in 9:16 too) are clear.
- **Clarity:** every curse is named on a lamp and shown in the room: the CRT tree for speed, the gauge's SAFE and GONE marks 59 in 10,000 apart for margins, the boiling water for "feeds itself", the cutaway rods with their red SPEED-UP TIPS for complications. The AI twin's WORSE stamp and the blank AI dial carry the comparison without a word of jargon. The end card says it plainly: "A REACTOR HAS A RED LINE. NOBODY KNOWS WHERE AN AI MIND'S IS."
- **Interpenetration:** none seen. The steering hand hovers above lever 4; the e-stop hand presses the button through the lifted guard; the OFF hand lands on its switch.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | the room, the gauge, the cutaway core, the inspection window |
| Light & material | 4 / 4 | fluorescent hall, nixie glow, phosphor, paper |
| Depth & optics | 4 / 4 | |
| Camera | 4 / 4 | holds and single moves; one 0.6 s insert |
| Type | 4 / 4 | engraved plates, the manual, the kettle plate |
| Sync | 4 / 4 | the counter, the lamps, the whiteout on "Gone" |
| Idea | 5 / 5 | two gauges: one with a red line, one blank |
| Lyrics | 3 / 3.5 | the 16:9 SIX. widows ×4 and the slip over the heading; 9:16 verse widows and a small slip |
| Clarity | 4 / 4 | |
| Style | 4 / 4 | reads as a real 1980s control room |
| (gate) Photosensitivity | pass / pass | after f87b08c9 (the render shows 3.5 at 42.4 and 191.0 P, both fixed) |

---

## No. 16 "I Don't Want to Be Alarmist" (renders in `current/` from main b139957c, both aspects; no No. 16 fix has landed since; review-c7)

**Verdict:** at Nos. 01–03's level for wit, and close to them for polish. The Tranquil's "History's Teeny Ones" (title cards, Teeny-Tone News reels, lantern slides, the toy crooner and his barbershop quartet, the hand-drawn cartoon, the poster wall) is a confident medium, and every reel sets up its story in plain words before it lands the AI point: Midgley's lead ("LEAD IN THE AIR DAMAGED THE BRAINS OF HUNDREDS OF MILLIONS OF CHILDREN"), the lifeboat nobody wanted, Chernobyl's weddings, the godfather of AI's own numbers, the two-week pause. "1 IN 100: a rocket that carries people blows up about 1 time in 100" and "WOULD YOU BOARD ONE AT 10 IN 100?" make the odds concrete. The read-along sits in a dark panel and reads in both aspects. The flash meter and the motion pass find nothing over the line. What's left is small: one sung aside out of focus, one punch-in jump cut, and the panel's two-line hand-offs.

### Defects (worst first)
1. **The sung aside is out of focus (132.3–133.1, both).**
   - "(He rounds it down 'cause others say it's less!)" is printed in the radio's dial window at the top of the frame, but the lens is focused on the gauge below, so the line is a soft orange blur until the "TO HIS CREDIT" card takes over at ~133.2.
   - It's the joke that explains why "at least ten percent" is lower than his honest guess.
   - **Fix:** in the bridge's radio shot, pull focus up to the dial window as the aside starts (or set the aside on the "TO HIS CREDIT" card from 132.3).
2. **A punch-in jump cut on the "A TEENY CHANCE" sign (184.93, both).**
   - On the hand-off from "Just a teeny chance the AI kills us, dears" to "Say ten percent…", the shot cuts from the sign to the same sign ~1.3× closer, from nearly the same angle (16:9: the sign jumps from left of frame to centre).
   - It reads as a skipped frame more than a cut.
   - **Fix:** in ch3's sign shots, either change the angle or size enough to read as a new shot (a close on the "that AI kills us all" line), or hold the first framing through both lines.
3. **The panel stacks two lines at a hand-off (82.0 L, 120.67–120.77 P).**
   - 82.0 L: "'We're safer here!' said a millionaire…" and "'You'll need a pass…'" share the panel (four lines) for a moment.
   - 120.67–120.77 P: the panel grows to three lines, then snaps back to two in one frame.
   - The shared lyric kit's panel hand-off; minor.
4. **Minor:**
   - **The whisper cards (68–70, 113–114, 203–204; both):** "(the house is on fire)" is printed deliberately tiny on a blank card. Chorus 2 pays it off by growing it to full size with "(terribly sorry to mention it)", but in choruses 1 and 3 a first-time viewer sees an empty card for ~3 s. Fine as the joke; consider letting chorus 1 grow it too, so the gag lands the first time.
   - **14.0 (both):** "(A TEENY ONE.)" is a 6 px caption on the black card, the same gag. It works.
   - **Not checked:** the crooner's mouth against the words at 30 fps (16.txt's crooner clips cover it).
   - **Unsung-word contrast (the shared-kit item):** barely shows here; the dark panel keeps the grey unsung words readable. Weakest at the panel's fade-ins (45, 90, 195).

### Clean
- **Photosensitivity:** the flash meter is ≤1.5 in every region in 16:9 and ≤2.0 in 9:16 (centre, 108.27, the fire). The press flashbulb (35.13), the Chernobyl flash (118.83 P) and the cartoon's "no second ship" burst (172.1) are single flashes.
- **Camera:** the motion pass finds no jitter and no glitch frames. The fast moves it lists are designed: the lantern slides sliding in (52.8–53.1, 53.8–54.1), the cartoon ship sailing (166.3–166.5) and the thought cloud's grow (159.6–160.2 P). The cameras on the crooner and the poster wall hold or make one slow move.
- **Read-along:** the dark panel with its bouncing dot reads at phone size (30.5 P, 126.5 P). "THEN HE GOT LEAD POISONING… FOR THE SECOND TIME!" is readable in both aspects (38.6).
- **Clarity:** each reel's title card says its year and story in plain words; the gauges label "THE READING" against "SAID ALOUD", so the gap between what people believe and what they say is a picture. The end wall says the moral: "THE HOUSE IS ON FIRE. IT'S NOT ALARMIST TO SAY SO."
- **Interpenetration:** none seen at 1 fps. The crooner's megaphone and gauge stay in his hands; the cartoon's lines stay on their figures.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | the theatre, the crooner, the radio, the poster wall |
| Light & material | 4 / 4 | sepia film, the spot, fire on the backdrop |
| Depth & optics | 4 / 4 | one aside out of focus (132.3) |
| Camera | 4 / 4 | holds; one punch-in jump cut (184.9) |
| Type | 5 / 5 | title cards, the Evening Understatement, the lantern slides |
| Sync | 4 / 4 | |
| Idea | 5 / 5 | history's "teeny" risks, sung by a man too polite to shout |
| Lyrics | 4 / 4 | the panel's stacked hand-offs |
| Clarity | 4 / 4 | the whisper card only pays off in chorus 2 |
| Style | 5 / 5 | reads as a real 1920s–50s picture-house programme |
| (gate) Photosensitivity | pass / pass | ≤1.5 / ≤2.0 |

---

## No. 17 "Ladder in the Dark" (renders in `current/` from main b139957c, both aspects; 2297f355's photosensitivity fix landed after this render; review-c7)

**Verdict:** close to Nos. 01–03. A rainy night city of neon signs is a strong, buildable medium, and the ladder metaphor is set up in plain words before it's used: "EVERY RUNG UP, A SMARTER AI", the payout signs multiplying by five, the DANGER plate ("THE TOP RUNG EXPLODES. IT KILLS EVERYONE ON EARTH"), the boss's "80% SURE I CAN TAME IT" flipped to "1 IN 5 IT KILLS EVERYONE", the FATAL RUNG CALCULATOR, "ONE LAB: NO MORE RACE / STILL CLIMBING", EASY CALL against HARD CALL: WHEN?, and the lit windows of ordinary homes before the last NOTICE. The cameras hold or glide; the motion pass finds no jitter. What's left is small: one lyric tag over an explanatory plaque, the plaque itself too small elsewhere, a widow, and the climber's one-frame rung jump on "fast".

### Defects (worst first)
1. **16:9: the lyric tag covers the "our arithmetic" plaque (164.5, L).**
   - In the final chorus, "CLIMB CLIMB, NOBODY KNOWS WHERE THE LADDER ENDS" lies across the right half of "PAST RUNG 4: ×5 AGAIN (OUR ARITHMETIC; THE BOOK STOPS AT RUNG 4)".
   - That plaque is the film's honesty note (the payouts past rung 4 are our own ×5, not the book's), and 16:9 never shows it whole and readable: at 98.5 its type is ~11 px, at 128.0 ~8 px at the frame edge, and at 164.5 it's covered. 9:16 reads it at 164.5.
   - **Fix:** in the final chorus's 16:9 lyric hook, move the tag below the plaque (or to the left half), or frame the plaque left of the tag.
2. **16:9: "BILLION" alone on line 2 (156.4–159.5, L).**
   - The final chorus moves the tag into a narrow box over the payout signs: "CLIMB CLIMB, TWO-FIFTY / BILLION". At 159.0 the outgoing and incoming lines also share the box.
   - **Fix:** a wider tag there, so each "Climb (climb)…" line fits on one line as in the first two choruses.
3. **The climber's neon figure jumps a whole rung in one frame on "fast" (79.23→79.27, both).**
   - "So it's my duty to get there first, fast": the 80% boss's figure snaps up a rung between two frames and the frame shifts with it (the motion pass's 104 px one-frame shift in 9:16).
   - Animated neon does flick between poses, but a whole-rung jump of the figure and the view together reads as a pop.
   - **Fix:** keep the camera off the figure's pose slot (ease it on the figure's smoothed height), and let the figure flick through an in-between pose.
4. **Minor:**
   - **9:16 142.0–143.0:** the "STILL CLIMBING." plate under the ONE LAB notice pulses on and off; the flash meter reads 3.0 in the centre from 142.07 (BL/BR 2.5): at the limit, not over. Steadier, or slower, pulses would bring it under.
   - **0–6.5 (both):** the open is near-black for six seconds (a red light and an unlit AI CORP sign). Fine as the "dark", but long before the first image reads.
   - **Unsung-word contrast (the shared-kit item):** mild here; grey caps on the dark tag stay readable (128.0). Weakest where the tag fades in over the bright payout signs (156–162).

### Clean
- **Photosensitivity:** after 2297f355 nothing is over the limit. In this render the flash meter flags only the "$" coin on "hear the money ring" (61.27–62.27, centre, 3.5, 16:9), the spot that commit fixed. Full frame ≤0.5 in both aspects; 9:16's highest region is item 4's 3.0.
- **Camera:** the motion pass finds no jitter and only two designed blends per aspect (82.27, 98.17, 163.17 P). Its other "POPs" (54.37, 107.33, 110.50, 175.90, 8.60 P) are cuts between still shots, on words. The 9:16 push to the AI CORP sign (9.9–10.2) is quick but eased.
- **Read-along:** the caps tags read at phone size in 9:16 (35.5, 98.5, 164.5 P); the two-line verse tags in 16:9 are clear (128.0).
- **Clarity:** the payout signs make "five times more" a picture, and the FATAL RUNG CALCULATOR spinning to "257,000 AI CHIPS?" shows "nobody can do that sum". The end NOTICE says it in plain words: "NOBODY KNOWS WHICH RUNG IS THE LAST. CLIMB DOWN: STOP BUILDING SMARTER AI."
- **Interpenetration:** none seen. The climbers stay on their rungs; the signs hang clear of each other.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | the ladder towers, the payout signs, the ONE WORLD LAB ring |
| Light & material | 5 / 5 | neon in rain, bulbs, wet reflections |
| Depth & optics | 4 / 4 | |
| Camera | 4 / 4 | holds and glides; the 79.27 rung pop |
| Type | 4 / 4 | the payout bulbs, the plaques, the NOTICE |
| Sync | 4 / 4 | the payouts and "boom" on the words |
| Idea | 5 / 5 | a ladder in the dark where the top rung blows up |
| Lyrics | 4 / 4 | the 16:9 BILLION widow and the tag over the plaque |
| Clarity | 4 / 4 | 16:9 never shows the arithmetic plaque readable |
| Style | 4 / 4 | reads as a real neon district at night |
| (gate) Photosensitivity | pass / pass | after 2297f355; 9:16 at the limit (3.0) at 142.07 |

---

## No. 18 "Shut It Down" (renders in `current/` from main b139957c, both aspects; 94f5cb02's laughing crowd landed after this render; review-c7)

**Verdict:** at Nos. 01–03's level for idea, and close for polish. A night stadium whose card stunt spells out the argument is a perfect, buildable image for a rally song: SHUT IT DOWN!, the WHEN? / WHO? / US mosaics, the world map with every AI chip ringed, THE TREATY signed in cards, "FOR IMMEDIATE RELEASE" crumbling, "NINE. UNWATCHED: ILLEGAL", "WE'D RATHER LIVE", and the scoreboard keeping count from WATCHED 0 / UNWATCHED 24 to FULL TIME: "EVERY AI CHIP WATCHED. EVERY NATION SIGNED. IT ONLY WORKS IF EVERYONE HOLDS UP THEIR CARD." The ticket's AFTER THE RALLY checklist turns the spoken outro into something to take home. The cameras hold or make one slow move; the motion pass finds no jitter. What's left is one exposure pop, a couple of widows and dim unsung blocks on the dark stands.

### Defects (worst first)
1. **The whole frame brightens in one frame (166.23→166.27, both).**
   - On "Not a pause", in the "PAUSED / BACK SOON" card shot, the stands, the red crowd and the cards all jump paler in one frame and stay that way (luma +34 at 1/4 size): it reads as an exposure pop, not a light cue.
   - **Fix:** in `src/cinema/songs/shut/`, the chorus 3 PAUSED shot's light or fog: ease the change over ~0.3 s, or start the shot at its final exposure.
2. **The 9:16 tags strand a word (131.0 P; 16:9 75.7).**
   - 131.0 P: "YOU DON'T HAVE TO AGREE ON ROBOT / WAR".
   - 72.3–76.1 L: "WORLD WAR TWO: SIXTY MILLION SERVED, SIX / HUNDRED THOUSAND PLANES" splits "six hundred" across the break.
   - **Fix:** a narrower `width` for those tags (break after "AGREE" and after "SERVED,").
3. **The unsung word blocks are dim on the dark stands (both).**
   - The stencil tags set the unsung words as grey blocks; over the night sky and the unlit stands (bridge 124.9–139.7, "If not now, then when?" 40.4 P, 92.3 L) the line can't be read ahead.
   - The shared-kit unsung contrast; locally, a lighter block for the unsung words.
4. **Minor:**
   - **75.67 L:** the cut from the scoreboard to the aerial lands mid-word on "planes" (the motion pass's 244 px "POP" is that cut). Fine, but it's the one cut off a word start.
   - **182.6 P:** the ticket's AFTER THE RALLY list is ~10 px tall in 9:16; the spoken lyric carries each item, so it reads.
   - **104.33–104.63 P:** a 0.3 s cross-fade into the chorus 2 aerial; designed, just slower than the film's other cuts.

### Clean
- **Photosensitivity:** the flash meter is ≤1.5 in every region in both aspects (16:9 BL from 139.90, centre from 47.97). The floodlights coming on and the card flips never strobe.
- **Camera:** the motion pass finds no jitter and no glitch frames; the blends are designed fades (124.83–124.97 into the bridge, 140.77, 166.30). The aerials and the slow pushes on the card stunts are calm. 49.83 is a cut from the ticket to the world map on "means you".
- **Read-along:** the stencil word blocks are big and readable at phone size (46.0 and 131.0 P); the scoreboard's own words ("NO MIRACLE NEEDED · NOT EASY. JUST EVERYONE.") read in both aspects.
- **Clarity:** every policy line is drawn: chips ringed on the map for "where we can see it", the treaty signed in cards, the garage with nine chips, "DO NOT PUBLISH" over the recipe, CATS/DOGS and PINEAPPLE ON PIZZA? for "you don't have to agree on anything". A layperson leaves knowing what the song asks for.
- **Interpenetration:** none seen. The cards stay in the fans' hands; the ticket's thumbs hold its edge.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 4 / 4 | the stadium, the scoreboard, the crowd |
| Light & material | 4 / 4 | floodlights, card stock, night sky; one exposure pop |
| Depth & optics | 4 / 4 | |
| Camera | 4 / 4 | holds, aerials, slow pushes |
| Type | 5 / 5 | the card-stunt lettering, the flip scoreboard, the ticket |
| Sync | 4 / 4 | the stunts flip on the words |
| Idea | 5 / 5 | the argument spelled out by a stadium, one card each |
| Lyrics | 4 / 4 | dim unsung blocks on dark stands; two widows |
| Clarity | 5 / 5 | every policy line is a picture |
| Style | 4 / 4 | reads as a real card stunt under floodlights |
| (gate) Photosensitivity | pass / pass | ≤1.5 / ≤1.5 |

---

## No. 15 "Lead into Gold" (renders in `current/` from main b139957c, both aspects; 22ae7ddd's photosensitivity fix landed after this render; review-c7, a lighter pass: 1 fps sheets of both aspects, the flash meter and motion pass over both whole films, full-size frames at four spots, no 30 fps strips)

**Verdict:** close to Nos. 01–03, and one of the wittiest. A candlelit pop-up storybook is a superb, buildable medium (engraved plates, paper figures on tabs, a pop-up town and furnace, the "HOW GOLD IT LOOKS" dial), and the parable is told so a layperson can follow it: the King's decree ("Whosoever trieth & faileth shall hang, and his whole Towne with him"), the brother sure he's close, the sister's "THE PRINCIPLES OF ALCHEMY, which prove that it CANNOT be done: (The Author hath found none.)", the dance of death "TO THE KING'S PRIZE". The turn to AI is explicit: "Chap. II: Of the new alchemists, who make not gold but minds", THE KEYNOTE's promises, the rocket that "is all of us", "THE BILL" for the atom smasher's gold, and the new alchemists' dial reading "HOW SAFE IT LOOKS". The motion pass finds no jitter and no pops. What's left is the read-along's banner: widows and pale unsung words on cream.

### Defects (worst first)
1. **The cream banner strands words and its unsung words are pale (both aspects).**
   - Widows: 16:9 6.5 "Whoever turns lead into gold gets a / fortune."; 16:9 124.5 "Five hundred years later, the alchemists aren't making / gold."; 9:16 160.5 "…say the risk's just ten or twenty / percent!"; 9:16 204.5 "…at a cost far more than / it's worth".
   - The unsung words are pale grey (or pale rose, pale blue for the keynote's voices) on the cream banner (124.5, 133.5 P, 160.5): a first-time viewer can't read the line ahead of the voice. The shared-kit unsung contrast, and among its worst cases, light on light as in No. 13.
   - **Fix:** a narrower banner `width` where the last word strands (`src/cinema/songs/gold/` lyric hooks), and a darker unsung ink for the banner voices in `look.ts` (a mid sepia, ≈ #8a7a66, instead of the pale grey).
2. **Page-turn glare washes out the banner (84.0, 110.0, 16:9; 34.0 P).**
   - As a leaf turns toward the candle, the page flares white and the banner fades with it for ~0.5 s ("Why are you so sure I'll fail?" at 84.0; "I have to go first!" at 110.0).
   - Minor, but each time it's on a sung line's first words.
   - **Fix:** hold the banner at full opacity through the turn, or delay the turn until the line's first word has landed.
3. **Minor:**
   - **The "dance of death" plates (59–71, 111–122, both):** the skeleton leading the townsfolk "TO THE KING'S PRIZE" is a strong image, but the label is small at 9:16 phone size; the lyric "There is no winner but Death" carries it.
   - **The end page (221–227, both):** "LEAD CAN TURN TO GOLD. THE ALCHEMISTS WERE NEVER CLOSE. NEITHER ARE THE AI MAKERS." is ~9 px tall in the 16:9 wide and sits in a dim corner of the frame; a slow push to the page would let it be read.
   - **Not checked:** 30 fps strips of the paper figures' hands and the page turns' contact (the riffle's leaves against each other).

### Clean
- **Photosensitivity:** after 22ae7ddd nothing is over the limit. In this render the flash meter flags only the two spots that commit fixed: ch1's turn to the dream (51.70–52.70, centre, 3.5, both) and the riffle (206.87–207.90, top-left, 3.5, both). Everything else is ≤2.0.
- **Camera:** the motion pass finds no jitter, no rigid jumps over 40 px a frame and no pops in either aspect; its many "blends" are the page turns and the candle's flicker on the paper. The cameras hold on each spread or make one slow push.
- **Read-along:** the banner is big enough at phone size in 9:16 (6.5, 133.5, 204.5 P), and the two voices' colours (brother red, sister black, the keynote's blue) make the duet easy to follow.
- **Clarity:** every step of the parable is on the page in plain words, and the AI turn is stated outright (CHAP. II, "THE KEYNOTE", "HOW SAFE IT LOOKS"). THE BILL makes "at a cost far more than it's worth" concrete: 27 km of tunnel, over 4 billion Swiss francs, 29 trillionths of a gram of gold.
- **Interpenetration:** none seen at 1 fps. The figures stand on their tabs; the pop-ups fold flat into the gutter as the pages turn.

### Rubric (16:9 / 9:16)
| row | score | notes |
|---|---|---|
| Form | 5 / 5 | the pop-up town, the furnace, the rocket, the keynote stage |
| Light & material | 5 / 5 | one candle on paper, engraving, the window's shadow |
| Depth & optics | 4 / 4 | |
| Camera | 4 / 4 | holds and slow pushes |
| Type | 5 / 5 | the decree, THE PRINCIPLES OF ALCHEMY, THE BILL, the errata |
| Sync | 4 / 4 | |
| Idea | 5 / 5 | a fairy tale about alchemists, and then the new alchemists |
| Lyrics | 3 / 3 | pale unsung words on the cream banner; four widows; glare on turns |
| Clarity | 5 / 5 | |
| Style | 5 / 5 | reads as a real antique pop-up book by candlelight |
| (gate) Photosensitivity | pass / pass | after 22ae7ddd (the render shows 3.5 at 51.7 and 206.9, both fixed) |

---
