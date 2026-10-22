# Reviews of full-r11 (539295ea), 2026-10-22

Three reviewer agents made no code edits. Their sheets and findings are in the director's scratchpad `<M>`, where `<M>` = /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/31a284c9-6ae2-43fd-af8d-6f1dcf762d5c/scratchpad:
- `<M>/review-r11-lips/`: lip-sync, r10 (f196119c) against r11.
- `<M>/review-r11-act/`: acting and eyes, plus a pop scan.
- `<M>/review-r11-port/`: the 9:16 phone cuts.

## Lip-sync (r10 against r11)
The batch did its job and broke nothing that shows at speed.

**Fixed:**
- **The W of one, once, one's and anyone:** fixed in all 13 places checked. The lips round 2-4 frames before the vowel.
- **Quiet lines:** "stack" (13~ai-checks-ai 17.87) is fixed: about 30% smaller, and it opens on the vowel, not the s.
- **Other words:**
  - "was" (14 21.2)
  - "Two" (17~china 7.0)
  - "your" (04 7.5)

**Better:**
- **Quiet lines, now 20-25% smaller:**
  - "Honestly", "can't", "traps", "thermostat"
- **Other words:**
  - "broke"
  - "Don't" (no longer flat and toothy)
  - "sure" (the pucker hole is about 40% smaller)

**10 fresh samples of normal and intense lines** (June, Felix and Okafor; main films and side scenes): no regression.
- Stressed vowels still open more than their neighbours, and nothing looks mumbly.
- Closures seal, F and V bite, and rounding holds.
- There's no jaw chatter and no lag.
- 05~retrain's "plans" now opens on the sound, about 0.1 s earlier than r10.

**Faults, worst first, routed to face:**
1. **June's laugh at 19 51.00-51.40 (director-confirmed).** Coming out of the laugh, her eyes pop wide, with white above the iris and the brows up, right on "Three years". It reads startled, not warm. The cheek bulge is also heavy at 50.80-50.90.

   Otherwise the laugh reads natural and appealing: the cheeks lift into crescents, only the upper teeth show, and the eyes close at the peak.
2. **WORSE in r11: "six" at 14 38.43-38.63.** The short i opens as wide as "EIGH", with the tongue showing. With the first s still undrawn (38.30-38.43), it reads slightly like "sax".
3. **Still open:**
   - "we" at 07 28.70: the F of "if" runs into a flat "ee" with no W.
   - **01 31.47-31.63 (pre-existing):** June's tongue tip pokes out for the "th" of "The" for 5 frames in silence before the voice. It reads as licking her lips.
   - **01 30.80-30.87:** a pink tongue band shows instead of teeth.
4. **Minor and new:**
   - The new puckers jump to the vowel in about 2 frames, leaving one blurred frame with the lower teeth through the lip (10 20.47, 03~look-inside 14.07). Invisible at speed.
   - "its" at 05~retrain 8.83 closes through its hiss.
5. **Left:** "wants" at 07 26.63 still opens big, because its tag is "serious, slow".

## 9:16 phone cuts (all 36)
There are no blockers. The jump scan found no camera jumps or whip pans inside shots. Apart from deliberate reaction shots, whoever speaks is on screen at every line.

**The keeper's fixes:**
- Fixed:
  - 19's final wide: Ada in the doorway and Felix whole.
  - 13 at 0 and at 63.9: "One try." is now a reaction cut, 66.13-67.83.
  - 10 at 41.8, 14.86 and 72.4.
  - 01 29.07, 18 23.37 and 11 23.8.
  - Felix's hair in 18 and 18~enforce.
- Better: 06 1.70. The blurred hair is gone, but the first frames after the cut still show half his face off the edge.
- The accepted items (10 46.06 and the start of 11's "Our?") look no worse.

**Faults, routed to the keeper (pixar-keeper-r8):**
1. **18~enforce 0-3.13 (visible, new; director-confirmed).** In the 9:16 opening wide, Felix asks his question in profile at the window. June, in the foreground, faces the lens and stares into it with a fixed half-smile for the whole line, which reads as her addressing the audience. In 16:9 the camera is on the other side: June's back to us, Felix facing us. Film 18 opens the same way for about 0.7 s.
2. **06 7.0-8.13 (visible; known staging that reads worse in 9:16).** For about 1.1 s the frame is roughly 70% the back of Felix's head and shoulders.
3. **The camera settles after a cut (subtle).** For 3-6 frames the subject is blurred or off-centre at 06 1.70, 08 1.70 and 10 33.23, while 16:9 is sharp.
4. **Subtle:**
   - 05~retrain 0-3.6: Felix is a tiny figure at the edge.
   - 06~learn-values: the tall wides are framed on the empty table.
   - 18 51.43-51.80: Felix's shirt darkens as he turns at the window, in both aspects.
   - 01 97-100: a blurred sleeve fills the glass insert.
   - 05 and 15: a lampshade fills the top of the over-the-shoulder shots.
   - Small figures in the tall wides of 03, 08, 14 and 16.

## Acting, eyes and body (r10 against r11, 16:9)
**Regression: four new one-frame jump cuts in 16:9 (director-confirmed at 13 67.8).** All four are in seated two-shot wides:
- 13 66.10 and 67.80 ("One try.")
- 11 24.30 ("Our?")
- 10 72.57 ("So listen.")

They are the reaction cuts that 5a941a33 and 0174b8c3 restored for 9:16. In 16:9 the "two" framing is nearly the wide's, so each plays as a 25-50 px jump. These are the same spots review-r5 and r6 flagged, and r10 is steady at all four. Routed to the **keeper**: make the cuts 9:16-only.

**Targeted checks:**
- **Fixed:**
  - WALK_SIDE (13 2.5-3.6: one natural look round)
  - HAIR_WIN (18 13.4)
  - PICK_PITCH (11 43.3: reads as looking at the phone)
- **Better:**
  - SEAT_TWIST.reach (18 14.5-16.6: June's smile reads warm, not sly)
  - 17 34.8 (the face sits above the paper)
- **Same as r10:**
  - EYE_HOLD.thing at 18 16.8: it already read fine.
  - The bowed head at 15, 13 61.4, 01 92 and 02 3.6: all fixed against r9 already in r10.
  - 14 13.8-16.4: the held eyes read as a 0.3 s glance back at 15.30, which is acceptable.

**Pop scan:** apart from the four jump cuts and 13's lamp, all 146 non-cut flags are mouth shapes, blinks or fast hand gestures. There are no head or body pops.

**Faults:**
1. **14~warning 11.57-13.23, Felix's single ("That was small."), 16:9 (face; same as r10).** The irises sit in the corners while the head doesn't turn, which reads as a shifty sideways glance. Worst at 11.83-11.87 (#355-356) and 13.03-13.10 (#391-393).
2. **19 28-34, June's close (face; same as r10).** Her far iris sits in the outer corner of its opening, a mild wall-eye at full size.
3. **14 34.47-34.67, Felix (acting; subtle, pre-existing).** A 60° head turn in 6 frames, starting before his line ends.
4. **Felix's point at June, 16 29.7-31.6 ("Don't. Don't use Ada.").** It reads clearly and naturally, with his eyes on her. One nit for acting: the arm is held dead level for 1.8 s and the finger aims a little low.

**June's laugh at 19 50 and 01 31:** attractive and normal at playback speed. The lip-sync reviewer's and director's post-laugh eye pop is at 51.0-51.4; face is softening it (LAUGH_GLOW).

**Clean:** every other film.
