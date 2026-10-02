# r2 item 7: the hand and the steering wheel (ay3-wheel)

Shot 8 of verse 2 (107.12–110.65, "Zillion wrong twitches, you pick the right one. Understand?").
Owner files: `src/cinema/songs/andyet/sections/v2-hand.ts`, `v2-sdf.ts`, and the new heroes `src/cinema/heroes/ay-wheel.ts`, `ay-hand.ts`, `ay-sdfmesh.ts`.
The shot's timing, camera, HUD and lyrics live in `v2.ts`, which is not ours: `poseHand`, `handState`, `hudDraw`. Keep the `HandSet` interface that `v2.ts` calls (`root`, `pose(p)`, and `at.wrist`, `at.knuckles`, `at.wheel` in root-local space). The camera aims 55% of the way from the wheel centre to `at.knuckles`.

## Status (2026-10-02, stopped for the user's usage limit)
- [x] **Wheel**: done and wired in. Commit **7af2ee3**. `heroes/ay-wheel.ts` has:
  - an oval leather rim with finger-grip ridges on the back-inner side and a chevron stitch on the inner-front seam
  - three slotted brass spokes with chamfers, SDF-meshed with fillets into the hub
  - a dished turned-brass hub (anisotropic), a lacquer horn ring, a brass bezel, and an engraved compass-rose medallion
  - a lacquer column housing with brass collars, a knuckle, a turned post and a foot

  `v2-hand.ts` builds it via `buildWheel()` and spins `wheel.spin`. The old wheel primitives are gone.
- [x] **The old hand on the new rim**: `TUBE` in `v2-hand.ts` was changed from 0.068 to 0.047 so the old zebra hand still grips the thinner rim. This is temporary until the new hand lands.
- [ ] **The new hand**: in progress. `heroes/ay-hand.ts` is committed and compiles, but **nothing imports it yet**. It contains:
  - the anatomy (`ANATOMY`, real metres)
  - `boneFrames(pose)`: 17 bones (0 forearm, 1 palm, then `boneOf(d,k)`)
  - `handField(pose, {obstacle})`: the posed SDF, with the obstacle carved out
  - `solveGrip(start, obstacle)`: curls each joint until it touches
  - `buildHandGeometry(pose, field, {cell, occluder})`: skinIndex/skinWeight, aLocal, aIds, aJoint, aNerve, aAO
  - `skinMaterial()`: physical skin + subsurface wrap + back translucency, nails, wrinkles, creases, nerve glow; uniforms on `mat.userData.uniforms`
  - `skinDeltas`

  Meshing a rest hand takes about 1.3 s at a 0.9 mm cell in node (machine loaded). **It has never been rendered.** Expect to tune its shapes and shader once you can see it.
- [ ] Motion. `kit/motion.ts` and `kit/contact.ts` have now landed (ay3-motion, commit 8f83ead): read them and use their springs.
- [ ] Three review rounds in both aspects.

## Exact next steps
1. **Rewrite `v2-hand.ts` around `ay-hand`.** Keep the `HandSet` API.
   - Constants at the top: `HAND_SCALE` ≈ 1.04; `GRIP_THETA` ≈ 0.6 rad, so the hand sits just above the spoke at 0.377 rad (the pinky clear of the spoke flare); `GRIP_ROLL` ≈ 0.55 (the dorsal side tilts toward the driver); `GRIP_OBLIQUE` ≈ 0.32 (the rim crosses the palm diagonally); `PALM_PRESS` ≈ 0.0015; `ELBOW` in the wheel frame ≈ (0.28, -0.22, 0.36).
   - **`rootFor(θ)`**, in the spin frame:
     - r̂ = (cos θ, sin θ, 0) and t̂ = (−sin θ, cos θ, 0)
     - dorsal y = cos(ROLL)·r̂ + sin(ROLL)·ẑ
     - bar u = −t̂ (the pinky is clockwise)
     - x0 = y × u, z0 = u; then x = cos β·x0 − sin β·z0 and z = sin β·x0 + cos β·z0
     - origin = R·r̂ + y·(sr − PALM_PRESS) − (x·Pc.x + y·Pc.y + z·Pc.z)·HAND_SCALE, where Pc ≈ (0.062, −0.0165, 0.004) is a palm-surface point and sr = 1/√((cos ROLL/A)² + (sin ROLL/B)²)
     - finally scale by HAND_SCALE
   - **The obstacle** in hand coordinates is `rimSDF(M·p) / HAND_SCALE`. Solve with `solveGrip(startPose, obstacle)`, then call `handField(grip, {obstacle})` and `buildHandGeometry(grip, field, {occluder: obstacle})`. Set the bind `armDir` toward `ELBOW` at turn 0.
   - **The hero** is a `THREE.SkinnedMesh`. Use 17 `THREE.Bone`s kept out of the scene graph, all `boneInverses` set to identity, and `bind(skeleton, identity)`. Each frame, set `bone.matrixWorld = handRootWorld · delta_b`, where `handRootWorld = spin.matrixWorld · rootFor(GRIP_THETA)`. In attached mode the skinned output is in world space. Set `castShadow`, `receiveShadow`, and `frustumCulled = false`.
   - **The forearm**: each frame, set `pose.armDir` toward the world elbow (taken through `wheel.frame.matrixWorld`). Its delta bends the wrist as the wheel turns.
   - **The ghosts**: an `InstancedMesh` (NG 16) with a `ShaderMaterial` that reads a 17-bone float `DataTexture` (one row per ghost, 4 texels per bone) through `skinIndex`/`skinWeight`. Keep the current red-ink sketch look and the twitch, slide and merge logic. Use `aNerve.x` (arc length) for the ink cross-contours, and fade the forearm out (`aNerve.x < 0`).
   - **The sleeve**: a pale oxford shirt cuff (a brass cufflink) and the shirt sleeve, as lathes parented to the forearm frame, going off frame. Keep them **light**, because the paper-theme lyrics are dark ink and the arm passes under the lyric line.
   - **Nerves**: drive `uNerveFront`, `uNerve` and `uTime` from `HandSetPose`. Use `uSqueeze` (blanched knuckles, flattened wrinkles) on "right", for example `smoothstep(merge)`.
2. **Render and tune.** Use the debug views `--q '&v2view=side'` / `driver` / `top` (the code is in `v2.ts` `poseHand`), then the real shot. Check:
   - no gaps or poke-through at the rim
   - the thumb lies on the rim's front face
   - the fingertips peek round the inner edge
3. **Wheel polish from round 1** (`ay3-wheel/w1/andyet-3d_0110.300.png` in the scratchpad):
   - The chevron stitch is too big and bright; it reads as arrows. Make it thinner, tan rather than cream, and slanted "////" or smaller chevrons. See `leatherTextures`: `D`, `HW`, `THREAD_SRGB`.
   - The leather is too matte and flat. Lower the roughness (~0.4) and add a clearer specular.
   - The brass is a bit lemony. Use `BRASS` ≈ 0xcfa562.
   - The lacquer ring reads as smoked glass. Use a lower base `envMapIntensity`.
4. **Motion.** Turn with anticipation and settle: the wheel angle comes from `v2.ts` `handState.turn = -0.55·easeInOutCubic(...)`. Ask the director for a hook, or remap it locally. Add a grip squeeze and a forearm follow-through using `kit/motion.ts`.
5. **Update the EDIT.md shot-8 row** (through the director: EDIT.md is shared). Name the new constants and files.

## Files and constants
- `heroes/ay-wheel.ts`:
  - `WHEEL` (R 0.19, A 0.0152, B 0.0172, grips, SPOKES, DISH 0.034, HUB_R, STITCH_PHI, TILES/STITCHES, TILT 0.42, HEIGHT 0.36)
  - `LEATHER_SRGB`, `THREAD_SRGB`, `BRASS`, `SPOKE_CELL` 0.34 mm, `RIM_SEG`/`RIM_SECT`
  - exports `buildWheel`, `rimSDF`, `rimPoint`, `lathe`
- `heroes/ay-hand.ts`: `ANATOMY`, `restPose`, `solveGrip` (`press` 1.2 mm, `speeds`), the `buildHandGeometry` `cell` (0.9 mm default), and `skinMaterial` (colour 0xd9a88a; the wrap weights are in the `lights_physical_pars` patch).
- `heroes/ay-sdfmesh.ts`: `meshSDFBand(f, min, max, cell, {levels: [8,2,1]})`, plus `smin`, `smax`, `roundConeX`, `ellipsoid0`, `ellipse2`.
- v2 setup was about 2.1 s with the wheel, up from about 1.1 s. The hand will add about 2 s.

## Review renders
Use the `ay3-wheel/` folder in the scratchpad for output:
```
npx tsx render/frames.ts --video andyet-3d --at 107.3,108,108.8,109.6,110.3 --out <scratch>/ay3-wheel/rN
```
Add `--w 1080 --h 1920` for portrait. Before frames (the r1 film) are in `ay3-wheel/before` and `before-p`. Round-1 wheel frames are in `ay3-wheel/w1`.

## Known issues
- `npx tsc` currently fails in `outro.ts`. That is ay3-ai's file, not ours.
- The old zebra hand is still in the shot until step 1 lands.
- The key light's shadow `normalBias` is 0.012 in `v2-world.ts`, which is not ours. That may lose contact shadows under the fingers. If it shows, ask the director.

## Log
- 2026-10-02: started; rendered the before frames. The wheel was built and wired in (7af2ee3). The hand hero is written but not yet wired in. Stopped for the usage limit.
