# Critic round 0: the baseline (pack r0-base at eae1c251, 2026-10-17 18:50 UTC)

A fresh critic judged the pack blind against `ref/pixar/bar/`. **Pixar won all 16 pairs. No rubric row scores above 2.**

## Scores

| 1 appeal | 2 face | 3 lips | 4 eyes | 5 body | 6 hands | 7 overlap | 8 pose | 9 acting | 10 polish |
|---|---|---|---|---|---|---|---|---|---|
| 2 | 1 | 2 | 2 | 2 | 2 | 1 | 1 | 1 | 2 |

**The evidence for each row:**
1. **Appeal:** an egg head with no jaw, chin or cheek volumes. The brows are floating capsules (lab 0004, 0009).
2. **Face:** an incised line mouth and near-rigid brows. The cheeks and lids never deform (01-june-my-job_port, 16-june-counting-her_port).
3. **Lips:** M/B/P close (39.80, 11.71), but A barely parts at 40.47 "was" and 41.47 "AI". There's no F/V bite at 82.21 and no OO pucker at 11.96. The jaw never drops.
4. **Eyes:**
   - Blinks exist.
   - June's gaze is locked down-right from 40.05 to 41.97, with no darts.
   - Felix's eyes and head move as one block (94.10→94.19).
5. **Body:** seated torsos are locked. June goes from standing to seated in about 2 frames, with no anticipation (01 sits, 38.04→38.20).
6. **Hands:** five fingers exist in the lab, but in the shots the hands are mittens: palms flat and twinned, and a fist on the glass (01-felix-glass_port).
7. **Overlap:** the hair is a helmet and the bun is rigid; the cardigan and overshirt never move. Nothing lags the head snap at 01 94.10.
8. **Posing:** June and Felix take mirror-image poses in the listen still and the 16 cut-in wide (forearms flat, the same tilt, the same half-smile).
9. **Acting:** Felix smiles through "Don't. Don't use Ada." (16, 30.00–32.09). There are no gestures on "Fine. Till nine" or "Say it wins… lots of things".
10. **Polish:** a head snap, a sit pop, neck and collar seams, jagged cuffs, a probable hand in the glass.

## The single largest gap per piece

- **FACE (pixar-face): the mouth is a slot on a rigid face, with no lips and no jaw.**
  - Where: 01 at 40.47 "was" (A) and 41.47 "AI" (A). The mouth opens a few pixels, the chin doesn't move, and the cheeks and brows stay still. A, E, EE and K/T/D all look the same.
  - Pixar: Ming (turningred 102.05–103.25) goes O → a wide grimace with the lower teeth showing → closed, with her brows up and in. Wade (elemental 67.25–69.42) drops his jaw on the stressed syllable.
  - Fixed, in one frame: on "AI" the chin visibly drops (about 10% of the face's height). Sculpted lips part to show the upper teeth and the inside of the mouth. The cheeks widen. The inner brows lift, one more than the other.
- **BODY (pixar-body and pixar-acting): mitten hands parked flat on the table, both hands twinned.**
  - Pixar: Ming (turningred 78.42–79.97) holds the scroll with her fingertips and thumb, the free fingers lifted, the wrists broken, and the two hands different.
  - Fixed: Felix pinches the glass with his thumb and two fingertips, the pinky lifted and the wrist bent. The other hand rests on its side with the fingers curled to different depths and the knuckles showing. Never two flat palms in one frame.
- **ACTING (pixar-acting): every line is played with the same idle, pleasant face.**
  - Where: 16, 30.00–32.09. On "Don't." Felix lifts his mug and smiles.
  - Pixar: Ember (elemental 38.60–40.45): brows up and in, eyes cut down and away. Alberto (luca 114.25–116.75): a new hand shape for each idea.
  - Fixed:
    - On "Don't." the brows knit down, the lids narrow and the mouth corners pull down. He sets the mug down with a hit and leans in.
    - On "use", a flat palm goes toward June.
    - On "Ada.", his eyes drop with a blink.
  - The scene's tags (sharp, angry, hushed) have to beat Felix's base smile.
- **POLISH (pixar-face, pixar-body, pixar-keeper): the neck and cuff joins are unfinished, and it shows in every close-up.**
  - June's neck pokes through the cardigan collar with ragged edges (01-june-my-job_port, y≈1150–1260).
  - The lab shows a plain neck cylinder and a grey rectangular collar patch.
  - The cuffs are torn at the wrists (June's ports y≈1750; Felix's right cuff in 01-felix-glass_port at x≈800, y≈1080, where the inside of the sleeve shows).
  - Pixar finishes every join (toystory4 82.58).

## Further gaps, ranked

1. **Hair and cloth never drag or settle** (01 94.10→94.19). Compare Riley's ponytail, insideout2 89.27.
2. **The eyes don't lead the head.** The gaze stays fixed for 2 s or more, with no darts and no blink on the turn (Woody, toystory4 104.9→105.83).
3. **Two-shots twin.** Make one character open and one closed, one moving and one still.
4. **The sit-down has no weight:** no anticipation, no hand reaching for the chair, the hips don't lead (01, 38.04–38.20).
5. **Big beats are staged in wide shots.** At 01 56.91–59.83 the faces are about 60 px tall, so a listening reaction would be unreadable. This is the camera's job, pixar-keeper.

## Defects

- A head pop at 01 94.10→94.19 (from looking down to upright in about one frame).
- A sit pop at 01 38.12→38.20.
- Skin-through at June's neck and collar.
- Torn cuffs.
- A probable hand inside the glass (01-felix-fine-till-nine_port, listen, laugh).
- June's hairline has a wavy cut edge that reads as melted geometry.
- **The 16 rubs-face moment (45.17–47.59) shows no face-rub,** although the script has `@do FELIX gesture rub-eyes` there. pixar-acting should check.
