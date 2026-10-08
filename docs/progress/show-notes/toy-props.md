# toy-props: the toy set's props, openings, light and the interaction QA (resume note)

Owner: toy-props. Files: `src/cinema/look/toy/set*.ts`, `src/cinema/look/exterior/*`, `src/cinema/look/toy/qa.ts`, `render/toy-qa.ts`. Peers: toy-scenes owns the cast (character, rig, sculpt, materials, bake, worker, poses, perform, look). The director owns `src/show/*`, scripts and timing.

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

## Next (wrapped at the 82% usage mark, 2026-10-08)

1. **Send the side-question findings:** the director gets the sheet plus the set-side result (clean); toy-scenes gets the cast items above.
2. **Fresh 00/20 previews** with the entry light, the restaged overture and toy-scenes' latest. They were rendering when the session wrapped, from a dist-toy built at 9a44288b plus toy-scenes' uncommitted look.ts, to scratchpad `toy-props/book-00-preview-960x540-r2.mp4` and `book-20-preview-960x540-r2.mp4` (logs `render-00b.log`, `render-20b.log`).
   - If either is missing or partial, rebuild (`npx vite build --outDir <scratch>/dist-toy --emptyOutDir`) and render through 5181 as in this note.
   - Then send the director the paths.
3. **Overture → 01 cut:** the staging matches. The remaining pose mismatches (June's box hold at her side vs in front; Felix reading vs looking up) are with toy-scenes; I offered a hook in exterior/look.ts to feed 01's t = 0 cues into the final hold.
4. **Kettle grip:** if toy-scenes says the grip itself is wrong, change it to fingers across the top bar, thumb toward the spout (set-props.ts).
5. After toy-scenes' passes, re-run the QA (`render/toy-qa.ts`) on 01, 20 and the sweep, and send before/after.

