# Reviews of full-r12 (fb3dd3fc), 2026-10-22

Reviewer agents made no code edits. review-r12-a owns this file except the 9:16 section below.

## 16:9 and the window-2 landings (review-r12-a)

Scratch: `<A>` = /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/d6437f05-53be-47e5-93dd-d226406cfa9e/scratchpad/review-r12-a (`strip2.sh` before/after strips, `fd.sh` an ffmpeg frame-difference scan; strips in `<A>/strips`, stills in `<A>/stills`). The machine ran at load 500-760 under the two render queues, so everything here is from frame strips, not real-time playback.

### 1. Window 2's landings from their clip pairs (before vs after, full size)

A whole-frame and a cropped frame-difference scan of every pair shows no new one-frame jumps: the only spikes are the cuts, at the same frames before and after (06's LOOK_CUT moves its cut from 8.13 to 7.20, as intended).

- **9-th, 01 31.47 (a9d11486 LEAD.th, TH_RISE): one frame later, no new jump; the shape is still review-r12-c's fault (face).** The tongue for "The" now shows from 31.57, one frame later than before (31.53), for 5 frames, still about 3 frames ahead of the voice. I first read it as a passable TH at speed; review-r12-c's taller crop with the audio wave shows the jaw drops to a vowel-sized opening with the tongue flat on the lower lip, which is the fault to fix (their item, routed to face). 30.80-31.27 is identical before and after (the pink band at 30.83-30.90 is face's measured rest-tongue item). `<A>/strips/th-mouth.jpg`, `<A>/strips/th-early.jpg`.
- **9-turnsit, 14 13.6-17.5 (d6433ae5 TURN_SIT): better.** In June's close at 14.20-14.60 her eyes were pinned in the outer corners (a side-eye); now they rest near the middle with a small glance, and the head carries the turn. The wide from 14.70 (the walk and the sit) is the same, with no new motion. `<A>/strips/turnsit-face.jpg`, `<A>/strips/turnsit.jpg`.
- **9-standarms, 15 4.8-8 (79b72fdb STAND_ARMS v6): natural, no pops.** Felix's hanging arms are relaxed, palms in, and the local (arm-crop) difference scan is the same as before frame for frame. The only visible change: at the clip's start his near hand eases down from the counter edge to hanging over 4.80-5.03 (7 frames, smooth; before, it was hidden behind his body). `<A>/strips/standarms.jpg`, `<A>/strips/standarms-start.jpg`.
- **9-laughglow, 19 49.8-53 (86fd170c LAUGH_GLOW): better, natural.** Out of the laugh (51.10-51.40) the lids now sit a little lower and the brows come in lower and flatter; the startled wide-eyed look with white above the iris is gone, and she reads warm. The laugh itself (50.70-51.00) is the same. No new jumps. `<A>/strips/laughglow.jpg`.
- **9-fvw, 07 28.7 "if we" and 17~china 1.2-2.8 (7845eb02 FV_W): better.** In 07 the f's bite holds at 28.63, then the lips round into a small W for 2 frames (28.67-28.70) before the vowel opens at 28.73; before, the bite went straight to a flat "ee". In 17~china the change is a frame or two of rounding after the bite (1.80-1.87), hard to see at Felix's size; no new fault. `<A>/strips/fvw07.jpg`, `<A>/strips/fvw17.jpg`.
- **9-lookcut, 06 5.5-9.5 (8cf13715 LOOK_CUT): as described.** About 0.3 s of Felix's turn (6.80-7.17), then the homework insert from 7.20; the back of his head no longer fills 7.2-8.1. No jump before the cut. `<A>/strips/lookcut.jpg`.
- **9-loud (4873bc75):** the director already compared all three pairs; item 3 below checks fresh lines instead.
- **The 19 28-34 far iris (c555bd4e EYE_FAR.read), full-r11 against full-r12: fixed.** In r11 June's far iris sat in the outer corner of its opening with white on the inner side (the mild wall-eye); in r12 it sits nearer the middle at every sample from 28.0 to 33.5, so both eyes read as looking at the same thing. No new motion. `<A>/strips/19-fareye.jpg`.
- **FV_W in 19 at 44.13 (full-r12):** the lips hold a small round W for 2 frames (44.13-44.17) where r11 went straight to an open mouth. `<A>/pops/book-19-1324.png`.
- **In full-r12's finished films:** 01 31.5's TH matches the after-clip (`<A>/stills/th-r12-check.png`).

### 2. Pop scan, full-r12 16:9 against full-r11 (as the films finish)

Method: `<A>/popscan.py` (4x3 blocks) and `<A>/popscan2.py` (8x6 blocks, finer): every frame-to-frame difference at 160x90 per block; a one-frame jump is a block whose difference is over 4 (of 255) above, and 2.5x, both neighbours'; a cut is a whole-frame difference over 22. A jump is NEW when r11 has none within 2 frames. Every NEW flag is looked at as 4 frames of r11 over r12 at full size (`<A>/popview.sh`, stills `<A>/pops/<film>-<frame>.png`, sets `<A>/pops/s2.jpg`-`s5.jpg`). Results per film: `<A>/ps2-<film>.txt`.

| film | cuts r12/r11 | cut changes | NEW flags | what they are |
|---|---|---|---|---|
| 01 | 24/24 | none | 59.50, 59.67 | mouth opening on a syllable, the same shapes as r11 (r12 closes one frame tighter at 59.47) |
| 02 | 12/12 | none | none | |
| 03 | 14/14 | none | 29.67 | mouth opening, same as r11 |
| 04 | 9/9 | none | 36.10 | a blink, same as r11 |
| 05 | 13/13 | none | 60.00 | a blink, same as r11 |
| 06 | 10/10 | 8.13 -> 7.20 (LOOK_CUT, intended) | 19.23, 27.40 | background move behind Felix and the pencil cup, identical to r11 (r11's was just under the threshold) |
| 10 | 17/17 | none | 40.83, 66.33 | a closure and a pucker, same as r11 |
| 11 | 9/9 | none | 21.47, 38.73 | mouth shapes, same as r11 (see the note below) |
| 12 | 9/9 | none | none | |
| 13 | 12/12 | none | 8.80 | a smile's closure, same as r11 |
| 14 | 9/9 | none | 2.50 | a head turn, same as r11 |
| 15 | 14/14 | none | 41.50 | mouth closing, same as r11 |
| 07 | 10/10 | none | none | |
| 08 | 10/10 | none | none | |
| 09 | 6/6 | none | 10.13, 29.37 | a mouth shape; June's arm at the table with its motion blur, same as r11 |
| 09b | 0/0 | none | none | |
| 16 | 11/11 | none | none | |
| 17 | 10/10 | none | none | |
| 18 | 10/10 | none | 4.53-5.63, 50.97, 53.9-55.1 | Felix's hand passing the pencil cup on the sill (motion blur), and a one-frame shimmer on the sill's surface at 5.63 that r11 has too; a mouth; the sill's light at the window. Same as r11 (`<A>/pops/s6.jpg`, `<A>/stills/18-5.6.jpg`) |
| 19 | 15/15 | none | 40.80, 44.13 | mouth shapes; 44.13 is FV_W's new W |

**No new one-frame jumps in all 20 main films (00-19 and 09b).** The scan does see the four r11 jump cuts, and all four are gone in r12: 10 72.60, 11 24.33, 13 66.13 and 67.83 flag only in r11 (the keeper's 70bd09d5 holds). 00 is 6.5 s with no flags.

Notes (pre-existing, not new, for face's list at low priority):
- 11 38.70 -> 38.73: a wide-open mouth drops to a small pucker in one frame (r11 the same). At speed it's a fast W.
- 11 21.47-21.50: r12's opening reads as a flat black slot where r11 showed the tongue's red. Very subtle; `<A>/pops/book-11-644.png`.

### 3. LOUD on 7 more normal lines (full-r11 against full-r12, 16:9)

Lines whose tags fall in lipsync.ts's base mood (not quiet, hushed or intense), June and Felix, none of the three the director already compared. Each is a mouth crop at 15 fps, r11 above r12, with the word times from the timing JSON (`<A>/strips/loud-*.jpg`), plus a numeric r11-r12 difference inside the same crop (`<A>/abdiff.sh`).

| film, time | line | result |
|---|---|---|
| 02 31.70-35.00, Felix | "And smarter than us? We're the smartest thing there is." | same as r11; SMAR-, US, SMART-, THING and IS all open wide |
| 03 45.70-48.00, Felix | "It's still just predicting the next word." | same as r11 (crop difference at the encode-noise floor, max 2.2 of 255) |
| 03 25.80-30.40, June | "Billions of random numbers. Show it some text, it guesses the next word." | same; BIL-, RAN-, NUM-, SHOW, TEXT, GUESS- and WORD open on their vowels |
| 04 7.20-9.90, June | "Does your thermostat want the room at seventy?" | same as r11 (see the note) |
| 04 41.90-46.50, Felix | "It's still a machine that solves problems. Without wanting anything at all." | same; -CHINE, PROB-, WANT-, AN- and ALL open, the W's pucker |
| 10 11.20-14.60, Felix | "A job offer. Building an AI smarter than people." | same as r11 (noise floor, max 2.2) |
| 13 6.50-11.50, Felix | "That was one story. Every big technology was dangerous. Planes crashed." | same; EV-, BIG, -NOL-, DAN- and PLANES open wide |

**LOUD is not making normal lines mumbly.** On these 7 lines r12's mouths match r11's frame for frame within a hair; stressed vowels still open more than their neighbours, and closures and puckers are unchanged. LOUD's effect is too small to see on ordinary lines, which matches the director's 01 10.3 check.

Note (pre-existing, both renders, face, low priority): in 04 7.74-8.10 "THER-mostat", the stressed THER opens for only one frame, with the tongue out for the TH, and "-mostat" stays small until "-stat" at 8.20. It's a little under-opened for a stressed syllable in a close; at speed it reads fine. `<A>/strips/loud-04-thermo.jpg`.

Where LOUD does show (from item 4's change map): it shrinks unstressed syllables, which is right. At 02 16.80-16.90, the unstressed "a-" of "away" is now a small opening instead of a wide one, and the stressed WAY (17.03-17.20) opens exactly as wide as in r11. `<A>/strips/02-away.jpg`.

### 4. Whole-film watch, full-r12 16:9 (as the films finish)

Method: 2 fps contact sheets per film (`<A>/sheet.sh`; `<A>/sheets/r12-<film>-NN.jpg`, 8x6 cells of 320x180, cell k of sheet NN is t = ((NN-1) x 48 + k) / 2 s). Since review-r11 already watched r11 whole, I also mapped exactly where r12 differs from r11 (`<A>/chg3.py`: the r11-r12 difference in 32x18 blocks per frame; spans over 14 of 255 with their peak block; `<A>/chg3-all.txt`), and looked at every large span as r11-over-r12 strips at 4-15 fps (`<A>/strips/b-*.jpg`, `<A>/pops/c01.jpg`, `c02.jpg`, `c03.jpg`).

**What changed between r11 and r12, and how it reads (films 01-08, 10-16):**
- **Mouths (LOUD, FV_W, TH):** many 1-6 frame spans on every speaking film; the mouths are a little smaller on unstressed syllables and otherwise the same. Natural.
- **Hanging arms and hands (STAND_ARMS):** standing figures' free hands in 01 (June at the box, 30.8-36.0), 03 (Felix's free hand while he holds the sandwich, 0-8.7, 37.6-40, 45.6-52.2), 06 (15.5-19.8, 29-30.7, 34.9-36.7), 08 (1.8-6.2, 24.3-27.0, 41.5-45.4), 10 (6.8-17.3), 13 (23.5: Felix's free arm now hangs straight at his side instead of bent at the hip) and 15. Each is a slightly different, relaxed hand or arm pose; no jumps, no hands through bodies or props. Natural.
- **Sits and turns (TURN_SIT):** 04 1.0-1.5 (Felix sits with the mug), 14 12.8-15.7, 16 6.4-7.1 (June's turn). The head carries the turn and the eyes stay inside their reach; natural.
- **Cameras:** 06's shorter close (1.70-7.20) now pushes in over a shorter shot, so the framing drifts apart from r11's smoothly over 1.8-7.0 s (no jump), and the homework insert starts at 7.20; 10 70.9-74.1, 11 22.6-26.0 and 13 63.9-69.4 are the four restored reaction cuts, now gone from 16:9 (smooth, as the keeper said).
- **08, 09, 17, 18, 19:** the same kinds of change: mouths; hanging hands and arms at the window and the counter (08 1.8-6.2, 24.3-27.0, 41.5-45.4; 18 3-6.3, 22.8-25.1, 37.8-38.1, 51.4-56.3); sits (09 1.2-1.5); June's softer eyes after the laugh (19 51.3-51.5). All natural. `<A>/chg3-b.txt`, `<A>/strips/b-18*.jpg`.
- **13 6.9 (over Felix's single):** June's foreground head shows a little more at the left edge in r12 (a soft dark hair shape about 50 px wide). Harmless.

**01, watched whole at 2 fps (and the moments above at full size): clean.** Notes:
- **01 41.0-45.0, June's talking close (review-r12-e's "sleepy or sly" lids at 42.2-43.1):** r12 is identical to r11 here, so it's not new. Her upper lids sit over the top third of the iris from 42.2 to 44.4 while she says "My job was making sure..." (tagged "quietly, voice tight, holding it together"). In these crops it reads as tired and holding back rather than sly, so it fits the line; a face call whether to lift them a little. At 43.80-44.00 one lid shows the pale lid-shell band across the iris for 2 frames as it lowers (the known face-lid-taper item). `<A>/strips/01-lids.jpg`.
- 01 96.5-100.5, the glass insert: a hand on the glass and a second hand's blurred fingers at the right edge; the same as r11 (review-r11-port's blurred-sleeve note, 16:9 too).

**02-16, watched whole at 2 fps (sheets), with anything doubtful at full size against r11: clean, nothing new.** Every shot holds a still camera; the faces are soft and round, eyes and lids calm, and nobody passes through furniture or props. Notes, all the same in r11 (so not caused by window 2's landings):
- **June's heavy upper lids on dry or tired lines** (02 22.0, 04 24.5, 01 42.6): the lids sit over the top third of the iris for a second or two. At full size it reads as a dry, deadpan look that fits those lines; with review-r12-e's "sleepy or sly" note at 01 42.2 it's one face call (owner face): whether to cap how low a non-blink lid rests on lines that aren't tagged tired. Stills `<A>/stills/june-lids.jpg`.
- 06 7.2-15.3: the homework insert now holds for 8 s (LOOK_CUT moved its start 0.9 s earlier) with only June's voice over it ("Ada's homework. Primes..."). It's the explanatory beat of the scene and the camera drifts slowly, so it's fine.
- 10 30.5-31.5: Felix's turn from Okafor at the door toward the lens in the door wide (acting's CHEAT_BACK item, still open, unchanged).
- 11 43.5-47.5: Felix's phone close looking down, lit from below; reads as reading the phone (PICK_PITCH; identical to r11). `<A>/stills/11-phone.jpg`.
- 14 34.5-35.5: Felix's quick head turn away (acting's open "look pacing" item, unchanged).
- 15 15.0: the cut lands on Felix's bowed head, which lifts by 16.0 (as r11).

**17, 18, 19 (and 09, 09b), watched whole at 2 fps: clean, nothing new.** 18's 16:9 opening wide and Felix at the window, June's smiling close at 14.5-16.6 (SEAT_TWIST.reach: her eyes off the corners) and 19's laugh at 50-51 with the softer eyes after it all read natural. 19 28-34's far iris is fixed (item 1). 17's June close at 15.9-25.0 has the same lid height as r11 on a "quiet, tired, steady" line (fits).

**Item 4 for the 20 main films in 16:9: no new faults.** Nothing unnatural that r11 didn't already have, and every r11-to-r12 change I could find reads as intended. The open items it touched are already routed (CHEAT_BACK 10 30.5-31.5 and 14 34.5's look pacing to acting; the TH at 01 31.5 and the resting lids to face).

### 5. The 15 side scenes in 16:9 (review-r12-d's item 1, left at its wrap)

All 15 are complete in full-r12 (durations equal to full-r11's, no render writing them). Each got the same pop scan and r11-to-r12 change map as the main films, and a 2 fps watch (`<A>/ps2-book-NN~*.txt`, `<A>/chg3-book-NN~*.txt`, sheets `<A>/sheets/r12-book-NN~*-01.jpg`, pop stills `<A>/pops/side1.jpg`, `side2.jpg`).

**Clean: no new one-frame jumps, no cut changes, nothing unnatural.**
- Pop scan: cuts identical to r11 in all 15. The new flags (01~why-quit 8.57, 03~look-inside 12.50, 06~learn-values 7.93, 07~a-little-care 12.77, 09~speed-limits 11.63, 15~the-cures 9.60, 16~the-number 7.43, 18~enforce 16.40) are all mouth shapes or a blink, the same as r11 frame for frame (r12 a hair smaller on some).
- What changed from r11: mouths; hanging arms (STAND_ARMS) in 03~look-inside 8.5-12.1, 06~learn-values 16.6-18.4, 13~ai-checks-ai 0-4.3 and 18~enforce 0-3.1 (Felix's arms now hang at his sides at the window instead of a hand at the hip); 14~warning's new single at 11.57-13.23 (Felix's face frontal and warm, over June's soft cardigan shoulder, `<A>/stills/14w-12.jpg`). All natural.
- 04~real-case and 11~balance have no visible change from r11.
- 06~learn-values' 16:9 opening wide (0-4.8, 13.2-15.6) has two small standing figures at the back of the room with the table in front; it's identical to the live release (`<A>/stills/lv-live-r12.jpg`), so not a regression (the keeper's ecd4ee45 fixed the 9:16 one).
- The 9:16 side scenes are in review-r12-b's section (it covers all 36 in 9:16).

**Live | r12 on 8 side-scene moments (review-r12-d's item 2, 16:9; the live release renders `out/scenes/<id>_1920x1080.mp4`, same scene time):** `<A>/live/lvn1.jpg`, `<A>/live/lvn2.jpg`.
- **Better than live:** 14~warning 12.0 (Felix now looks at June, over her shoulder; live read as a sideways glance with the irises in the corners); 16~the-number 9.0 (one small hand beat instead of both hands up mid-line: calmer).
- **Same as live (face, framing, light):** 01~why-quit 10.0, 07~a-little-care 9.0, 09~speed-limits 4.0, 13~ai-checks-ai 7.0, 15~the-cures 10.0, 17~china 6.0. The faces are the same soft, round shapes as live, and the cameras frame identically.
- **Worse than live:** none found.

## 9:16 (review-r12-b)

Scratch: `<S>` = /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/d6437f05-53be-47e5-93dd-d226406cfa9e/scratchpad/review-r12-b (`sheet.py` = review-r11-port's, with `pp` mode: r12 port left, r11 port right; strips in `<S>/i1`, `<S>/i2`, `<S>/i3`).

**Summary (all 36 phone cuts of full-r12 at fb3dd3fc, watched against full-r11-port): no blockers and no regressions.** Every keeper window-2 9:16 fix holds in the full render. The pop scan finds no new jumps. At 2 fps the speaker is in frame at every line, except deliberate reactions and pre-laps that are the same as r11. The known settles (06 1.70, 08 1.70, 10 33.23) are about 3 motion-blurred frames of the subject finishing a move at the head of the shot, the same as r11, and I agree with leaving them.

Routed (none blocking, all unchanged from r11):
- **keeper (optional):** 08~air-gap 3.4-10.9, where June speaks as a small figure under the lampshade (`<S>/i3/08ag-pp.jpg`); 05 44.5-46.4, where June speaks seen from behind in the wide (`<S>/i3/05-43-pp.jpg`); 06 7.20-15.53, where the homework insert now holds 8.3 s over June's whole line (`<S>/i3/g-book-06-01.jpg`).
- **acting (already on its list):** 14 34.5-36.0, Felix's look away after his line reads as the back of his head in 9:16 (`<S>/i3/14-35s-pp.jpg`). For 06 1.70, starting the head turn 3 frames earlier would remove the jolt (`<S>/i3/06-1.70-settle.jpg`).
- **face, body:** nothing from 9:16. 19's far iris (c555bd4e) reads well at 9:16 size (`<S>/i3/19-iris-pp.jpg`).
- **look note:** 05~retrain's laptop glow washes the bottom third of June's 9:16 close (`<S>/i3/05r-glow-pp.jpg`).

### 1. The keeper's window-2 9:16 fixes at their times

Read from the keeper's after-clips in out/review (540x960) where full-r12-port wasn't done yet, and from full-r12-port for 10.

- **18~enforce 0-3.13 (3fd63be6): fixed, calm.** Felix speaks facing us at the window, upright and whole; June looks up at him in the foreground. No lens stare, no jump; the camera is still. `<S>/i1/18enf.jpg`.
- **18 0-1.70 (3fd63be6): fixed, calm.** Same establish, with a slow, smooth push-in over the 1.7 s (no jitter). June's bun touches the left edge (minor, the same in 18~enforce). `<S>/i1/18.jpg`.
- **14~warning 11.54-13.24 single (f0a5cbac, a5c980bc): good.** Felix's face is frontal and warm, eyes to screen-left toward June, not into the lens and not a sideways glance. The cut in and out are clean (June's close either side), and his head has headroom. One blurred gesture frame at 11.80 (his hand coming up) is motion blur, natural at speed. `<S>/i1/14w.jpg`.
- **05~retrain 0-3.60 (ecd4ee45): fixed.** Felix is mid-right, readable, speaking with the mug; June's back of head is the foreground. Still a mid-size figure, but no longer at the edge. Still camera. `<S>/i1/05r.jpg`.
- **06~learn-values 0-4.80 (ecd4ee45): fixed.** Both standing figures are mid-frame with Felix speaking and gesturing at the right; still camera. The top quarter is dark ceiling and the lamp; acceptable for a wide. `<S>/i1/06lv.jpg`.
- **06 LOOK_CUT 7.20 (8cf13715): as described.** About 0.2 s (7.00-7.17) of the back of Felix's head as he turns, then the homework insert from 7.20, held through June's line (8.5-9.4). No jump before the cut. In the 5.5-6.5 close his cheek touches the left edge (a tight close, not new). `<S>/i1/06look.jpg`.
- **10 72.59 reaction cut, 9:16 only (70bd09d5): present in full-r12-port and good.** Felix's single, then June's close at 72.60 for her line (it starts 72.53, so 2 frames late; fine), calm, eyes off-lens. `<S>/i1/10-react.jpg`.
- **11 24.32 reaction cut, 9:16 only: present and good.** June's close from 24.33 for the rest of her line, calm. `<S>/i1/11-react.jpg`.
- **13 66.13 and 67.83 reaction cuts, 9:16 only: present and good.** Felix's medium for "One try." (66.5-67.5), then back to June's line at 67.83, clean in and out. `<S>/i1/13-react.jpg`.

No faults to route from item 1.


### 2. Pop scan, full-r12-port against full-r11-port (all 36)

Method: `<S>/pop.py` (review-r11-port's jumps.py run on both renders): ffmpeg scdet scores at 180x320; a one-frame spike is a non-cut frame scoring over 1.5 and 2.5x its 13-frame median; a spike is NEW when r11 has none within a frame. Cuts are compared within 2 frames. Per film: `<S>/i2/pop-<film>.txt` (driver `<S>/drive.sh`, log `<S>/drive.log`).

| film | spikes r12/r11 | cuts r12/r11 | new spikes | cut changes |
|---|---|---|---|---|
| 00 | 0/0 | 0/0 | none | none |
| 01 | 6/6 | 24/24 | none | none |
| 01~why-quit | 0/0 | 3/3 | none | none |
| 02 | 1/1 | 12/12 | none | none |
| 03 | 0/0 | 14/14 | none | none |
| 03~look-inside | 0/0 | 3/3 | none | none |
| 04 | 0/0 | 9/9 | none | none |
| 04~real-case | 0/0 | 3/3 | none | none |
| 05 | 1/1 | 13/13 | none | none |
| 05~retrain | 0/0 | 3/3 | none | none |
| 06 | 2/1 | 10/10 | 15.57: threshold artifact (1.506 vs r11 1.500), not new | +7.20 / -8.13 (LOOK_CUT, intended) |
| 06~learn-values | 0/0 | 5/5 | none | none |
| 07 | 0/0 | 10/10 | none | none |
| 07~a-little-care | 0/0 | 3/3 | none | none |
| 08 | 2/2 | 10/10 | none | none |
| 08~air-gap | 0/0 | 3/3 | none | none |
| 09 | 0/0 | 6/6 | none | none |
| 09b | 0/0 | 0/0 | none | none |
| 09~speed-limits | 0/0 | 4/4 | none | none |
| 10 | 4/4 | 17/17 | none | none |
| 11 | 0/0 | 10/10 | none | none |
| 11~balance | 0/0 | 3/3 | none | none |
| 12 | 1/1 | 9/9 | none | none |
| 13 | 5/5 | 14/14 | none | none |
| 13~ai-checks-ai | 0/0 | 3/3 | none | none |
| 14 | 0/0 | 9/9 | none | none |
| 14~warning | 0/0 | 3/3 | none | none |
| 15 | 0/0 | 14/14 | none | none |
| 15~the-cures | 0/0 | 4/4 | none | none |
| 16 | 0/0 | 11/11 | none | none |
| 16~the-number | 0/0 | 3/3 | none | none |
| 17 | 1/1 | 10/10 | none | none |
| 17~china | 0/0 | 3/3 | none | none |
| 18 | 3/2 | 10/10 | 51.57: Felix turning after the 51.43 cut, 1.61 vs r11 1.32; same motion (see 18 below) | none |
| 18~enforce | 0/0 | 3/3 | none | none |
| 19 | 0/0 | 15/15 | none | none |

All 36 films are scanned. There are no new one-frame jumps: 06's and 18's flagged frames are explained in item 3 and are not new. The only shot-list change in 9:16 is 06's LOOK_CUT, which is intended.

### 3. Whole-film 2 fps watch (all 36)

Grids: `<S>/i3/g-<film>-NN.jpg` (144x256 a cell, 2 fps plus the first frame after each cut, the speaker under each). Anything doubtful is re-checked at 216x384 or larger against r11 (`pp` sheets: r12 left, r11 right).

- **01:** the speaker is in frame at every line except the deliberate reactions, the same as r11: June's lines over Felix's medium at 93.0-94.7 (he looks at the glass) and over the glass insert at 96.4-100.7. Felix's lean-in closes at 28-29 and his laugh at 77 come near the top edge but keep his hair in frame (same as r11). 92.07-92.33, around critic-r12's "head drop at 92.10": in 9:16 it is a cut at 92.20 to a looser framing, then a slow head lower to the glass, the same as r11, no pop. The glass insert's blurred sleeve (97-100) is unchanged from r11 (review-r11's subtle item). `<S>/i3/01-pp-a.jpg`, `<S>/i3/01-pp-b.jpg`.
- **10:** the speaker is in frame at every line but the known ones: Okafor's voice behind the door in the door wides (1.00-1.70 and 30.5-32.0; the second is CHEAT_BACK's 16:9 item, and in 9:16 it reads the same) and 46.06 (accepted). In Okafor's door close at 2.5-3.5 his lean puts the door's edge over half his face at 3.50 (staging, the same in r11). **33.23 (known settle):** at full size it is one motion-blurred frame of Felix finishing his turn, then sharp and still from 33.27. It reads as a cut on motion, not a camera drift, so leave it. `<S>/i3/10-33.23-settle.jpg`, `<S>/i3/10-okafor-pp.jpg`.
- **11:** clean. Felix's nod at 2.8-3.8 stays in frame (identical to r11, `<S>/i3/11-3s-pp.jpg`). The phone close at 44.5-50 holds the phone at his chin, under the mouth (identical to r11, `<S>/i3/11-phone-pp.jpg`). The 24.33 reaction cut lands 0.3 s into June's line (accepted, as live).
- **00, 02, 03, 04, 12:** clean. The speaker is in frame at every line. The opening wides of 03 (0-1.7, 15.7-19.3) and 04 (17.8-20.4) keep Felix small at the back while he speaks (review-r11's subtle item, unchanged). At 03 39.0 and 52.0, June's line starts 0.2-0.4 s before the cut to her, which is a normal pre-lap. In 04 48.5-50.0, June leans in toward the top edge and back on a still camera, the same as r11 (`<S>/i3/04-48-pp.jpg`).
- **05:** clean apart from two unchanged notes. Felix's medium under the lamp (1.7-10.5, 30.4-33.2) has the lampshade across the top third (review-r11's subtle item). In the wide at 43.2-47.4, June speaks for about 2 s (44.5-46.4) seen from behind, in lost profile, with her face hidden. That matches r11 and the keeper's "June's dark foreground head in 05's wide"; it is optional for the **keeper** if 05's wide is ever re-pinned. `<S>/i3/05-43-pp.jpg`.
- **13:** clean. The establish keeps Felix speaking at the right (49e227f8 holds). At 4.17-4.33 the scene's time-skip changes the light and clothes; it is the same in r11 and is not a camera jump (`<S>/i3/13-4s-pp.jpg`). Felix's "One try." at 62.5-63.5 is delivered head-down over the glass (same as r11).
- **Pop-scan spikes looked at (all also in r11):** 01 19.37-19.43 is the letter whipping across the frame (motion, natural). 01 92.23 is the frame after the 92.20 cut, a slow head lower with no visible pop at 360x640 (`<S>/i3/01-92-strip.jpg`, `<S>/i3/01-19-strip.jpg`).
- **14:** clean. June's turn to sit at 14.07 (TURN_SIT) reads smoothly in 9:16: she turns in place from the stove toward the table while the camera holds, the same path as r11 with the shoulders a little more open (`<S>/i3/14-14s-pp.jpg`). At 34.5-36.0, Felix's close holds him in profile looking off-screen left for about 1.5 s after his line, so it reads as a back-of-the-head moment. It is identical to r11 and is acting's 14 34.5 look pacing (r9c), not a camera item (`<S>/i3/14-35s-pp.jpg`).
- **15:** clean. In Felix's walk out of the lamp medium at 10.8-11.6, he leaves toward the right edge before the cut to June, the same as r11 (`<S>/i3/15-11s-pp.jpg`). In his head-down close at 15.2-17.0, reading the laptop, the top of his hair is cropped while his eyes stay in frame. That is the same as r11 and is a natural lean, so it is not a fault (`<S>/i3/15-16s-pp.jpg`). The lampshade still fills the top of the over-the-shoulder at 3.4-11.5 (review-r11's subtle item).
- **06:** the pop scan's only change is LOOK_CUT moving the insert cut from 8.13 to 7.20, as intended. Its "new" 15.57 is the frame after the 15.53 cut; it scores 1.506 in r12 and 1.500 in r11, so it is a threshold artifact and not new (`<S>/i2/06-15.57-pp.jpg`).
  - **1.70 (known settle):** at full size Felix's head swings in from mid-frame to the right over the first 3 frames (1.70-1.77), motion-blurred, with half his face at the right edge for 2 frames, then still from 1.80. It reads as a small jolt at the cut, visible but brief, the same as r11. I agree with leaving it, unless acting ever starts that head turn 3 frames earlier (`<S>/i3/06-1.70-settle.jpg`).
  - **7.20-15.53, observation for the keeper/director (not new, low priority):** with LOOK_CUT the homework insert now holds for 8.3 s (r11: 7.4 s) in both aspects, and June is off-screen for her whole 7.1 s line (8.25-15.33, "Ada's homework. Primes... Is ninety-one prime?"). It is a deliberate voice-over on the prop. If it ever feels long, cutting back to June for "Is ninety-one prime?" would put the speaker on screen. `<S>/i3/g-book-06-01.jpg`, `<S>/i3/06-insert-land.jpg` (16:9).
  - The rest is clean. June's closes from 22.6 have her head near the top with the bun cropped, the standard close.
- **16:** clean, and identical to r11 at every moment checked. Felix's point at June (29.4-31.8) aims across his body to screen-left, where she sits off-screen, and reads as pointing at her. The brow-rub at 45.0-45.9 lands on the brow without sinking in (`<S>/i3/16-45-pp.jpg`). June's leans at 26.4-27.0 and 42.7-42.9 keep the bun in frame (`<S>/i3/16-26-pp.jpg`). The tall establish (0-10.3) and the wide at 51.2-54.9 keep both figures small, which is review-r11's subtle item.
- **07:** clean. The speaker is in frame at every line. In Felix's close at 1.7-12.0, the top of his hair is cropped by the frame top at 2.0-4.0, a normal close framing that is unchanged. The closing wide at 40.5-42.5 has June speaking as a small figure, which is review-r11's subtle item.
- **17:** clean. The pop spike at 34.13 is the frame after the 34.10 cut into Felix's letter close and is identical in r11. His head drops into the letter at 34.3-35.0 as a reading lean, the same as r11 (`<S>/i3/17-34-pp.jpg`). While he reads aloud at 35.0-37.5 his face is down over the page, with his eyes on the letter, which is the approved letter staging.
- **08:** clean. **1.70 (known settle):** at full size Felix slides from the left third to the centre over the first 3 frames (1.70-1.77), motion-blurred, and is still from 1.80. As in 06 it reads as a small jolt at the cut, brief and the same as r11, so I agree with leaving it (`<S>/i3/08-1.70-settle.jpg`). At 25.6-27.3 Felix walks toward the lens under the lamp on a still camera, the same as r11 (`<S>/i3/08-26-pp.jpg`). The wides at 12.4-16.4 and 18.1-19.8 keep Felix small while he speaks, which is review-r11's subtle item.
- **18:** the opening establish (0-1.70) and the 23.4-25.1 wide hold the keeper's fix: Felix speaks facing us and June looks up at him, with no lens stare. The pop scan's one "new" spike, 51.57, is Felix turning from the window to face us right after the 51.43 cut. It is the same motion as r11, slightly faster at that frame (score 1.61 vs 1.32), most likely the standing-arms swing. Like the settles, it reads as about 0.25 s of motion-blurred turn at the head of the shot. The tee no longer looks dark by 51.67 (`<S>/i2/18-51.5-pp.jpg`). The rest is clean.
- **09:** clean. Felix walks in and sits in the establish (0-4.7) while he speaks, which reads as a small figure in a tall wide (review-r11's item). The speaker is in frame at every line. At 28.5 June leans down to the laptop on a still camera before the cut to the wide.
- **09b (wordless, 5.6 s):** clean. The two-shot holds June and Felix at the left and right edges with the table between them, identical to r11 (`<S>/i3/09b-pp.jpg`).
- **19:** clean. The final wide (59.87-63.0) holds Ada in the doorway at the left and Felix whole at the right, identical to r11, so 4056335e holds (`<S>/i3/19-end-pp.jpg`). In June's close at 28.5-33.5 her far iris sits a touch nearer the middle than in r11 (EYE_FAR.read, c555bd4e). It reads at 9:16 size and is not wall-eyed (`<S>/i3/19-iris-pp.jpg`). Felix's letter closes (1.7-8.1, 9.8-15.5) keep the page and his face both in frame.
- **01~why-quit, 03~look-inside, 09~speed-limits:** clean. The speaker is in frame at every line; each opens on the tall wide with small figures and then plays in singles.
- **05~retrain:** the establish holds ecd4ee45 in the full render: Felix stands mid-right holding his mug while he speaks. June's close (3.6-10.3, 12.0-15.5) is identical to r11. It is lit from below by the laptop, and the bottom third of the frame is the table washed near white by the screen's glow. That is unchanged from r11 and a look note rather than a 9:16 fault; if anyone works on the laptop glow, it reads hotter in the tall frame because the table fills more of it (`<S>/i3/05r-glow-pp.jpg`).
- **04~real-case, 11~balance, 13~ai-checks-ai:** clean. The speaker is in frame at every line. 11~balance is the night version; June's dark cardigan stays readable against the window.
- **14~warning:** clean. Felix's single (11.57-13.27) holds the keeper's swing in the full render: he faces June off-screen left, warm and frontal, with the laptop at the bottom and no shoulder sliver (9:16 has none by design). June's window close (4.93-11.5, 13.27-18.5) is identical to r11. Her near cardigan shoulder fills the lower left as an over-her-own-shoulder framing, and the top of the bun is cropped (`<S>/i3/14w-june-pp.jpg`).
- **06~learn-values:** both tall wides hold ecd4ee45 in the full render. In the establish (0-4.80) and the 13.17-16.57 wide, both standing figures are about 1.5x r11's size and mid-frame rather than over an empty table; Felix gestures while speaking and June reads clearly at the left (`<S>/i3/06lv-pp.jpg`). June's "You know exactly what the ants..." starts 1.0 s before the cut to her (9.91 vs 10.93) over Felix's close as he is interrupted ("Then—"), which is the same cut as r11 and reads as intended. The rest is clean.
- **07~a-little-care, 15~the-cures:** clean. The speaker is in frame at every line.
- **08~air-gap:** clean and identical to r11. June's 3.4-10.9 shot is a high mid-wide down past the hanging lamp: she speaks as a small figure behind the laptop, with the lampshade across the top fifth. That is the same as r11 (review-r11's "08's laptop lid" and lampshade notes). It is optional for the **keeper**: a tighter 9:16 framing would put her face at a readable size for her 7 s line (`<S>/i3/08ag-pp.jpg`). Felix's profile medium at 10.9-13.5 reads well.
- **16~the-number, 17~china:** clean. The speaker is in frame at every line.
- **18~enforce:** clean. In the opening wide (0-3.13), Felix speaks facing us at the window while June looks up at him in the foreground. There is no lens stare, so 3fd63be6 holds in the full render. The speaker is in frame at every line.
- **June's 9:16 closes crop the top of her bun** (10 47.6-59.5 and 63.2-70.5; 11 7.6-22.6). The skull stays in frame and only the top of the bun is cut. That is standard close framing and unchanged from r11, so it is not a fault.

## Lip-sync (review-r12-c)

Scratch: `<C>` = /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/d6437f05-53be-47e5-93dd-d226406cfa9e/scratchpad/review-r12-c (`bin/pg.sh` = review-r11's pair.sh made generic: any two mp4s with their film-time offsets, a mouth crop scaled 2-3x at 30 fps, word labels from the timing JSON, the audio wave under the lower row). All 16:9. Where a full-r12 film wasn't finished, the before/after clip pair in out/review is used (after = window 2's commit, the same code as full-r12 for that item).

### 1. Window 2's face landings at their times

- **FV_W, "if we" 07 28.50-28.93 (9-fvw pair): fixed.** Before, the f's bite (28.57-28.63) went straight into a flat, toothy "ee" with no W. After, the bite is the same, then at 28.67 the lips purse forward into a small round W and at 28.70 open small and round, then spread to the "ee" at 28.73. The W is 2 frames, readable at full size, not exaggerated. One soft (motion-blurred) frame at 28.67 as the lips move forward; invisible at speed. `<C>/a1-07-ifwe.jpg`.
- **FV_W, Felix's "If we" 17~china 1.73-2.20 (9-fvw pair): fixed, subtle.** Same bite 1.80-1.93 both; after, 1.97 is a small pursed round W with a dark hole and 2.00 a small round opening, before it was a flat small parted mouth. Reads right in the three-quarter close. `<C>/a2-17ch-ifwe.jpg`.
- **"six" 14 38.20-38.73 (9-six pair): fixed.** The s now shows the teeth nearly together (a slit with the lower teeth line) at 38.30-38.37; before, the lips stayed parted with the tongue showing. The i is a mid, spread opening about two-thirds the height of before, with only a little tongue; the "sax" read is gone. `<C>/a5-14-six.jpg`.
- **LOUD, "enough." 18 22.76 (9-loud pair): slightly smaller, still clearly open, not mumbly.** "e-NOUGH" opens wide on the stressed syllable at 22.87-22.97 in both. Measured as the mouth's dark area in a fixed crop, after is 7-9% smaller (22.83-22.97: 0.237-0.249 before, 0.221-0.227 after). That isn't visible at speed. Good. The hole on "Good" before it is item 3.
- **LOUD, "yet." 08 40.30 (full-r11 vs full-r12): about 15% smaller, which is right for this hushed line.** The f of "for" bites at 39.97-40.07 and "for" rounds at 40.13-40.17. Then "yet" opens widest at 40.27-40.37 with a dark area of 0.159-0.160 in r12, against 0.186-0.189 in r11. It's still the biggest opening at the line's end, so it doesn't read mumbly. The tongue tip rises for the t at 40.40-40.47 (one frame sooner in r12) and the lips close by 40.63. `<C>/a8-08-yet.jpg`.
- **The TH of "The", 01 31.43-31.93 (full-r11 vs full-r12): one frame later, the shape is still wrong. Routed to face.** In r11 the tongue tip shows at 31.53. In r12 the lips are still a closed slit at 31.53, and a thin tongue edge appears at 31.57. From 31.60 to 31.73 r12 is the same as r11: the jaw drops to a vowel-sized opening (about the height of the "ee" in 07's "we"), and the whole tongue lies flat in the lower half of the open mouth with its tip resting on the lower lip, under the upper teeth. That lasts 5 frames. The voice's onset in the wave is at about 31.70, so the tongue is out for 4 frames (31.57-31.67) before any sound, then 2-3 frames with it, and the lips close by 31.83. At full size this reads as resting the tongue on the lip or a "lah", not a TH. A TH wants the jaw nearly closed (teeth about a tongue's thickness apart) with only the tip showing between the teeth, and the jaw shouldn't drop until the vowel. Fix for face: cap the jaw during the TH's lead so it's no more open than the closed slit at 31.53, and start the lead no more than 2 frames before the voice's onset. `<C>/a3b-01-th.jpg` (taller crop) and `<C>/a3-01-th.jpg`.
- **June's eyes after the laugh, 19 50.90-51.95 (9-laughglow pair): fixed.** Through "Three years" (51.17-51.60), after rests the upper lids a little lower, so the top of the iris sits under the lid with no white above it. The brows sit a few pixels lower and flatter (51.27: the near brow is about 8 px lower at 1280x720). Before, the eyes were rounder, with white showing around the iris. It reads soft and warm, not startled. No pop between frames. `<C>/a6-19-eyes-after-laugh.jpg`, `<C>/a6b-19-eyes-brows.jpg` (brows at 51.27/51.37/51.50).
- **FV_W in full-r12 itself (r11 vs r12):**
  - 07 28.67-28.70: the same as the after clip. The W is there in the film. `<C>/a1b-07-ifwe-r12.jpg`.
  - 03 "of words" 35.60-35.97: better. The v's bite holds 35.60-35.70 in both. r12 then gives one clean small round pucker at 35.73 and a rounded "wor" opening from 35.77. In r11 the bite was still held at 35.73 and "words" opened flat. `<C>/f1-03-ofwords.jpg`.
  - 11 "software" 35.40-35.97: the same as r11, which already rounded here. The f's bite is clear 35.63-35.73, a small round W at 35.80-35.83 (in r12 a shade rounder), then "-ware" opens wide. `<C>/f2-11-software.jpg`.
  - 04~real-case "itself was" 8.40-8.95: fixed. The f's bite holds 8.43-8.57 in both. r12 then gives a small round W at 8.60-8.63; in r11 the bite went straight to an open "was". June is in a two-shot here (face about 140 px), so it's subtle but right. `<C>/d4-04rc-itselfwas.jpg`.
  - 19 "worried" 44.13: the W comes sooner, as a small pucker at 44.13-44.17 (r11: 44.20). But the f that FV_W pairs it with is misplaced; see the new fault below. `<C>/d5-19-worried.jpg`.
  - 07~a-little-care "If we" 5.50-6.00: fixed. The f bites on its hiss (5.63-5.73; the audio's hiss is at 5.68-5.72), then r12 gives a small round W at 5.77-5.80, where r11 held the bite to 5.77 and went flat. Then come the "ee" (5.83-5.87) and the rounding of "could" (5.90-). `<C>/h1-07alc-if-we.jpg`.
  - So FV_W is confirmed at all 7 of its places in full-r12: 03, 04~real-case, 07, 07~a-little-care, 11, 17~china and 19 (where it pairs with a misplaced f, below).
- **In full-r12 itself:** June's eyes after the laugh (19 50.90-51.95) match the after clip, with the lids lower and no white above the iris (`<C>/d3-19-eyes-r12.jpg`). "Good" at 18 22.5 is identical to r11 (`<C>/d2-18-good-r12.jpg`).
- **9:16 (full-r11-port vs full-r12-port, 720x1280):**
  - The TH at 01 31.47-31.85 is the same as 16:9 but more visible, because the phone cut frames June's face frontally. At 31.60-31.73 the mouth is wide open with the whole tongue lying over the lower teeth, filling the lower half. r12 starts the tongue one frame later (31.57 against 31.53). `<C>/d6-01-th-port.jpg`.
  - The tongue band at 01 30.80-30.87 is barely visible in 9:16: the smile's gap is thinner there, with a faint pink strip on the left only. `<C>/d8-01-laughband-port.jpg`.

## Side scenes and the live floor (review-r12-d)

Scratch: `<D>` = /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/d6437f05-53be-47e5-93dd-d226406cfa9e/scratchpad/review-r12-d (`sheets.sh` 2 fps contact sheets per film and aspect in `<D>/sheets`: 16:9 is 6 per row, 9:16 is 11 per row, cell k is t = k x 0.5 s; full-size stills and live | new pairs in `<D>/stills`). No side scene had finished in full-r12 when this started, so the 15 side scenes are read from full-r11 (539295ea; r12's changes since are small: LOUD, FV_W, LAUGH_GLOW, TURN_SIT, STAND_ARMS, the 05~retrain/06~learn-values/14~warning/18~enforce camera fixes). **The live floor** is the run-5 release (scene-films.ts 9e8a7639, all 15 sides at r3, 04~real-case and 07~a-little-care at r5): `out/scenes/<id>_1920x1080.mp4` and `_1080x1920.mp4` are those release renders (checked: a frame of book-01~why-quit at 10.0 s matches the live HLS `out/films-site/book-01~why-quit/r3/landscape/v1080` at 45 dB). The machine ran at load ~520 under the r12 render queues, so everything is from frames, not real-time playback.

**Status at the director's wrap (review-r12-d stopped before any film was watched): no findings yet, nothing routed.**
- **Covered:** none of the 15 side scenes. Done so far: the live-floor sources are found and checked (above), and every side scene's durations match across full-r11 16:9, full-r11-port 9:16 and the live 16:9/9:16 renders (01~why-quit 22.90, 03~look-inside 15.86, 04~real-case 25.19, 05~retrain 15.77, 06~learn-values 18.48, 07~a-little-care 21.13, 08~air-gap 19.11, 09~speed-limits 23.68, 11~balance 17.69, 13~ai-checks-ai 19.39, 14~warning 18.83, 15~the-cures 21.41, 16~the-number 25.33, 17~china 20.94, 18~enforce 20.11), so live and new line up frame for frame.
- **Left, all 15 side scenes:** item 1 (the 2 fps whole-film watch in both aspects, then key moments at full speed: faces, eyes, lip-sync, hands with objects, still cameras, dead air) and item 2 (live against r12 or r11 on the same moments of 5-6 side scenes, with hstack pairs).
- **To resume:** `<D>/sheets.sh <kind> <id> <id> ...` (kind r11, r11p, r12, r12p, live, livep) writes `<D>/sheets/<id>_<kind>.png`. Pass each id as its own argument; the first batch failed because zsh does not split an unquoted `$ids`, so `<D>/sheets` is empty. A full-r12 side scene is safe to read once its mp4's duration equals the list above and `pgrep -fl "render/render.ts.*<id>.mp4"` is empty.

## Live | new (review-r12-e)

16:9 pairs of the live film (films-site HLS at its scene-films.ts rev) next to the new render (full-r12 at fb3dd3fc where complete, else full-r11), same scene time. The page is out/review/lvn/index.html. Stopped after film 01 when the director wrapped the crew.

- **01, 1.0-4.5, opening wide: better (camera).** Live has June already at the table and cuts to the kitchen two-shot at about 2.7 s. New holds one still wide while June walks in from the door with the box. The faces read the same at this size. Not checked at full size: her feet during the walk. Files: out/review/lvn/book-01-1.0.{mp4,jpg}, book-01-1.0-strip.jpg.
- **01, 41.0-44.5, June's talking close: mixed, lean worse (eyes).** Same framing, still camera and soft round face as live. New's mouth is smaller and softer on the open vowels, which is good. But at about 42.2-43.1 new's upper lids sit half-closed with the eyes forward, which reads sleepy or sly; live's eyes were open and on Felix there.
  - **Worse than live:** film 01, t 42.2-43.1, 16:9. Still: out/review/lvn/book-01-41.0-lids.jpg (live top, new bottom) and book-01-41.0-strip.jpg. Owner: face (the lid height) / acting (the eye-line). Check at full size before acting on it.
  - **Correction (review-r12-f): this finding and the one above came from misaligned pairs; not worse than live.** pair.sh cut the live side with an input `-ss` on the HLS, and on these 4 s fMP4 segments that always lands on the NEXT segment boundary: `-ss 41.0` gave live at 44.0 and `-ss 1.0` gave 4.0 (out/review/lvn/hls-seek-check-01.png). Aligned (see below), live at 42.1-43.2 has June's upper lids just as low (over the top third of the iris, eyes to screen-right): out/review/lvn/book-01-42.1-lids-aligned.png.
- **Left, not done:** 00, 02, 03, 04, 05, 06, 07, 08, 09, 09b, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19. (review-r12-f: all done since, below.)
  - At wrap, full-r12 had 00, 01, 02, 03, 10, 11 and 12 complete; the rest need full-r11 or the finished r12.
  - For 10, 11, 12, 14, 15, 16 and 19, map the new time to live through the "retimed" cuts in public/show/timing/book-NN.json (src/show/retime-map.ts `beforeRetime`), since live predates the pause trims.
  - Correction (review-r12-f): not needed for the current live. The run-5 release (scene-films.ts 9e8a7639) already has the trims: 10, 11, 12, 14, 15, 16 and 19's live durations equal full-r12's, and the audio of live and new lines up within a frame (10 and 19 checked at 40 s: lag 0.025 s, correlation 0.99/0.98).

### Live | new, continued (review-r12-f)

Scratch: `<F>` = /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/d6437f05-53be-47e5-93dd-d226406cfa9e/scratchpad/review-r12-f. The method:
- `<F>/bin/pair.sh` is review-r12-e's script with the live source fixed. It reads out/scenes/<id>_1920x1080.mp4, the release render of the live rev, which matches the live HLS at 42 dB with an accurate seek.
- `<F>/bin/diffscan.sh <film>` is a whole-film PSNR scan of live against new at 5 fps, used to find where they differ most.
- `<F>/bin/lines.py <film>` lists the lines.
- Pairs, stills and 6-frame strips are in out/review/lvn/ (the page). Faces are checked at full size where the strips show a difference.

One line a film; "worse than live" findings are at the end.
- **01 (redone):** same in both pairs. 1.0-4.5: one still wide in both, June walking in with the box. 41.0-44.5: the lids match live (above).
- **00:** same, frame for frame.
- **02:** same. Same cuts and acting; new's mouths are a touch smaller. The most different stretch, 48.9-52.9, is June's head angle (live turned further to her left, new nearer frontal), with her eyes off the lens toward Felix in both.
- **03:** same. Felix's chewing close at 45-47 is framed a little tighter; otherwise the faces and acting match.
- **10: better (camera, eyes) in 0-29; the same after.**
  - The establish is on the OTS side, so the cut to Okafor's door close no longer crosses the line.
  - At 14.5-18.5, "Smarter than you?" stays on Okafor's face over Felix's shoulder. Live cut to a corridor wide, with Okafor small and side-on.
  - At 19-24, Okafor's eyes are on Felix; live's looked off to screen-left. Still: out/review/lvn/book-10-15.3-okafor.png.
- **11: better (clarity).** At 44.4-49.4 the phone is in frame in Felix's hands while he reads; in live it was below the frame (out/review/lvn/book-11-46.5-phone.png). Same elsewhere.
- **12: better (eyes) at 3.7-8.2; the same elsewhere.** June's eyes are on Felix over his shoulder; in live they were off to screen-left (out/review/lvn/book-12-4.0-june.png). The "af" of "afternoon" at 45.2 is smaller (secMax, above), but at speed it reads as a whisper.
- **04: better (camera) at 30.4-41.8.** Live holds June's close for 21 s (20.5-41.8). New cuts to a medium of her at the laptop for "they're agents... they do it on a computer", with her eyes just off the lens (out/review/lvn/book-04-33.0.png). The rest is the same; the opening wide holds about 1.3 s longer.
- **05: same, except one lost gesture (below).** The "E" of "Evolution" and the "En" of "Engineer" are smaller (secMax, above).
- **06: better (camera).** The cut to the homework comes at 7.20 on Felix's look; live cut at 8.13, after 0.8 s of the back of his head. The rest is the same.
- **07:** same (33 dB mean, among the closest).
- **08:** same. The one difference is deliberate: live's temple tap on "And it knows that." (7.0) is gone, by KNOW (ba1a3976), which review r6 asked for. The temple on "I'd be the smarter mind" (24.2) is kept in both.
- **09:** same. The cut to Felix's OTS at 4-5 comes about half a second later.
- **09b:** same (42 dB).
- **13:** same, a little better at 61-63. On "It melted." new's Felix dips his head less, so his eyes stay in view; live showed the top of his hair (out/review/lvn/book-13-61.0-felix.png).
- **14:** same, except "think" lost its gesture at 31.5-32.6 (minor; below).
- **15:** same.
- **16:** same.
  - The cut to June's close at the start of her line comes at 10.33, against live's 9.07.
  - Live's temple tap on "Nobody knows." (41.6) is now a palm-up shrug, by KNOW (deliberate).
- **17:** same.
- **18: better (clarity) on the last line.** For "So is everybody in a stadium." new cuts at 56.33 to June's warm close. Live cut to the wide, with her from behind (out/review/lvn/book-18-57.0.png).
- **19:** same. The laugh's close at 50-56 is framed a little tighter, and her eyes are softer out of the laugh (LAUGH_GLOW).
- **Summary of the 21 main films:**
  - Better than live: 04, 06, 10, 11, 12 and 18 (cameras, eye-lines, the phone in frame).
  - Two minor regressions, both lost gestures (below).
  - Everything else is the same. New's mouths are a touch smaller on open vowels throughout, which reads calmer.
  - Nothing is scarier, jitterier or busier than live.

**Worse than live:**
- **05, 55.2-56.6, 16:9: June's "It's a thought experiment" lost its gesture (minor).**
  - Live taps her temple with her index on "thought", which reads clearly and with a wink.
  - In new the hands stay below her close; only a fingertip shows at the lower-left edge. MIND_AS.held (f2217826) changed this one stroke to an open-hand offer, and the close's framing cuts it off.
  - It has been missing since at least full-r10.
  - Stills: out/review/lvn/book-05-55.6-temple.png (live left) and book-05-53.5-r10-r11-r12.png.
  - This was deliberate: f2217826 changed exactly this stroke to retire the stock temple pose. But the replacement doesn't show, so the line now has no gesture.
  - Owner: acting. Either lift the offered hand into the close or keep the temple tap for this line ("thought" is the word). Check 9:16 too.
- **14, 31.5-32.6, 16:9: "And it couldn't even think." lost its gesture (minor; the same pattern).**
  - Live taps her temple. New's hands stay low and out of the close.
  - MIND_AS (8805fa54) made this a wave-off for "a mind that can't"; its commit notes the hands stay out of frame in closes.
  - Strip: out/review/lvn/book-14-30.9-think.png (live top).
  - Owner: acting, with 05's. If the wave-off is kept, bring it into the close; otherwise the beat plays flat.

## Code review: face run 8 (codereview-face-r8)

Read-only review of run 8's face, lip-sync and eye commits on main (a9226134/7a606f97 wOne, 2379dc88 JAW_CEIL, 34b5e827 batch 2, 51208f38/1bcb698e the voiced fit, 69b5e44d "your", 958df91d EYE_HOLD.thing, 7845eb02 FV_W, 4873bc75 LOUD, 86fd170c LAUGH_GLOW, a9d11486 LEAD.th/TH_RISE, c555bd4e EYE_FAR.read). Nothing was run (no builds, renders or QA); every item is from the code at HEAD and the timing JSON in public/show/timing. Owner of every item: face.

### Findings

1. **LAUGH_GLOW drops the brows in one frame 0.45 s before every laugh's end (medium-high; 86fd170c).** perform.ts:7060-7066 opens the glow window at `t > l.t1 - LAUGH_EASE.out` with `glowW` already 1 (its `ss(l.t1 - 0.2, ...)` is still 0 there), and perform.ts:7283-7284 multiply the expression's brow pulse (`brow`, ex[EX.brow]) and UPPER's brow-key raise (`up.L/R.raise`) by `(1 - glowW)`. Neither term was under the laugh before, so whatever raise is on at that frame goes to 0 between two frames, is held at 0 until `t1 - 0.2`, and comes back over 0.9 s. (The squint, lids and cheek terms are `max`ed with `laughU`, which is 1 at the edge for every laugh, since all are at least 0.9 s; so only the brows step.) UPPER's keys hold to the line's end (acting.ts:890, `end: l.t1`), at up to 2 x rL (lift 0.68, skeptic 0.88, open 0.44/0.56; KEY_GAIN.brow 2), so the step is that size wherever a phrase of the laughing line started before the edge. The edges, with the words already under way then: **02 at 4.22 (Felix, "stifling a laugh" after "I asked my chatbot who invented the sandwich." 0.73-2.89, an amused line's lift/skeptic/open/flat key held since then: the worst case)**, 01 at 89.70 (Felix's "Ha!" from 89.49), 13~ai-checks-ai at 14.50 ("Turtles" from 14.37), 04 at 18.35 ("Is" 18.30, the key 84% in), 01 at 68.54 and 09 at 32.24 (keys just easing in, 30-40%). 19 at 50.82 has no key on (June's line starts on the laugh, her last line ended 47.10), which is why review-r12-c saw no pop there; 04, 06 and 15 weren't in the commit's QA list. Fix: ease the brow cut in, e.g. multiply the brow terms by `1 - max(laughUp', glowW)` with glowW ramped up over the laugh (`ss(l.t0, l.t0 + LAUGH_EASE.in, t)` x the current out-ramp, window from `l.t0`), or start the glow window at `l.t0`. Probe: dump `brows.L.raise` at 4.200 and 4.233 in 02 with and without `&toyoff=laughglow`.
   - Frame check (review-r12-f): **CONFIRMED, and it reads as a brow twitch down in a close.** full-r11 (no LAUGH_GLOW) against full-r12, both 16:9 at 1280x720: brow crops at 3-5x with a difference row, and r12's brow offset from r11 measured by block matching, in 720p px. Stills in out/review/lvn/ (top row r11, middle r12, bottom the difference x4).
     - 13~ai-checks-ai 14.50 (Felix, "Turtles"), the largest: 14.500 is a motion-blurred double brow (the old and the new height in one frame); from 14.533 both brows sit about 7.5 px lower than r11, about a brow's own height, and stay there. `fc-13ai-14.50-brows.png`.
     - 01 89.70 (Felix, "Ha!"): the same shape. A double brow at 89.700, then 5.25 px lower from 89.733, held. `fc-01-89.70-brows.png`.
     - 01 68.54 (Felix, "And then", the key easing in): 3.5 px lower in one frame at 68.567. The gap grows to about 5.5 px by 68.63, as r11's brow rises and r12's doesn't. `fc-01-68.54-brows.png`.
     - 02 4.22 (Felix, "stifling a laugh"): smaller than the code's "worst case". The far brow drops 2.75 px in one frame (4.200 to 4.233), where r11 takes 3 frames for the same descent. The near brow then lags r11 by 0.5-2 px through 4.40 (the lift on "Abraham" is gone). It falls inside the laugh's head dip, so it's a small twitch. `fc-02-4.22-brows.png`.
     - 04 18.35 (Felix in the two-shot): 1.5-2.3 px for one frame (18.367), during a fast head throw: NOT VISIBLE at speed. `fc-04-18.35-brows.png`.
     - Not checked: 09 32.24 (09 wasn't in full-r12 yet) and 19 50.82 (no key on, per the code; review-r12-c saw no pop).
2. **STRESS.secMax caps an open-vowel secondary at a close-vowel primary's jaw (medium; 34b5e827).** lipsync.ts:1251-1263 caps every full secondary at `pj.J x secMax`, and `pj.J` carries its vowel's height (JAW_OF and vowelShape: "oo" 0.3, "ee" 0.38, "a" 0.95). Where the listed primary is an oo or ee, the open vowel of the secondary is cut to an oo's or ee's opening, its lips by the same ratio. Worked from the code (tags' gain and stress included, LOUD left out): **"afternoon" 12 at 45.19 (June, [2,0]: the "af" ~0.65 -> ~0.25-0.31, lips x ~0.4)**, **"Nineteen" 14 at 37.52 (June, [1,0]: the "nine" A-I ~0.61 -> ~0.32, lips x ~0.53; in "nineteen eighty-six" the stress is on "NINE" anyway)**, "Evolution" 05 at 12.77, 14.89 and 39.47 ([2,0]: the "ev" E -> the "lu" U's ~0.35), "Engineer"/"engineering" 01 13.38, 05 57.99, 13 17.08 and 20.43 ([2,0]: the "en" -> the "neer" I's ~0.41). The thermostat case it was written for (an R primary under an A secondary) needs the cross-vowel compare, so a fix should limit it: compare the stress part only (`J / jaw0` of each key) and keep the absolute cap only when the primary's own vowel is at least mid (jaw0 >= 0.45), or drop "nineteen" to [0] and "afternoon"/"evolution"/"engineer(ing)" to a single primary.
   - Frame check (review-r12-f): **CONFIRMED on June's "Evolution", "Engineer" and "afternoon"; NOT VISIBLE on "Nineteen" or Felix's "Engineer"/"engineering".** full-r10 (before 34b5e827) against full-r12, 16:9 1280x720. Method: mouth crops at 2-4x, 30 fps, with the voice's wave, and the mouth's dark opening measured in px. JAW_CEIL and LOUD also landed between r10 and r12, so a control vowel in the same line was measured too. The controls barely moved (05 "trained" 88% of r10, "Infrastructure" 101%; 12's "an" right before "afternoon" 100%), which puts the shrink below on secMax. Stills in out/review/lvn/ (r10 over r12).
     - 12 45.19 "afternoon" (June, a grim whisper): the "af" opening is about 23% of r10's area. r10 has a wide "a" with the tongue at 45.13-45.20; r12 has a small toothy part, the size of the "noon". `fc-s1-12-afternoon.jpg`.
     - 05 14.89 "Evolution" (June, first word of the line): the E is 35% of r10's area, 16 px tall against 27. `fc-s9-05-evolution2.jpg`.
     - 05 57.99 "Engineer." (June): the "En" is 50% of r10's area and now the same size as the "neer". `fc-s5-05-engineer.jpg`.
     - 05 12.77 "Evolution" (June): 61% of the area, the same height, narrower; mild. `fc-s3-05-evolution1.jpg`.
     - Slightly smaller, mild at their size: 05 39.47 (Felix at the fridge), `fc-s6-05-evolution3.jpg`; 13 20.43 (June in the wide), `fc-s8-13-engineering2.jpg`.
     - NOT VISIBLE: 14 37.52 "Nineteen". The "nine" peak at 37.53 is the same (1261 against 1345 dark px). r12's "teen" opens wider and 2 frames later, which is the FIT timing change, not secMax. `fc-s2-14-nineteen.jpg`.
     - NOT VISIBLE: 01 13.38 "Engineer" and 13 17.08 "engineering" (Felix), the same as r10 frame for frame. `fc-s4-01-engineer.jpg`, `fc-s7-13-engineering.jpg`.
     - At speed, none of these looks like a wrong mouth. Each reads as a weaker, less emphatic first syllable. It matters most on 05's two "Evolution"s, where the word carries the line.
3. **The TH's lead change also holds the tongue 0.03 s further into the vowel, under an opening jaw (medium; a9d11486, the code side of review-r12-c's 01 31.60-31.73 finding).** lipsync.ts:1158/1168 subtract LEAD.th (0.02) from the key's end as well as its start (`t1: end - ld`), so the tongue is fully out until the TH's last letter's end - 0.02 and falls over LIPS.fall (0.09) after that: out until ~0.07 s past the TH, into the vowel. Nothing holds the jaw down under a TH: the TH viseme's own `jawOpen: 0.22` (face-rig.ts:105) is skipped (lipsync.ts:1558, `if (c === 'jawOpen') continue`), there's no TH clamp like FV_JAW/ALV/CLOSE, and TONGUE_JAW (lipsync.ts:1593) fades tongueUp with the jaw but not tongueOut. The syllable's jaw rises from the TH's onset (jk.t0 = onset - LEAD.jaw) to the vowel, so for 3-5 frames the whole tongue lies out in a vowel-sized opening: review-r12-c's "lah". Fix: lead only the start (`t1: end - LEAD.lips` for TH), and either fade tongueOut with the jaw (as TONGUE_JAW, from ~0.25 to ~0.45) or hold the jaw at <= 0.22 under the TH's key the way FV_JAW does. Also: TH_RISE 0.04 is 1.2 frames at 30 fps, so at some phases tongueOut goes ~0.02 -> ~0.98 in one frame (smoothstep over 0.04 s sampled every 0.033 s); 0.06 would keep it to two frames.
4. **JAW_CEIL's lip ratio shrinks a louder or more stressed vowel's lips (low; 2379dc88 x 4873bc75).** lipsync.ts:1233 scales the vowel's lips by `J / min(1, jRaw)`; above the knee J grows slower than jRaw, so the ratio falls as jRaw rises (up to jRaw 1.0). With LOUD (lk folded into jRaw at :1228) a +3 dB syllable in an untagged line gets the jaw ~+3.9% and the lips ~-3.6% (an "e", content, stress 1: lips 1.05 -> 1.01); a stress-1.5 "e" has smaller lips than a stress-1 one (1.03 vs 1.05). LOUD's loud side is a wash on the mouth's size. Fix if it matters: take the lips' ratio from the ceiling without LOUD's and the stress's gain, or use `J/jRaw` only as far as the knee's share.
5. **Look-dev parse can make the jaw NaN (low; 2379dc88).** lipsync.ts:55-57: `&toyjawceil=0.5` (or `0.0`, anything but the exact string `0` with fewer than four numbers) leaves `base`/`quiet`/`hushed` undefined, ceilJaw returns NaN for every jaw over the knee and the face goes NaN. Look-dev only; guard with `Number.isFinite` per field as face-rig.ts SEAL_MID does.
6. **`&toyloud=0` is only half an off switch for 4873bc75 (low, A/B hygiene).** It restores the jaw (LOUD), but FIT.lineMap's and FIT.hiss's moves (99 words, six's s at 38.31) are baked into src/show/speech-align.ts; an A/B of "six" with `&toyloud=0` still has the new timing. Regenerate with FIT_LINEMAP=0 FIT_HISS=0 for a true "before".

### Checked, no fault found
- **wOne (a9226134):** groups "o", "yo"-split and "oo" ("noone") are all caught; the W key is `closed` + `extra` (no ROUND lead or W_HOLD on it); FV_W finds it by its `extra.lipPucker`; one-word and line-first "One." are fine (the lead goes into the silence, as a W's does). "no-one" in the regex is dead (hyphens split words) but harmless.
- **ROUND_WAIT, LIPS_MIN, REDUCED_LIPS, wSilentT, SEAL.mid, PUCKER.hole, FUNNEL.sealMid (34b5e827):** the look-back is time-bounded (a rounded vowel seconds before gives wait 0), never past `share` of the vowel, and skipped after a W; `&toysealmid=0` restores the old lip-jaw and seal weights exactly.
- **The voiced fit and borrow (51208f38):** codes 3000/4000/5000 can't collide with letter (<1000), vowel (1000+/2000+) or closure indices; fitWord ignores 5000s; spoken's LOUD read can't misparse a shifted pair array (values are never >= 5000).
- **"your", "yours" (69b5e44d):** now U at ooJaw before OU_OW (OU_OW.or's entries for them are dead); ROUND_WAIT doesn't fire (they end on r).
- **EYE_HOLD.thing (958df91d):** `thing` is fixed per look (plans are built once in the constructor), so each window's ramp is continuous in t; nothing new at a look change.
- **FV_W (7845eb02):** `&toyfvw=0` skips the whole pass and `seq` is never set, so lipsyncAt's `seqCh` stays empty: exact restore. Minor: with a hold VOWEL_ROOM.release or BETWEEN had cut under 0.06 s, FV_W's `fMin` lengthens it back to 0.06 (lipsync.ts:1441-1443); harmless at 2 frames.
- **EYE_FAR.read 0.8 (c555bd4e):** smooth in the eye's lens angle, no state, per-aspect only through the lens; no crossing at 0.8 since the far eye keeps 20% of the read.
- **Determinism and frame rate:** no Math.random/Date.now in the changed code; everything is pure in t (lipsync's tracks are cached per scene, LAUGH_GLOW/EYE_HOLD are functions of t and the plans), so preview and render agree. The only step-size issue is TH_RISE (item 3).

## Code review: acting and keeper run 8 (codereview-acting-r8)

Read-only review of the run-8 acting and camera/keeper changes on main: 49c3c28c, 514416b2, 849d3a1e, d6433ae5, 79b72fdb, f77ba940; 4056335e, 49e227f8, aa15b718, 0174b8c3, 65c16fb6, d208f355, 6c686ba0, 59621445, 5a941a33, 1c114759, 3fd63be6, 70bd09d5, f0a5cbac, a5c980bc, ecd4ee45, 8cf13715, 4d4bd001, d14720aa; 63d40130. Nothing rendered; the shot lists came from `tools/toycam/shots.mts` (ASP=land/port) and a Director-only script.

### Findings

1. **WALK_SIDE's gate changes sign inside the band (acting; medium, latent).** perform.ts:6923, `Math.sign(r) !== Math.sign(r2)`.
   - `r2 = LOOK_BACK.max * (own*(1-k) + camS*k)` is the held side while it is still moving from the target's own side to the camera's. On the far side it passes zero inside the band, where `(1-k) = |camS|*k`. With |camS| = 1 that's k = 0.5, so |r| = 2.65, and there wM = ss(2.45, 2.75, 2.65) = 0.74.
   - Mid-walk, kB = 0 (kBack and kStill are both 0), so p = raw. In one frame the look point jumps from 2.65 rad round on the far side to about 2.89 rad round on the held side (0.74 of the way along the chord to its mirror). That is the shoulder-to-shoulder swing WALK_SIDE removes, back as a one-frame step. It happens whenever a walker's target crosses 2.65 rad on the far side, in either direction, with the camera's side clear (|camS| > 0.5).
   - It wasn't seen in the run-8 sweep (only 13 moved, and its QA was clean), so it's latent. It can fire in any of the walk films the note still lists to check (01, 05, 06, 10, 14, 15, 18, 19, the sides).
   - Fix: gate on the band's end side, `Math.sign(r) !== Math.sign(camS)`. wM is already 0 for |camS| < 0.5 and for |r| < 2.45, so the weight stays continuous.
   - Frame check (review-r12-f): no film time to check (latent). The pop scans of full-r12 against full-r11 (review-r12-a in 16:9, review-r12-b in 9:16) found no new one-frame spikes in the films finished so far, so no case is visible yet.
2. **TURN_SIT can switch on in one frame before a short walk (acting; low, latent).** perform.ts, the `if (k < 1 && abOn('turnsit'))` block.
   - In the walk case the take-up starts at `w.t1 - TURN_SIT.walk` (1.0 s), but the gate opens only when k drops below 1, at `w.t0 - LOOK_TWIST.fade` (0.35 s).
   - Take a walk shorter than 0.65 s that ends within TURN_SIT.gap (0.5 s) of a sit cue. When the gate opens, g = ss(w.t1 - 1, w.t1, w.t0 - 0.35) > 0, so turnK steps on, and with it the look's hold toward 1.2-1.4 rad and turnFar's head share.
   - This is a concrete input only; I didn't confirm that any film has such a walk.
   - Fix: start the take-up at `max(w.t1 - walk, w.t0 - F)`, or drop the `k < 1` gate (g is already 0 outside the sit's span).
   - Frame check (review-r12-f): no film time to check (latent; no film named). Same as item 1: the pop scans found no new one-frame spikes so far.
3. **PORT_SHOT keeps the 9:16 list's REACT cuts for both aspects (keeper; low, latent).** director.ts:248-250.
   - `this.reactions.length = nr` throws away the 16:9 build's reactions. acting.ts:1444 (the listener's nod or brow flash) and :1471 (its blink) read `director.reactions` whatever the aspect.
   - In a film where a `@shot port` cut changes which shot carries a long line, 16:9 would play a listener's reaction beat with no cut to them, and would lose the beats for its own reaction cuts.
   - Checked: 10, 11 and 13 (the only films with `@shot port`) have no REACT cuts in either list, so no film is affected today.
   - Fix: keep a reactions list per aspect behind a getter, as `shots` has.
   - Frame check (review-r12-f): not a frame item. No film has REACT cuts with `@shot port` today, so nothing can show.
4. **The acting now differs by aspect where the lists differ (keeper/acting; info).**
   - CUT_BLINK (acting.ts:1497, 2087) and perform's `director.shot()` calls (the look track's glances at :6441, :6522, PUT's carry at :4254) read the list for the page's aspect. So 9:16 acting can differ from 16:9 at 10 72.59, 11 24.32 and 13 66.13-67.83 (retimed).
   - Any acting probe that builds a Director in node without setting `portrait` measures the 16:9 acting only.
   - The renders are consistent, because scene-section sets `portrait` before the looks and acting are built (actingOf is lazy).
   - Frame check (review-r12-f): **NOT VISIBLE.** At 10 72.59, 11 24.32 and 13 66.13, 16:9 holds the steady wide two-shot, with faces about 25-40 px tall, while 9:16 cuts to the close (`out/review/lvn/fc-11-13-port-cuts.png`). So a blink or glance that only 9:16 plays can't be told apart in 16:9. The 9:16 close in 10 is calm: June's eyes stay open, with no blink or glance at the cut, from 72.58 to 72.93 (`out/review/lvn/fc-10-72.59-port-eyes.png`).
5. **The keeper's tools still read only the 16:9 list (keeper; low, already on the open list).**
   - regtimes.mts, relwide.mts, widescope.mts, toycast/scene.mts and ahpcheck.mts never set `portrait`.
   - In practice, regsweep.sh's 9:16 pass samples the 16:9 midpoints, and its shotdiff misses the port-only cuts listed in item 4.
   - Fix before the release re-pin's sweep.
   - Frame check (review-r12-f): not a frame item (tooling).
6. **LOOK_CUT changes 16:9 too (keeper; info).** director.ts:470-476.
   - It isn't gated by aspect: 06's 16:9 cut to the homework insert is now at 7.20 (released: 8.01). Felix's pinned 16:9 close (i 1, t0 1.70) is 0.8 s shorter and the insert 0.8 s longer than the live film.
   - The commit and the keeper note describe only the 9:16 problem, so the director should know. Only 06 changes: 01's `@shot insert glass` has no `look glass` in its gap.
   - The off switch `&toylookcut=0` restores the old cut exactly.
   - Frame check (review-r12-f): **CONFIRMED, and it reads better than live.** The live 16:9 (the run-5 release render, out/scenes/book-06_1920x1080.mp4) cuts to the homework insert at 8.13 (scdet; the 8.01 above is the plan's time). full-r12 cuts at 7.20. Live spends 7.3-8.1 on the back of Felix's head as he turns to the fridge; r12 shows the homework from 7.20. No jump before either cut. Strip, live top and r12 below, 5 fps over 6.9-8.3: `out/review/lvn/fc-06-lookcut-live-r12.png`.

### Checked, no fault found
- **SEAT_TWIST.reach (514416b2):** `seatreach` off plays reach0 everywhere it's read (eyes and head, through the shared holdReach).
- **TURN_SIT's refactor (d6433ae5):**
  - With `turnsit` off, holdReach and headFollow are as before: turnK = 0, turnFar = 0, and `rS - r0` equals the old rot.
  - The sit-end side is continuous: g reaches 0 at p.t1 + F before k can return to 1. The behind side is too: kT is 0 from 2.9 rad, before sign(r0) flips.
- **PICK_PITCH (849d3a1e):** continuous (an eased share and `need` in the look) and stateless (onNameK and lookIndex are binary searches). It's off while reading or speaking; `pickpitch` off adds nothing.
- **PHONE_READ.hold (f77ba940):** phoneRisen is a hard gate. At l.t0 + 0.5, kRead is already 1. At l.t1 + 3 it drops to 0, but in 11 the look has left the phone by then (`look phone 4` ends 47.56, the read eases out by about 50.7, the film's last line ends 51.75), so nothing pops.
- **STAND_ARMS v6 (79b72fdb):**
  - Off (`standarms`) gives exactly the old hands: tan(atan(0.12)) = 0.12, and the habit's zeros.
  - One weight serves every hanging source: walk (1 - carry)·hk, standing, the sit's stand pose, the sitDownArms hang, and the 'lap' stroke via habitW. habitW is a WeakMap per BodyPose, set in the same pose call that reads it.
  - standPose's habit defaults to 1, so only the labs pose June and Felix with it unasked. The exterior look's callers are Okafor and Ada, who have no habit.
- **The close key's swing (63d40130):**
  - `@eye` is sampled for the subject in every face-shot kind and both aspects. The samples are pure poses cached per shot, and each enters the window at zero weight, so the side is continuous and seek-safe.
  - It falls back to the hard switch only under NO_STEADY, FORCE_CAM or FREE_CAM (look-dev).
- **HAIR_WIN default-on (1c114759):**
  - The window is picked by its half-size (0.9 x 0.7). The only other light the window's width (city, 0.9 x 0.3) doesn't match.
  - `&toyhairwin=off` restores the old shader chunk exactly. `&toyoff=hairwin` does nothing: it isn't an abOn key.
- **PORT_SHOT's list switch (70bd09d5):**
  - The getter is read live, and scene-section sets `portrait` in both setup and frameAt. Pins match by aspect, kind, subject and t0, so the extra 9:16 shots don't shift 16:9 pins.
  - genapproved.py uses shots-port.txt for 9:16. Verified with shots.mts: 10, 11 and 13's 16:9 lists hold one two-shot across 70.89-74.17, 22.62-26.02 and 63.89-69.50 (retimed), and the 9:16 lists have the extra cuts.
- **Hand pins:**
  - Every run-8 pin edit sits under the film its commit names. 3fd63be6's two lines are book-18 and book-18~enforce; ecd4ee45's are book-05~retrain and book-06~learn-values.
  - Each is on pixar.md's release re-pin list: 13 i 13, 10 i 12, 19 i 15, 13 i 0 plus HOLD_WIDES, 06 i 1, 10 i 5, 01 i 5, 18 i 5, 10 i 17, 11 i 4, 18 and 18~enforce i 0, 14~warning i 2 in both aspects, 05~retrain i 0, and 06~learn-values i 0 and i 4.
- **Determinism:** no randomness and no carried per-frame state in any of these changes. Everything is a function of t, the plans and the aspect.

### 2. Fresh samples of normal and intense lines (full-r11 vs full-r12, 16:9)

Fifteen lines at 15 fps (every other frame) with 30 fps where something needed a closer look: June ×7, Felix ×6, Okafor ×2. Thirteen are from main films and two from side scenes, which were rendered later. **No regressions, and r12 matches r11 frame for frame everywhere except where a window-2 landing applies.** The checks:
- Stressed vowels open more than their neighbours.
- Closures seal for one frame or more: every m, b and p checked.
- F and V bite: the upper teeth sit on the lower lip for 2-4 frames.
- Rounding holds: W, "o", "ow" and "sh".
- No jaw chatter in fast speech, no lag against the wave, and nothing mumbly.

| # | Line | Speaker, tag | What it shows | Sheet |
|---|---|---|---|---|
| 1 | 11 33.45-36.20 "Even if it gets out, it's just software!" | Felix, frustrated, voice rising | "out" opens widest and then rounds to a small pucker on its t. "gets" opens nearly as wide (fine for a rising, frustrated line). Clear bites on "if" and "soft-" | `<C>/s1-11-felix-software.jpg` |
| 2 | 13 26.93-28.15 "...you run before." | June, intense, quiet, quick | "you" is a small pucker, "run" is the big opening. The b of "before" seals at 27.73-27.80 | `<C>/s2-13-june-intense.jpg` |
| 3 | 10 1.65-3.45 "It's three in the morning." | Okafor, sleepy, gravelly | "three"'s th shows the tongue with its sound. The m of "morning" seals 2.80-2.87 | `<C>/s3-10-okafor-morning.jpg` |
| 4 | 10 25.60-27.40 "This thing gonna need you to show up?" | Okafor, plain, quiet | "show" rounds with the teeth, then a small pucker on its w. The p of "up" seals. "you to" (26.69-26.93) stays a wide, flat slit, as a reduced "ya ta" would (30 fps, `<C>/c2-10-you-to.jpg`); natural in a quiet line, not a fault | `<C>/s4-10-okafor-showup.jpg` |
| 5 | 02 31.70-34.55 "And smarter than us? We're the smartest thing there" | Felix, incredulous, grinning | Both m's seal (31.83, 33.70). "us?" is the big grin opening. "We're"'s pucker starts about 0.12 s before the sound (natural lead) | `<C>/s5-02-felix-smarter.jpg` |
| 6 | 03 21.60-23.20 "Nobody builds the plant." | June, gently | All three closures seal (b 21.73-21.80, b 22.07-22.13, p 22.60-22.67). "PLANT" is the biggest opening | `<C>/s6-03-june-plant.jpg` |
| 7 | 04 47.50-50.10 "Say that again. Louder." | June, dry | "-GAIN" and "LOU-" open most. "Lou-" then rounds to a small pucker (49.63-49.70), and the L shows the tongue tip behind the upper teeth (49.43) | `<C>/s7-04-june-louder.jpg` |
| 8 | 12 9.15-12.05 "Say it wins. Minds want lots of things" | Felix, anxious, talking fast | No chatter: each syllable alternates open and slit. The W puckers of "wins" and "want" start during the consonants before them ("it", "-nds"), which is natural coarticulation. The f of "of" bites at 11.63 | `<C>/s8-12-felix-fast.jpg` |
| 9 | 14 24.45-27.55 "Partly. Under pressure, on a machine" | June, fair, tired | The p's and the m seal. "pressure" pushes the lips forward on "pr" and "sh". "Under" opens about 2 frames before its voice (natural) | `<C>/s9-14-june-partly.jpg` |
| 10 | 16 24.88-27.15 "Ten percent of everyone, Felix." | June, low, intense | "CENT", "EV-" and "FE-" open most. The p seals, and the v of "of" and the F of "Felix" bite. One blurred frame at 26.17 is a head move, the same in r11 | `<C>/s10-16-june-intense.jpg` |
| 11 | 15 5.25-6.60 "Safe as a teakettle." | Felix, startled, breathless | "Sa-" opens big, then the f bites at 5.53. "teakettle" (30 fps, `<C>/s11z-15-teakettle.jpg`) holds one half-open, slanted shape for 10 frames (6.00-6.30), with only the upper teeth's edge showing: the k between "tea" and "-ket" gives no jaw lift, and the ee shows no teeth. Then it closes to a slit for "-tle" at 6.33. It's a mid shot with Felix's face about 120 px tall, so it reads as a slightly held mouth, not a wrong one. Minor, for face, and identical in r11 | `<C>/s11-15-felix-teakettle.jpg` |
| 12 | 05 60.85-62.95 "So what does Mink end up wanting?" | Felix, curious | The best of the set: "so" rounds into "what"'s W, the M seals, the p of "up" seals, and "wanting"'s W puckers | `<C>/s12-05-felix-mink.jpg` |
| 13 | 06 30.90-33.70 "Exactly. Knowing isn't caring." | June, quiet, serious | "Know-" rounds and puckers again on the glide into "-ing". "CAR-" is the big opening, with a slight r rounding after it | `<C>/s13-06-june-caring.jpg` |
| 14 | 01~why-quit 19.80-22.00 "Saying careful isn't a plan." (side scene) | June, quiet, deadpan, worn out | "CARE-" and "PLA-" open most. The f of "careful" bites for about 5 frames (20.53-20.67), and the p of "plan" seals at 21.33-21.40 | `<C>/s15-01wq-june-plan.jpg` |
| 15 | 09~speed-limits 18.20-18.95 "So, no magic." (side scene, 30 fps) | Felix, a little relieved | "So" rounds. The m seals for 3 frames (18.40-18.47), then "MA-" opens widest and "-gic" is smaller with the teeth | `<C>/s16-09sl-felix-magic.jpg` |

New observations, both pre-existing (identical in r11), for face, minor:
- **18 22.77 and 22.83 (9-loud pair, before and after alike):** on the "n" of "enough", the inside of June's mouth shows 4-5 stacked pink-and-white ridged arcs on the left side, like layered slices of tongue or gum. At 22.80 between them, the tongue shows as a flat pink card with a hard vertical edge in the middle of the opening. These are single frames, so at speed they're a flicker. `<C>/a4z-18-enough-teeth.jpg` (3x).
- **04 48.50:** the tongue tip pokes between nearly closed lips for one frame after "again." ends (48.42). It's the n's tongue left up after the sound. Invisible at speed, so no action.

### 3. Known open items, described for face

- **"Good" 18 22.5, the dark pucker hole (9-loud pair, before and after the same; LOUD doesn't touch it). Open, for face.** At 22.20-22.37 June's lips are closed. At 22.40 they part to a thin dark slit. At 22.43 they jump to a small forward pucker with a **solid black oval hole**, showing no teeth, no tongue and no lip interior. The hole is on the far side of the mouth (screen-right in this three-quarter close), and the upper lip's line runs out of it across the near side, so the shape reads as a keyhole, or a whistle. It holds and grows slowly through 22.67 (8 frames), widens into a dark wedge at 22.70-22.73, and opens for "enough" at 22.77. The voice's onset for "Good" (aligned 22.60) is at about 22.60 in the wave, so **5-6 of those 8 frames come before any sound.** Natural "good" is a lax "oo": the lips are only slightly rounded, the jaw a little open and the upper teeth's edge faintly visible, with the rounding starting no more than 2-3 frames before the voice. face's WIP SPELL.ooLax (cb01401a on next-face-r8) is aimed at this. `<C>/c3-18-good-hole.jpg` (3x, 22.20-22.77).
- **The W's pucker blur on "once" 10 20.47 (full-r11 vs full-r12, identical). Open, for face.** 20.40 is the end of "me", a mid oval. 20.43 is a clean small W pucker with a dark round hole. 20.47 is a single smeared frame: the pucker's lip outline is ghosted over a much wider, squarish dark opening, the lower lip shows twice, and a pale line of the lower teeth crosses the lower lip about a third of the way down (the teeth read as drawn through the lip). 20.50 is already the full "wuh" opening, taller than "me", with both rows of teeth. So the W lets go from about jaw 0.1 to full open in 2 frames, with 1 smeared frame between. Invisible at speed, but at full size the middle frame is the only bad one. A third in-between shape (half jaw, lips still forward) or a 3-frame release would fix it. `<C>/c1-10-once.jpg` (2.4x).
- **"once" 10 20.47 in 9:16 (full-r12-port):** the same smeared frame, and worse to look at, because Okafor is frontal in the phone cut. The pucker ghosts over a wide dark opening, and a hard blue-grey line (the lower teeth) runs straight across below the mouth, through the lower lip. `<C>/d7-10-once-port.jpg`.
- **The same blur on "one's" 03~look-inside 14.07** (9-wone after clip, which is the r11 code; full-r12's side scenes weren't rendered yet). 14.00 "next" is open, 14.03 a clean small two-lobed W pucker, 14.07 the smeared frame (the pucker's outline ghosted on a wider dark opening, a pale band under it across the lower lip), and 14.10 full open. It's the same 2-frame release as 10. `<C>/c5-03li-ones.jpg` (3.3x).
  - **In full-r12 itself (identical to full-r11) the W is held longer than in the clip:** a 4-frame pucker at 13.93-14.03 that starts over the "-xt" of "next" (13.85-14.01; that's fine, since the lips are free during x and t), then the smeared frame at 14.07, then full open at 14.10. So the release is still 1 smeared frame. `<C>/d1-03li-ones-r12.jpg`, `<C>/d1b-03li-next-ones.jpg` (13.70-14.10).
  - Also on this sheet, at 14.23 (the s of "one's"), the stacked ridged arcs from item 2 appear again: 4-5 white arcs layered over a pink tongue on the near side. So that artifact shows wherever the tongue rises to the teeth with the mouth open in a three-quarter close: 18 22.77/22.83, 03~look-inside 13.77, 13.90 and 14.23, and Felix in 19 at 44.33. At 5x (`<C>/e1-ridges-03li.jpg`) it's a fan of thin white diagonal streaks over the pink tongue in the near corner, like the lower teeth's edge drawn several times at offsets. At 13.73 the tongue is instead a flat red card filling the near half, with a hard vertical edge against the dark far half. Each is 1-2 frames, a flicker at speed. For face: check the lower teeth and tongue meshes for layered or duplicated shells seen from above.
  - Also at 3x only, the mouth's dark interior has a hard vertical seam about two-thirds across, with the far part a shade darker (14.10-14.20 here, 18 22.80). Very minor.
- **01 30.80-30.87, the tongue band in the laugh's first frames (full-r11 vs full-r12, identical). Open, for face (face-r9b is on it).** The shot cuts in at 30.80, so these are its first three frames. June's lips are parted in a smile by a thin gap. In the near (screen-left) 45-50% of the gap, a flat pink band fills the space between the lips where the upper teeth should be; the far half shows the white edge of the upper teeth. That holds for 30.80, 30.83 and 30.87. At 30.90 the band is gone and the teeth run all the way across, and at 30.93 the laugh opens on the upper teeth (good from there on). At speed it's a pink flicker as the shot starts, reading as the tongue pushed between the teeth. `<C>/c4-01-laughband.jpg` (4x), `<C>/a7-01-laughband.jpg` (the cut and wider context).

### New fault found while checking FV_W: the f drawn after the next word's rounding (2 places)

I swept every f or v word followed by a word starting with y, w, wh or u: 15 pairs in the show, 10 checked at 30 fps against the audio's hiss (`<C>/bin/aprof.sh`). Eight are right, with the f biting on its hiss and the rounding after it:
- 19 19.88 "if you're" (`<C>/g1-19-if-youre-1988.jpg`): the bite at 19.73-19.87 against a hiss at 19.82-19.88, then rounded 19.90-20.03.
- 05 20.89 "gave you" (`<C>/g2-05-gave-you.jpg`).
- 05~retrain 4.23 "if you" (`<C>/h2-05rt-if-you.jpg`).
- 14~warning 17.49 "give you" (`<C>/h3-14w-give-you.jpg`): the bite at 17.40-17.57, then rounded 17.60-17.70.
- 07~a-little-care 5.69, 07 28.62, 17~china 1.90 and 04~real-case 8.59.

(In "gave you" and "if you" the "you" stays a flat slit, the reduced "ya"; that's natural, not a fault.)

Two are wrong, the same way:

- **17 9.00-9.55 (16:9, Felix's close), "If we stop": the f's bite comes after "we"'s rounding, on the voiced "we". Pre-existing (r11 = r12), for face. FV_W doesn't fire here (it isn't among its 7 places).**
  - **The audio:** the "I" is voiced at 9.02-9.05, the f's hiss is at 9.08-9.15, "we" is voiced 9.18-9.35, and the s of "stop" hisses 9.38-9.48.
  - **The aligned words are late:** "If" 9.05-9.21 and "we" 9.33-9.45.
  - **The mouth:** the "I" stays wide open through 9.17, so there's no bite on the hiss. 9.20-9.23 is a small rounded W. **9.27-9.40 is a full F bite** (the upper teeth on the lower lip) for 5 frames, over the voiced "we" and into the s. 9.43-9.47 is the s with both rows of teeth.
  - `<C>/g3-17-if-we.jpg`.
- **19 43.80-44.10 (16:9, Felix's close), "...if you're worried": the f of "if" is drawn about 0.13 s late, after the rounding for "you're". Pre-existing (r11 = r12), for face.**
  - **The audio** (`<C>/bin/aprof.sh book-19 43.70 44.35`): the f's hiss is at 43.80-43.87, with the voiced band down and the >4 kHz band up. "you're" is voiced from 43.90 to 44.03, there's a dip at 44.07-44.13, and "worried" runs from 44.17.
  - **The mouth:**
    - 43.73-43.83: open wide on the "i" of "if", with the tongue showing. So during the hiss there's no bite.
    - 43.87: the jaw rises.
    - 43.90-43.93: a small round pucker (the rounding of "you're").
    - **43.97-44.10:** a full F bite, the upper teeth resting on the lower lip, for 4-5 frames, over the voiced "you're".
    - 44.13-44.17: the W of "worried".
  - So the order on screen is round, then bite, then W, where the sound is bite, then round. At speed it reads as an "f" on "you're" and no f on "if".
  - FV_W listing "19 44.13 worried" among its 7 places means the f is timed right before "worried", which confirms that the f is placed at the end of "you're". It looks like the same FV_OVER/ROUND conflict as "if we", with the y of "you" in the W's place. The f's bite should sit at 43.80-43.87 (on the hiss), and "you're" round right after it.
  - `<C>/d5b-19-if-youre.jpg` (43.60-44.00), `<C>/d5-19-worried.jpg` (43.90-44.40).
- **What the two have in common, for face to trace:** in both, the f's hiss sits well inside the aligned span of its word (17: the hiss ends at 9.15 and "If" is aligned to 9.21; 19: the hiss ends at 43.87 and "if" to 43.93). The bite is then drawn over the next word's aligned span, after that word's rounding has already started, so the round shape and the bite come out in the wrong order. In the eight good pairs, the bite overlaps its hiss. A fix that anchors the f/v's bite to the hiss inside its own word (or caps it at the next word's voiced onset) would cover both.
