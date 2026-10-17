# pixar-acting: the acting through the Pixar pass (resume note)

Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-acting. Rubric rows 3 (lip-sync), 4 (eyes), 5 (body mechanics), 8 (posing), 9 (acting). Mine: `src/cinema/look/toy/perform.ts`, `poses.ts`, `src/show/director.ts`, and the new `acting.ts`, `gestures.ts`. What's built and its constants: [../look-toy.md](../look-toy.md) › "pixar-acting now".

`<M>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/694317f8-a327-4410-9ff1-8b6931ad5d40/scratchpad`.

## Done

- **Round 1** (this commit): gestures keyed to the words (acting.ts, gestures.ts), asymmetric seated rests per character, eye darts, blinks on thought changes and eye-line turns, listener nods, brow flashes, breaths and think-glances, `nod`/`shake` real, `SEAT_LEGS`. QA items closed since the 18:57 pause: Felix's thigh in the table leg (his left foot back to the default), the strobes (14 11.10, 16 45.67, 01 95.43: `PREP` 0.45, `RELEASE` 0.9, a phrase leaves a lap hand to the table hand, `GESTURE_LAP_BACK`), 01 97.07 (no lap rest round a take-up or put-down: `REST_LAP_CLEAR`; lap transitions `REST_SWITCH.lap` 1.8 s), the letter put-down's elbow (the hold's pole through the carry), the hands brushing (`PHRASE_ARC`).
- QA against pixar-keeper's baseline (`<M>/pixar-acting/r2/qa4/diff.txt`, land run, no skin pass): left are the accepted classes (the 1 cm laptop graze in 16; strobes under 4 px), pixar-body's letter grip (01 28.38 2.7 cm, the same on the shared tree), June's forearm in her pelvis turning into her chair (01 36.5, 16 6.62: the baseline's, about the same on the shared tree at fine sampling; it goes with the sit rework below).

## Round 2a (committed after 04e49691)

- The tags' affect beats the base smile (acting.ts `AFFECT_TAGS`, perform.ts `AFFECT_FACE`): 16's "Don't. Don't use Ada." plays the brows down, the lids narrowed, the corners down and a lean in, the mug thumped down on "Don't." (`CUP_HIT`), a flat palm toward June on "use" (`stop`), the eyes dropping with a blink on "Ada." (`DROP`); [hushed, haunted, whispering, exhausted] take the smile away (12 30.4); [voice catching] is hurt (16 27.4); `haunt` reads worried in director.ts.
- Felix gestures beside his held mug (`HELD_CUP_CLEAR`); the 16 rub-eyes shows (the free hand at the eye, the head dipping, the eyes shut: `RUB`); a scripted hand gesture takes the hands from a phrase on its words; a scripted point no further across the body than `POINT_ACROSS`.
- Reaction cuts (director.ts `REACT`, on; `&toyreact=0` off): long lines on one shot of the speaker cut to the listener at a phrase break and back; the listener nods or flashes the brows there. keeper's 540eb5a0 keeps the pins.
- QA (`<M>/pixar-acting/r2/qa5`, 16/01/14): as round 1, plus the rub's own hand over Felix's face (16 45.5-46.2, face-hidden 33%: that's the gesture) and a 3.0 px strobe (16 13.17, the accepted class).
- Stills: `<M>/pixar-acting/r2/dont-c/crops.jpg` (16 29.75-32.05 in the shipped OTS), `r2/rub6/crop.jpg`, `r2/react16/book-16_sheet.jpg` (the reaction close at 9.2-10.4).
- Waiting: pixar-body's `c.cupHold(kind)` (handForGrip, the 'mug' rest, both holdPose0 returns; CUP_FINGERS goes) once they send the hash.

## Round 2b (committed after 0b8fd2fe): the sit, the grips

- The sit (01 38.04, 16 6.18): `SIT_PATH`, `SIT_HAND`; strips `<M>/pixar-acting/r3/sit0` (before) and `r3/sit2` (after) at 12 fps from 37.5/37.67.
- pixar-body's 7199538b cup hold applied (c.cupHold); the face-up letter turned in the hand (01 28.38: the 2.9 cm table item is gone); rests clear of the other's over the whole stretch (June goes to 'lap' at 01's sit, Felix stays on the table).
- QA 01/14/16 (`<M>/pixar-acting/r3/qa1` plus the 33.2 fix): only the accepted classes and the rub's own hand.

## Next, in order

1. Lip-sync on pixar-face's channels (main's order: before the walk; critic-r3-face): `lipsync.ts` (written in the worktree, not wired yet): a jaw track per syllable (JAW_OF by vowel × GAIN by stress and mood, a floor inside words, a settle at phrase ends) and the lips from VISEME_CH (less the jaw) per sound, all leading by LEAD; acronyms by letter names ("AI"). Wire it in faceFor (FacePose.ch; the old mouth keeps only the smile and the breath), check 01 40.4-42.4 at full size, the silent flaps (19 June 50.98-51.82; Felix 89.72-90.05 after "Ha!": a real laugh, crescent eyes and a bob per "heh").
2. The walk (01 0.60-2.60): a down/up bob per step, the hips swaying over the planted foot, the shoulders counter-rotating, no dead hold before and after (gait in perform.ts).
4. Hands that keep adjusting (a new shape every 6-8 frames), the wrist's cock, eyes that lead the head, standing contrapposto.

## How to check

- Worktree `<M>/pixar-acting/wt` (detached at origin/main, node_modules symlinked), vite on :5211 (`./node_modules/.bin/vite --port 5211 --strictPort --host 127.0.0.1` from it). Edits there hot-reload: don't edit while a QA runs on it.
- `npx tsx <M>/pixar-acting/tools/sched.mts 16` (the strokes and words), `rest.mts 16` (the rest schedule), `stages.mts book-16 JUNE 46.4 46.6 0.01 5211 R` (a wrist through the pose stages), `tools/strobe.sh <out> "16 45.2 46.3"` (a focused QA; `KINDS=`, `BASE=` for the shared server), `tools/qa3.sh <out> 01 14 16` (QA and the diff against keeper's baseline), all from the worktree.
