# Sweep 10: the shared hand (Part B2)

Branch `mv10-hand` (from `origin/mv9-base`), worktree `out/wt-mv10-hand`, dev server 5591.
Owner of `src/cinema/heroes/hand-real.ts`. Film-local hand files belong to the film builders: they apply the recipe below.

## RESUME HERE

1. **Batch 1, the real skin (opt-in `skin`)**: see Gated head for how far its gate is. One line switches it on in a film:
   `RealHand.make({ ..., skin: true })`. Without it every frame is identical (proof below).
2. Next for batch 1b: judge it in each film's real close shot with a scratch edit of the film's call (never
   committed), 16:9 and 9:16 at full size, and a two-second clip: No. 11's thumb (29.5, 101, 177), No. 02's
   intro hand (16, 20), No. 14 (53.2-55.4), No. 18 (48.6-50). Fill in per-film values below.
   Known soft spots to look at: the palm's lines are still thin (few film shots show the palm), the
   knuckle (MCP) folds read as one curved line each from straight above.
3. Then batch 2 (finger shape: taper, knuckles, opt-in geometry) and batch 3 (wrist and cuff, contact shadow).
4. `src/cinema/kit/hand-motion.ts` is mine since 2026-11-10 (builder 02's `tapCurve` merged at `eab081324`):
   merge `origin/mv9-base` into `mv10-hand` before touching it; only No. 02's `intro-hand.ts` calls
   `tapCurve`, so keep its behaviour unless that film's 13.4-22.4 is checked.
5. Don't edit source while a film proof renders: the dev server hot-reloads the page.

## Gated head

Not gated yet (window 6, 2026-11-10 15:00 UTC): the gate is running. Proven so far on this commit's code:
`tsc` clean; mesh `default mesh 153036 fa30bf56eab9db74`, `default field feb59fbc4d70b30b` (unchanged);
default frames bit-identical to the baselines: No. 11 at 29.5, 101, 177 and No. 02 at 16, 20, 60.
Still to do: default frames for Nos. 09, 14, 16; the No. 14 pair; then this section gets the gated sha.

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
