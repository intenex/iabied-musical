# Reviews of full-r12 (fb3dd3fc), 2026-10-22

Reviewer agents made no code edits. review-r12-a owns this file except the 9:16 section below.

## 16:9 and the window-2 landings (review-r12-a)

Scratch: `<A>` = /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/d6437f05-53be-47e5-93dd-d226406cfa9e/scratchpad/review-r12-a (`strip2.sh` before/after strips, `fd.sh` an ffmpeg frame-difference scan; strips in `<A>/strips`, stills in `<A>/stills`). The machine ran at load 500-760 under the two render queues, so everything here is from frame strips, not real-time playback.

### 1. Window 2's landings from their clip pairs (before vs after, full size)

A whole-frame and a cropped frame-difference scan of every pair shows no new one-frame jumps: the only spikes are the cuts, at the same frames before and after (06's LOOK_CUT moves its cut from 8.13 to 7.20, as intended).

- **9-th, 01 31.47 (a9d11486 LEAD.th, TH_RISE): slightly better, no new fault.** The tongue for "The" now shows from 31.57, one frame later than before (31.53), for 5 frames; the voice's bump is at about 31.67, so it still leads by about 3 frames. At speed it reads as a TH, not as licking the lips. 30.80-31.27 is identical before and after (the pink band at 30.83-30.90 is still there; minor). `<A>/strips/th-mouth.jpg`, `<A>/strips/th-early.jpg`.
- **9-turnsit, 14 13.6-17.5 (d6433ae5 TURN_SIT): better.** In June's close at 14.20-14.60 her eyes were pinned in the outer corners (a side-eye); now they rest near the middle with a small glance, and the head carries the turn. The wide from 14.70 (the walk and the sit) is the same, with no new motion. `<A>/strips/turnsit-face.jpg`, `<A>/strips/turnsit.jpg`.
- **9-standarms, 15 4.8-8 (79b72fdb STAND_ARMS v6): natural, no pops.** Felix's hanging arms are relaxed, palms in, and the local (arm-crop) difference scan is the same as before frame for frame. The only visible change: at the clip's start his near hand eases down from the counter edge to hanging over 4.80-5.03 (7 frames, smooth; before, it was hidden behind his body). `<A>/strips/standarms.jpg`, `<A>/strips/standarms-start.jpg`.
- **9-laughglow, 19 49.8-53 (86fd170c LAUGH_GLOW): better, natural.** Out of the laugh (51.10-51.40) the lids now sit a little lower and the brows come in lower and flatter; the startled wide-eyed look with white above the iris is gone, and she reads warm. The laugh itself (50.70-51.00) is the same. No new jumps. `<A>/strips/laughglow.jpg`.
- **9-fvw, 07 28.7 "if we" and 17~china 1.2-2.8 (7845eb02 FV_W): better.** In 07 the f's bite holds at 28.63, then the lips round into a small W for 2 frames (28.67-28.70) before the vowel opens at 28.73; before, the bite went straight to a flat "ee". In 17~china the change is a frame or two of rounding after the bite (1.80-1.87), hard to see at Felix's size; no new fault. `<A>/strips/fvw07.jpg`, `<A>/strips/fvw17.jpg`.
- **9-lookcut, 06 5.5-9.5 (8cf13715 LOOK_CUT): as described.** About 0.3 s of Felix's turn (6.80-7.17), then the homework insert from 7.20; the back of his head no longer fills 7.2-8.1. No jump before the cut. `<A>/strips/lookcut.jpg`.
- **9-loud (4873bc75):** the director already compared all three pairs; item 3 below checks fresh lines instead.
- **The 19 28-34 far iris (c555bd4e EYE_FAR.read):** no clip pair was made; it's checked in full-r12's 19 against full-r11 when 19 finishes (below).
- **In full-r12's finished films:** 01 31.5's TH matches the after-clip (`<A>/stills/th-r12-check.png`).

## 9:16 (review-r12-b)

Scratch: `<S>` = /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/d6437f05-53be-47e5-93dd-d226406cfa9e/scratchpad/review-r12-b (`sheet.py` = review-r11-port's, with `pp` mode: r12 port left, r11 port right; strips in `<S>/i1`, `<S>/i2`, `<S>/i3`).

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
- 13 66.13/67.83: checked in item 3 once 13 finishes.

No faults to route from item 1.


### 2. Pop scan, full-r12-port against full-r11-port (all 36 as they finish)

Method: `<S>/pop.py` (review-r11-port's jumps.py run on both renders): ffmpeg scdet scores at 180x320; a one-frame spike is a non-cut frame scoring over 1.5 and 2.5x its 13-frame median; a spike is NEW when r11 has none within a frame. Cuts are compared within 2 frames. Per film: `<S>/i2/pop-<film>.txt` (driver `<S>/drive.sh`, log `<S>/drive.log`).

| film | spikes r12/r11 | cuts r12/r11 | new spikes | cut changes |
|---|---|---|---|---|
| 00 | 0/0 | 0/0 | none | none |
| 01 | 6/6 | 24/24 | none | none |
| 02 | 1/1 | 12/12 | none | none |
| 03 | 0/0 | 14/14 | none | none |
| 04 | 0/0 | 9/9 | none | none |
| 05 | 1/1 | 13/13 | none | none |
| 10 | 4/4 | 17/17 | none | none |
| 11 | 0/0 | 10/10 | none | none |
| 12 | 1/1 | 9/9 | none | none |

No new one-frame jumps so far, and the 9:16 shot lists are unchanged (PORT_SHOT kept 9:16's cameras).

### 3. Whole-film 2 fps watch (all 36 as they finish)

Grids: `<S>/i3/g-<film>-NN.jpg` (144x256 a cell, 2 fps plus the first frame after each cut, the speaker under each). Anything doubtful is re-checked at 216x384 or larger against r11 (`pp` sheets: r12 left, r11 right).

- **01:** the speaker is in frame at every line except the deliberate reactions, the same as r11: June's lines over Felix's medium at 93.0-94.7 (he looks at the glass) and over the glass insert at 96.4-100.7. Felix's lean-in closes at 28-29 and his laugh at 77 come near the top edge but keep his hair in frame (same as r11). 92.07-92.33, around critic-r12's "head drop at 92.10": in 9:16 it is a cut at 92.20 to a looser framing, then a slow head lower to the glass, the same as r11, no pop. The glass insert's blurred sleeve (97-100) is unchanged from r11 (review-r11's subtle item). `<S>/i3/01-pp-a.jpg`, `<S>/i3/01-pp-b.jpg`.
- **10:** the speaker is in frame at every line but the known ones: Okafor's voice behind the door in the door wides (1.00-1.70 and 30.5-32.0; the second is CHEAT_BACK's 16:9 item, and in 9:16 it reads the same) and 46.06 (accepted). In Okafor's door close at 2.5-3.5 his lean puts the door's edge over half his face at 3.50 (staging, the same in r11). **33.23 (known settle):** at full size it is one motion-blurred frame of Felix finishing his turn, then sharp and still from 33.27. It reads as a cut on motion, not a camera drift, so leave it. `<S>/i3/10-33.23-settle.jpg`, `<S>/i3/10-okafor-pp.jpg`.
- **11:** clean. Felix's nod at 2.8-3.8 stays in frame (identical to r11, `<S>/i3/11-3s-pp.jpg`). The phone close at 44.5-50 holds the phone at his chin, under the mouth (identical to r11, `<S>/i3/11-phone-pp.jpg`). The 24.33 reaction cut lands 0.3 s into June's line (accepted, as live).
- **00, 02, 03, 04, 12:** clean. The speaker is in frame at every line. The opening wides of 03 (0-1.7, 15.7-19.3) and 04 (17.8-20.4) keep Felix small at the back while he speaks (review-r11's subtle item, unchanged). At 03 39.0 and 52.0, June's line starts 0.2-0.4 s before the cut to her, which is a normal pre-lap. In 04 48.5-50.0, June leans in toward the top edge and back on a still camera, the same as r11 (`<S>/i3/04-48-pp.jpg`).
- **June's 9:16 closes crop the top of her bun** (10 47.6-59.5 and 63.2-70.5; 11 7.6-22.6). The skull stays in frame and only the top of the bun is cut. That is standard close framing and unchanged from r11, so it is not a fault.

## Lip-sync (review-r12-c)

Scratch: `<C>` = /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/d6437f05-53be-47e5-93dd-d226406cfa9e/scratchpad/review-r12-c (`bin/pg.sh` = review-r11's pair.sh made generic: any two mp4s with their film-time offsets, a mouth crop scaled 2-3x at 30 fps, word labels from the timing JSON, the audio wave under the lower row). All 16:9. Where a full-r12 film wasn't finished, the before/after clip pair in out/review is used (after = window 2's commit, the same code as full-r12 for that item).

### 1. Window 2's face landings at their times

- **FV_W, "if we" 07 28.50-28.93 (9-fvw pair): fixed.** Before, the f's bite (28.57-28.63) went straight into a flat, toothy "ee" with no W. After, the bite is the same, then at 28.67 the lips purse forward into a small round W and at 28.70 open small and round, then spread to the "ee" at 28.73. The W is 2 frames, readable at full size, not exaggerated. One soft (motion-blurred) frame at 28.67 as the lips move forward; invisible at speed. `<C>/a1-07-ifwe.jpg`.
- **FV_W, Felix's "If we" 17~china 1.73-2.20 (9-fvw pair): fixed, subtle.** Same bite 1.80-1.93 both; after, 1.97 is a small pursed round W with a dark hole and 2.00 a small round opening, before it was a flat small parted mouth. Reads right in the three-quarter close. `<C>/a2-17ch-ifwe.jpg`.
- **"six" 14 38.20-38.73 (9-six pair): fixed.** The s now shows the teeth nearly together (a slit with the lower teeth line) at 38.30-38.37; before, the lips stayed parted with the tongue showing. The i is a mid, spread opening about two-thirds the height of before, with only a little tongue; the "sax" read is gone. `<C>/a5-14-six.jpg`.
- **LOUD, "enough." 18 22.76 (9-loud pair): no visible change, and not mumbly.** "e-NOUGH" opens wide on the stressed syllable at 22.87-22.97 in both; after is at most a hair smaller. Good. The hole on "Good" before it is item 3.
- **The TH of "The", 01 31.43-31.93 (full-r11 vs full-r12): one frame later, the shape is still wrong. Routed to face.** In r11 the tongue tip shows at 31.53. In r12 the lips are still a closed slit at 31.53, and a thin tongue edge appears at 31.57. From 31.60 to 31.73 r12 is the same as r11: the jaw drops to a vowel-sized opening (about the height of the "ee" in 07's "we"), and the whole tongue lies flat in the lower half of the open mouth with its tip resting on the lower lip, under the upper teeth. That lasts 5 frames. The voice's onset in the wave is at about 31.70, so the tongue is out for 4 frames (31.57-31.67) before any sound, then 2-3 frames with it, and the lips close by 31.83. At full size this reads as resting the tongue on the lip or a "lah", not a TH. A TH wants the jaw nearly closed (teeth about a tongue's thickness apart) with only the tip showing between the teeth, and the jaw shouldn't drop until the vowel. Fix for face: cap the jaw during the TH's lead so it's no more open than the closed slit at 31.53, and start the lead no more than 2 frames before the voice's onset. `<C>/a3b-01-th.jpg` (taller crop) and `<C>/a3-01-th.jpg`.
- **June's eyes after the laugh, 19 50.90-51.95 (9-laughglow pair): fixed.** Through "Three years" (51.17-51.60), after rests the upper lids a little lower, so the top of the iris sits under the lid with no white above it. The brows sit a few pixels lower and flatter (51.27: the near brow is about 8 px lower at 1280x720). Before, the eyes were rounder, with white showing around the iris. It reads soft and warm, not startled. No pop between frames. `<C>/a6-19-eyes-after-laugh.jpg`, `<C>/a6b-19-eyes-brows.jpg` (brows at 51.27/51.37/51.50).
- Still to check once full-r12 has them: "yet." 08 40.30 (LOUD), FV_W's other 5 places (03 35.74, 04~real-case 8.61, 07~a-little-care 5.78, 11 35.79, 19 44.13), and 07 28.7 in full-r12 itself.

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
- **Left, not done:** 00, 02, 03, 04, 05, 06, 07, 08, 09, 09b, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19.
  - At wrap, full-r12 had 00, 01, 02, 03, 10, 11 and 12 complete; the rest need full-r11 or the finished r12.
  - For 10, 11, 12, 14, 15, 16 and 19, map the new time to live through the "retimed" cuts in public/show/timing/book-NN.json (src/show/retime-map.ts `beforeRetime`), since live predates the pause trims.
