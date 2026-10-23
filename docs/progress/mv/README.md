# The music-video polish pass: director's log (from 2026-10-22 20:45 UTC)

The user's direction and the builders' brief: [brief.md](brief.md). One progress file per film: `NN.md` (each opens with its builder's RESUME HERE). **The user's review page: `out/review/mv/index.html`** (every before/after pair with its sentence, and each whole polished film when rendered); rebuild it with `python3 tools/mvqa/mkpage.py` after builders add clips. Before/after clips and whole-film renders for the user: `out/review/mv/` (gitignored), one-line descriptions in `out/review/mv/<NN>.txt`.

The user's rule for this pass: run each 5-hour window to about 98%, pause, resume as soon as it resets, until the weekly limit hits 100%. Nothing is released or deployed without the user's word.

## Wave 1 (started ~20:50 UTC 2026-10-22): Act III and No. 08

| film | builder | short / hero prefix | worktree / port | branch |
|---|---|---|---|---|
| 13 First Try | mv-13 | try / ft- | out/wt-mv-13 :5240 | next-mv-13 |
| 14 Prompt Critical | mv-14 | pc / pc- | out/wt-mv-14 :5242 | next-mv-14 |
| 15 Lead Into Gold (old-timey talkers) | mv-15 | gold / gd- | out/wt-mv-15 :5244 | next-mv-15 |
| 16 I Don't Want to Be Alarmist (old-timey talkers) | mv-16 | alarm / al- | out/wt-mv-16 :5246 | next-mv-16 |
| 17 Ladder in the Dark | mv-17 | ladder / ld- | out/wt-mv-17 :5248 | next-mv-17 |
| 18 Shut It Down | mv-18 | shut / sd- | out/wt-mv-18 :5250 | next-mv-18 |
| 08 Point a Stick (the talking, the obsidian sharpening) | mv-08 | stick / ps- | out/wt-mv-08 :5252 | next-mv-08 |

## Wave 1b (started ~21:15 UTC): Act II

| film | builder | short / hero prefix | worktree / port | branch |
|---|---|---|---|---|
| 10 Sixteen Hours | mv-10 | sixteen / sh- | out/wt-mv-10 :5254 | next-mv-10 |
| 11 Sable-Mini | mv-11 | mini / mn- | out/wt-mv-11 :5256 | next-mv-11 |
| 12 The World Doesn't End | mv-12 | world / wd- | out/wt-mv-12 :5258 | next-mv-12 |

## Wave 2 (started ~21:55 UTC): old-timey talkers

| film | builder | short / hero prefix | worktree / port | branch |
|---|---|---|---|---|
| 07 Hopes and Copes (toy theatre) | mv-07 | hopes / hc- | out/wt-mv-07 :5260 | next-mv-07 |
| 09 Could a Superintelligence (puppets) | mv-09 | quiz / qz- | out/wt-mv-09 :5262 | next-mv-09 |

## Wave 3 (started ~01:45 UTC 2026-10-23)

| film | builder | short / hero prefix | worktree / port | branch |
|---|---|---|---|---|
| 04 Go Hard (1960s caper, old-timey talkers) | mv-04 | gohard / gh- | out/wt-mv-04 :5264 | next-mv-04 |
| 19 Where There's Life (finale) | mv-19 | life / wl- | out/wt-mv-19 :5266 | next-mv-19 |

## Status
- **17 Ladder in the Dark: DONE (mv-17, ~03:15 UTC).** Whole films `out/review/mv/ladder-in-the-dark-new-{720p,720x1280}.mp4`; director-checked side by side with the release at 10.5, 21.5, 49, 78.5, 138 (the merge: towers huddle, no pass-through), 143.5, 191.5 (flags off the heads), 198. Open (minor): 84.2's pre-roll over the badge, a 4-row lyric in 9:16 at "If we don't, they will". Its whole-film render predates the kit's lyric-scrim change (1c0e774b): re-render before any release.
- **10 Sixteen Hours: DONE (mv-10, ~04:50 UTC).** Whole films `out/review/mv/sixteen-hours-new-{720p,720x1280}.mp4` (from f7bbb991, before the kit's lyric-scrim changes 1c0e774b/abc880b5: re-render before any release). Release rubric Camera 2 -> 4.5. Open (ranked): the bridge's dark hall too dark at phone size (178.9-182.6), the intro's 7-10 s repeat framing, v2's crowded top (108-118, 16:9), ch3's bright fold bar (216-217), the ghost forearm at 252.0-252.5.
- **06 Correct Nest:** mv-06 started ~04:50 UTC (port 5270, branch next-mv-06) in 10's slot.
- **Kit (director):** abc880b5 the lyric ground stays fully on through a hand-off (no blink between close lines; No. 12 br 209.9).
- **07 Hopes and Copes: DONE (mv-07, ~06:30 UTC).** Whole films `out/review/mv/hopes-and-copes-new-{720p,720x1280}.mp4`; rubric 4+ everywhere, Camera 5/5, Idea 5/5. Open (minor, kept): the young man's tiny jaw at desk scale, his legs at the coda stamp's edge, the candle behind his head, the theatre covering her shadow at 178-180 (16:9).
- **16 I Don't Want to Be Alarmist: DONE (mv-16, ~06:55 UTC).** Whole films `out/review/mv/i-dont-want-to-be-alarmist-new-{720p,720x1280}.mp4` (with the lyric-scrim changes); rubric 4+ in both aspects after 3 rounds. Open (low): the lifeboat step 81-82 dim; the faces are period sculpts by design.
- **09 Could a Superintelligence Do That?: DONE (mv-09, ~07:10 UTC).** Whole films `out/review/mv/could-a-superintelligence-do-that-new-{720p,720x1280}.mp4`; rubric 4/4 on every row after 3 rounds (Camera 2 -> 4, the talking puppets 2 -> 4). Open: the final chorus's crane back (166-170.5, ~71 px/f, kept as one deliberate move), small camera kicks on hits.
- **mv-review-b** (fresh eyes, ~07:25 UTC) reviews No. 09, then Nos. 13, 15, 12, 18, 14, 11 as they finish; findings in `docs/progress/mv/review-b.md`.
- **12 The World Doesn't End When You Die: DONE (mv-12, ~07:40 UTC).** Whole films `out/review/mv/the-world-doesnt-end-when-you-die-new-{720p,720x1280}.mp4`; round 3: Camera, Idea, Lyrics, Style 5; the rest 4 (flat woodblock planes keep Form/Light/Depth at 4). Open (minor): 9:16 85.5 reactor sketch low contrast, 9:16 136-138 machine small, Fig. 7's wing edge, the last line lingering into the Coda (kit, in the queue).
- **14 Prompt Critical: DONE (mv-14, ~07:50 UTC).** Whole films `out/review/mv/prompt-critical-new-{720p,720x1280}.mp4` (rendered just before the lyric-scrim kit change: re-render before release); rubric 4+ everywhere, Idea 5, Camera 2 -> 4. Contact-checked hands (the e-stop thumb no longer sinks into the cap). Open: the drop's core blooms detail away (179-186), 9:16 final frame's small gauges (257-261), the OFF-lever arrival a little quick (234.2).
- **08 Point a Stick: DONE (mv-08, ~08:05 UTC).** Whole films `out/review/mv/point-a-stick-new-{720p,720x1280}.mp4`; rubric 4+ everywhere, Idea 5. The user's two notes fixed: the talking (hinged jaws on the syllables, blinks, nods, breaths; the scroll leaves the lips) and the obsidian knapped for real (hammerstone on a core over the knee, flakes; 240 fps contact probe clean). Open: 9:16 intro pull-back a little fast (~79 px/f), the final tilt quick (74/95 px/f), the blacksmith's hammer and chess-hand contacts unchecked at 30 fps. Its `softHit()` is now in kit/anim.ts for every film's camera kicks.
- **11 Sable-Mini: DONE (mv-11, ~08:15 UTC).** Whole films `out/review/mv/sable-mini-new-{720p,720x1280}.mp4`; rubric 4/4 on every row after 3 rounds. v2's whippy camera is now holds and cuts; the phone no longer floats and flips itself; six 9:16 framings fixed. Open: the shared hand model's fingertips read as red blobs in phone closes, the plain city towers, the 47-49 s half-empty shot, the bridge's small captions on phones.
- **13 First Try: DONE (mv-13, ~08:20 UTC).** Whole films `out/review/mv/first-try-new-{720p,720x1280}.mp4`; round 3 rubric 4+ in both aspects (Camera 4-5, Style 5 in v1/choruses/v2/final). The "handheld macro rig" (crash zooms, whips 140-230 px/f, wobble) is now holds, slow pushes and hard cuts. Open (minor): the TRIES digits small in 16:9 wides, ch2's faint report text, 9:16 v3 empty desk, the AI tangle's blue.
- **15 Lead Into Gold: DONE (mv-15, ~08:40 UTC).** Whole films `out/review/mv/lead-into-gold-new-{720p,720x1280}.mp4`; last round Camera 5/4, Lyrics 5/4, Style 5/5, the rest 4 (release Camera 2/2, Lyrics 3/3). The old-timey talkers open per syllable from the lip line, heads lift with weight; ~35 whips are cuts; the page and the rocket's fold no longer pass through figures. Open (minor): the fold-out backs blue-grey for ~1 s (197.5-198.8), mouths too small to read in wides.
- **18 Shut It Down: DONE (mv-18, ~09:00 UTC).** Whole films `out/review/mv/shut-it-down-new-{720p,720x1280}.mp4` (from cd95dd2a); round 3 every row 4, Idea 5, Camera 2 -> 4. Crash zooms, whips, jump-cut pairs and handheld kicks gone; cards held from behind, elbows down, the seam's neighbours point and laugh; crowd defocus at 32 samples. Open: the POV lift tilt 52/58 px/f (under the whip line), v2's board push 29/41.
- **~09:10 UTC: round 2 for finished films** (builders resumed with SendMessage): mv-17, mv-10, mv-14 on their own open lists, then a whole-film re-render with the kit changes (scrim hand-offs, word-pop cap, softHit); mv-09 on review-b's six findings (the skeptic's mumbling and pucker O at 43.1-44.6, the hostess's seam "muzzle", the hummed "And remember", THE CEILING's flicker, camera 2's stepped defocus, 9:16 PREDICTED/HAPPENED cards). Every finished film's whole render predating 1754e0d1 must be re-rendered before any release.
- **19 Where There's Life: DONE (mv-19, ~09:45 UTC).** Whole films `out/review/mv/where-theres-life-new-{720p,720x1280}.mp4`; rounds 2-3 every row 4/4, Idea 5/5 (release Camera 2, Light/Clarity 3). 13/19 whips gone; the bridge is one slow walk along the panel; SHE LIVED held whole; the two gold payoffs bold on walnut. Open: the final's crane to the sun peaks 44 px/f (RISE_OFF in final.ts), 9:16 "lift up our voice" table above the hands. Tip: `render/render.ts` reads stdin, so wrap it with `< /dev/null` in `while read` loops.
- **~08:00 UTC: conservative passes on Nos. 01-03** (the user's quality bar): mv-01 (easy, :5272), mv-02 (andyet, :5274), mv-03 (grown, :5276). Clear defects only; the look, pacing, staging and camera style stay. Free slots after that go to the reviewers' fix rounds.
- **mv-review-a** (fresh eyes, ~06:35 UTC) reviews the finished films (07, 10, 17, then 16) against Nos. 01-03 and their releases; findings in `docs/progress/mv/review-a.md`. Route its defects back to the films' builders (resume them with SendMessage).
- **05 Ice Cream:** mv-05 started ~04:30 UTC (port 5268, branch next-mv-05) in 17's slot.

- **~05:05 UTC 2026-10-23: paused for the 5-hour limit (89%, resets 06:00 UTC).** All 14 active builders (04, 05, 06, 07, 08, 09, 11, 12, 13, 14, 15, 16, 18, 19) were told to push WIP, update RESUME HERE and stop. After the reset, resume each with SendMessage ("resume: git status first, then carry on from your RESUME HERE"); a fresh session relaunches them from the table above and their RESUME HERE.

- **06:05 UTC: resumed** after the reset (5-hour 0%, weekly 61%): every active builder was sent "RESUME" (SendMessage, context intact). At this burn (~23% of the week per 5-hour window) the weekly limit runs out around 13-15 UTC 2026-10-23: at ~95% weekly, checkpoint everyone (push WIP, RESUME HERE) and let it run to 100%; after the weekly reset (2026-10-24 16:00 UTC) a session resumes them from this file.

- **~09:00 UTC (08:57 by the clock): paused for the 5-hour limit (84%, resets 11:00 UTC; weekly 83%).** Active then: mv-01, -02, -03, -04, -05, -06, -09, -10, -14, -17 (round 2s for 09/10/14/17), mv-review-a, mv-review-b; all told to push WIP and RESUME HERE and stop. Resume each after 11:00 with SendMessage. After that, about 17% of the week is left: at ~95% weekly, a final checkpoint (everything pushed, RESUME HERE current, this file's state current) before the weekly limit (resets 2026-10-24 16:00 UTC).

- **On resume after 11:00 UTC, also:** send mv-07 round 2 with review-a's No. 07 defects (147.0-148.1 the candle through the young man, 115.63 the one-frame grey slam flash (cf. No. 17's STOMP_FLASH), 79.6 the v4 line riding over the corner title, 9:16 25.45 pasture pan ~48 px/f, the THEATRE OF PROOFS header burning out, the tiny 9:16 company at 137-138); review-a's verdict: No. 07 is at Nos. 01-03's level.

## Next waves (as builders finish)
Old-timey talkers: (done: 04) (gohard / gh-, the 1960s caper). Then 05, 06, and a last pass on 01-03.

## If a session ends mid-pass
Read this file, then each `NN.md`'s RESUME HERE; relaunch each unfinished film's builder (model opus) with: "You are mv-NN, resuming. Read docs/progress/mv/brief.md in full, then docs/progress/mv/NN.md's RESUME HERE, and continue." plus the film's line from the table above.

## Director's shared-file queue
- **DONE** (director, 01:35 UTC; No. 12's Coda qa-fit at 540x960 now clean) **hud.ts `callout()` safe area** (from mv-12, 2026-10-23): it clamps to `c.canvas.width/height` (device px) while drawing in design units, so at any size other than the design size (qa-fit's 540x960, a 1280x720 review render) labels are clamped to the wrong box. Fix: compute the safe box in design units. Check every film's callouts in both aspects after the fix (qa-fit at 540x960 and 1080x1920).
- **DONE 1c0e774b** (director, ~03:20 UTC; clearFirst didn't help) **kit/lyrics.ts slip hand-off ghost** (from mv-12, 2026-10-23): the scrim now keeps an outgoing line's full room while it's visible and eases back over SLIP_SETTLE 0.25 s after; every film's hand-offs hold their scrim ~0.25 s longer. Original report: on slip/scrim themes, `keep()` shrinks the slip on a cubic from vanish-0.25 while the outgoing line fades linearly from vanish-0.28, so the old line's ends hang past the slip at 20-40% alpha for ~0.2 s (No. 12 ch1 101.9-102.3, ch2, br 209.9; any film whose new line is shorter). First try: the film-local `look.clearFirst` (mv-12 testing). If that fails, change keep() to follow the outgoing line's own alpha with a lag (slip full until alpha < ~0.3), then check every slip/scrim film's hand-offs (12, 15, 16 and the printout/enamel/neon films).
- **2026-10-23 ~02:40 UTC: an API connection error (ECONNRESET) stopped seven builders at once** (07, 08, 09, 14, 17, 18, 19); each was resumed with SendMessage (context intact). If it happens again: resume each with "your run was cut by an API connection error; git status first, then carry on".
- **DONE** (director ~07:20 UTC) **kit/lyrics.ts: a word's pop spreads to its neighbours on long words** (from mv-09): POP_ROOM caps a long word's pop scale and chromatic split at 0.05 of the type size per side; "And remember" / "Obviously not" (No. 09 171.3, 43.5) read with clear gaps at the pop.
- **kit/lyrics.ts: the song's last sung line lingers ~2.2 s after it's sung** (windowOf: `vanish = end + (songLast ? 2.2 : 0.7)`), into No. 12's Coda (269.8-272.0). Wish (mv-12): a per-section option to end lines at a given time, so the last line can leave on the swell.
- **Storage (from mv-16):** the r1 people-mesh cache `public/.cache/al-people/c7f7bdcb` (462 MB) can go once no worktree older than 1f7353c2 needs to render Nos. 16 or 18 (the current cache is `494b2d04`). Do it at session end after checking.

- **11:03 UTC: resumed** after the reset (5-hour 0%, weekly 84%): mv-01, -02, -03, -04, -05, -06, -09, -10, -14, -17, mv-review-a, mv-review-b sent "RESUME" (SendMessage); mv-07 sent round 2 with review-a's six No. 07 findings. About 16% of the week is left, less than one full window at this burn: at ~95% weekly, the final checkpoint (everything pushed, RESUME HERE current, this file current) before the weekly limit (resets 2026-10-24 16:00 UTC).
- **06 Correct Nest: DONE (mv-06, ~11:40 UTC).** Whole films `out/review/mv/correct-nest-new-{720p,720x1280}.mp4` (from 4fe3c51f, with the kit's lyric changes); rubric 4+ in both aspects after 3 rounds, Idea 5 (release Camera 2). Birds blend between poses and hop instead of sliding; the outro nuzzle stops at contact; the 91 stones arc over the heap into the grid; the model credit is off the end card; whips 5 -> 0, one-frame pops 16 -> 0 (peaks 50 / 58 px/f). Director-checked the nuzzle and stones clips. Open (minor): 9:16 v3 and final cranes ~58 px/f, the heap's blotchy core as the stones leave, the bridge's 9:16 first shot shows the low-poly bird, the intro's "(primes)" under its leader line.
- **Kit (director, eb0cafa0):** `LyricLook.lastHold` (default `LAST_HOLD` 2.2 s): a look can shorten how long the song's last sung line stays. No. 12's outro sets 0.7 s (`LAST_LINE_HOLD`), so "...much longer" leaves at 270.5 instead of hanging over the Coda's first card; checked in both aspects. Other films are unchanged.
- **13 First Try: round 2 (~11:30 UTC)** on review-b's six findings (the wrench through the fist, the 9:16 sticker off the edge, the chorus glow across the cut, BEFORE|AFTER hidden, counters through the lyric, the zine cover pile-up); mv-13 resumed.
- **03 Grown, Not Crafted: DONE (mv-03, ~11:50 UTC; conservative pass).** Whole films `out/review/mv/grown-not-crafted-new-{720p,720x1280}.mp4`; rubric 5 on every row in both aspects. 19 of ~40 in-section cuts showed a one-frame blend of both shots (`sections/cutlock.ts` now holds each frame on one shot; director-checked at 30 fps at 48.3 and 66.5 against the release); camera faults (12.0 jump, 9:16 pane drops, the intro crane's lurch); 9:16 GROWN/code framing; stepped defocus at 40 samples. The bar frames are unaffected except 012.60's smoother defocus. Open (minor): the tentacles' stepped copies at 126.5 and 170.2 (render the release with `--q '&spp=2'`), 9:16 161.5-164 the ship's bow cut at the left edge.
- **mv-03 next: a read-only blended-cut audit of every film's new render** -> `docs/progress/mv/cuts-audit.md` (route each film's list to its builder).
