# pixar-acting: the acting through the Pixar pass (resume note)

Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-acting. Rubric rows 3 (lip-sync), 4 (eyes), 5 (body mechanics), 8 (posing), 9 (acting). Mine: `src/cinema/look/toy/perform.ts`, `poses.ts`, `src/show/director.ts`, and the new `acting.ts`, `gestures.ts`.

## State at the 18:35 UTC pause (2026-10-17)

**Nothing of round 1 is committed.** The shared tree is back at HEAD for my files (runnable, tsc clean). The work in progress lives in:
- the worktree `<M>/pixar-acting/wt` (detached at d374f192, node_modules symlinked; no vite server yet: start one with `./node_modules/.bin/vite --port 5211 --strictPort --host 127.0.0.1` from it and pass `--base http://127.0.0.1:5211` to frames/toy-qa);
- the same as a patch plus the two new files: `<M>/pixar-acting/wip-round1.patch` (perform.ts, poses.ts), `<M>/pixar-acting/acting.ts`, `<M>/pixar-acting/gestures.ts`.

`<M>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/694317f8-a327-4410-9ff1-8b6931ad5d40/scratchpad`.

**18:57 UTC (second pause):** worktree has June's side hand drawn back (backSide 0.08, inSide 0.2), RELEASE 0.7, counts of 4+ played as an offer; vite for it runs on :5211. QA re-run in `<M>/pixar-acting/qa4/`: still open are FELIX.thighL in the table leg 1.4-1.6 cm all scene (SEAT_LEGS out 0.05 didn't clear it: try Felix's L `fwd` -0.03 / `yaw` 0, or revert his L foot to the default), JUNE.handL in the laptop 1.0-1.2 cm (14, 16), strobes 3.1-3.5 px (14 11.10 fingersL, 16 45.67 wristR, 01 95.43 fingersR), 01 97.07 off-screen jump and 97.25 foreL/pelvis 1.7 cm; the held-prop items (01 glass 4.7 cm, 16 mug held all scene 4.7 cm, 01 letter put-down 2.9 cm) look like pixar-body's grips. Then commit. The critic's gaps for me (critic-r0.md): tags must beat Felix's base smile (16 at 30.0-32.1 "Don't. Don't use Ada."), hands that keep adjusting, the 16 rub-eyes at 45.17 not showing, 01's sit at 38.12 popping.

## Round 1 (in the worktree)

- **acting.ts** (new, pure, built once per scene): per line, each word classed (self "I/me/my", you, neg "no/nobody/can't", num, big "everyone/world", small, doubt "maybe/somebody", deictic) and given a stress score (duration per letter against the line's median, content word, emph, a pause after, "!"); strokes picked by class priority + stress (at most one per STROKE_EVERY s, never within MIN_GAP, none on quoted words), keyed to the word, landing STROKE_LEAD before it; chained into phrases on one hand ('P' the camera-side hand, 'S' the other, 'B' both), alternating per STYLE. Also: head dips into strokes, a shake on a stressed "no", a question's tilt and brow lift, listener nods on the other's stressed words and phrase ends, a brow flash on the other's question, a smile building while the other is amused, a breath before each line (lips part, head lifts), a glance down to think before a long answer; blinks on line starts, sentence ends, the other's line end and at rest (irregular, hashed); eye darts between the other's eyes and now and then to the mouth.
- **gestures.ts** (new): where the hand goes for each stroke kind (beat, chop, you, offer, point, self = palm on the chest, count with n fingers, wipe, big, small, shrug), the prep (anticipation) and the strike with a settle (OVER), seated hands kept over the table, aimed kinds toward the other but never across the body (AIM).
- **perform.ts**: `actingHands` replaces the one-shape talking beat (both leads beat with the left hand before); phrases are dropped when a hand holds anything, or the actor walks, sits, stands or works a door or the switch (ACT_CLEAR); `faceFor` takes the darts (look only, not the head), acting blinks plus a blink on most eye-line turns (TURN_BLINK), head accents, brows, the listener's smile and breath, the think glance; `nod` and `shake` gestures are real (NOD_SHAKE); the rest poses are new and asymmetric (REST_WEIGHTS per character, REST_POSE: 'table'/'tableB' one hand flat and one on its side, 'lap' a forearm on the table and the near hand on the thigh, 'hunch', 'back'; 'chin' is out, its fist floated at the chest), the schedule is built once per scene and never puts a second seated actor in the other's variant; CUP_FINGERS carry pixar-body's CUP_WRAP.
- **poses.ts**: SEAT_LEGS, each character sits their own way (June's feet tucked back and close, Felix's knees apart and his right leg out).

## QA of the worktree state (land jumps, no skin pass), against `<M>/pixar-keeper/base`

Results in `<M>/pixar-acting/qa3/`. New against the baseline:
- 01: FELIX.handL in the held glass 4.1 cm at 92.63 (the glass is in his left hand: likely the new five-finger grip, ask pixar-body); FELIX.handR in the table 2.7 cm at 28.38 (the letter's put-down: pixar-body's pinch grip moved 2.8 cm toward the wrist; raise SLAB_TILT's clearance); FELIX jump 3.0 cm off screen at 97.07 and foreL in pelvis 1.7 cm at 97.25 (the put-down's withdraw into the new 'lap' rest: route it with lapMix or keep the lap hand nearer the table side); FELIX handL in chest 1.2 cm at 84.75 (the palm on the chest: CHEST.gap raised 0.035 → 0.05 after the run, untested).
- 14: snap FELIX.fingersL 5.2 px at 11.10 and strobe 3.4 px at 12.37 (the "five" count phrase 11.01-12.51: the fingers open too fast; ease the count fingers over the prep, not minJerk(k·1.3)); JUNE.handL in the laptop ~1.1 cm at 18-40 s (her far hand on its side: AVOID_BOX's points don't cover a hand on its side; draw it back or add the palm's edge points).
- 16: strobe JUNE.wristR 3.7 px at 45.57 (the end of the "plane?" offer's release: lengthen RELEASE or slow the strike); JUNE handL in the laptop ~1.0 cm (as 14); JUNE.foreL in pelvis 1.4 cm at 6.63.
- FELIX.thighL in the table leg 1.6-1.8 cm all through 01/14/16: Felix's SEAT_LEGS L.out was 0.35, set to 0.05 after the run, untested.
- Twinning (keeper's kinds): 01 twin-hands from 53 s of 116 to one 1.3 s run (June at the door, 1.0-2.25 s, both hands on the box: a two-handed hold); twin-pose down to 1.0-1.6 s runs at 35-62% alike (the 11 s mirrored stretch at 56.9-67.9 is gone after SEAT_LEGS). 16 still has a 4.5 s twin-hands run (find it).

## Next, in order

1. In the worktree: re-run the QA on 01, 14, 16 (`npx tsx render/toy-qa.ts --video book-NN --out <dir> --crops 0 --skin 0 --jump land --base http://127.0.0.1:5211`), fix the items above, then the skin pass and the portrait jumps; commit acting.ts, gestures.ts, perform.ts, poses.ts together; push; tell pixar-keeper (approxHeadPure: REST_LEAN has the new variants; 'lap' leans back 0.08, 'hunch' in 0.15) and main.
2. Stills and 12 fps strips for the report: 01 at 39.75 ("My", palm to chest), 82.12/84.68 ("Fine." offer, "me" palm on chest), 69.0 ("everyone..." big), 90.24 ("Nobody" wipe), 97.80 ("first." count), 56.9-60 (listening Felix: nods, darts, blinks), June's close at 40 s.
3. Lip-sync on pixar-face's channels (face-rig.ts, FacePose.ch, VISEME_CH): shapes leading the sound by 1-2 frames, MBP closures, F/V bite, OO/W pucker, stressed words bigger (acting.ts's stress), quiet lines smaller, a settle at phrase ends.
4. Standing weight: contrapposto and weight shifts (standPose, weightShift), the hips leading turns; the Director's line-start blink for the other looks (director.ts); `sip` made real.

## How to check

- The schedule of a scene: `npx tsx <M>/pixar-acting/tools/sched.mts 01` (phrases and strokes with their words); the rest poses: `npx tsx <M>/pixar-acting/tools/rest.mts 01` (needs `restScheduleOf`, exported at the end of perform.ts in the worktree).
- Stills: `npx tsx render/frames.ts --video book-01 --at 39.9,82.3,84.8 --out <dir> --q '&toysamples=4[&toycam=wide]' --base http://127.0.0.1:5211`.
