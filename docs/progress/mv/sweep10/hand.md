# Sweep 10: the shared hand (Part B2)

Branch `mv10-hand` (from `origin/mv9-base`), worktree `out/wt-mv10-hand`, dev server 5591.
Owner of `src/cinema/heroes/hand-real.ts` and (since 2026-11-10) `src/cinema/kit/hand-motion.ts`.
Film-local hand files belong to the film builders: they apply the recipe below.

## The recipe: how each film switches the real skin on

The real skin is one opt-in option of `RealHand.make` / `RealHand.create`: `skin: true` (or a `SkinLook`
with its own values). Without it every frame is identical (proof under Gated head). No other change is
needed in a film: its own patches of the old skin layer keep compiling and simply stop doing anything.

| film | the line to change | what to add | clear lift? |
|---|---|---|---|
| No. 11 Sable Mini | `src/cinema/heroes/mn-hand.ts:414` `RealHand.make({ look: {...}, env: cin.envMap, thumb: GRIP.thumb })` | `, skin: true` after `thumb: GRIP.thumb` | **yes**: the thumb gets a real nail and a soft fold at the joint, and the orange scratch wrinkles go (pair `pair-11-thumb.jpg`, 29.5; clip `clip-11-skin.mp4` against `clip-11-base.mp4`) |
| No. 14 Prompt Critical | `src/cinema/songs/pc/sections/build-hand.ts:79` and `v3-hand.ts:92` `RealHand.make({ look: {...}, env: cin.envMap })` | `, skin: true` after `env: cin.envMap` | **yes, small**: knuckle folds, tendons and less uniform colour at 55; at 54 the hand is in motion blur and barely changes (pair `pair-14.jpg`) |
| No. 02 And Yet | `src/cinema/songs/andyet/sections/intro.ts:447` `RealHand.create({ look: 'player', env: ctx.cin.envMap })` | `, skin: true` after `env: ctx.cin.envMap` | **not judged**: the frames are rendered (`skin/andyet-3d_0016/0020`, `skin916/andyet-3d_0020`) but nobody has looked at the pair at full size. Leave it off until someone does. In the lab the same dark look reads well (folds, tendons, a pale nail). |
| No. 09 Alarmist, No. 16 Sixteen Hours | none | nothing | **no, not applicable**: their puppets' hands are `buildRealGeometry` meshes in the people's own material (`al-people-mat.ts`). `skin` is an option of `RealHand`, so there is nothing to switch on. Giving the puppets this skin would be a port of the layer into that material: separate work, not started. |
| No. 18 (`heroes/sd-seatcard.ts:495`), No. 13 (`heroes/ft-gap.ts:658`), cards-hand (`heroes/cards-hand.ts:1036, 1041, 1049`) | the `RealHand.make({...})` call | `, skin: true` | **not rendered**: leave off until a pair is made |

Tuning, if a film wants it (every field of `SkinLook`, defaults in `SKIN` at the top of `hand-real.ts`):
`skin: { wrinkles: 0.7, nailGloss: 0.5, relief: 0.8, tendons: 0.4 }`. The same numbers are uniforms on
`hand.skin` for animating. Later clean-up for No. 11's builder (not needed to switch on): its nail, wrinkle,
`gFree` and bump patches in `mn-hand.ts` are dead code once `skin` is on; its `wrapW` and back-tint patches,
the `<opaque_fragment>` block and the vertex flatten still apply.

## RESUME HERE

Building stopped at the end of window 7 (2026-11-10, about 20:55 UTC). Nothing is half done in the tree:
no scratch edit is left in any film file.

1. Batch 1 (the real skin, opt-in) is gated for Nos. 11 and 14: see Gated head. A lander can switch those
   two on with the lines above.
2. Open on batch 1:
   - No. 02: look at `out/review/mv10/hand/base/andyet-3d_0016/0020.png` against `skin/` of the same
     names at full size (and `base916/` against `skin916/` at 20), then fill the table in.
   - The 9:16 pairs are rendered but not judged at full size: `base916/` against `skin916/` for
     No. 11 (46.75, 186), No. 14 (54), No. 02 (20).
   - Nos. 18, 13 and cards-hand: make a pair each with a scratch `skin: true` (never committed).
   - A clean seconds-per-frame number (see Cost below: the machine's load hid it).
   - Soft spots: the palm's lines are thin (few shots show the palm); from straight above each
     knuckle's folds read as a pair of regular curved lines.
3. Then batch 2 (finger shape: taper, knuckles, opt-in geometry, default field hash unchanged) and batch 3
   (a wrist and cuff that end believably, a soft contact shadow where a finger touches a phone or button).
4. `src/cinema/kit/hand-motion.ts`: merge `origin/mv9-base` into `mv10-hand` before touching it (builder
   02's `tapCurve` is merged there). Only No. 02's `songs/andyet/sections/intro-hand.ts` calls `tapCurve`:
   keep its behaviour unless that film's 13.4-22.4 is checked. Not touched yet.
5. Don't edit source while a film proof renders: the dev server hot-reloads the page. A frame rendered
   during an edit can differ by a few pixels or show "Failed to fetch dynamically imported module".
6. To get base frames without another worktree: commit first, then
   `git show b2f37f4d2:src/cinema/heroes/hand-real.ts > src/cinema/heroes/hand-real.ts`, render, and
   `git checkout HEAD -- src/cinema/heroes/hand-real.ts`.

## Gated head

The code of `a5cc00051` (this record's commit sits on top and changes no code).

- `npx tsc --noEmit -p .`: clean.
- Mesh: `default mesh 153036 fa30bf56eab9db74`, `default field feb59fbc4d70b30b`: unchanged
  (`npx tsx ~/code/iabied-musical/out/mv9-11/tools/meshhash.mts` from the worktree root).
- Shader patches: no `skin patch not found` in the lab's or the clip's console.
- Default frames, 1920x1080, sha256 of the base (`b2f37f4d2`'s hand file) against this code, in
  `out/review/mv10/hand/base/` and `default-after/`: all bit-identical.

  | film | t | sha256 (both) |
  |---|---|---|
  | No. 02 andyet-3d | 16, 20, 60 | 9764e1d33fd6b6dce023, da6e435d18ee65d41f94, 6b9a0d1610b25708131a |
  | No. 09 alarm-3d | 40, 100 | 10c434637ecf3870d663, aed4a8dd9f9f6ac2b79b |
  | No. 11 mini-3d | 29.5, 101, 177 | 7d592d021128b0b2f494, 9ba6867e37179b2fe8b1, 93817cbee2eac440ab24 |
  | No. 14 pc-3d | 54, 55 | 461db519f0d73828c997, 1984cd2360a3385bab44 |
  | No. 16 quiz-3d | 40, 100 | b9e69a132afe33726858, f86e61a1df97d07188bf |

  Two things to know about this table. Nos. 09 and 16 at these times show no puppet hand (I did not look
  up their hand shots): the frames prove the default path, the mesh hash proves the puppets' geometry.
  And two films are not bit-stable from run to run on this machine: No. 09 at 100 gave `8f1ab90e…` once
  with the base code (4 pixels off; two more base runs gave `aed4a8dd…`), and No. 02 at 16 and 20 gave
  13 and 8 pixels off once while I was editing source during the render (a rerun matched the base).
- Inspected at full size: the lab hand (operator and player looks: close, back, palm), No. 11 at 29.5
  (16:9 crop of the thumb), No. 14 at 54 and 55 (16:9 crop of the hand). Natural in all of them; nothing
  waxy or eerie. Not inspected at full size: every 9:16 frame, No. 02's pair.
- Clip: No. 11, 28.9-30.9, 1280x720 (`clip-11-skin.mp4`), six consecutive crops of the thumb: the nail
  and the fold stay fixed on the skin as the thumb moves; no boil, no sparkle beyond the film's grain.

Cost, not settled: No. 11's frames took 1570 / 300 / 1180 ms with the skin on and 705 / 620 / 1084 ms
without, and the 60-frame clip took 12.3 s with the skin and 40.2 s without, so the machine's load
(a release render and a dozen builders) is larger than any difference. A clean single-process number is
still owed before the skin goes on in a long shot.

## What `skin` adds (hand-real.ts, "the real skin")

All of it is in the shader of the hand's own material; the mesh is the same.

- **Light**: the soft wrap follows each part's curvature (a finger scatters more than the palm), red sees a
  smoother surface than blue (the terminator goes warm, not grey), thin flesh lets light through whatever the
  view, folds don't shine.
- **Relief** (bind-pose coordinates, so nothing swims; each scale fades before it is finer than the pixels;
  it scales with the hand's world scale by itself): folds over the knuckles that stretch flat as the joint
  bends, creases under the joints, the palm's three lines and the wrist's two, tendons and veins on the
  back, fine furrows, the pads' ridges.
- **Colour**: a paler, mottled palm; redder knuckles, pads and fingertips; knuckles blanch as they bend.
- **Nails**: a plate with a cuticle arc and side folds, a lunula, a pale free edge, and their own gloss
  (a clear coat on the nail only).

## Baselines (before any change, `origin/mv9-base` b2f37f4d2)

First-run times of the base frames (1920x1080), for the cost comparison:
mini-3d 29.5 / 101 / 177: 688 / 524 / 1179 ms; andyet-3d 16 / 20 / 60: 1289 / 2097 / 2340 ms.

## Log

- 2026-11-09: set up, read the brief and the hand's code, shot the baselines (lab and films). The lab hand:
  smooth uniform peach, ring-like lines round the finger joints, nails barely visible, no break in the
  highlight. No. 11's thumb: a matte brown mitten with orange scratch wrinkles.
- 2026-11-10: the real skin written (`SkinLook`, `SKIN`, `applyRealSkin`), wired as `skin` on
  `RealHand.make/create`, `skin=1` in the lab. Pushed as work in progress (`a6f2e78c3`).
- 2026-11-10: palm lines softened, a seam at the fingers' roots blended, the knuckle folds rounded, a
  sliver of nail across the last joint removed (it read as a pale scratch on the dark look: a triangle that
  spans two bones interpolates the bone's coordinates into nonsense, so the nail is left out there),
  and the shader's declarations rewritten so No. 11's own patches cannot collide with it (`a5cc00051`).
- 2026-11-10, windows 6 and 7: the gate. Default frames for Nos. 02, 09, 11, 14, 16; pairs for Nos. 11
  and 14; the clip of No. 11; No. 02's frames rendered and not judged. Building stopped at the budget's end.
