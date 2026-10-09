# toy-props: the toy set's props, openings, light and the interaction QA (resume note)

Owner: toy-props. Files: `src/cinema/look/toy/set*.ts`, `src/cinema/look/exterior/*`, `src/cinema/look/toy/qa.ts`, `render/toy-qa.ts`. Peers: toy-scenes owns the cast (character, rig, sculpt, materials, bake, worker, poses, perform, look). The director owns `src/show/*`, scripts and timing.

## Props-and-states audit, 02 → 20 and the 15 side questions (2026-10-08, the resume)

How to read it: every `@do hold/drop/open/close`, every `@set`, and every stage direction that names a prop, against what the set builds (`set-props.ts`, `set-kitchen.ts`, `set-room.ts`), where it rests (`PROP_REST` / `PROP_DROP` / the marks in `set-layout.ts`) and whether the state reads in a wide. Times are from the current timing files. **Verdict:** OK = modelled, placed, reads; FIX = mine, done or listed under "Fixes"; ENGINE = needs the director (`src/show`, the script); CAST = toy-scenes (perform / look).

| scene (clock) | the script asks | the set | verdict |
|---|---|---|---|
| 02 So Far (12:04) | Felix holds the phone, screen lit; puts it down at 13.9 s (`phone down`); June's coat off; ice 0.85 | phone modelled (face-down slab, screen glow on `up`, the screen drawn with the scene's time); rests face-down by his right hand (0.46, −0.17); June's coat on the hook from 0:00; laptop open on the table; the box on the floor by her chair; ice shrinks with `icecube` | OK. The put-down through the forearm (14.2–14.8 s) is CAST (held for 02) |
| 03 The Greenhouse (12:19) | Felix at the counter making a sandwich, holds it, walks to the table at 24 s | half sandwich on its plate; the plate on the board at the counter until 12:33, on the table after; board, knife, loaf, jar on the counter; `sandwich@counter` drop spot | OK. FIX: the sandwich appeared at 12:18 (`SANDWICH` 0.30) for a 12:19 scene, one minute of margin; now 12:15 |
| 03~look-inside | (after "go table") | Felix at the `table` mark with the sandwich in hand | OK |
| 04 Going Hard (12:37) | Felix sits with the sandwich; drops it at 29.7 s | the drop lands on the plate on the table (`PLATE` 12:33) | OK |
| 04~real-case | (after the drop) | sandwich on the plate | OK |
| 05 The Freezer (12:58) | Felix at `freezer-handle` with the carton, freezer open (instant), eats; closes it at 39.4 s (push); walks to the table at 46.5 s with the carton | carton (label, scooped ice cream) and spoon appear at 12:54; the spoon stands in the carton through 05; the freezer door on its pivot with a lit interior, cold light, door shelf; the closed handle is 0.34 m from the mark | FIX: the door opened 86° (1.5 rad), which laid the leaf along the right wall with its handle 0.87 m from the mark, so the push-close could never reach (toy-scenes measured 11–14 cm short with the arm fully out, and the sweep clipped the arm). Now 57° (1.0 rad): the handle at open is 0.57 m from the mark, the swing shorter, the liner visible in the wide. The `freezer` mark (1.92, −1.22) stood inside the swing (0.57 m from the pivot, leaf 0.66): moved clear; no script uses it. ENGINE (optional): a spoon in his left hand needs `@do FELIX hold spoon L`; the set then shows the carton without it |
| 05~retrain | (after the close) | freezer shut from t = 0 (seeded, instant), Felix at the mark with the carton | OK |
| 06 Ninety-One (1:21) | June at the window, window open (instant); Felix joins her; both look at the homework on the fridge at 7.2 s; June faces the window at the end | the casement (lower middle pane) opens outward on its left hinge; `PRIME NUMBERS` sheet (21 × 27 cm, child's hand) and magnets on the fridge door at (1.9, 1.12); `LOOK_AT.homework` | FIX (slots): two at the window were 0.62 m apart with slot 1 a step from the handle mark; see "Window slots". ENGINE: the homework is 2.9 m from the window, out of every window frame: it can only be read in a shot of the fridge (an insert or a kitchen wide on "Ada's homework"). CAST: `slotOf` ranks by id, so `FELIX` < `JUNE` puts Felix in slot 0 the moment he sets off and bumps June to slot 1 (the pop and the walk-through at 1.5–2.1 s) |
| 06~learn-values | (before the end) | both at the window, window open | OK |
| 07 The Hopes (1:44) | window closed (instant); both seated | carton and spoon at rest on the table (camera side, June's end) | OK |
| 07~a-little-care | | | OK |
| 08 The Beach (2:06) | Felix paces table ↔ counter | marks only; `walkPath` round the table and chairs | OK |
| 08~air-gap | (Felix at the counter) | | OK |
| 09 The Game (2:28) | Felix sits at 0.6 s; June picks up the spoon at 28 s and holds it like a microphone | the spoon rests at (−0.25, 0.32), 0.54 m from her hip; grip: fingertips toward the bowl, so a raised hand holds it bowl-up | OK (check the reach in the 09 pass) |
| 09~speed-limits | (before the spoon) | | OK |
| 09b A Knock (2:51) | June holds the spoon from the first frame; knocks; blackout at 3.0 s | seeded hold from the rest side; `blackout` fades over 0.6 s; the door shut | OK |
| 10 Entr'acte (2:51) | door ajar by Felix at `door-handle` (instant); Okafor on the porch; Okafor looks at the letter; exits along the landing at 31.4 s; Felix pushes the door shut at 32.9 s and keeps a hand on the latch; **June switches the lamp off** at 42.6 s; Felix sits at 46.8 s | door on its pivot, the closer carries a push home in 1.5 s, the landing light through the gap, the leak under the shut door; the lever at ajar is 0.40 m from the mark; the letter at rest in Felix's place; the lamp goes out over 0.8 s with the eyes adjusting (`DARK`); `LAMP_SWITCH` bead exported at (−0.19, 1.6, −0.05) | OK for the set. ENGINE: `@set lamp off` is bare; nothing reaches for the cord (perform never reads `LAMP_SWITCH`): the lamp switches itself. If a hand should do it, the engine needs a lamp verb (like open/close) or a cast rule "a `lamp` change = the nearest free hand on the cord". CAST: Felix's head against the ajar leaf's edge (0.27 m from the mark) |
| 11 Just a Tool (3:38) | dark; the phone face-down on the table; chime at 42.4 s; he turns it over at 43.6 s and reads it | face-down at rest; `phone up` lights the screen (0.25 s) with the 3:38 notification drawn on it; the screen lights his face ×2.2 in the dark | OK |
| 11~balance | (before the phone) | dark kitchen | OK |
| 12 The Ending (4:02) | dark; "Felix puts the phone face-down" then a long silence; looks down the hall at 44.9 s | `hold phone`, `phone up`, `drop phone`, `phone down` all land at t = 0 (instant): the phone starts face-down and the put-down is never seen | ENGINE: if the put-down should play, a `@beat 0.8` before `@do FELIX drop phone` (or the `~`). Set OK (`LOOK_AT.doorway`) |
| 13 The Engineer (4:31) | **June switches the lamp back on** at 0.6 s; Felix stands; the ice cube is gone; he holds the glass at 60.5 s, drops it at 65.9 s | the switch-on dazzle; ice 0 = no cube, just water; the glass's grip and rest | OK for the set. ENGINE: the lamp, as in 10 |
| 13~ai-checks-ai | (lamp on, Felix standing) | seeded instant: no dazzle | OK. CAST: Felix's thigh in the table |
| 14 The Kettle (4:53) | June at the stove with the kettle, sets it on the hob at 0.6 s, `kettle on`; to the table at 12.9 s, sits at 14.8 s; the kettle begins to hiss at 35 s | teal whistling kettle: `kettle@stove` on the front-left burner, the ring of blue flames and its light, steam rising over 20 s on `on`, 0.45–0.7 on `hiss`; filling isn't staged (she holds it from frame 0) | OK. CAST: the seeded hold's first half-second (the 157° tip) |
| 14~warning | (after "So, tea.") | kettle on, flame lit, June crossing or at the table | OK |
| 15 The Alchemist (5:14) | the kettle shrieks from frame 0; Felix jumps up, walks to the stove (1.1 s from 2.8 s) and pulls it off; sits at 10.2 s; looks at the letter at 13.6 s | `shriek`: a steam jet, the kettle rattling on the grate; `kettle off` is held until the walker reaches the stove (~3.9 s), then the flame dies and the plume fades over 1.6 s; the kettle stays on the grate (the script gives no hold/drop) | OK as "turned off". ENGINE (optional): the sfx (0.6–2.8 s, "lifted off the flame and fading") is over a second before he arrives; start the walk with the sfx (`~`). If it should be pulled off the flame: `@do FELIX hold kettle` + `drop kettle` at the stove, and I'll give `kettle@stove` an off-the-flame spot on the back burner |
| 15~the-cures | (kettle off, Felix seated) | | OK |
| 16 Alarmist (5:33) | June at the table with the kettle, pours, sets it down at 0.6 s; Felix seated, hands round his mug; June sits at 6.2 s | `kettle@table` on a cork trivet at the back middle; Felix's coffee is tea from 5:30 (the mug's surface colour); the pour is implied | OK. FIX (polish): June's mug is tea too from 5:30. Check the put-down reach from the `table` mark (0.6 m to the trivet) in the 16 pass |
| 16~the-number | (both seated, kettle on the trivet) | | OK. CAST: the seeded kettle replay |
| 17 The Race (5:51) | the window has gone grey; Felix picks the letter up at 34 s | `night()`: grey from 5:30 to 5:45 (no moon, no stars, the early risers' windows coming on); the letter at rest in reach | OK (the night sheet shows it) |
| 17~china | | | OK |
| 18 The Plan (6:09) | Felix at the window (closed), the first birds; turns to June at 51.6 s | grey hour; `window` slot 0 | OK |
| 18~enforce | | | OK |
| 19 Morning (6:38) | dawn, the first warm light across the table; Felix holds the letter from frame 0, sets it down face-down at 36.9 s; Ada comes from the hall to the doorway at 59 s, dressed for school, backpack on | dawn from 6:25 to 6:36 (`SUN` az −24°, el 10°, 13 ×: a low beam through the window across the table, the Dawn colour #FFB35C); `letter facedown` shows the blank back; the hall walk along `PORTALS.hall`; Ada's nightlight fades with the dawn | OK. FIX: the hook's backpack vanished at 6:36 (`BACKPACK_GONE` 6.6), before this scene, while Ada's figure wears none: it now stays on its hook by the front door until 7:00, so 19 keeps it and 20 (she leaves by that door) has it gone. CAST (optional): a backpack on Ada |
| 20 Curtain Call (7:02, HOLD) | Felix walks Ada to the door and holds it; June waves; the window bow; Okafor at his window | the stage list in `tools/voice/medley.ts`; morning sky; backpack gone | OK (on hold) |

**Standing continuity (the set, by the clock):** June's coat on the hook from 0:00; her laptop in the box in 01, on the table from 02; her mug from 02; the box on the floor from 02; the sandwich plate on the board from 12:15, on the table from 12:33; the carton and spoon from 12:54; the kettle on the hob until 5:30, then on the trivet; tea in both mugs from 5:30; the backpack on its hook until 7:00; the wall clock's hands live; the window black → grey (5:30–5:45) → dawn (6:25–6:36); Ada's nightlight all night, out at dawn.

**The running props of 16-the-show:** the ice cube (01 → gone in 13) ✓; the offer letter (01, face-down in 19) ✓; the fleece vest is a line, nothing to model; Ada's homework (06) ✓ built, needs a shot; the spoon microphone (09, 09b) ✓; the phone face-down (11–12) ✓; the kettle (on in 14, shrieking in 15) ✓; the window (black, grey at 17, dawn at 19) ✓.

**Side questions:** each seeds its parent's `@do`/`@set` up to its anchor line at t = 0 (looks and gestures dropped), so the kitchen stands as in the scene. The set side is clean on all 15 (`<S>/toy-props/sides/`). The cast items (the seeded put-downs replaying, 13's thigh, 15's foot slides) are with toy-scenes.

### Fixes from the audit (release order)

1. 03: `SANDWICH` 0.30 → 0.25 (margin).
2. 05: `OPENINGS.freezer.openAngle` 1.5 → 1.0; `MARK_POS.freezer` out of the swing.
3. 06: window slots re-spaced (below).
4. 16: tea in June's mug too; the kettle put-down reach checked.
5. 19: `BACKPACK_GONE` 6.6 → 6.95.
6. `SOLIDS` in set-layout: every solid's footprint with its height, for the camera (below).

### Window slots (06, 18, 20)

`MARK_SLOTS.window` is now `[[-1.08, -1.88], [-0.40, -1.96]]` (0.68 m apart, was 0.62), and `MARK_POS.window` is slot 0 as before. Slot 0 stands in front of the left pane, slot 1 in front of the right pane a step from the handle mark `window-handle` (−0.42, −2.02). The casement's handle (its free right edge, closed at (−0.50, 1.38, −2.48)) is 0.46 m from `window-handle`, the only spot the engine opens or closes it from (`operate()` walks there first; in 06 the window is already open at t = 0, so no reach plays). From slot 1 it is 0.53 m, from slot 0 0.83 m. In 20 June is at `window-handle` and Felix at `window`: 0.67 m apart (was 0.58).

### Obstacle footprints for the camera: `SOLIDS`

`set-layout.ts` exports `SOLIDS: { name, rect: [x0, z0, x1, z1], y0, y1 }[]` (every solid in the room with its height: the table, both chairs at rest plus their slide, the counter run, the hob's grates, the fridge and the basket on it, the shelves and the hood with its chimney, the radiator, the corner plant, the sideboard, the bookcase, the bench and the coats over it, the left shelves, the pendant, the box on the floor), and `insideSolid(x, y, z, pad = 0): string | null`. `OBSTACLES` (the floor-plan rects the walker uses) is unchanged.

### The night passing (step 2): the sheet

`<M>/toy-props/night-sheet-r2.jpg` (a 16:9 master wide of every scene at t = 1 s, 00 → 20 in running order, labelled with the clock; the stills are in `<M>/toy-props/night2/`; the before is `night-sheet.jpg`). Before, the window read one unchanging night from 01 to 16 (the same moon in the same pane, the same navy) and only the dark kitchen and the props marked time. Changed in `set-night.ts` (commit below):

- **The moon crosses the window** (`MOON`): azimuth −21° at the overture → −2° at 5:12, elevation 8.5° → 1.6°, then it sets behind the skyline over a quarter-hour (`MOON.set` 5.2). The master sees the window's sky between about −18° and 0°, so it stands in the left pane for 01–05, the middle for 06–10, the right pane through the dark scenes 11–13 (where it is the room's key: `DARK` keeps its azimuth), on the skyline in 14 and gone from 15. The city keeps its towers low for −24° … 2°, so it never hides behind one.
- **The first paling** (`PALE`): from 5:03 the horizon and its glow band lift up to 55% of the way to the grey, the stars thin, before the grey proper (5:27–5:45). 15 sees it begin, 16 (5:33) reads lighter at the horizon, 17 (5:51) is grey as the script says.
- **The city sleeps harder** (`LIT`): 60% of its windows lit at 11 p.m., 11% at 3, 6% at 4; the early risers from 5.
- Unchanged: the deep darkening at 3:30, the grey hour, the dawn (6:25–6:36, the beam across the table in 19), the wall clock's hands, the nightlight fading at dawn.

### QA before → after on 02–06 (report-only runs, `<M>/toy-props/qa/NN/`)

02: 23 → 7 · 03: 17 → 0 · 04: 16 → 7 · 05: 34 → 17 · 06: 38 → 15 (the before is the previous session's sweep, `<S>/toy-props/sweep/`; most of the drop is toy-scenes' commits since). What my changes closed: 05's `unoperated freezer by FELIX 14.1 cm` and the leaf through his forearm and upper arm (the swing), and the spoon against his hand for the whole scene (the seat in the carton). What's left is the cast's: 02's phone put-down (14.1–14.9 s); 04's and 09's thigh in the table at the sit (1.9–2.5 s); 05's push-close lunge at 39.5–40.4 s (foot slides at 129 cm/s, the right hand 4 cm into his head, the head 4 cm into the leaf as it swings) and an arm brush on the fridge as he turns away at 46.4 s; 06's slot pop (June's feet "slide" at 534 cm/s at 0.63 s, the instant Felix sets off: `slotOf` ranks by id) and Felix's legs crossing at 1.75–1.88 s. 09's spoon pickup: June's fingers were 1.7 cm into the table (now a pinch from above). 16's kettle put-down from the `table` mark reaches the trivet cleanly; its flags are the seeded first-frame hold (tilt 90°, float 4.8 cm, 0–1.1 s) and her sit (3.7 cm, 7.5 s), both cast.

## Tasks (from the director, 2026-10-08)

1. **The interaction QA tool.** Done (f15cf324). See "The QA tool" below.
2. **The glass of water.** A real tumbler: open top, thick base, water at about two-thirds with a meniscus, the ice cube floating and shrinking with `icecube`, always upright unless held. Check the mugs too.
3. **Doors that people open.** Done: the openings API and marks (a766a22a). Still to do: the curtain call (book-20) staging in `tools/voice/medley.ts`. The director OK'd me editing book-20's `stage` list.
4. **The dark kitchen** (lamp off: scene 10 after the lamp goes off, 11, 12, and 13 until it comes back on). Moonlight and city glow, the laptop's and phone's glow on faces, readable shadows, a deliberate mood shift. The lamp-off and lamp-on moments should read as events. Send a sheet of 11 and 12 in both aspects.

## State (16:30)

- **Task 1, the QA tool: done** (f15cf324, plus later refinements). See below.
- **Task 2, the glass: done** (c00dad6c).
  - One transmissive body holds the thick base and the water (two-thirds full, meniscus, aqua tint), under a clear shell with fresnel edges and a rounded lip.
  - The ice floats and is refracted below the water line; it shrinks with `icecube` and the water level stays put.
  - A contact shadow, and the lamp's caustic.
  - `TRANSMISSION_SCALE` is 0.5, which costs nothing measurable.
  - Held left-handed, it stays upright thanks to toy-scenes' mirrored grip.
- **Props layout and table: done** (c00dad6c, 14820491, 3398e6c7).
  - Props are out of the forearm lanes, with a side plate.
  - The table's end aprons are gone and the legs are in the corners.
  - `box@table` sits at the back middle (−0.12, −0.17), yaw 0.5 + π.
  - The letter's yaw is π/2 + 0.3, foot toward Felix.
- **Task 3, doors: done.**
  - `set-openings.ts`: openness, with ajar at 0.25; the closer (`closerRun`); `changeTime`; `handleWorld`; `leafMatrix`; `OPERATE`; `DOOR_CLOSER`/`closerArm`. The visible overhead closer is drawn in set-room and set.ts.
  - Marks: `door-handle`, `door-hold` (1.20, −1.08), `window-handle` (−0.42, −2.02, left hand), `freezer-handle`.
  - Book-20 staging lives in `tools/voice/medley.ts`. After editing it, run `--stage-only`, which leaves the audio alone.
  - The QA is clean on the door apart from the hand on the leaf at the let-go, which waits on toy-scenes' hold pose.
- **walkPath:** portal-to-portal walks were going through walls. Fixed in cde80d10.
- **book-01 QA:** 215 issues → about 60. What's left is toy-scenes' (sit/stand transitions, foot slides, letter at the chest, June's arm into the box).
- **The QA now judges each opening change at its own `since`** (1dc6492f): a hand on a handle, or a body on the leaf for a push-close.
- **Task 4, the dark kitchen: done** (d7cd102b). Everything is in `DARK` at the top of set.ts, weighted by how far the lamp is out (`D`):
  - moonlight as the key (the room's moon at 27°), throwing the window pattern on the table and floor;
  - the moonbeam (`set-moonbeam.ts`, a ray-marched haze prism with mullion stripes and dust);
  - the street's sodium RectAreaLight `city`, a lavender fill, a deeper ambient;
  - the phone ×3.2, a cool grade;
  - the switch-off as eye adaptation (`adapt`, `adaptFrom`), the switch-on as a dazzle (`flare`, `flareBloom`, `flareT`);
  - `set.darkLights()` for the cast's face lighting (suggested to toy-scenes).
  - Sheets: scratchpad `toy-props/dark9/{land,port}-sheet.jpg`, `dark8/{off,on}`, `dark10`.
- **Chairs:** `set.chairSlide(seat, m)` is the API. toy-scenes drives it (chairOffset in perform), and the QA reads the posed chair. toy-scenes' `seatStand()` decides the standing spot at a chair; don't move SEATS.front.
- **Dark kitchen, revised after the director's face notes** (7516ea16, 0a893dab):
  - near-neutral cool fill and ambient (`fillCol`, `ambCol`), a silver moon and rim (`rim`), a window desaturated toward silver-blue;
  - navy darks (the blue lift in the shadows only);
  - Ada's nightlight spilling warm through the hall doorway (`hall`) behind June;
  - toy-scenes' cast uses `darkLights()`: a near-white-cyan screen glow, June's sodium kick, phone glow 0.6.
  - Approved by the director.
- **Dawn (19):** `SUN.intensity` 13 (was 46; it bleached faces). See set-night.ts.
- **Layout:** the phone rest is (0.46, −0.17), within Felix's reach. The window marks may need widening (06 contact, asked toy-scenes).
- **Exterior (the overture and curtain call):**
  - Felix's kitchen is on the **fourth floor**: `STREET_Y` = −3 × 3.2 in set-city.ts. The curtain call's street-level camera keys and the shader's street shade follow it (fe73f171).
  - Window bow: June opens the casement from `window-handle` (screen left), Felix at the window, matching "JUNE · FELIX". The panes' reflection is lower, so faces read through the glass.
  - The overture is restaged: June is already `at door` with the box and the door ajar from t = 0, so its last frame is 01's first (9a44288b). The remaining pose mismatches at the cut (her box hold, Felix's gaze) are with toy-scenes.
  - Previews: scratchpad `toy-props/book-{00,20}-preview-960x540{,-r2}.mp4`. Build with `vite build --outDir <scratch>/dist-toy`, then render through 5181.
- **Entry light** (6d55aa54): a flush ceiling fixture at `ENTRY_LIGHT` (1.45, 2.5, −0.6), exported from set-room, with a warm spot. It motivates toy-scenes' entry key.
- **Side questions: QA done for all 15.** Reports are in scratchpad `toy-props/sides/book-NN~side-qa.md`; the stills sheet (one mid-point still each, 16:9) is `toy-props/sides-sheet.jpg`.
  - The set side is clean (one 1.2 cm table-leg brush in 01~why-quit), and six sides have no issues at all.
  - Cast items for toy-scenes:
    - their first half-second plays the parent's seeded put-downs (01's box; the kettle tipped 157° in 14 and 16);
    - Felix's thigh in the table in 13~ai-checks-ai;
    - foot slides in 15.
  - Not yet sent to the director or toy-scenes (the session wrapped first).
  - Look note for the director: in lamp-lit close-ups June reads much lighter than the sibling brown seen in the dark scenes.
- **QA sweep, 02–19:** the set side is clean (scratchpad `toy-props/sweep/`); the rest is toy-scenes'. The runner has a chunk timeout (b30c7e45).

## Turn 3 (the director's update, 2026-10-09 00:35 UTC): A and B done

**A. The overture-to-01 skin match (591bfcdd, 23a23ee8).** Cause: the exterior wraps the toy look and flies its own camera, but the toy look made its lens-relative choices for its own master (book-00's establishing wide from the front of the room, never shown): the eye-line cheat pulled Felix's look toward the front, so at the cut he turned away from the lens with his head 13 cm toward the door, the exposure model read that head as out of the lamp (lampLev 0.037 against the seated 0.194) and gave his skin a 4.2 key, and the camera-space face light was aimed for the wrong lens. Fix: the overture hands the kitchen its landing frame (01's `openingCam`) as the master through `WRAPPED_MASTER` (set.ts, read by `cameras()`), set only around `toy.frame()` in exterior/look.ts, with the shot's push off. A/B with `&exwrap=0`. The approach (29–42 s) is unchanged at a glance (`<M>/toy-props/skinAB/mov-ab.jpg`).
- Numbers (facelum, `&toycamdebug`, the 2.4%-wide box; `<M>/toy-props/skinA.txt`, strips `skinA/cut-land.jpg`, `cut-port.jpg`; script `<M>/toy-props/tools/cutAB.sh`). Landscape, 00's last second → 01's first: Felix before only cheekL 0.49 (turned away, cheekR hidden), after 0.47 / 0.26, 01 0.46 / 0.25; June before 0.36 / 0.48, after 0.51 / 0.42, 01 0.45 / 0.47 (her head turn differs: 00 has `JUNE look FELIX` from −4.2 s). Portrait: Felix before 0.49 / hidden, after 0.51 / 0.27, 01 0.47 / 0.25; June after 0.56 / 0.50, 01 0.50 / 0.54. Felix's skin key at the cut 4.25 → 1.07 (01: 0).
- Left (cast): Felix's head at the cut is 10 cm from 01's (0.84, 1.16, −0.01 against 0.74, 1.18, 0.05: the explicit `FELIX look JUNE 2` turns more than 01's opening eye-line), so his skin keeps a 1.1 key (lampLev 0.155 against 0.196).
- The set's lights at the door (01, t = 0, `&toylight=name:0`): the pendant gives June nothing (outside its cone; it is all of Felix's: 0.44 → 0.08), the entry light about 5% of her cheeks (0.447 → 0.423), the landing light nothing, the fill 2%, the work light nothing. None of mine causes the door-vs-lamp gap.
- Measuring caveat: facelum's default box (6% of the width) round June's cheek at the door takes in the terracotta door, which passes the skin test; it reads 0.26 where a 2.4% box (`BOX=0.012`, `<M>/toy-props/tools/facelum2.py`) reads 0.45 on the same frame.
- book-20 (on hold) has the same mismatch: its kitchen acts and lights for the toy's own masters while the camera leaves by the window. A constant master won't do there (the camera moves outside, and pickWide replaces a master it scores badly); it needs a per-frame lens hook in the toy look (toy-scenes) when 20 comes off hold.

**B. Baseline QA at HEAD (ab9f0b2d plus toy-scenes' uncommitted look/character work), `<M>/toy-props/qaB/`.** book-04 0, book-04~real-case 0, book-05~retrain 0, book-05 15 (crops `qaB/book-05c/`), all cast: the push-close lunge 39.5–40.4 s (feet slide 124–129 cm/s, the right hand 4 cm into his head, the forearm 5.6 cm into the pelvis, the head 4.3 cm into the leaf as it swings shut) and the turn away from the fridge 46.25–46.63 s (feet slide 58 cm/s, the right upper arm and forearm 4.6 cm into the fridge). No set fixes. On offer: the freezer at 45° would bring its bar to about 0.40 m from `freezer-handle` (a bent-arm reach, no lunge) at the cost of less lit interior in the wide.

Next: C, independent QA on each scene the director says has passed toy-scenes (04 first, when told).

### Turn 4 (the director's notes on turn 3: A approved)

- **The freezer at 45°** (8a62f192, `OPENINGS.freezer.openAngle` = π/4; `SOLIDS` freezer-swing 0.48 m out). Its bar is 0.45 m from `freezer-handle` (0.57 at 57°), the free edge 0.45 m out from the fridge front. The lit liner still reads in 05's opening wide (`<M>/toy-props/f45/land-ab.jpg`, `zoom-ab.jpg`); in portrait the door shows less of its inner face and Felix's head covers the cabinet in both (`port-ab.jpg`). QA (`<M>/toy-props/qaC/`): book-05 15 → 13, book-05~retrain 0 → 0. The lunge stays until toy-scenes retunes the push-close to the nearer bar (the director told them): feet slide 117–126 cm/s at 39.5–40.4 s, the right hand 3.7 cm into the head, the forearm 4.5 cm into the pelvis, the head 4.6 cm into the leaf as it swings; and the turn away at 46.25–46.63 s (feet 58 cm/s, the right arm 4.6 cm into the fridge).
- **book-06 baseline** (HEAD, `qaC/`): 13 issues, all cast: June's slot pop at 0.63 s (feet 534 cm/s: `slotOf` ranks by id, FELIX before JUNE); Felix's foot slides at 0.63, 2.25 and 4.25 s (20–71 cm/s) and his legs crossing at 1.75–1.88 s (2.1 cm). book-06~learn-values 0. The set side is clean: the casement open from t = 0, the slots 0.68 m apart, the homework on the fridge (`<M>/toy-props/look06/`).
- Idle until the director asks for 04's independent QA (C).

### Turn 5 (04 passed toy-scenes): the plate in reach

- **The plate** (9000581f): `PROP_REST.plate`/`sandwich` (0.03, 0.2) → (0.25, −0.27), back on Felix's right; his mug (0.4, −0.29) → (0.47, −0.31). 04's put-down at 30.4 s now lets go on the plate (it jumped 18 cm from his hand). Tried first: between his hands near x 0.3 (toy-scenes' suggestion): reached, but his resting hands (right at (0.34, 0.05), left at (0.44, 0.30), fingers inward) sat in the sandwich for most of 04 and 04~real-case (6 and 7 issues, up to 3.7 cm); in the back right with the mug where it was, the forearm went 4.8 cm through the mug. Stills: `<M>/toy-props/f04plate/ab.jpg` (03 26 s, 04 0.85 and 44.3 s, before | after), the put-down `f04plate/a04p/`.
- **QA additions** (60e929bd), because the jump slipped past the tool: `drop-jump` (a prop let go of more than 5 cm from the hand that held it), `prop-jump` (a resting prop moving with no hand), the grip's allowance for 0.3 s after a hand lets go (fingers opening), and `toy-qa --q` for look-dev params (`&toyrest=plate:x,z;mug:x,z` tries a layout against a whole scene).
- **QA, before → after** (both with the new checks, `<M>/toy-props/qaE/`): 03 0 → 0, 03~look-inside 0 → 0, 02 0 → 0, 04 1 → 1 (the drop-jump → the right forearm 3.7 cm into the mug during the put-down, 30.25–30.38 s), 04~real-case 1 → 2 (its seeded put-down replay at 0.63 s: the forearm 2.6 cm into the mug, the hand 1 cm into the letter), 11 3 → 3, 12 2 → 2, 16 5 → 5. All the remaining items are the cast's: the put-down's arm path should clear the mug (perform's TABLE_OBSTACLES has it). The new check also finds 16's seeded kettle put-down landing 8.7 cm from June's hand at 1.25 s (with the known float and tilt).

### Turn 6: the mug off the reach

- **The mug and the plate** (see the commit after c8e20e50): Felix's mug (0.47, −0.31) → (0.13, −0.33), at the back beyond his plate (0.16 m from the trivet's kettle in 16 on); the plate (0.25, −0.27) → (0.30, −0.27). Anywhere by his right elbow the mug sat under his stretched arm at 04's put-down (trials with `--q '&toyrest=…'`, `<M>/toy-props/qaMug/`: the mug further back or rotated still 1.1–2.0 cm, the plate nearer alone 2.5 cm; beyond the plate 0).
- QA before → after (`<M>/toy-props/qaF/`; toy-scenes' perform.ts was mid-edit, so 06 was re-run side by side, `qaF2/`): 02 0 → 0, 03 0 → 0, 03~look-inside 0 → 0, 04 1 → 0, 04~real-case 0 → 0, 05 0 → 0, 05~retrain 0 → 0, 06 8 → 8 (cast: the slot pop, foot slides, legs), 06~learn-values 0 → 0, 16 5 → 5 (June's seeded kettle).
- Stills: `<M>/toy-props/f04mug/ab.jpg` (04 at 0.85 and 44.3 s, before | after): the plate behind his right hand, the mug behind the laptop's screen.

### Turn 7: the window spots 1.0 m apart (06 restaged, 8935cf1f)

- `MARK_SLOTS.window` [[−1.08, −1.88], [−0.40, −1.96]] → [[−1.2, −1.88], [−0.2, −1.96]] (1.0 m apart, was 0.68); `MARK_POS.window` = slot 0. Slot 0 is 0.48 m from the corner plant, slot 1 0.45 m from the counter's end (x 0.25), both 0.28 m and more in front of the radiator; `window-handle` (−0.42, −2.02) unchanged (the casement's handle 0.46 m from it; 0.23 m from slot 1). 18 (Felix alone at the window) and 20 (Felix at the window, June at `window-handle`: now 0.78 m apart, the bow card's order kept) checked with stills (`<M>/toy-props/qaWin/s1820.jpg`).
- QA before → after (`<M>/toy-props/qaWin/`): 06 0 → 0, 06~learn-values 0 → 0, 18 0 → 0, 20 35 → 35 (on hold; its own cast items). Stills of 06 at 0.85, 21.2 and 38.6 s, before | after: `qaWin/ab06.jpg` (the 0.85 s shot changes: toy-scenes re-plans 06 on the new spots).

### Running ahead of toy-scenes on the set (07 → 10), the director's standing work

The runner: `<M>/toy-props/tools/scene.sh <out> <times> book-NN [sides…]` (the QA, report only, on the scene and its sides, and a landscape sheet of the scene at the times). Per scene: `<M>/toy-props/sNN/`.

- **07 The Hopes (1:44).** QA: book-07 0, book-07~a-little-care 0. Wide at 1 s: both seated, the window shut and black with the moon over the city, the table as the night has left it (the carton and spoon at June's end, the glass, the letter, Felix's plate back right, his mug behind it); Felix's spread gesture at 13.9 s keeps his hands clear of the plate and the glass. No set fixes. For toy-scenes: nothing from the QA.
- **08 The Beach (2:06).** QA: book-08 7, book-08~air-gap 0. Set side clean: Felix's counter mark and the walks table ↔ counter clear the chairs and the counter run; the window at 2:06 (moon, the lit city). No set fixes. For toy-scenes: the point gesture at 18.4–19.3 s (the right upper arm 5.7 cm into the chest, the forearm 1.2–1.6 cm into the pelvis and waist); a foot slide at 1.63 s (291 cm/s, setting off from the counter); the legs crossing at 13.63 s (1.5 cm, arriving at the counter); camera: at 13.5 s the shot from behind Felix at the counter has the lamp shade and its cord bead across the top right of the frame.
- **09 The Game (2:28).** QA before → after: book-09 1 → 0 (the new `pick-jump`: June's spoon leapt 8.5 cm to her hand at 28.5 s; then 1.1–2.7 cm of her hand in the table as it came down), book-09~speed-limits 0 → 0; 06, 07 and its side, 09b unchanged at 0, 08 at its 7 cast items. Fixes: 94728ced (`pick-jump` in the QA), 7385eb0e (the spoon rest (−0.25, 0.32) → (−0.30, 0.35), just past her right fingertips, 0.49 m from her shoulder; its grip 1.3 → 2.5 cm above it, a pinch from above). Stills: `<M>/toy-props/s09/stills/` (the wides and the pickup), `s09/spoon2/` (the pickup close). For toy-scenes: June never raises the spoon: from 29.0 s to the end she holds it low at her chest, flat, while the script has her hold it "like a microphone" with `@do JUNE gesture raise` at 28.03 s (the raise plays under the pickup and is gone when it ends); the grip is set for a raised hand (fingertips toward the bowl: the forearm up, the bowl up).
- **09b A Knock (2:51).** QA: 0 → 0. Fix 4820f1b0: a scene's first `@set blackout 1` had no previous value, so `blackout()` faded from 1 to 1 and the frame cut to black at 3.0 s (the turn to the door never seen); it now fades from a lit frame over 0.6 s (3.0 → 3.6 s, mean luma 73 → 1.7). The seeded spoon is in June's right hand from the first frame (held, no replayed pickup). Stills: `<M>/toy-props/s09b/stills/`. For toy-scenes: the spoon sits low and flat in her hand (the microphone pose, as in 09). For the director (optional): the look to the door (3.0 s) and the fade start together, so the turn is half-hidden; a `@beat` before `@set blackout 1` would let it land.
- **10 Entr'acte (2:51).** QA before → after: 13 → 6. Fixes: aa216476 (the lamp's pull cord at June's side of the shade, the bead at (−0.24, 1.36, −0.08), about 0.56 m from her seated left shoulder: at (−0.19, 1.6, −0.05) it was 0.75 m away, past a seated toy arm's 0.48 m; the QA's hand-to-bead gap at the pull 83.8 → 60.5 cm, the rest is the missing reach); 3e2ff834 (`door-handle` (1.96, −0.08) → (1.86, −0.06): Felix's head turned to the porch through the ajar gap sat 1.3–2.4 cm in the leaf's edge five times; nudged toward the camera instead his feet met the entry bench; 20's door work unchanged, 35 → 35), and `&toymark=` for mark A/Bs. Checked: the door ajar from t = 0 with Okafor on the porch and the landing light in the gap (Felix stands in it), the push home from 32.85 s on the closer (no unoperated or swing flags), the cord drawn down 4 cm and back with the light going at the click (`<M>/toy-props/s10/bead/`), the dark kitchen after. Stills: `s10/stills/` (the scene's own shots), `s10/push/`, `s10/door2/`. For toy-scenes: (1) June's hand never goes to the cord at 42.97 s (perform doesn't read `LAMP_SWITCH`; a reach up with a little lean now lands); (2) Okafor's right forearm 1.1–1.3 cm into his pelvis at 10.1–12.4 and 27.1–28.9 s, and his feet crossing on the turn to leave at 32.63 s (4.5 cm); (3) Felix's hand drops off the door for 32.9–33.0 s between the push and the hand on the latch; (4) camera: at 9.0 and 17.25 s the frame is filled by a dark teal blob (the lens against Okafor's robe on the porch), and at 34.6 s the close from behind Felix at the door has the coats and the backpack at the lens.
- **09b after the director's restage (5.9 s):** QA 0. Strip `<M>/toy-props/s09b/stills/` (2.8–5.9 s): both turn to the door at 3.0 s, to each other at 4.2 s, the fade starts lit at 5.1 s (mean luma 74 → 55 at 5.3 → 19 at 5.5 → black at 5.7).
- **11 Just a Tool (3:38).** QA 3 → 3 (the remaining are the pickup's), book-11~balance 0. Fixes: 47f7c72c (`phone up` lands with `hold phone` at 43.56 s while the hand is still 0.4 s away: the set flipped the phone face up on the table, then the hand took it face down and turned it over again; now a phone being reached for lies as it was), fd033a4a (the QA's `prop-jump` also catches a resting prop turning over). Checked: the phone face down by his right hand in the dark, the chime at 42.4 s, the turn-over in his hand from 44.0 s, the screen's light on his face (`<M>/toy-props/s11/phone2/`, `s11/stills/`). For toy-scenes: the pickup of the face-down phone (43.63–44.13 s): the right hand 3.1 cm into the table top and 1.2 cm into the letter (the grip's palm sits on the phone's back with the fingers wrapping its edges, so on a phone lying face down they curl under it into the table: a pinch from above, as for the spoon). For the director: the turn-over plays on June's close-up, so "the screen lights his face" is never seen; a `@shot close FELIX` that cuts at the chime (e.g. directly before `@sfx 1.2 a soft, friendly smartphone notification chime…`) would show it.
- **12 The Ending (4:02).** QA 2 (the put-down at 1.38 and 1.63 s: the right hand 1.6 cm into the table, 1.0 cm into the letter: cast). Set side clean: the phone lit in his hand from frame 0, laid face down at 0.8 s by his hand (no flip), the dark kitchen by moonlight and the laptop, the moon in the window (`<M>/toy-props/s12/stills/`). For the director: Felix's look down the hall at 46.91 s plays on June's close-up; `@shot single FELIX` directly before `(FELIX looks down the hall, toward ADA's door.)` would show it.
- **13 First Try (4:31).** QA: book-13 5, book-13~ai-checks-ai 0. Set side clean: the switch-on at 0.4 s draws the moved cord and the room comes up from the dark (the dazzle), the glass has no ice, just water two-thirds up (`<M>/toy-props/s13/stills/`). No set fix: the glass at (0.22, 0.31) is not the problem: with it 13 cm nearer Felix (trials with `&toyrest=glass:…` on 01 and 07) the pickup still leaps 19 cm, because the hand never travels to it. For toy-scenes: (1) June's hand never goes to the cord at 0.4 s (63.9 cm); (2) the glass pickup does not reach: the left hand lifts in place and the glass leaps into it (13: 44 cm at 61.38 s; the same in released 01: 26 cm at 92.5 s), the put-down lands away from the hand (13: 29 cm at 66.88 s; 01: 9 cm at 96.88 s), and the held glass sits 4.0–4.2 cm inside the left forearm (61.4 and 66.6 s; 01 92.5 and 96.6 s). For the director: (a) Felix stands at 1 s and stays behind his chair (about x 0.81), 0.6 m from his glass, out of any reach; sit him before the glass beat: `@do FELIX sit chair-felix ~` on June's line "Work the first time…" (so he is down before `@do FELIX hold glass`), or the glass can't be reached standing; (b) the glass beat (60.93 s) plays on June's close-up: `@shot single FELIX` on that same June line would show "The ice cube is gone".
- **Stills for the 11/12 shots (87114c2a):** `<M>/toy-props/s13/chk/s1112.jpg`: 11 at 44.5 s is Felix's close with the lit phone, reading; 12 at 47.5 s is his single as he looks away down the hall. Both moments are on screen.
- **The cord bead back at 1.6 m** (eb128b82, the director: at 1.36 m it showed as a lit bead at the top of the table singles; June rises partway to reach it, toy-scenes): `LAMP_SWITCH` (−0.24, 1.6, −0.08). QA after it and the 13 restage (`<M>/toy-props/qaBead/`): 10 6 (the lamp's hand gap 83.2 cm until the rise lands; Okafor's 5), 13 6 (lamp 87.3 cm; the glass, seated now: pick-jump 26.4 cm at 61.38 s as in 01, drop-jump 10 cm at 66.88 s, held 3.8–4.0 cm in the forearm, the hand 1.3 cm into the table at 61.0 s), 13~ai-checks-ai 0.
- **14 The Kettle (4:53).** QA: book-14 6, book-14~warning 0. Set side clean: the kettle set on the front-left burner at 1.5 s, the ring of blue flame and its light from then on, the steam: faint wisps from the spout through the heating (20–30 s), a thin column on the hiss from 35 s (it reads in a close on the stove, not in the wides, as "very faintly" asks) (`<M>/toy-props/s14/kettle/`, `s14/steam/`). For toy-scenes: (1) the seeded hold 0–0.75 s: the kettle carried on its side (tilt 90°), 4.8 cm off her left hand, and the put-down lets go 11.8 cm from the hand at 1.25 s (the hold pose has the palm sideways; the set's grip is a palm-down grasp over the top bar. **The director's decision (2026-10-09): the set's palm-down grip over the top bar, the kettle upright, is how a top-handled whistling kettle is carried; the hold pose matches the grip, not the other way round**); (2) June's legs crossing at 13.88 s on the walk to the table (1.1–1.2 cm); (3) camera: at 3 s the over-the-shoulder from behind Felix looks away from June at the stove (the table and the room's left side fill it).
- **15 The Alchemist (5:14).** QA: book-15 8, book-15~the-cures 0. Set side clean: the shriek from frame 0 (the steam jet, the kettle rattling on the grate), `kettle off` landing as Felix reaches the stove (about 2.25 s): the flame dies and the plume fades over 1.6 s, the kettle stays on the grate (`<M>/toy-props/s15/stills/`). The lift: I would not stage it. The flame going out and the shriek dying under his hand read as "turned off", and a lift would need an off-the-flame spot that differs from 14's set-down on the same burner (the drop spot is keyed by the mark alone, so the set and the hand would disagree); the kettle is carried to the table between 15 and 16 anyway. For toy-scenes: (1) Felix walks through his own chair at 1.75 s on the way to the stove (thigh 9.7 cm, pelvis 8.7 cm, shin 7.2 cm into chair-felix: the chair not slid out of his path, or the walk leaving the seat through it); (2) a foot slide at 0.5 s (256 cm/s) as he jumps up; (3) his right upper arm 5.4 cm into his chest at 13.0–13.75 s.

## The QA tool

```
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/toy-qa.ts --video book-01 --out <scratch>/toy-props/qa01            # report + 12 close-ups
npx tsx render/toy-qa.ts --video book-01 --crops 0 --out <dir>                     # report only (~7 s)
npx tsx render/toy-qa.ts --video book-01 --issues 3,9 --w 960 --h 540 --out <dir>  # crop chosen issues
```

- **How it works.**
  - The set attaches `qa.ts` with `?toyqa=1`, and it installs `window.__toyQA`.
  - In fast mode, frames pose their last sub-frame and render nothing. The whole scene is probed in order at 8 fps.
  - Solids:
    - the cast: limb, neck and finger capsules from the Bones; ellipsoids for the pelvis, waist, chest and cranium; the shoe boxes. All use the bare radii from the rig's DIMS, HAND and FACE.
    - the set: table, chairs, counter, fridge, hood, walls with their openings, furniture, the three leaves on their live pivots, and every prop's live matrix.
- **Output:** `<video>-qa.md` and `.json`, `crops/NN_kind_t.jpg` (the shot above the debug close-up), and `<video>-qa-sheet.jpg`.
- **Thresholds:** `QA_TOL` in `qa.ts`. Overlap over 1 cm; fingers may sink 3 cm into what they hold; an upper arm may press 3 cm into the torso; held props float past 1.5 cm; a hand within 12 cm of a handle counts as working it; the door must be 80% open to pass.
- **Debug camera:** `&qacam=px,py,pz,tx,ty,tz,fov&qamark=x,y,z&qalabel=…`. The set's `update()` applies it, and so does the exterior look's frame. toy-scenes' look also takes `&toycam=x,y,z,tx,ty,tz[,fov]`.

### Second turn (the director's notes): the cord, 15, 16, the 02 QA

- **The lamp's pull cord** (`set-room.ts` `pull`, `set.ts` `CORD`): with a hand on it (the Blocking's `by` from `@do NAME switch lamp`), the bead goes down 4 cm over 0.15 s from `since` and springs back over 0.25 s; the switch clicks (the light changes, the adapt/dazzle start) 0.1 s into the pull. A bare `@set lamp` has no hand: the light changes at `since`, the cord stays. The cord's top is 6.5 cm up inside the shade (the dome's wall is 14 cm above the rim at the cord's radius), so no end shows when it's drawn. Strip: `<M>/toy-props/f10cord/book-10_sheet.jpg` (42.9–43.5 s).
- **The QA flags the lamp like a door** (`qa.ts` `workedLamp`): at each lamp change's `since` (and +0.1 s) the nearest hand must be within `QA_TOL.reach` (12 cm) of the bead, else `unoperated lamp by NAME` (or "a bare @set lamp"). On 10 it fires at 42.97 s (83.8 cm: toy-scenes' hand isn't on the cord yet).
- **15:** the walker stands up for 0.9 s before the 1.3 s walk, so Felix is at the stove at 2.6–2.7 s, not 1.7; `kettle off` now lands when he is in the last stretch of the walk (`KETTLE_GRAB` 0.85 → about 2.25 s, the arm already out), 0.25 s after the sfx's lift-off (2.0 s); the kettle stays on the grate as "turned off", the plume fades over 1.6 s. Strip: `f15b/book-15_sheet.jpg`. (Before, the hold assumed the walk began at `since` and would have killed the flame at 1.7 s, while he was still rising.)
- **16:** the trivet (`kettle@table`) is at z −0.27 (its edge just inside the table's back edge) and the `table` mark at z −0.70 (0.31 m off the edge): the put-down is a bent-arm reach and lands clean (QA unchanged: the seeded first-frame hold and her sit, both cast). Strips: `f16/` (before), `f16b/` (after).
- **02 QA after toy-scenes' fixes** (bf564676, 0ae2f236): **0 issues** (`<M>/toy-props/qa/02b/`), from 7 in my first pass and 23 in the previous sweep.
- **For the director:** 13's `@do JUNE switch lamp on` has no `~`, so it lands at t = 0 as an instant: the lamp is on from the first frame and no switch-on (dazzle, hand) plays. A `~` (or a `@beat`) if it should be seen, as the old `@set lamp on ~` was.

## State and next (the resume session, 2026-10-08)

Done this session: the audit (above), the 02–06 fixes (87465de3), the night passing (b0c55192), `SOLIDS`, the window slots, the backpack and the tea; the second turn (the cord, the lamp QA, 15, 16). The director has the night sheet's path and the obstacle structure's name (`SOLIDS` / `insideSolid`, set-layout.ts).

Next, as the director says:
1. Independent QA on each scene toy-scenes passes (`render/toy-qa.ts` on it and its side), before/after counts; add a check whenever a real problem slips past the tool.
2. On request: the kettle grip (set-props.ts; fingers across the top bar, thumb toward the spout) if toy-scenes says it's wrong; the book-20 door-hold mark; a `kettle@stove` off-the-flame spot if the director stages 15's lift with a hold/drop.
3. The 09 spoon: re-check in its pass. The exterior look (00, on hold, low priority): Felix's face over-exposed at the overture's last frame next to 01's first (`<M>/dir/cut00/cut.jpg`); match the toy kitchen's skin exposure inside the window.
4. book-00 and book-20 stay on HOLD (custom music); the previews are `<S>/toy-props/book-{00,20}-preview-960x540-r2.mp4`. The `vite preview` on 5181 is the director's release base: never build into its folder or stop it; a preview MP4 goes through my own scratch and 5178.
