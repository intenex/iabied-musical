# r2 item 7: the hand and the steering wheel (ay3-wheel)

Shot 8 of verse 2 (107.12–110.65, "Zillion wrong twitches, you pick the right one. Understand?").
Owner files: `src/cinema/songs/andyet/sections/v2-hand.ts`, `v2-sdf.ts`, and the new heroes `src/cinema/heroes/ay-wheel.ts`, `ay-hand.ts`, `ay-sdfmesh.ts`.
The shot's timing, camera, HUD and lyrics live in `v2.ts` (not ours: `poseHand`, `handState`, `hudDraw`). The director allows small edits inside `handState`/`poseHand` for this shot only. `handState` passes `keys` (the word times) so v2-hand keys its own turn. Keep the `HandSet` interface (`root`, `pose(p)`, `at.wrist`, `at.knuckles`, `at.wheel`, root-local). The camera aims 55% of the way from the wheel centre to `at.knuckles`.

## Status (2026-10-05)
- [x] **Wheel** (7af2ee3): `heroes/ay-wheel.ts`, oval leather rim with finger grips and a stitch, three slotted chamfered brass spokes filleted into a dished turned-brass hub, lacquer horn ring, engraved compass medallion, column on a brass post. `wheelSDF` (rim + spokes + hub, spin frame) is the grip's obstacle.
- [x] **The new hand wired in** (this commit): `v2-hand.ts` rewritten around `heroes/ay-hand.ts`.
  - `rootFor(theta)` places the hand frame on the rim; `solveWheelGrip()` curls each joint until it meets `wheelSDF`; the hand is meshed once in that grip (pads carved flat) and skinned (17 bones under `handRoot`).
  - Pale oxford cuff + sleeve + brass cufflink ride the forearm bone (`buildSleeve`).
  - Ghosts: an `InstancedMesh` (NG 16) skinned on the GPU from a bone `DataTexture`, red-ink cross-contours, twitch/slide/merge kept.
  - Motion with `kit/motion.ts`: `turnAt` (wind-up, turn, overshoot, settle, keyed on "right"/"understand"), `openAt` (breathing, nerve lift on "hand", loosen during the twitches, staggered squeeze before "right"), the elbow follows the turn on a spring (`follow`), `uSqueeze` blanches the knuckles.
  - Rendered: `<scratch>/ay3-wheel/r3` (16:9). Reads as a hand gripping the wheel; not yet at the bar (see next).
- [ ] Round 1 fixes (from r3): see "Next step".
- [ ] Wheel polish list (stitch, leather spec, brass colour, lacquer).
- [ ] Three full-size review rounds, both aspects, plus a 12 fps strip of the turn.
- [ ] Send the director the EDIT.md shot-8 row.

## Next step (exact)
1. Look at r3 at full size, both aspects (render portrait: `--w 1080 --h 1920 --out <scratch>/ay3-wheel/r3p`). Problems seen in r3 16:9:
   - the hand is small and seen mostly from the thumb side; the back of the hand/knuckles barely read; the wrist looks long and thin; the thumb lies along the rim like a fifth finger (110.3).
   - skin reads a bit plasticky/flat orange in places; needs more subsurface warmth and detail (knuckle creases, tendons, nails readable).
   - the sleeve is a flat pale-blue tube with little cloth detail at this distance.
2. Then the wheel polish list (`ay-wheel.ts`): thinner tan slanted stitch (`leatherTextures`: `D`, `HW`, `THREAD_SRGB`), leather roughness ≈ 0.4 + clearer spec, `BRASS` ≈ 0xcfa562, lacquer ring lower `envMapIntensity`.

## Files and constants
- `v2-hand.ts` (top of file): `GRIP_TUNE` {theta 0.6, roll 0.3, oblique 0.68, elbow (0.45,-0.12,0.42)} (look-dev override `?v2grip=theta,roll,oblique,ex,ey,ez`), `HAND_SCALE` 1.04, `PALM_PRESS`, `PALM_POINT`, `GRIP_PRESS`, `THUMB_OPEN`, `HAND_CELL` 0.8 mm, `SKIN`, `SKIN_ENV`; motion `TURN` -0.55, `TURN_FROM/TO`, `TURN_ANTIC(_DUR)`, `TURN_OVER`, `TURN_SETTLE`, `IDLE_*`, `NERVE_LIFT/STEP`, `LOOSEN`, `SQUEEZE_LEAD/DUR`, `ELBOW_FOLLOW`, `ARM_SPRING`; cloth `SHIRT_SRGB`, `CUFF_*`, `SLEEVE_*`; ghosts `NG`.
- `heroes/ay-wheel.ts`: `WHEEL` (R 0.19, A 0.0152, B 0.0172, SPOKES, DISH, HUB_R, TILT 0.42, HEIGHT 0.36), `LEATHER_SRGB`, `THREAD_SRGB`, `BRASS`; exports `buildWheel`, `rimSDF`, `wheelSDF`, `rimPoint`, `lathe`.
- `heroes/ay-hand.ts`: `ANATOMY`, `restPose`, `boneFrames`, `handField`, `solveGrip`, `buildHandGeometry`, `skinMaterial` (uniforms on `mat.userData.uniforms`: uNerveFront, uNerve, uTime, uSqueeze).
- `heroes/ay-sdfmesh.ts`: `meshSDFBand` and SDF helpers.
- Debug views: `--q '&v2view=side'` / `driver` / `top`.

## Review renders
Scratchpad: `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/3977edae-7df7-43dd-a0db-bbbc85ed4d10/scratchpad/ay3-wheel`.
Snapshot build + preview on port 5264:
```
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx vite build --outDir <scratch>/dist
npx vite preview --outDir <scratch>/dist --port 5264 --strictPort --host 127.0.0.1
npx tsx render/frames.ts --video andyet-3d --at 107.3,108,108.8,109.6,110.3 --base http://127.0.0.1:5264 --out <scratch>/rN
```
Add `--w 1080 --h 1920` for portrait, `--sheet` for a strip. Older frames from the previous session: `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/c5056e79-2b39-4f91-9430-ef05daebb54a/scratchpad/ay3-wheel` (r1, r1p, r2, h1-*, h2-*).

## Log
- 2026-10-02: wheel built and wired in (7af2ee3); hand hero written, not wired.
- 2026-10-05: v2-hand rewritten around ay-hand (grip solved against `wheelSDF`, skinned hand, cuff and sleeve, GPU-skinned ghosts, motion-kit turn); v2.ts `handState.keys` hook (director-approved). Committed after a cut-off; r3 rendered.
