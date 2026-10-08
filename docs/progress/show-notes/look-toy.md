# look-toy: the Designer Toy look for the book scenes (resume note)

Owner now: **toy-scenes** (took over from look-toy, 2026-10-08). Mine: `src/cinema/look/toy/{character,rig,sculpt,materials,bake,worker,poses,perform,look}.ts` and `src/cinema/labs/look-toy*.ts`. **toy-props** owns `set*.ts` (set, props, lights, the openings in `set-openings.ts`), `src/cinema/look/exterior/*` and the interaction QA (`render/toy-qa.ts`). The director owns `src/show/*`, scripts and timing.

The whole show is Designer Toy now (Lumen retired, c7543ff8): 10–13 play in the dark kitchen in this look too.

## Where things stand (2026-10-08, wrap-up at the usage limit; last commit 7a9eaa3c)

- **book-01 is released.** The director rendered r1 from 5bfb6abf.
- **book-02 is approved.** Its one note, June's lids, is in.
- **03 is mid-review.**
  - Its QA is clean: the first step from the counter is fixed (cfe6c4fc).
  - The stills (scratchpad/toy-scenes/b03) showed two problems:
    1. **The OTS at ~9.5 s renders black:** the camera is inside the kitchen units behind Felix. Fix it in look.ts: reject OTS, single and plan cameras inside OBSTACLES footprints (set-layout), not just outside the room box (keepInRoom).
    2. **Felix at the counter read dark:** the skin-exposure parity (7dd6a709) should fix it. Re-render to check.
  - Then send 03 with its sheets and QA.
- **Next:** 04, 05, 06, 07, 08, 09, 09b, 10, 11, 12, 13, then 14–19, in release order. 10–13 are dark-kitchen scenes in this look. For each: read the script, run the QA, render stills in both aspects, fix, then send the director the sheets, the QA path and three lines.
- **Timing changes under us** (re-voices). Never hard-code times; pick frames with the shots tool (below).

## The director's standing notes (apply in every scene)

- **The family:** June, Felix and Ada share one skin, hair and eyes (rig.ts FAMILY). They must read the same tone in every light.
  - Skin-exposure parity (look.ts EXPOSE) keeps faces off the lamp within about 10% of a face at the table, measured with `tools/skinlum.py`.
  - **Open check (toy-props):** June may read lighter than the family brown in lamp-lit close-ups (the parity adding glow where the lamp is behind her). Measure a June close and a Felix close under the lamp, and tune EXPOSE's facing factor or target if they differ by more than 10%.
- **June's face:** her lids rest open, and the tags drive her expression: worried is wider with brows up, tired is brief, tender is soft. She must never read as sleepy.
- **The box and its plant** never cover a face, or Felix's hands at the ice-cube beat (look.ts faceCover, COVER_PROPS).
- **Singles and closes** see at least three-quarters of the face: within FACE_MAX (0.85 rad) of where it points, on the master's side. They are never through the other actor, and the other's head is at most a sliver (SINGLE_SLIVER). OTS slivers are soft (OTS_SLIVER).
- **Portrait closes and singles** are sized by height: headroom over the crown, the eyes high, down to mid-chest. The whole head stays in frame; a held page may crop.
- **Every hand and prop contact** is suspect. Check it with toy-qa and 12 fps strips around staged moments.

## Open QA items per scene (mine)

- **01:** the box flaps against June's sleeves at the put-down (~28.2 s); a one-frame leg cross at the walk start (~2.3 s); the hip check's shoulders touch the ajar door by about 5 cm (0.75–1.0 s).
- **00 → 01 cut:** the box hold and the letter hand now match. Felix's gaze doesn't: at 00's end he looks forward, at 01's frame 0 up at June. That needs `@do FELIX look JUNE` in 00's last ~1.5 s (director or toy-props staging), or the exterior look feeding 01's t = 0 cues.
- **02:** the phone put-down at 14.2 s brushes his forearm for 0.2 s.
- **05:** the freezer push-close: Felix is 11–14 cm off the leaf at `since`, and the swinging leaf clips his left arm (40.1–40.4 s).
- **06:** Felix walks through June at the window (1.5–2.1 s). Steer walkers round standing actors in perform's walk; MARK_POS.window is now slot 0.
- **10:** Felix's head grazes the ajar door's edge (15–33 s). Keep it on his side.
- **13:** check Felix's thigh at the table edge after the seatStand change.
- **14 and 16:** check the kettle in June's left hand (it was tipped before the mirror fix).
- **15:** foot slides.
- **20:** the door-hold pose (toy-props' brief: a hand on the free edge at `door-hold`, off within 0.15 s of the let-go); June's shins on standing (~17 s); Ada's foot slides.
- toy-props' side-question QA reports are in `scratchpad/toy-props/sides/`.

## What's built (beyond the predecessor's rig, sculpts, materials and base performance)

- **Camera (look.ts)**
  - Frozen at t = 0 for sub-frames before the scene starts (`atZero`), so the overture's cut to frame 0 is clean.
  - **Per-shot plans** (`shotPlan`): the cast is posed at 4 times across the shot and the search runs once per shot, so it is pure and never pops mid-shot.
    - OTS: angle, distance and height (`bestOts`). The camera stands with a standing foreground actor. The foreground head is a sliver, and props held by the other actor stay out of the frame.
    - Singles and closes: swing, rise and dolly (`bestAdjust`) to keep the other actor's held props out. Never past the 180° line, never into profile, never inside the other actor.
  - **Portrait closes and singles are sized by height** (`portraitSingle`, PORTRAIT_CLOSE/SINGLE): headroom above the crown (`crownWorld`), eyes high, down to mid-chest or the waist.
    - Aimed between the skull's centre and the eyes.
    - Pulled toward a held page or phone, and 12% wider for it.
  - **Establishing shots and wides pan to keep every head in frame** (`followAim`, FOLLOW_MARGIN). It's pure, from the Blocking, and `openingCam` uses it too.
  - Debug flags:
    - `&toycam=x,y,z,tx,ty,tz[,fov]` gives a free camera.
    - `&toycamdebug` logs plans, the final camera and ops.
    - `&toypropdebug=<prop>`, `&toyopdebug`, `&toyrestdebug`.
- **Acting (perform.ts)**
  - **Doors, the window and the freezer by hand** (`scanOps`, `operationAt`).
    - The hand reaches the handle REACH before the Blocking's `since`, tracks it through the swing and lets go at OPERATE.release. On a close it lets go once the push has landed (the closer finishes it).
    - It stays on while the actor stays put with the handle in reach.
    - The body turns to the handle and leans if it's far.
    - With both hands full: a hip check on the leaf's room face (BUMP).
    - A queued walk (walkT = 0) counts as standing.
  - **Props**
    - Cups are gripped round the wall: GRIPS cupS/cupM/cupL, CUP_FINGERS, from the holder's side (`cupFromSide`).
    - A left hand uses the true mirror of the right-hand grip (`mirrorGrip`). `resolveHold` hands the set gripWorld·used⁻¹·setGrip, so `set.hold` keeps its right-hand meaning.
    - Held props keep 3 cm clear of the torso and head (`clearOfBody`).
    - Put-downs: one-handed props go out over the spot, turn to lie, then go down. Two-handed props move as one piece on an arc (`boxHold`).
  - **Box:** standing still, it swings round to the side away from the master camera and rests low (BOX_REST). It comes back in front before a walk or a put-down.
  - **Reading and showing:** the head pitch is capped while reading (READ_PITCH, `pitchMax`); READ sets where the page sits. Shown pages go toward the other person, never across the body (SHOW).
  - **Contacts**
    - Free and holding hands clear the glass, mugs, carton, kettle and a box on the table (`avoidTableProps`).
    - A hand over the table is lifted until its lowest point rests on the top (`handLowest`, third pose pass).
    - A wrist in front of the chest takes its elbow out.
  - **Legs**
    - Sit and stand: the feet step under the table early in a sit, and back first when standing. The hips ride the chair (CHAIR_OUT).
    - Walking feet sit to the sides of their own facing, so the legs don't cross on turns.
  - The folded-arms rest is gone. The toy's forearms can't fold without meeting.
- **Cast (character.ts, sculpt.ts)**
  - June's hair covers the sides behind the ear down to the nape.
  - `handLowest`, `crownWorld`, and roots named `toy-<id>` for the QA.

## book-01 round 2 (sent 2026-10-08)

- Before: `scratchpad/toy-scenes/b01-before/{land,port}` (old timing).
- After: `scratchpad/toy-scenes/b01-after/{land,port}` plus `land-sheet.jpg` and `port-sheet.jpg`.
- QA: `scratchpad/toy-scenes/qa01-final/book-01-qa.md`.
- **QA leftovers**
  - The box's open flaps against June's sleeves as she sets it down (~28.2 s).
  - A capsule-level graze of Felix's upper arm on his chest putting the letter down.
  - June's thigh against the table top as she sits (~37.4 s). Her standing spot (SEATS front, 0.1 m from the hip) is only 7.6 cm from the table edge. That's a layout question for toy-props and the director: stand further out, with the chair pulled out further.
  - The legs crossing for one frame at the walk start (~2.3 s).
  - Felix's resting hand near his mug, about 2 cm.

## Left to do

- Scenes 02 → 19 per the release order, each with the QA. Staged moments:
  - kitchen visits in 03, 05, 08, 14, 15;
  - the freezer in 05 (the push-close and swing clip are flagged by the QA);
  - the window in 06;
  - the spoon "microphone" in 09 and 09b;
  - Okafor at the door in 10;
  - the phone in 11, 12 and 18;
  - the kettle in 14–16 (16: the kettle was upside down in June's left hand, so check it after the mirror fix);
  - Ada in the doorway in 19.
- **book-20 door-hold pose** (toy-props' brief):
  - At `door-hold`, one hand on the open door's free edge (leafMatrix × local (0.0225, y, 0.88)), the right hand away from Ada's line.
  - The hand comes off within 0.15 s of the `close door` let-go.
- **Director's condition (01 after 28 s):** the box and plant never hide a face or Felix's hands at the ice-cube beat. If a camera puts the plant in front of a face, nudge that camera, not the box.

## How to run checks

```
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video book-01 --at 1.4,9,24,55 --out <dir>                  # 16:9 stills
npx tsx render/frames.ts --video book-01 --w 1080 --h 1920 --at 1.4,24 --out <dir>     # 9:16
npx tsx render/frames.ts --video book-01 --q '&toycam=wide' --at <12 fps list> --out <dir>   # motion strip from the master
npx tsx render/frames.ts --video book-01 --q '&toycam=0,1.25,0.95,0.6,0.85,0.05,34' --at 58 --out <dir>   # a free close-up camera
npx tsx render/toy-qa.ts --video book-01 --out <dir> [--crops 0] [--issues 3,9]       # interaction QA (toy-props' tool)
npx tsx <scratchpad>/toy-scenes/tools/shots.mts 01        # the shot list, lines and events from the current timing
npx tsx <scratchpad>/toy-scenes/tools/blk.mts 01 JUNE 0.5,1,2   # an actor's Blocking state at times
python3 -I <scratchpad>/toy-scenes/tools/skinlum.py frame.png x0,y0,x1,y1 ...   # median skin luminance per box (parity checks)
```

If the scratchpad tools are gone, they're about 15 lines each:
- `shots.mts`: parseScript plus the Director over the timing JSON, printing d.shots and the events.
- `blk.mts`: `new Blocking(timing, cast, defaults).at(t)`.
- `skinlum.py`: PIL; keep pixels where r > g > b, take the median of linear Y.

Preview MP4: build into `<scratchpad>/dist-toy` (`npx vite build --outDir … --emptyOutDir`). The static server on 5181 serves that folder. Then run `npx tsx render/render.ts --video book-NN --w 960 --h 540 --workers 4 --base http://127.0.0.1:5181 --crf 20 --audio public/show/audio/book-NN.m4a --out <file>`.
