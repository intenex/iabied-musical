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
- **Chairs:** `set.chairSlide(seat, m)` is the API. toy-scenes drives it, and the QA reads the posed chair.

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

## Next

1. Re-run the QA on book-01 and book-20 after toy-scenes' next push, and send before/after to the director.
2. Await the director's notes on the dark kitchen sheets. Tune `DARK` if asked.
