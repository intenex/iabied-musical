# pixar-acting: the acting through the Pixar pass (resume note)

Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-acting. Rubric rows 3 (lip-sync), 4 (eyes), 5 (body mechanics), 8 (posing), 9 (acting). Mine: `src/cinema/look/toy/perform.ts`, `poses.ts`, `src/show/director.ts`, and the new `acting.ts`, `gestures.ts`. What's built and its constants: [../look-toy.md](../look-toy.md) › "pixar-acting now".

`<M>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/694317f8-a327-4410-9ff1-8b6931ad5d40/scratchpad`.

## Done

- **Round 1** (this commit): gestures keyed to the words (acting.ts, gestures.ts), asymmetric seated rests per character, eye darts, blinks on thought changes and eye-line turns, listener nods, brow flashes, breaths and think-glances, `nod`/`shake` real, `SEAT_LEGS`. QA items closed since the 18:57 pause: Felix's thigh in the table leg (his left foot back to the default), the strobes (14 11.10, 16 45.67, 01 95.43: `PREP` 0.45, `RELEASE` 0.9, a phrase leaves a lap hand to the table hand, `GESTURE_LAP_BACK`), 01 97.07 (no lap rest round a take-up or put-down: `REST_LAP_CLEAR`; lap transitions `REST_SWITCH.lap` 1.8 s), the letter put-down's elbow (the hold's pole through the carry), the hands brushing (`PHRASE_ARC`).
- QA against pixar-keeper's baseline (`<M>/pixar-acting/r2/qa4/diff.txt`, land run, no skin pass): left are the accepted classes (the 1 cm laptop graze in 16; strobes under 4 px), pixar-body's letter grip (01 28.38 2.7 cm, the same on the shared tree), June's forearm in her pelvis turning into her chair (01 36.5, 16 6.62: the baseline's, about the same on the shared tree at fine sampling; it goes with the sit rework below).

## In flight: round 2a (patches in `<M>/pixar-acting/patches/`, not applied yet)

`p1_acting.py`, `p2_gestures.py`, `p3_perform.py`, `p4_director.py` (each takes the repo root). Apply in the worktree, tsc, look, QA:
- the tags' affect (`AFFECT_TAGS`: anger, hurt, fear, hush) beats the base smile (`AFFECT_FACE`): 16's "Don't. Don't use Ada." (the brows down, the lids narrow, the corners down, a lean in), 12 30.4's [hushed, haunted] (no smile), 16 27.4 [voice catching] (hurt); `haunt` reads worried, not tender (director.ts);
- an angry standalone "Don't." is a `hit` (a held cup thumped down, `CUP_HIT`, or a flat hand slapping the table) and the word a "don't" forbids gets a `stop` (a flat palm toward the other); the eyes drop with a blink at a hurt or angry line's end (`DROP`);
- a free hand gestures beside a cup held in the other (kept clear of it: `HELD_CUP_CLEAR`); Felix in 16 never gestured (the mug held all scene);
- rub-eyes with the free hand, the head dipping into it and the eyes shut (`RUB`): 16 at 45.17;
- reaction cuts (main's ask): a line over 6 s on one shot of its speaker cuts to the listener at a phrase break and back (`REACT`, director.ts), the listener nods or flashes the brows there (`REACTION`). It shifts the shot indices after each new cut, so look-approved.ts pins for later shots stop matching: tell pixar-keeper.
- pixar-body's cup hold (their message): `c.cupHold(kind)` in handForGrip, the 'mug' rest and both holdPose0 returns; CUP_FINGERS goes. Waiting on their hash.

## Next, in order

1. Round 2a above; stills of 16 at 29.8-32.4 (both aspects, 12 fps strip) beside emotion/elemental_39.27; commit; report.
2. The sit (01 38.04-38.54, critic r0/r1/r2): the hips back first, then down (split the pelvis's back and down progress), a hand reaching for the table's edge, the arms going straight to their (asymmetric) rest instead of both to `armsOnTable` first (`sitArms` T), a settle. Compare sitstand/toystory4_15.12.
3. The walk (01 0.60-2.60): a down/up bob per step, the hips swaying over the planted foot, the shoulders counter-rotating, no dead hold before and after (gait in perform.ts).
4. Lip-sync on pixar-face's channels (live in 9c0baeaa): spelled letters ("AI": A then I), stressed words bigger, the jaw on open vowels, a settle at phrase ends (face note: 01 41.47 plays nearly shut).
5. Hands that keep adjusting (a new shape every 6-8 frames), the wrist's cock, eyes that lead the head, standing contrapposto.

## How to check

- Worktree `<M>/pixar-acting/wt` (detached at origin/main, node_modules symlinked), vite on :5211 (`./node_modules/.bin/vite --port 5211 --strictPort --host 127.0.0.1` from it). Edits there hot-reload: don't edit while a QA runs on it.
- `npx tsx <M>/pixar-acting/tools/sched.mts 16` (the strokes and words), `rest.mts 16` (the rest schedule), `stages.mts book-16 JUNE 46.4 46.6 0.01 5211 R` (a wrist through the pose stages), `tools/strobe.sh <out> "16 45.2 46.3"` (a focused QA; `KINDS=`, `BASE=` for the shared server), `tools/qa3.sh <out> 01 14 16` (QA and the diff against keeper's baseline), all from the worktree.
