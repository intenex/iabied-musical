# look-toy: the Designer Toy look for the book scenes (resume note)

Owner now: **toy-scenes** (took over from look-toy, 2026-10-08). Mine: `src/cinema/look/toy/{character,rig,sculpt,materials,bake,worker,poses,perform,look}.ts` and `src/cinema/labs/look-toy*.ts`. **toy-props** owns `set*.ts` (set, props, lights, the openings in `set-openings.ts`), `src/cinema/look/exterior/*` and the interaction QA (`render/toy-qa.ts`). The director owns `src/show/*`, scripts and timing.

The whole show is Designer Toy now (Lumen retired, c7543ff8): 10–13 play in the dark kitchen in this look too.

## Where things stand (2026-10-08, toy-scenes' second session, wrapped at the usage limit; last code commit f0edd938)

- **book-01 is released.** **book-02 is done:** the director's two release blockers are fixed (below) and its QA is clean (`<M>/toy-scenes/qa02/book-02-qa.md`, 0 issues).
- **book-03 is reported, waiting for the director's notes.** Its QA is clean (`<M>/toy-scenes/qa03/`). Sheets: `<M>/toy-scenes/b03-r3/{land,port}/book-03_sheet.jpg`; strips `<M>/toy-scenes/b03-{open,walk,end}/`.
- **book-03 passed the director's review** (keep the loose high reverse at 9.5 s; the OTS slivers over June are fine as approved, optionally a touch smaller in portrait only if it's a one-constant change).
- **book-04 is started, nothing fixed yet** (the session wrapped at the usage limit right after the first pass):
  - QA `<M>/toy-scenes/qa04/book-04-qa.md`, 4 issues: (1) the sandwich inside Felix's forearm 30.0–30.25 s on the put-down (`drop sandwich` at 29.71 onto the plate at PROP_REST.sandwich, (0.03, 0.2), yaw 0.4): the same class as 02's phone (the 'pinch' landing from the set's grip bends the wrist back toward the elbow); give the sandwich the phoneFlip treatment (an end-for-end rule for 'pinch' slabs, the grip shift considered) and check the landing orientation against restMatrix; (2) Felix's right thigh 3.8 cm into the table top 1.88–2.5 s as he sits (the `sit chair-felix ~` at 0.6: walk from the table mark 0.6–2.2, sit 2.2–3.1): the thighs go under the table edge while the hips are still high; (3) the feet touch at 1.88 (the walk's last step into the sit); (4) a right-foot slide at 3.88 (29 cm/s, the scoot in).
  - Stills: `<M>/toy-scenes/b04-r1/{land,port}/book-04_sheet.jpg` (midpoints 0.85,4.4,8.61,10.96,14.8,19.09,31.1,44.26,48.86; not yet reviewed at full size). Strips: the sit from the master wide `<M>/toy-scenes/b04-sit/book-04_sheet.jpg` (0.5–4.5 at 12 fps), the drop from a window-side camera `<M>/toy-scenes/b04-drop/book-04_sheet.jpg` (29.4–31.5; `--q '&toycam=0.95,1.3,-1.05,0.35,0.7,0.1,32'`). Skin: Felix's close 4.4 lit cheek 0.48, June's close 31.1 0.37, June's single 48.86 0.35 (measure again after the fixes; within 10% is the target).
  - Next command: `npx tsx render/toy-qa.ts --video book-04 --out <M>/toy-scenes/qa04 --crops 6`, then the drop strip above, fix perform.ts, three rounds, report.
- **Next:** 04 (above), 05, 06, 07, 08, 09, 09b, 10, 11, 12, 13, then 14–19, in release order. For each: read the script, run the QA, render stills in both aspects at every shot's midpoint (`shots.mts NN`) plus 12 fps strips at the staged moments, measure skin parity (below), fix, three rounds, report, stop.
- **Timing changes under us** (re-voices and restagings). Never hard-code times; pick frames with the shots tool.

### Done this session (02 and 03)

- **Skin parity (bf564676).** The old parity key went through the screens' "glow" channel (`toyGlow`, a mostly-grey albedo: pale peach, not brown) and its facing factor fired at the table, so June read 50% brighter and pinker than Felix in her closes. Now:
  - `materials.ts` has a second channel, `toyKeyDir/toyKeyCol`, lit on the skin's own colour with wrap; `character.setKey()` drives it; `toyGlow` is the screens' only.
  - `look.ts` EXPOSE models the pendant like the set's spot (`lampLevelAt`: the 1/(1+(d/ref)²) falloff, the cone 1.02 rad with its 0.78 penumbra as three.js attenuates it, the face's facing with a wrap floor) plus the entry light (EXPOSE_ENTRY, rel 1.0 for this softened falloff). The reference is a face seated at the table (`seatedLevel()`, the mean of the two seats): no key there; standing at the table (above the cone), the counter and the entry get `k` × the shortfall from the camera side tilted up and leaning toward the lamp (`lampSide`).
  - June's laptop glow on her skin is LAPTOP_LIT (0.3) of its dark-kitchen strength while the lamp is on.
  - **Measuring:** `frames.ts --q '&toycamdebug'` logs `[toy-face] t ID eye u,v cheekL u,v cheekR u,v` (0..1 of the frame) and `[toy-skin]` (lampLev, deficit, eI); `python3 -I <M>/tools/facelum.py <dir> <log>` prints each cheek's median linear Y and sRGB. Results: 02 June close 20.8 0.42 vs Felix close 33.2 0.46; June 39.1 0.37 vs Felix single 15.6 0.41; 03 Felix at the counter 0.43–0.45, standing at the table 0.45–0.50, June's closes 0.43–0.47. Keep lit cheeks within 10% in every scene.
- **The phone put-down (0ae2f236).** The landing was computed face-up while the set lays the phone face-down, so the hand reached under the table and the wrist bent back (the phone inside the forearm). `facedownAt()` gives the landing as the set lays it; `phoneFlip()` holds the phone end for end when its landing would point the fingers at the elbow (decided once per hold, pure; the grip shift flips with it); 'palm' landings use flat fingers; the hand is free again as it withdraws (so it rests on the top and clears the glass). Pick-ups reach for the phone as it lies.
- **Two free hands keep a hand's width apart** (HANDS_APART, any part to any part): June's hands met behind the laptop in 02 at 56.6 s.
- **Cameras and solids (f0edd938).** `camClear()` in look.ts: never inside set-layout's SOLIDS (padded CAM_CLEAR), never over the counter run at any height, never outside the walls. The OTS, single and wide searches reject such places; an OTS with no clear place to stand, or whose best plan scores worse than OTS_MAX_ERR (landscape 6, portrait 24: portrait scores run higher), plays as a single on its subject (`plan.asSingle`); `keepOutOfSolids()` is the per-frame net. 03's two black over-the-shoulders (the camera in the kitchen units behind Felix) are gone.
- **Lead room:** a landscape single may give up its lead room toward the other (LEAD_STEPS, `adj.lead`) to keep what they hold out of the edge (Felix's sandwich in June's singles).
- **Portrait closes and singles** solve the distance and the aim for the camera's tilt (it stays at eye height), so the crown keeps its headroom (it was cropped on Felix's singles and June's closes).

### Engine changes to fold in as I reach their scenes (the director, 9dd6726c)

1. **The lamp is switched by hand:** `@do NAME switch lamp off|on` (10 at ~42.6 s, 13 at 0 s; June seated). The Blocking gives `lamp` a `since` (op.t + REACH, no walk from a chair or the table mark) and `by`. perform.ts: the free hand reaches up to the cord's bead at `LAMP_SWITCH` (set-layout, (−0.19, 1.6, −0.05)) from since − REACH, pulls on `since`, lets go within `PULL` (0.3 s, exported from blocking.ts); a lean or half-rise if the seat is far. Add the `switch` verb to scanOps/operationAt beside open/close. 13~ai-checks-ai seeds it instantly.
2. **`@shot insert homework`** in 06 at ~8.25 s: an insert with no holder on the PRIME NUMBERS sheet on the fridge door ((1.9, 1.12), `LOOK_AT.homework`). The insert planner must frame fixed set props too (the sheet whole and readable, a slow push).
3. **05:** Felix holds the spoon in his left hand from t = 0 with the carton in the right; the push-close with both hands full is the hip check.
4. **12:** the phone put-down at 0.8 s; **15:** Felix leaves for the stove at 0.4 s (a 1.3 s walk) as the kettle shrieks.
5. **toy-props' audit (reports in `<M>/toy-props/qa/NN/book-NN-qa.md`):** `slotOf` ranks by id string ('FELIX' < 'JUNE'), so Felix takes slot 0 the moment he sets off and bumps June to slot 1 (06's pop at 0.63 s and the walk-through): rank by arrival instead; 05's push-close lunge at 39.5–40.4 s (foot slides, the right hand into his head, the head into the leaf) and the arm brush on the fridge at 46.4 s; 04 and 09: the thigh in the table at the sit; seeded first-frame holds replaying (16's kettle tilts 90° and floats for 1.1 s); 10: the head at the ajar leaf's edge (the lever is 0.40 m from the mark, the edge 0.27 m). Optional: a backpack on Ada in 19. The window slots are 0.68 m apart now (MARK_SLOTS.window).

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
