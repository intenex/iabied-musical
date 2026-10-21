# Fresh-eyes review of full-r7 (9d543f36), 2026-10-21

A reviewer agent (no code edits) watched out/review/full-r7, all 36 book films. Its method: 2 fps sheets, a frame-difference scan for in-shot pops, full-size frames and 10-30 fps strips. It was cut short by the usage window, so the director judged the three main items it hadn't reached; those verdicts are marked below.

Frames are in the director's scratchpad, `<M>/review-r7/frames/`, where `<M>` = /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/31a284c9-6ae2-43fd-af8d-6f1dcf762d5c/scratchpad.

There are no blockers. The scan found no in-shot camera jumps in any film. Its flags at 13 4.17 and 10 44.77 are the scripted lamp switches.

## Visible
1. **11 49.6-50.3, Felix, the end of the phone close.**
   - His head pitches hard down, so at 49.9-50.0 only his hair and brows are in frame.
   - It then snaps up into a stare straight into the lens just before the cut, though June is off-screen.
   - The lens stare was also in r6. The dip probably came with PHONE_READ.
   - Routed to **acting-r7**.
2. **13 65.6-67.4, Felix ("One try.").** His head drops deep and swings toward the glass, and his face is buried at 66.4-66.8. It still reads as a lunge, and r6 is identical. Routed to **acting-r7**.

## Subtle
3. **16~the-number 8.0-9.0, June ("one in ten").** Both hands go up, palms out and fingers spread, which reads as "don't shoot" over a statistic. Pre-existing. Routed to **acting-r7**.
4. **The index-to-temple pose appears three times.** Each fits its word, but it's one stock pose repeated. Pre-existing; **acting-r7**, low priority.
   - 07~a-little-care 15 (Felix)
   - 08 24.6 (June)
   - 14 31.5-32.6 (June)
5. **10 26.00, Okafor's over-the-shoulder shot.** Felix's soft foreground head and ear nudge for one frame. Pre-existing. Routed to **acting-r7** (what moves).
6. **07 19.66-19.70, June's close.** There's a one-frame jump as her lids open after a blink. The scan found it; it wasn't confirmed at full size. Routed to **face-r7**.
7. **15 3.5-10.6, Felix at the stove.** A hot white specular streak on the fridge's edge sits beside his head through the whole shot. Routed to the **keeper** (look).
8. **14~warning 11.5-13.0, Felix's single from June's side.** The foreground June is a blown-out white cardigan blob filling the left quarter of the frame, with her head cropped off. Routed to the **keeper**.
9. **13~ai-checks-ai 0-0.6.** The scene opens on June dropping into her chair in about 0.6 s, the same as r6. Routed to **acting-r7** (start her seated); a camera trim is the fallback.

## The director's verdicts on what the reviewer didn't reach
- **Eye-lines (fixed by EYE_READ):**
  - **01 49-56:** Felix's eyes now point toward June in the left foreground (`z01_52_ab.jpg`, r7 over r6).
  - **07 2-12:** Felix looks down and left toward June (`E07_6.jpg`).
  - **10 1.7-28:** section 9 of the review page has it before/after.
- **June's laugh (19 50-52, full frame):** it reads natural. Her hand goes to her chest, her eyes squeeze shut and her smile shows teeth. Three things remain:
  - The teeth read as a bright flat bar. The fix is cfc2ac9e, in QA on face-r7.
  - The top of her bun clips as her head dips. 4efa4d48 raised the close 12 cm, after r7.
  - Her far eye squints oddly at 50.0-50.4: the far iris in three-quarter views, a known face item.
- **Lip-sync (01 36.4-39.5, "You quit? You loved that job."):** the mouth shapes are right.
  - The lips round on "You" and through the "qu-" of "quit".
  - The tongue shows on "th".
  - The lips close for the "b" of "job".
  - Timing residuals are face-r7's work on whole-show sync (envcorr).

## Not reached
- 18, 18~enforce and 00.
- 19, beyond single frames.
- 16~the-number after 17.5.
- 10's new establishing and door shots, and 06's turn: section 8 of the review page has these before/after.

## Confirmed fixed since review-r6
- 08: the finger lands on her temple, clear of her eye.
- The "I know" temple gesture is gone from 15~the-cures, 16~the-number and 16 41.3.
- 16 45: the brow rub rests on the forehead.
- 17: Felix holds the letter.
- 14: the lamp bead is off June's bun.
- 11: the phone is in frame and lights his face.
- 04: the long close is cut at 30.40.
- Eyes read parallel and on the partner in 15 5.5 and 44.5, 16 48.2, 12 42.5 and 13 44.
- 16~the-number 8.4 is clearly less crossed than r6.
