# The talking pass across films (mv-talk, round 3 window 3)

The user's named complaint: "in all the old-timey videos the people talking look really unnatural; make them smoother while still fitting the style". The fault: nods, head accents and hand beats that start at full speed on the first frame of each word, so heads twitch on every word. The model fix is No. 08's a191b953 (`accent()` in `heroes/ps-talk.ts`: eased in from rest a beat ahead of the word, peaking on the vowel, settling). Each film gets its own copy in its own hero file (no kit change). Nos. 01, 03, 07, 08 belong to other builders.

How to measure without rendering: `…/scratchpad/mvtalk-stats.mts <hero.ts> public/timing/<slug>.json <line index|prefix> [from to] --seed n [--print]` builds the film's talk track from the aligned words and prints, per 30 fps frame, the peak change a frame (mrad/f) and the peak second difference (the jolt, mrad/f2) of head()/beat() (or acting().at(t).nod/tilt for No. 09). Calm targets (No. 08 after): head under ~7 mrad/f, jolt under ~5-7.

## RESUME HERE
- Worktree `out/wt-mv-talk` (:5298), branch `next-mv-talk`.
- **No. 04 (done, landing):** gh-voice.ts `accent()`; head 17.7 -> 7.0 mrad/f, jolt 20.9 -> 7.0; laugh throw 0.27 -> 0.45 s; intro `STARTLE` eased. See 04.md.
- **No. 09 (done):** qz-perform.ts `ACTING.stroke`: the antic was a half sine starting at full speed, handing over to a 0.15 s dip mid-swing; now min-jerk legs (rise from rest, pause, dip over 0.34 s, back over 0.45 s): nod 17 -> 9-10.5 mrad/f, jolt 10 -> 2.7; on screen (close-up track) 1.84 -> 1.12 px/f (16:9), 1.90 -> 1.04 (9:16). See 09.md.
- **No. 16 (checked, already eased):** al-people.ts `performAt` (phrase lift and accents on min-jerk `sstepM`): head peak 4.6-6.0 mrad/f, jolt 3-6 over the intro and ch1 lines; no change.
- On-screen measure: `/opt/homebrew/bin/python3.14 …/scratchpad/mvtalk-track.py <mp4> <ss> <dur> <w:h:x:y>` (phase correlation of a face crop: px a frame, jolt px/f2; pick a crop with no arm crossing it).
- Next films: No. 16 (`al-people*.ts`), No. 15 (`gd-figures.ts`), No. 10 (`sd-people.ts`), then `git grep` for other talkers.
