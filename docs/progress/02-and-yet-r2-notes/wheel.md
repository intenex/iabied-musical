# r2 item 7: the hand and the steering wheel (ay3-wheel)

Shot 8 of verse 2 (107.12–110.65, "Zillion wrong twitches, you pick the right one. Understand?").
Owner files: `src/cinema/songs/andyet/sections/v2-hand.ts`, `v2-sdf.ts`, new `src/cinema/heroes/ay-wheel.ts`, `src/cinema/heroes/ay-hand.ts`.
The shot's timing, camera, HUD and lyrics stay in `v2.ts` (not ours): `poseHand`, `handState`, `hudDraw`.

## Plan
1. **Wheel** (`heroes/ay-wheel.ts`): a swept oval leather rim (finger grips on the back-inner side, a chevron "baseball" stitch on the inner-front seam, procedural grain), three tapered brass spokes with chamfers, a lightening slot and fillets into the hub, a dished turned-brass hub with lathe rings, a black-lacquer horn ring and an engraved guilloche medallion, a real column (lacquer housing along the wheel axis, brass collars) on a brass post and turned foot.
2. **Hand** (`heroes/ay-hand.ts`): an anatomical SDF hand evaluated directly in its pose (metacarpals, knuckles, tendons, phalanx pads, thenar/hypothenar), fingers curled *until contact* with the rim (no interpenetration; the pads flatten on the leather), meshed once (narrow-band surface nets), skinned to forearm + palm + 15 finger bones (three `SkinnedMesh`, so it casts and receives shadows). Skin: physical material + subsurface wrap and warmth, nails (gloss, lunula, free edge), knuckle wrinkles, joint creases; a shirt cuff and dark sleeve over the forearm.
3. **Motion**: the forearm aims at a fixed elbow while the hand rides the rim; a grip squeeze (knuckles blanch, tendons rise) on "right"; anticipation + settle on the turn. Swap the local springs for `kit/motion.ts` when ay3-motion lands it.

## Status
- [ ] wheel
- [ ] hand
- [ ] motion
- [ ] 3 review rounds, both aspects

## Review renders
`npx tsx render/frames.ts --video andyet-3d --at 107.3,108,108.8,109.6,110.3 --out <scratch>/ay3-wheel/rN` (+ `--w 1080 --h 1920`).
Debug views: `--q '&v2view=side'` (or `driver`, `top`).
Before frames (r1 film): scratchpad `ay3-wheel/before`, `before-p`.

## Log
- 2026-10-02: started; read the brief, rendered the before frames.
