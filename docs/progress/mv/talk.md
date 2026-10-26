# The talking pass across films (mv-talk, round 3 window 3)

The user's named complaint: "in all the old-timey videos the people talking look really unnatural; make them smoother while still fitting the style". The fault: nods, head accents and hand beats that start at full speed on the first frame of each word, so heads twitch on every word. The model fix is No. 08's a191b953 (`accent()` in `heroes/ps-talk.ts`: eased in from rest a beat ahead of the word, peaking on the vowel, settling). Each film gets its own copy in its own hero file (no kit change). Nos. 01, 03, 07, 08 belong to other builders.

How to measure without rendering: `…/scratchpad/mvtalk-stats.mts <hero.ts> public/timing/<slug>.json <line index|prefix> [from to] --seed n [--print]` builds the film's talk track from the aligned words and prints, per 30 fps frame, the peak change a frame (mrad/f) and the peak second difference (the jolt, mrad/f2) of head()/beat() (or acting().at(t).nod/tilt for No. 09). Calm targets (No. 08 after): head under ~7 mrad/f, jolt under ~5-7.

## RESUME HERE
- Worktree `out/wt-mv-talk` (:5298), branch `next-mv-talk`.
- **No. 04 (done, landing):** gh-voice.ts `accent()`; head 17.7 -> 7.0 mrad/f, jolt 20.9 -> 7.0; laugh throw 0.27 -> 0.45 s; intro `STARTLE` eased. See 04.md.
- **No. 09 (in progress):** qz-perform.ts `ACTING.stroke`: the antic was a half sine starting at full speed, handing over to a 0.15 s dip mid-swing; now min-jerk legs (rise from rest, pause, dip over 0.34 s, back over 0.45 s): nod 17 -> 9-10.5 mrad/f, jolt 10 -> 2.7. Next: render a talking shot (v1 44-47 skeptic, 46-51 hostess) both aspects, clip pair `09-talk`.
- Next films: No. 16 (`al-people*.ts`), No. 15 (`gd-figures.ts`), No. 10 (`sd-people.ts`), then `git grep` for other talkers.
