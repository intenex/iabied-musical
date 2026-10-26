# The talking pass across films (mv-talk, round 3 window 3)

The user's named complaint: "in all the old-timey videos the people talking look really unnatural; make them smoother while still fitting the style". The fault: nods, head accents and hand beats that start at full speed on the first frame of each word, so heads twitch on every word. The model fix is No. 08's a191b953 (`accent()` in `heroes/ps-talk.ts`: eased in from rest a beat ahead of the word, peaking on the vowel, settling). Each film gets its own copy in its own hero file (no kit change). Nos. 01, 03, 07, 08 belong to other builders.

How to measure without rendering: `…/scratchpad/mvtalk-stats.mts <hero.ts> public/timing/<slug>.json <line index|prefix> [from to] --seed n [--print]` builds the film's talk track from the aligned words and prints, per 30 fps frame, the peak change a frame (mrad/f) and the peak second difference (the jolt, mrad/f2) of head()/beat() (or acting().at(t).nod/tilt for No. 09). Calm targets (No. 08 after): head under ~7 mrad/f, jolt under ~5-7.

## RESUME HERE
- Worktree `out/wt-mv-talk` (:5298), branch `next-mv-talk`.
- **No. 04 (done, landing):** gh-voice.ts `accent()`; head 17.7 -> 7.0 mrad/f, jolt 20.9 -> 7.0; laugh throw 0.27 -> 0.45 s; intro `STARTLE` eased. See 04.md.
- **No. 09 (done):** qz-perform.ts `ACTING.stroke`: the antic was a half sine starting at full speed, handing over to a 0.15 s dip mid-swing; now min-jerk legs (rise from rest, pause, dip over 0.34 s, back over 0.45 s): nod 17 -> 9-10.5 mrad/f, jolt 10 -> 2.7; on screen (close-up track) 1.84 -> 1.12 px/f (16:9), 1.90 -> 1.04 (9:16). See 09.md.
- **No. 16 (checked, already eased):** al-people.ts `performAt` (phrase lift and accents on min-jerk `sstepM`): head peak 4.6-6.0 mrad/f, jolt 3-6 over the intro and ch1 lines; no change.
- On-screen measure: `/opt/homebrew/bin/python3.14 …/scratchpad/mvtalk-track.py <mp4> <ss> <dur> <w:h:x:y>` (phase correlation of a face crop: px a frame, jolt px/f2; pick a crop with no arm crossing it).
- **No. 15 (checked, already eased):** gd-figures.ts `accentAt` is already the accent shape (x^2 e^(2(1-x)), from rest) on long words only: head 6.8-11.2 mrad/f, jolt 4.9-8.4. No change; if it ever reads busy, `TALK.accentPeak` 0.2 -> 0.26 brings it to ~8-9 / ~5.8.
- **No. 10 Sixteen Hours: no talkers** (sh-* heroes have no heads/mouths; `sd-people.ts` is No. 18 Shut It Down's crowd).
- **No. 18 (done):** sd-people.ts `LAUGH_HA`: the laugh was one constant 4.6 Hz sine on every laughing figure's head and body; now irregular eased "ha"s in swelling bursts (head mean 14.8 -> ~5.5 mrad/f at a full laugh). Seam close 126.4-129.4. See 18.md.
- **No. 05 (checked, already eased):** icecream v3-speech.ts `nodAt` is a Gaussian dip (from rest). **No. 12:** wl-figures (Bayeux) have no per-word head motion (a static `talk` pose and scrolls).
- **Last sweep (done):** `git grep` over the other films for word-keyed head moves (hit()/kick kernels on head, nod, jaw, tilt; loops over words): none left in Nos. 02, 06, 11, 13, 14, 17, 19 (no talking heads there). Seen, not a talker, left: No. 02 v2 `riverState().nod` (the beaver's dip on "dam": a smooth rise into a hit() decay, a kink at its peak; v2.ts 332).
- **Possible follow-ups (small, not done):** No. 04 `fanWave` (the Professor's fan flick starts each stroke at full speed, by design a flick); No. 04 the laugh's "ha" head kick (`gh-professor.ts` Student `ha * 0.05`, a 1.4-frame catch, tiny on screen); No. 15 `TALK.accentPeak` 0.2 -> 0.26 if its accents ever read busy.
- **Landed on main:** 975c2837 (No. 04), 825ee3b6 (No. 09), 94f5cb02 (No. 18), with docs cc7d1397, c6cc17d7, 291c7a44 and this note. Clip pairs: `04-talk`, `04-talk-9x16`, `04-laugh-9x16`, `09-talk`, `09-talk-9x16`, `18-laugh`, `18-laugh-9x16` (lines in out/review/mv/NN.txt).
- **The talking pass is complete** for the films assigned (04, 09, 16, 15, 10) plus 18; Nos. 01, 03, 07, 08 were other builders'.
