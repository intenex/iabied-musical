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

## Round 2c (committed after e12f7648): lip-sync on the face rig's channels

- `lipsync.ts` (new): the jaw per syllable (`JAW_OF` by vowel × `GAIN` by stress and the line's mood; `JAW.floor` inside a word; `JAW.settle` at a phrase's end), the lips per sound from VISEME_CH less its jaw (closures held `LIPS.closeMin`), everything leading the voice by `LEAD`; acronyms said by their letters' names (`LETTER_NAMES`: "AI" → "ey eye"). perform.ts plays it into FacePose.ch (`LIPSYNC_CH`; `&toylips=0` gives the old letter track for A/B); the old mouth keeps only the smile and the breath; a laugh takes the mouth over.
- A/B at 01 40.46/40.63/41.58/41.67/42.21: `<M>/pixar-acting/r3/ab.jpg` (top old, bottom new: "making" and "building" close on their M and B ahead of the sound; "AI" opens); a 24 fps mouth strip `<M>/pixar-acting/r3/lips2/tile.jpg` (40.25-41.71). Face QA (teeth-through, lip-cross, lid-through) on 01 39.5-46 and 16 29.5-33: clean.
- Blinks never open a cut onto their actor (`CUT_BLINK`: one in the first 0.32 s goes to just before the cut; the turn blinks keep off it too): keeper's r4 defect, 16 June at 25.21.
- Speaking a line with no warm, teasing or laughing tag, only `BASE_SMILE_SPEAKING` (0.2) of the resting smile stays (acting.ts Affect `warm`): critic r4's "a tag with no expression falls back to neutral".
- keeper's ahpcheck (approxHeadPure vs the posed head): in step (means 1.1-4.2 cm); runs past 6 cm to model when cheap: June standing or walking (01 2.5-29, 14 2-15.5, 16 3-7.5), Felix's glass grab at 01 92.5-94 (29 cm: his head goes to the glass), 14 Felix 9.5-10.5 and 35.0 (7.4 cm, a gesture's lean).

## Round 3a (committed after d0593c58): posture per line, head keys per phrase

- acting.ts `POSTURE_TAGS`/`POSTURE` (critic r4's largest gap, first pass): a posture per line from its tags and a new head key at each phrase, eased; lean on the spine alone; off the head while walking. 6 fps strip of 16 22.4-25.1: `<M>/pixar-acting/r3/posture1/book-16_sheet.jpg` (before the ease and lean fixes). QA 01/14/16 (`<M>/pixar-acting/r3/qa3` + the 36.13 / 55.2 / 14.83 fixes): accepted classes only (16 13.20 strobe 3.3 px).
- Not done yet from r4's spec: the 16 "Ten percent's" beat-by-beat (mug to the chest, the wince, the conceding nod, the palm rising at the cut-in), standing postures (the lean is seated only), the listener's small moves every 0.5 s.

## Next, in order

0. **FIRST next window (main, critic r5-body, MUST-FIX):** (a) the 01 look-up at 94.10→94.19 pops in ONE frame (head and glass): the eyes first, the head over 4-5 frames with a ~2° overshoot, the glass landing later (~94.6); (b) the sit still reads as a 2-frame drop in the pack's own 12 fps strip (<M>/packs/r5-body/ours/01-june-sits_land_strip.jpg: standing at 37.95, seated at 38.12): spread it over 9-12 frames (f0 eyes and head to the seat; f2 the table hand plants palm-down, the wrist broken back ~40°, the shoulder rising under load; f3-f7 the hips back then down on an arc, the torso 25-30° forward; f7 contact with a 1-frame squash; f8-f11 settle into an asymmetric slump; at 38.04 the hips behind the heels and halfway down, a palm bearing weight). Check where the sit's posture span starts (the Blocking's SIT 0.9 s may start late): render the pack's exact strip times; an anticipation before the Blocking's start may be needed (the standing branch). (c) the 16 facepalm/rub rises in 2 frames and drops in 2: the Blocking's GESTURE 1.3 s with env ss(0, 0.25)·(1−ss(0.72, 1)): slow its in/out and add anticipation. Rule: no gross reorientation in under ~4 frames, with anticipation and overshoot. Read critic-r5-body.md.
1. **critic r4-acting's largest gap (rest of it)** (`critic-r4-acting.md`): each line is one held pose on a locked head and a square, forward-leaning torso. A posture per line from its tags (back for uncomfortable / backing off, in for intense / pleading, shoulders up for anxious, slump for defeated), and a new head and spine key at each phrase boundary (8-10° of head plus a visible torso shift), held 6-10 frames, eased between. A tag with no expression falls back to NEUTRAL (the base smile only for warm, teasing, laughing tags). Test on 16 22.54-25.04 "Ten percent's not nothing, but it's not—" (Ten: pulled back, mug to the chest, shoulders up, chin tucked, brows up and in, a wince; "not nothing,": a conceding tilt and nod; "but it's not—": the head up to June, the palm rising, the mouth held open at her cut-in). Refs gesture/luca_115.58_strip, emotion/elemental_39.27_strip, closeup/luca_121.60.
2. **pixar-face's channel changes** (landing about 23:00): browDown lowers the upper lid now (keep a held browDown under ~0.6): AFFECT_FACE.anger.angry is 1.15 (with lids 0.15, squint 0.55), so re-look at 16 30.1-32.0 and probably bring angry to ~0.6-0.7; the jaw swings 25% more (JAW_OF was raised ~25% too: re-look at the strip); chinRaise (new) for grief with lipCornerDepress and browInnerUp (hurt).
3. r4's others: eye-lines that miss (Felix at the table in the 01 listen 57.4-58.2; 19 June never looks at Ada 60.56-61.40; 19 Felix's eyes shift 59.40-60.48 with no head follow), twinning in the 01 listen two-shot and the 19 wide (same lean, same head height), Ada's rigid A-pose, listeners' small moves every ~0.5 s, line-specific gestures (06 "Seven rows of thirteen"), arms from the shoulder out of the silhouette, June's left hand floating at lap height (01-felix-listens), Felix's free hand vs the chair post in 16.
4. The walk (01 0.60-2.60): a down/up bob per step (the pelvis is capped by legReachY: check it isn't flattening the bob), shorter strides for the toy's legs (stepLen), the hips swaying and turning with the stepping leg, the shoulders counter-rotating, life in the hold before it.
5. Hands that keep adjusting (a new shape every 6-8 frames), the wrist's cock, standing contrapposto (16 1.5-6.0 June's hands twin standing at the counter: baseline).

## How to check

- Worktree `<M>/pixar-acting/wt` (detached at origin/main, node_modules symlinked), vite on :5211 (`./node_modules/.bin/vite --port 5211 --strictPort --host 127.0.0.1` from it). Edits there hot-reload: don't edit while a QA runs on it.
- `npx tsx <M>/pixar-acting/tools/sched.mts 16` (the strokes and words), `rest.mts 16` (the rest schedule), `stages.mts book-16 JUNE 46.4 46.6 0.01 5211 R` (a wrist through the pose stages), `tools/strobe.sh <out> "16 45.2 46.3"` (a focused QA; `KINDS=`, `BASE=` for the shared server), `tools/qa3.sh <out> 01 14 16` (QA and the diff against keeper's baseline), all from the worktree.
