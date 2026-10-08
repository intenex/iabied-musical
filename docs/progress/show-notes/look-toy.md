# look-toy: the Designer Toy look for the book scenes (resume note)

Owner: look-toy. These files are mine: `src/cinema/look/toy/{character,rig,sculpt,materials,bake,worker,poses,perform,look}.ts` and `src/cinema/labs/look-toy.ts`. toy-set owns `set*.ts`. The director owns `src/show/*`.

## Where things stand (2026-10-08)

- **book-01 renders end to end in the production look.** It uses toy-set's KitchenSet and the new cast. The director's round-1 notes are all addressed (see below).
- **Preview MP4s (960×540, with audio, from a vite preview build):**
  - Scratchpad `book-01-preview-960x540.mp4`, rendered before the over-the-shoulder size fix.
  - `book-01-preview-960x540-r2.mp4`, the current state, rendered in the background. Log: `book-01-preview-r2.log`.
- **Every other toy scene renders** (02–09, 09b, 10 up to the lamp going off, 13 from lamp-on, 14–19). They have only been reviewed as one contact sheet; no per-scene pass yet.
- **Cost:** about 0.22–0.33 s per 1080p frame at 4 samples, with two characters, on an unloaded machine.

## What's built

- **Rig (`rig.ts`).**
  - 19 bones, in a half-bent bind pose: legs flexed, elbows bent.
  - Four characters, each with DIMS (body) and FACE (head):
    - June: cardigan.
    - Felix: tee and overshirt.
    - Okafor: robe over check pyjamas, slippers, glasses on a cord, grey crop and stubble.
    - Ada: puffs, sweater, skirt, leggings, backpack.
- **Sculpts (`sculpt.ts`).** Built from signed-distance shapes and baked in workers (`bake.ts`/`worker.ts`). There is one skinned four-finger hand (9 bones), mirrored for the left.
- **Characters (`character.ts`).**
  - `pose(BodyPose)` takes everything in world metres. It does IK for both legs and arms, the spine, head, eyes, lids, brows and the mouth (drawn in the shader, plus a jaw drop).
  - `GRIPS` / `gripWorld` hold props.
  - `setGlow` (laptop blue), `setFill` (warm table bounce), `setEnvLevel`.
  - `CAST_DIRECT` is 0.7: the cast takes 70% of the lamps' direct light.
- **Base poses (`poses.ts`).** Standing, seated with arms on the table, and arms hanging.
- **Performance (`perform.ts`).**
  - Walk: feet planted by distance along `walkPath`.
  - Sit and stand from postureU.
  - Eye-lines cheated toward the lens (EYE_CHEAT).
  - Lip-sync from the character timings (`visemeTrack`).
  - Emotions → face; laugh tags.
  - Talking beats; GESTURES.
  - Props: pick up, hold, put down, all through the set's grips. The box is carried two-handed.
  - Reading a letter: chest height while the line is tagged [reading], shown to the other from the first *emphasis* word.
  - Cups rise while their holder looks at them.
  - Listening rest poses on a schedule: folded arms, chin on hand, leaning back, hand on the mug, hands on the table.
  - `approxHeadPure()` estimates heads from the Blocking alone.
- **Look (`look.ts`).**
  - `pickWide()`: wides and establishing shots switch to another camera (set or generated) when one head hides another.
  - `otsCam()`: the over-the-shoulder near head is a sliver of at most ~20%.
  - `keepInRoom()` keeps the camera inside the room.
  - `openingCam(scene, portrait, aspect)` gives a scene's first-frame camera; the overture uses it.
  - Debug query flags: `&toycam=wide|window|kitchen|door|hall|reverse` forces a camera; `&toycamdebug` logs camera choices; `&toyrestdebug` logs the rest schedule.

## Director's round-1 notes on book-01

All seven are in:
1. The entrance is no longer hidden: it now plays from June's end of the table.
2. The letter is read at chest height and turned to June on "fleece vest".
3. Over-the-shoulders are a soft sliver, in every scene.
4. The box goes to June's end, back corner (toy-set). From 02 on it sits on the floor by her chair.
5. The white line in the 9:16 frame is gone. It was the box carried upside down; its grips are fixed and baked in by toy-set.
6. Listening poses vary.
7. A warm table bounce fills the faces.

## Left to do

- **book-01 polish:**
  - The reading pose pitches Felix's head well down, so his close-up shows the top of his head. Cap the head's share of the look pitch for reading.
  - Finger posing in close-ups.
  - The chin-on-hand contact is approximate.
- **book-02 → 19:** a per-scene pass at full size in both aspects, with 12 fps strips of the staged moments:
  - kitchen visits: counter/stove/freezer in 03, 05, 08, 14, 15;
  - the phone (11–12, 18);
  - the spoon microphone (09, 09b);
  - the kettle (14–16);
  - Okafor at the door and porch (10);
  - Ada in the doorway (19).
- **Okafor and Ada haven't been through a scene yet.** Check their walk heights, the porch/hall lights and the door-frame overlap.
- **Standing-to-standing proximity** (two actors sharing the window mark) needs a contact check.

## How to run checks

```
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video book-01 --at 1.4,9,24,55 --out <dir>                 # 16:9 stills
npx tsx render/frames.ts --video book-01 --w 1080 --h 1920 --at 1.4,24 --out <dir>    # 9:16
npx tsx render/frames.ts --video book-01 --q '&toycam=wide' --at <12 fps list> --out <dir>   # motion strip from the master
npx tsx render/frames.ts --lab look-toy --video easy-3d --at 0,1,2,3,4,5,6,7,12,13 --out <dir> # the cast lab: turnarounds, heads, seated pair
```

Preview MP4 from a build, so the dev server's reloads can't interrupt it:

```
npx vite build --outDir <scratch>/dist-toy --emptyOutDir
npx vite preview --outDir <scratch>/dist-toy --port 5181 --strictPort --host 127.0.0.1   # in the background
npx tsx render/render.ts --video book-01 --w 960 --h 540 --workers 4 --base http://127.0.0.1:5181 --crf 20 --audio public/show/audio/book-01.m4a --out <scratch>/book-01-preview.mp4
```

**Interaction QA** (toy-props' tool; any toy scene, and book-20's kitchen). It audits the whole timeline: bodies through the set and props, crossed arms, held props floating or inside a body, containers not upright, doors/window/freezer moving without a hand or swinging through someone, feet sliding/floating/sinking. It writes a report plus close-ups of the worst moments (the audience's frame above a debug close-up with a magenta marker):

```
npx tsx render/toy-qa.ts --video book-01 --out <dir>                    # ~7 s scan at 8 fps, then 12 crops
npx tsx render/toy-qa.ts --video book-05 --from 20 --to 40 --fps 12 --crops 0 --out <dir>   # a window, report only
npx tsx render/toy-qa.ts --video book-01 --issues 3,9 --out <dir>       # crop chosen issues (report numbering)
```

Each issue in `<dir>/<video>-qa.md` carries a `frames.ts … --q '&toyqa=1&qacam=…&qamark=…'` line that reproduces its close-up. Run it before sending a scene's sheets; anything over 1 cm that's in shot is a note. Thresholds live in `QA_TOL` (`src/cinema/look/toy/qa.ts`).

Scene review sheets: the frame picker that was in the session scratchpad (`prod/pick.py`) picks 8 times per scene from its events and line midpoints. Rewrite it if it's gone; it's about 20 lines.
