# Sweep 10: the shared hand (Part B2)

Branch `mv10-hand` (from `origin/mv9-base`), worktree `out/wt-mv10-hand`, dev server 5591.
Owner of `src/cinema/heroes/hand-real.ts`. Film-local hand files belong to the film builders: they apply the recipe below.

## RESUME HERE

1. **Batch 1, the real skin (opt-in `skin`), is written but not yet gated.** `RealHand.make({ ..., skin: true })`
   switches it on; without it nothing changes (to prove: the mesh hash and six frame hashes below).
   Next: look at it in the lab (`tools/handqa/lab.html?kind=real&skin=1&view=back|palm|closea|thumb`), fix what
   reads wrong, then prove it in No. 11's thumb (a scratch edit of `mn-hand.ts`, never committed) and No. 02's
   intro hand, both aspects, and a two-second clip.
2. Then the gates: `npx tsc --noEmit -p .`; mesh hash; the six default frames identical; seconds per frame.
3. Then batch 2 (finger shape: taper, knuckles, opt-in geometry) and batch 3 (wrist and cuff, contact shadow).
4. `src/cinema/kit/hand-motion.ts` is builder 02's until the director says its `tapCurve` change has merged.

## Gated head

None yet (the pushed head is work in progress: it compiles and leaves defaults alone, but the look isn't judged).

## What `skin` adds (hand-real.ts, "the real skin")

All of it is in the shader of the hand's own material; the mesh is the same.

- **Light**: the soft wrap follows each part's curvature (a finger scatters more than the palm), red sees a
  smoother surface than blue (the terminator goes warm, not grey), thin flesh lets light through whatever the
  view, folds don't shine.
- **Relief** (bind-pose coordinates, so nothing swims; each scale fades before it is finer than the pixels):
  folds over the knuckles that stretch flat as the joint bends, creases under the joints, the palm's three
  lines and the wrist's two, tendons and veins on the back, fine furrows, the pads' ridges.
- **Colour**: a paler, mottled palm; redder knuckles, pads and fingertips; knuckles blanch as they bend.
- **Nails**: a plate with a cuticle arc and side folds, a lunula, a pale free edge, and their own gloss
  (a clear coat on the nail only).

Every number is a field of `SkinLook` (defaults in `SKIN`), and a uniform on `hand.skin` for animating.

## How a film opts in

```ts
RealHand.make({ look, env, skin: true });                       // the defaults
RealHand.make({ look, env, skin: { wrinkles: 0.7, nailGloss: 0.5 } });  // or its own values
```

Film patches of ay-hand's `skinLayer()` (nails, wrinkles, bump scale) do nothing once `skin` is on, because
the real skin replaces that layer. Remove them and pass the options instead:

- **No. 11 (`mn-hand.ts`)**: delete the nail and wrinkle line patches, the `float gFree;` declaration patch
  and its init (the real skin declares `gFree` itself: a second declaration is a compile error), and the
  `gH * 10.0 * uBumpK` bump patch (the relief scales with the hand's world scale by itself). Keep the
  `wrapW` and back-tint patches, the `<opaque_fragment>` block and the vertex flatten. Values to start from:
  `skin: { relief: GRIP.bump, nailStart: [0.56, GRIP.nail.start], nailWidth: [0.76, GRIP.nail.width] }`.
- **No. 02 (`songs/andyet/sections/intro.ts`, look `player`)**, **No. 14 (`build-hand.ts`, `v3-hand.ts`)**,
  **No. 18 (`heroes/sd-seatcard.ts`)**, **No. 13 (`heroes/ft-gap.ts`)**, **cards-hand**: `skin: true`.
- **Nos. 09 and 16** (puppets on `buildRealGeometry`): not affected; their materials are their own.

(Values per film get filled in here as each is proven in its real close shot.)

## Baselines (before any change, `origin/mv9-base` b2f37f4d2)

Mesh: `default mesh 153036 fa30bf56eab9db74`, `default field feb59fbc4d70b30b`
(`npx tsx ~/code/iabied-musical/out/mv9-11/tools/meshhash.mts` from the worktree root).

Frames (1920x1080, sha256 prefix, ms per frame), in `out/review/mv10/hand/base/`:

| film | t | sha256 | ms |
|---|---|---|---|
| mini-3d | 29.5 | 7d592d021128b0b2f494 | 688 |
| mini-3d | 101 | 9ba6867e37179b2fe8b1 | 524 |
| mini-3d | 177 | 93817cbee2eac440ab24 | 1179 |
| andyet-3d | 16 | 9764e1d33fd6b6dce023 | 1289 |
| andyet-3d | 20 | da6e435d18ee65d41f94 | 2097 |
| andyet-3d | 60 (no hand) | 6b9a0d1610b25708131a | 2340 |

## Log

- 2026-11-09: set up, read the brief and the hand's code, shot the baselines (lab and films). The lab hand:
  smooth uniform peach, ring-like lines round the finger joints, nails barely visible, no break in the
  highlight. No. 11's thumb: a matte brown mitten with orange scratch wrinkles.
- 2026-11-10: the real skin written (`SkinLook`, `SKIN`, `applyRealSkin`), wired as `skin` on
  `RealHand.make/create`, `skin=1` in the lab. Pushed as work in progress.
