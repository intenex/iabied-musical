# toy-props: the toy set's props, openings, light and the interaction QA (resume note)

Owner: toy-props. Files: `src/cinema/look/toy/set*.ts`, `src/cinema/look/exterior/*`, `src/cinema/look/toy/qa.ts`, `render/toy-qa.ts`. Peers: toy-scenes owns the cast (character, rig, sculpt, materials, bake, worker, poses, perform, look). The director owns `src/show/*`, scripts and timing.

## Tasks (from the director, 2026-10-08)

1. **The interaction QA tool.** Done (f15cf324). See "The QA tool" below.
2. **The glass of water.** A real tumbler: open top, thick base, water at about two-thirds with a meniscus, the ice cube floating and shrinking with `icecube`, always upright unless held. Check the mugs too.
3. **Doors that people open.** Done: the openings API and marks (a766a22a). Still to do: the curtain call (book-20) staging in `tools/voice/medley.ts`. The director OK'd me editing book-20's `stage` list.
4. **The dark kitchen** (lamp off: scene 10 after the lamp goes off, 11, 12, and 13 until it comes back on). Moonlight and city glow, the laptop's and phone's glow on faces, readable shadows, a deliberate mood shift. The lamp-off and lamp-on moments should read as events. Send a sheet of 11 and 12 in both aspects.

## State

- **Openings** (`set-openings.ts`):
  - `openness(state, name)` eases over the Blocking's `SWING` from `since`. The set's door, casement and freezer pivots use it.
  - `handleWorld(name, u, side)`, `leafMatrix`, `OPENINGS`, `OPERATE` (mark, hand, release).
  - Marks in `set-layout.ts`: `door-handle` (1.96, −0.08), `window-handle` (−0.58, −2.02), `freezer-handle` (1.47, −1.32). Each is clear of its swing.
  - The director's Blocking verbs (`@do X open|close door|window|freezer`, abd8fb72) walk to these marks.
- **Closing the front door from inside is awkward.** Fully open, the room-side lever faces the back wall. From `door-handle` the leaf is only reachable when it's 35% open or less. Options for the director and toy-scenes:
  - take the landing-side lever ('out', which faces the room when open) from about (1.6, −0.8) and step back as the door comes;
  - or add a door closer, so a nudge shuts it.
- **QA findings on book-01** (first run, 14:46 UTC), worst first:
  - **Set issues (mine):**
    - Felix's mug (0.47, −0.1) sits in his right forearm's resting lane, and his glass (0.36, 0.22) in his left hand's.
    - The table's end aprons and its front-right leg pass through Felix's thighs and shins.
  - **Cast issues (toy-scenes):**
    - fingers sunk 3 cm into the table top;
    - June's folded arms through her chest (27 s);
    - the letter in Felix's chest (19.5–22.6 s);
    - the box's walls through June's forearms while she carries it;
    - foot slides as June sits (33–35 s).
  - **Staging (director / toy-scenes):** the door shuts at 1.6 s with June's hand 80 cm away. Being fixed with a hip close.
- **A latent grip bug.** Props have one grip in right-hand axes (the box also has a left `grip2`). A left hand holding with the right-hand grip flips the prop: the glass held in Felix's left hand was upside down in the first run. The fix is a mirrored `grip2` on every prop, plus the set's `hold()` learning which hand. This is in progress; it needs toy-scenes to pass the side.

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

1. Send the book-01 report: done, 14:50.
2. The glass rebuild, the props layout clear of the forearm lanes, the table's aprons and legs, the left-hand grips.
3. The book-20 door staging.
4. The dark kitchen.
