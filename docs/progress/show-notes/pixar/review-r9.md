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

### Lip-sync, second pass (7 samples: 19, 12, 16~the-number, 07, 04, 02, 17~china)
- **The missing W is confirmed in 3 more films:** "one" at 19 55.22, 12 19.74 and 17~china 5.14; "once" at 17~china 7.86. Every W spelled with an "o" failed (10 of 10). Every W spelled "w" works at normal speed: want, Would, We're, whatever, what's, switch.
- **Quiet lines opening wide is confirmed in 4 films:**
  - "Honestly" at 16~the-number 2.70
  - "wants" and "can't" at 07 26.6 and 27.7
  - "thermostat" at 04 8.2
  - mildly "inside" and "table" at 19

  12's quiet line is sized right.
- **The widest open sometimes lands on the letter "a", not the stressed syllable:** "ther-mo-STAT" at 04 8.20-8.33. It's right in 02 "smarter"/"smartest" and 19 "in-SIDE".
- **Unstressed or narrow vowels open as wide as stressed ones:** "the", "thing" and "is" at 02 33-35.
- **Fast "we" loses its W** (07 28.70).
- **New:** a final "o" said "oo" loses it. "Two" at 17~china puckers early in silence (6.90-7.07), then opens wide while the "oo" sounds (7.17), so it reads "tw-ah". Also two, to, do, who. "your" isn't rounded (04).
- **Good everywhere:**
  - M/B/P closures, F/V, rests and pauses;
  - timing on the word's start within 0-2 frames;
  - June's laugh flowing into her line at 19 50.4-56.5, which reads natural.

## 9:16 spot check (12 films, 540x960 stills at a6946902)
**Blockers, phone cut only, all with one cause.** In a wide, two-shot or establishing shot, the 9:16 frame keeps one person (or the middle of the set) and drops the other, even the speaker or the scripted actor. 16:9 is fine at the same moment. Routed to the **keeper**. Whether the live release has the same framing is to be checked.
1. **19 59.84-63.03, the final wide.** Ada appears in the doorway at 58.28 and never enters the frame. Felix, who is speaking, is cut down to a sleeve at the right edge, so the ending is lost. Director-confirmed (`cmp-19.jpg`).
2. **10 41.82-47.54, the scripted wide.** June speaks (42.80-45.66) and gets up to switch off the light, but she's off the left edge for most of it (`sheet-10b.jpg`).
3. **13 0-6.89, the establishing shot.** Felix speaks the first line (1.00-5.01) but is out of shot from about 2.5 s (`sheet-13b.jpg`).
4. **13 63.89-69.50, the two-shot.** Only June is in frame; Felix's line at 66.25-67.52 is off-screen.

**Visible:**
- **18 23.37-25.07, the wide.** June's face is cut by the right edge while Felix speaks with his back to us (`cmp-18.jpg`).
- **06 about 6.5-8.13.** The back of Felix's head fills his close for the end of his line. It's the same in 16:9, so it's staging.
- **06 1.70-3.** Felix's face is hard against the right edge, and June's blurred hair covers the left 40%.
- **01 29.9, the wide.** Felix is clipped at the right, with empty ceiling above.
- **10 15.5, the two-shot.** Felix is a sliver of hair.

**Subtle:**
- Two-shots that turn into singles with the speaker in frame (13 22.5, 19 8.9).
- Small figures in tall wides (06, 16).
- 01 98.0's insert, where Felix's blurred sleeve fills the left half.
- 16 15.0: Felix's mouth smeared mid-word.

**Fine:** 04, 09, 14~warning, 16, 08~air-gap and 16~the-number. Closes, singles and over-the-shoulder shots are clean in all 12 films, and no pans or jumps showed in six sets of three stills 0.1 s apart.

Sheets are in `<M>/review-r9-port/`, and the shot lists in `shots/`.
