# Fresh-eyes review of full-r8 (a80d3ebb), 2026-10-21

A reviewer agent (no code edits) watched out/review/full-r8, all 36 book films, in about 25 minutes. Its method: 2 fps sheets, a frame-difference scan for in-shot pops (compared flag by flag with r7), full-size frames and 10-30 fps strips, and lip-sync sheets with the audio.

Frames are in the director's scratchpad, `<M>/review-r8/frames/`, where `<M>` = /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/31a284c9-6ae2-43fd-af8d-6f1dcf762d5c/scratchpad. The running notes are `<M>/review-r8/findings.md`.

There are no blockers. The scan found no in-shot camera pops. Each render had 32 flags; 7 are new in r8 and 10 of r7's are gone. Every new flag, checked frame by frame, is a fast but continuous move (a head lift out of a blink, a hand snap, a mouth closing), not a pop.

## Visible
1. **18~enforce 12.5-15.1, June.** Both irises sit jammed in the lower-right corners under half-shut lids, with her face to the lens. It reads as side-eye on the film's heaviest line. This is the AWAY_LENS hold, not in a80d3ebb. Routed to **face-r7**. Frame: `eyes_hold_zoom.jpg` (left). Director-confirmed.
2. **18 56.3-59.3, June's closing line ("So is everybody in a stadium").** It plays entirely on the back of her head as she looks up. In profile her lips push out into a pout, and Felix stands stiff with his arms down. It's the film's button, and her smile is never seen. Pre-existing. Routed to the **keeper** (the shot) and **acting** (the pout and Felix). Frames: `18_end_june.jpg`, `ab18_end.jpg`. Director-confirmed.

## Subtle
3. **18 15.0-17.0, June.** Her irises sit in the right corners while she smiles, which reads as sly. Same class as 1. Routed to **face-r7**. Frame: `eyes_hold_zoom.jpg` (right).
4. **Double blinks across fast head lifts.** Each time the eyes close, open wide for 2-3 frames, then close again. Pre-existing. Routed to **face-r7**. Frames: `ab12_30.jpg`, `ab13_57.jpg`.
   - 12 29.7-30.0, June
   - 13 56.8-57.2, June
5. **14~warning 11.6-13.2, Felix ("That was small.").** His head turns to June, but both irises sit in the right corners, away from her. Same class as 1. Routed to **face-r7**. Frame: `14w_12.3.jpg`.
6. **19 28-34 and 51.3-52.3, June.** The far iris sits in its outer corner while the near one is nearer centre: a mild wall-eye in three-quarter view. Routed to **face-r7**. Frames: `ab19_eyes30.jpg`, `ab19_eyes.jpg`.
7. **Felix's hair in 18's window singles.** The cool window rim turns the back of his dark hair a flat silver-grey, so he reads as greying. Pre-existing. Routed to the **keeper**, low priority. Frame: `ab_01_83_18hair.jpg` (bottom). The singles:
   - 18 1.5-6, 13-14.5, 36.5-40.8 and 51.5-56
   - 18~enforce 9-10.6
8. **18 2.0-2.9, Felix.** His fingers reach into the glass pencil cup on the sill. Pre-existing. Routed to **acting**. Frames: `18_2.6_cup.jpg`, `ab18_cup.jpg`.
9. **05 55.4-55.6, June ("It's a thought experiment").** The index finger snaps to her temple in 3 frames. With 08 24.6, the temple pose still appears twice. Routed to **acting** (MIND_AS). Frame: `05_55.9.jpg`.
10. **01 83.2-83.5, Felix ("Fine. Till nine.").** Both hands snap up, palms out, in 4 frames. It fits "humouring her". Left as it is.
11. **13 65.6-67.4, Felix ("One try.").** Much improved: the face stays readable. There's still a pronounced forward nod. Left as it is.
12. **00 6.0-6.5, Felix.** He looks straight down the lens with a grin. It's the opener's address to the audience, so it's intended. The brick outside is lit flat and warm, like day. Low priority, **keeper**.
13. **Lip-sync, minor.** Rounded vowels show small dark pucker holes ("Don't" at 16 30.8-31.1, "sure" at 01 40.9-41.07). Routed to **face-r7**, low priority.

## Lip-sync verdict
Good on all four samples. The lips close for M and B, round on "Soon", "sure", "use" and "do", show the tongue on "th", and open wide on "AI" and "Ada". The mouth leads the sound by at most 1-2 frames, with no lag. The samples:
- 18 39.4-40.8
- 16 29.4-32.0
- 01 39.6-48.7
- 01 44.4-44.95 at 30 fps

## Confirmed fixed since review-r7
- 11: Felix reads his phone to the cut.
- 16~the-number 8-9: one finger on "one in ten".
- 13~ai-checks-ai: June is seated from the first frame.
- 10 26.0: the ear nudge is gone.
- 07 19.66: the jump is gone.
- 15: the fridge streak is gone.
- 14~warning 11.5-13: a clean single.
- The temple pose is gone from 07~a-little-care 15 and 14 31.5.
- 19 50.3: the far eye no longer pinches, and both eyes narrow together. The laugh reads natural, with the teeth as a curved row.
- Felix's eyes at 11 35.6 and 19 44.4 read parallel.

## Not reached
- The 9:16 versions.
- A sweep of every long hold for pinned eyes.
- Lip-sync outside the four samples.
- 18, 18~enforce, 19, 00 and the end of 16~the-number were all watched in full this time.
