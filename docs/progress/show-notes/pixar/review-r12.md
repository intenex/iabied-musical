# Reviews of full-r12 (fb3dd3fc), 2026-10-22

Reviewer agents made no code edits. review-r12-a owns this file except the 9:16 section below.

## 16:9 and the window-2 landings (review-r12-a)

Scratch: `<A>` = /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/d6437f05-53be-47e5-93dd-d226406cfa9e/scratchpad/review-r12-a (`strip2.sh` before/after strips, `fd.sh` an ffmpeg frame-difference scan; strips in `<A>/strips`, stills in `<A>/stills`). The machine ran at load 500-760 under the two render queues, so everything here is from frame strips, not real-time playback.

### 1. Window 2's landings from their clip pairs (before vs after, full size)

A whole-frame and a cropped frame-difference scan of every pair shows no new one-frame jumps: the only spikes are the cuts, at the same frames before and after (06's LOOK_CUT moves its cut from 8.13 to 7.20, as intended).

- **9-th, 01 31.47 (a9d11486 LEAD.th, TH_RISE): slightly better, no new fault.** The tongue for "The" now shows from 31.57, one frame later than before (31.53), for 5 frames; the voice's bump is at about 31.67, so it still leads by about 3 frames. At speed it reads as a TH, not as licking the lips. 30.80-31.27 is identical before and after (the pink band at 30.83-30.90 is still there; minor). `<A>/strips/th-mouth.jpg`, `<A>/strips/th-early.jpg`.
- **9-turnsit, 14 13.6-17.5 (d6433ae5 TURN_SIT): better.** In June's close at 14.20-14.60 her eyes were pinned in the outer corners (a side-eye); now they rest near the middle with a small glance, and the head carries the turn. The wide from 14.70 (the walk and the sit) is the same, with no new motion. `<A>/strips/turnsit-face.jpg`, `<A>/strips/turnsit.jpg`.
- **9-standarms, 15 4.8-8 (79b72fdb STAND_ARMS v6): natural, no pops.** Felix's hanging arms are relaxed, palms in, and the local (arm-crop) difference scan is the same as before frame for frame. The only visible change: at the clip's start his near hand eases down from the counter edge to hanging over 4.80-5.03 (7 frames, smooth; before, it was hidden behind his body). `<A>/strips/standarms.jpg`, `<A>/strips/standarms-start.jpg`.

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
- 11 24.32 and 13 66.13/67.83 are checked in item 2 once those films finish.

No faults to route from item 1.

