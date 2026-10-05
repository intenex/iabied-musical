# r2 item 7: the hand and the steering wheel (ay3-wheel)

Shot 8 of verse 2 (107.12–110.65, "Zillion wrong twitches, you pick the right one. Understand?").
Owner files: `src/cinema/songs/andyet/sections/v2-hand.ts`, `v2-sdf.ts`, and the new heroes `src/cinema/heroes/ay-wheel.ts`, `ay-hand.ts`, `ay-sdfmesh.ts`.
The shot's timing, camera, HUD and lyrics live in `v2.ts` (not ours: `poseHand`, `handState`, `hudDraw`). The director allows small edits inside `handState`/`poseHand` for this shot only. `handState` passes `keys` (the word times) so v2-hand keys its own turn. Keep the `HandSet` interface (`root`, `pose(p)`, `at.wrist`, `at.knuckles`, `at.wheel`, root-local). The camera aims 55% of the way from the wheel centre to `at.knuckles`.

## Status (2026-10-05)
- [x] **Wheel** (7af2ee3) and **the new hand wired in** (83064564): see the log.
- [x] **Round A** (this commit, frames `<scratch>/ay3-wheel/r6`, `r6p`, `r7`):
  - `ay-hand.ts` opt-in refinements (defaults keep the other films' hands unchanged: al-people, ft-gap, mn-hand, sd-seatcard, pc): `handField`/`solveGrip` `shape: { knuckles, thumb, wrist }` (knuckle domes with valleys, a flatter thumb, the carpus fills the wrist and the forearm tapers into the hand: no ring at the wrist); `skinMaterial({ detail: true })` (veins on the back of the hand, paler/olive back and pinker palm, flushed joints, red-tinted AO in the folds, a broader broken highlight, wrist creases; all in bind-pose coordinates so nothing seams; uniform `uVeins`).
  - `ay-wheel.ts` polish: slanted tan cross stitch (`THREAD_SRGB`, `D` 1.55, `HW` 0.24), glossier leather (`LEATHER_ROUGH`, `LEATHER_SPEC`), `BRASS` 0xcfa562, lacquer `LACQUER_ENV` 0.42.
  - `v2-hand.ts`: `HAND_SHAPE`, `VEINS`; a warm kicker spot (`KICK_*`, only lit in this shot); the nerve light holds, dims in the twitches, flares on "right" and fades (`NERVE_*`); **the camera now lives here** (`CAM`, `CAM_P`, `CAM_AB`, `CAM_BC`, `CAM_CREEP`): A close on the hand from outside right → B wide for the ghost fan ("zillion") → C in on the squeeze and turn ("right"). `HandSet.camera()` is called by v2.ts `poseHand`.
  - `v2.ts` `poseHand`: uses `H.camera(st, P)`; look-dev `?v2view=close|back|inner` and `?v2cam=dx,dy,dz,fov,aim`.
- [ ] Round B: skin realism (colour less uniform/saturated, more form), the 12 fps strip of the turn, ghosts' ink look check, portrait framing check.
- [ ] Round C: final full-size pass both aspects; send the director the EDIT.md shot-8 row.

## Next step (exact)
1. Render `--at 109.4 ... 110.6` as a 12 fps strip (`--sheet`) and judge the turn (wind-up, overshoot, settle, squeeze, forearm follow-through).
2. Skin: the hand still reads a little like smooth clay at the shot distance; try a slightly less saturated `SKIN`, stronger redness at the knuckles/fingertips, a touch more kicker (`KICK_CD`), and check the thumb highlight.
3. Then round C and the EDIT.md row text to the director.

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
- 2026-10-05: round A (opt-in hand shape + skin detail, wheel polish, kicker, nerve timing, the three-beat camera).
- 2026-10-05: v2-hand rewritten around ay-hand (grip solved against `wheelSDF`, skinned hand, cuff and sleeve, GPU-skinned ghosts, motion-kit turn); v2.ts `handState.keys` hook (director-approved). Committed after a cut-off; r3 rendered.
