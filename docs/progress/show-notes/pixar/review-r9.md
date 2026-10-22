# Reviews of full-r9 (a6946902), 2026-10-22

Three reviewer agents made no code edits. Their frames and sheets are in the director's scratchpad `<M>`, where `<M>` = /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/31a284c9-6ae2-43fd-af8d-6f1dcf762d5c/scratchpad:
- `<M>/review-r9/`: EYE_HOLD, r8 against r9.
- `<M>/review-r9-lips/`: the lip-sync survey.
- `<M>/review-r9-port/`: the 9:16 spot check.

## EYE_HOLD (r8 against r9, all 36 films diffed)
**Regressions, all with one cause: a downward hold bows the head until the face is hair, often mid-line.** Director-confirmed at 15 15.3. Routed to **face**; no release with EYE_HOLD as it is at a6946902.
1. **15 15.3-16.9, Felix ("Here's the one I actually believe…").** A top-of-head view with no mouth, then a fast lift at about 17.0. Strong.
2. **17 35.0-36.9, Felix reading the paper.** His mouth is hidden under his nose for half the line. Strong.
3. **13 61.6-63.9, Felix over the glass ("It melted.").** The bow deepens for 2 s.
4. **01 92.3-94.0, Felix listening.** Mostly hair for about 1 s, and the look-up is quicker.
5. **02 3.8-4.4, Felix's laugh.** The held dip cancels the laugh's head toss.

The suggested fix is to cap or drop the downward pitch and damp it to zero while speaking or laughing. There was no bobbing, drift or wrong-looking eyes.

**Improvements:**
- 18~enforce 12.4-15.0, June: reads grave, not side-eye.
- 18 17.3-19.8, June, and 18 1.8-6.2, Felix.
- 14~warning 13.3-16.4, June.
- All the expected changes landed: 18's ending, 05 55.4, and the single blinks at 12 29.7 and 13 56.8 (16 41's stray second blink is gone too).

**Not fixed:**
- 14~warning 11.6-13.2, Felix: EYE_HOLD never engages.
- 18 15-17, June: the head follows only from about 17.3.
- 19 28-34's mild wall-eye: unchanged.

## Lip-sync survey (10 new samples; June, Felix, Okafor; six side scenes)
**Good everywhere:**
- All 21 M/B/P closures seal on the beat.
- F and V are right.
- Nothing lags: closures land on the word's start, and releases come 1-3 frames later at 30 fps.
- Pauses settle to closed lips, and listeners stay still.
- 3/4 and profile views read well.

**Faults, worst first (routed to face):**
1. **"one", "once" and "one's" never pucker for the "w", so they read "un" and "unce".** That's five instances in four films:
   - 11~balance 5.92
   - 10 20.50 (Okafor)
   - 03~look-inside 12.81 and 14.09
   - 13~ai-checks-ai "one try"

   The fix is a spelled-out W onset for one, once, one's, someone, anyone, everyone and no one. The likely place is lipsync.ts's MISREAD and perform.ts `visemeTrack`.
2. **Quiet lines open as wide as shouts:** "stack" at 13~ai-checks-ai 17.87-18.13 (grim) and "traps" at 06~learn-values 17.1 (sheepish). The emphasis weighting may override the quiet tag; 14's hushed line did scale down.
3. **The widest open lands on the wrong syllable:** "FAC-tories" at 09~speed-limits about 3.5, about 170 ms late.
4. **Fast short words lose their rounding:** "was" at 14 21.20 and "broke" at 14 23.08.
5. **"eighty-six" at 14 about 38.5 is mushy:** one toothy shape held for about 0.8 s.
6. **The known dark hole on rounded vowels.**
7. **Optional:** a 1-frame visual lead, the animation convention.

## 9:16 spot check
(See below when it reports.)
