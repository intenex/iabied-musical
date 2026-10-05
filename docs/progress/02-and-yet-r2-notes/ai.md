# No. 02 r2 · item 10 · how the AI player acts (builder ay3-ai)

**The note (user):** "Every time the AI god moves with its hand it's really weird looking and unnatural maybe think of a different way to represent the AI player or the hand movements at least." Screenshot: `docs/img/feedback/02-and-yet/10-ai-player-move.webp` (the arm of light stretched 4× across the board).

## Direction (approved by the director): the AI has no hands. It acts through ruled light.
The figure of light never lifts a finger; its arms stay at rest. It moves pieces the way No. 08's lattice acts on the world: thin, perfectly straight ruled lines of light (constant pixel width, ruler ticks, a pen head, a draughtsman's-cross flash on arrival), and a pick-and-place path no hand would take.

Why it works: it is unmistakably not human (a hand moves in arcs; this moves in exact straight legs and stops dead). The lines come out of the BRAIN, which sets up the bridge's next line, "No claws, no shell, no body, just a brain". It echoes No. 08 "Point a Stick". And the camera keeps the figure, the lines and the piece in one frame.

The vocabulary, all in `src/cinema/heroes/ay-aimove.ts`:
1. **Select:** `brackets()` puts corner brackets round the piece, like a selected object on a computer screen.
2. **Tether:** `tethers()` draws four ruled lines from `lp.head()` (the brain) to the brackets' top corners. They extend at constant speed, can carry a signal bead, and run back into the brain on release.
3. **Plan:** `groundLine()` and `reticle()` draw the route on the board before the move, with a target reticle on the square.
4. **Move:** `pickPlace()` moves the piece straight up, straight across, straight down. Quintic legs, dead stops, no overshoot.
5. **Release and land:** a flash ring at the base (`rl.flash`, `flashAt`).
6. **Tap:** `strike()` sends one ruled line that ARRIVES on a word, with a flash.

The renderer is `new RuledLight(ctx.cin.lensUniforms)`, which needs only the lens uniforms. Each sub-frame: `rl.begin()`, then the helpers, then `rl.end()`. Once per frame from hud(), `rl.drawGlow(cin, k)` adds the halo.

## Done
- **b52828d:**
  - `ay-aimove.ts` (renderer plus vocabulary).
  - Outro O2 move and O3 bag rebuilt.
  - Bridge S1 rebuilt.
  - All compile.

**Outro (`sections/outro.ts`):**
- On "It's", brackets select the piece and the tethers leave the brain. They arrive about 176.14 with corner flashes.
- From "going" to "take" the route draws on the board, with the target reticle round "take".
- `aiPos` is now `pickPlace` from "take"+0.04 to "moves", lifting `LIFT` = 0.16 m.
- On "moves" the tethers let go (back into the brain) and a landing flash fires.
- The plan then runs on along the bright spiral (`rl.poly` through the squares), with ghost brackets on `GHOST_SQ` = [3, 6, 10]. Each jump is longer than the last: it speeds up.
- "bag": one ruled `strike` leaves the brain on "think" and rules across at constant speed. It taps the last planned square (`TAP_SQ`) exactly on "bag", the planned squares light one after another (`squareLit`, track2Light), and the camera kicks (`BAG_KICK`).
- The plan stays faint while we peer (`GHOST_PEER`) and fades out in the crane.

Outro camera and HUD:
- New move camera `MOVE_CAM` (landscape: a 3/4 side view at az 4.75, figure at right, piece at left, board below). `MOVE_CAM_P` (portrait: behind the target square, the figure at the top, the tethers running down the frame).
- In the move shot the lyric sits **high** in landscape and at 0.9 in portrait. The MOVE 1 readout moves to the bottom-left in landscape.
- Portrait bag aim leans toward the tap (`BAG_LEAN_P`).
- `armAt` and the stretched arm are gone (`armR: { amt: 0 }`).

**Bridge S1 (`sections/bridge.ts` `s1`):**
- On "and" the tethers come down from the brain onto NOW. On "its" they reach the footprint, with flashes and brackets.
- From "piece" the AI piece prints bottom-up at constant speed (`grow`). The tether ends rise with the box top like a printer's gantry, with a scan square between them. It is whole on "AI", with flashes on the top corners.
- The tethers let go `RELEASE` after "AI". The old `PIECE_GROW` / `PLACE_LEAD` are gone; the new constants are named at the top.
- Reviewed at 126.95, 127.2, 127.45 and 127.7 in landscape: it reads very clearly.

**`ay-aimove.ts`:** `AI_BOX` = { half 0.19, top 0.58 } (piece units). The AI rack itself is 0.15 half by 0.42 tall on a 0.12 base (`pieces.ts` buildAI).

## Session 2 (2026-10-05): renders in `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/c5056e79-2b39-4f91-9430-ef05daebb54a/scratchpad/ay3-ai/rN` (r7 = state at c8bb176/bd83f7c, r8, r9 ...). Snapshot server on port 5265 (see Review commands).
- **Fixed (outro):** the tap on "bag" landed BEHIND the AI piece in both aspects (squares 8+ of the bright spiral sit behind it from the low bag camera). `GHOST_SQ` is now [2, 4, 6] (near side; tap on 6). After the move shot only the tapped square keeps its ghost brackets (the others caged the human), and in the peer the brackets go (`peerK`); the route stays faint. `AI_LIGHT_MOVE` 0.6 (the piece no longer blows out while it travels). `TETHER_ALPHA` { L 0.6, P 0.95 }: landscape sees the four tethers edge-on as one beam.

- **Motion strips checked (r9, both aspects):** outro move (lift on "take", straight legs, lands with a flash on "moves", tethers run back), bag (the strike lands on "bag"), bridge print (whole on "AI"). All on their words.
- **Fixed (bridge S1 portrait):** the piece and its far tethers ran off the right edge. The printing camera is now `PRINT_CAM` / `PRINT_CAM_P` (portrait stands back 1.25 m, fov 56); landscape unchanged. r10/p.

- **ch3 'last' checked in 9:16** (r7/p 165.5–171.3): the tethers reach the great stamp's handle and hold it down to the press. (Nit for ay3-motion/director, optional: in the first 0.35 s of 'last' the stamp hangs before its tethers arrive; starting them ~0.35 s before `sp.t0` would close that.)
- **Phone-size check** (360 px wide 9:16, 640 px 16:9): every ruled line reads; `W_TETHER` stays 2.0. Bridge drawGlow not needed (the tethers already read).
- **EDIT.md updated:** O2/O3/O4 rows, bridge S1 row, ch3 'last' row, the heroes line, a "The AI's ruled light" common edit, and two gotchas (no arm stretch; `GHOST_SQ` near side).

## Status: DONE (item 10), pending director sign-off. Nothing left on my list.

## Older list (session 1)
1. **Round 6 just rendered:**
   - Frames: `/private/tmp/claude-501/-Users-intenex-Dropbox-code/2c15b3d9-b642-4358-b4d8-a7d4457c6133/scratchpad/ay3-ai/r6` (178.1, 183.0, 183.7, 188, both aspects; `p/` is portrait).
   - 178.1 landscape reads well: the route spirals to ghost brackets on 3/6/10.
   - Still to check: portrait 178.1 and 183.7 (in round 5 the ghosts crowded the portrait bag frame and the tap point was near the right edge), and peer at 188 (is the faint plan too busy? If so, set `GHOST_PEER` to 0).
2. **Motion strips** (12 fps, `--sheet`) for:
   - outro 175.6–178.6: the lift, glide and set must be crisp, landing exactly on "moves" (177.42).
   - outro 181.4–184.1: the strike must arrive exactly on "bag" (183.64).
   - bridge 126.7–128.0: the print must be whole on "AI" (127.64).
3. **Bridge S1 portrait** not yet reviewed (render 126.95, 127.45, 127.7 at 1080×1920).
4. **The tethers' brightness and bloom** near the piece are strong. Check them on a phone-size downscale; maybe `W_TETHER` 1.8.
5. **ch3 'last' (ch-three.ts, ay3-motion's file):** the great stamp still hangs from the 4×-stretched arm. Send the patch below to the director, who will relay it to ay3-motion.
6. **After ch3 migrates:** in `heroes/lightplayer.ts` `arm()`, change `const maxStretch = a.maxStretch ?? 4;` to `?? 1` (the arm never stretches), and update the header comment (lines 45–47). **Do NOT do this before ch3 migrates**, or ch3's stamp floats away from a short arm.
7. **EDIT.md:**
   - Bridge S1 row: "its arm of light stretches ... sets it on NOW" becomes "four ruled tethers from its brain print the AI piece onto NOW, whole on 'AI'". New constants: `TETHER_LEAD`, `TETHER_DUR`, `PRINT_FROM`, `RELEASE`, `RELEASE_BACK`, `W_TETHER`, `W_MARK`.
   - Outro O2/O3 rows. Constants: `SELECT`, `TETHER_LEAD`, `TETHER_DUR`, `ROUTE`, `MOVE_FROM`, `LIFT`, `RELEASE`, `RELEASE_BACK`, `GHOST_SQ`, `GHOST_AT`, `GHOST_STEP`, `GHOST_ALPHA`, `GHOST_PEER`, `W_*`, `MOVE_CAM`, `MOVE_CAM_P`, `STRIKE_*`, `TAP_SQ`, `LIGHT_STEP`, `AI_LIGHT_BAG`, `BAG_KICK`, `BAG_LEAN_P`.
   - The "Other heroes used" line: add `heroes/ay-aimove.ts`.
   - EDIT.md is shared, so commit it with a private index (see `docs/08-quality-bar.md` › Git).
8. **Optional:** `bridge.ts` hud could call `this.rl.drawGlow(cin, 0.8)` for the halo, like the outro.

## The ch-three.ts 'last' patch: APPLIED by the director in bd83f7c, along with step 6 (stretch default 1). Kept below for reference
Add the import at the top:
```ts
import { RuledLight, tethers } from '../../../heroes/ay-aimove.ts';
```
Add the module state, next to the other module-level state:
```ts
/** the AI's ruled light: in 'last' the great stamp hangs from four tethers from the player's brain (no arm) */
let ruled: RuledLight | null = null;
```
In `update3`, inside the 'last' branch, keep the two lines that compute `grip` and `lpArm` as they are; they become the tether data.
```ts
const grip = big.group.position.clone().add(V(0, 0.62 * GREAT.scale, 0));
lpArm = { target: grip, amt: smooth(seg(t, sp.t0, T.ay + 0.6)) * (1 - fade), grip: 1 };
```
Then in the `lp.update({...})` call, replace
```ts
    lean: 0.12 + (lpArm ? 0.12 * lpArm.amt : 0),
    ...
    armR: lpArm ? { target: lpArm.target, amt: lpArm.amt, wrist: 0.5, grip: lpArm.grip } : { amt: 0 },
```
with
```ts
    lean: 0.12 + (lpArm ? 0.05 * lpArm.amt : 0),
    ...
    armR: { amt: 0 },
```
Immediately after that `lp.update(...)` call (`lp.head()` is valid only after the update), add:
```ts
  // the great stamp hangs from four ruled tethers from the player's brain (it has no hands; heroes/ay-aimove.ts)
  if (!ruled) {
    ruled = new RuledLight(ctx.cin.lensUniforms);
    (lp.group.parent ?? ctx.group).add(ruled.group);
  }
  ruled.begin();
  if (lpArm) {
    const hs = 0.07 * GREAT.scale; // the four tether points round the stamp's handle
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => lpArm!.target.clone().add(V(x * hs, 0, z * hs)));
    tethers(ruled, lp.head(), pts, { t, t0: sp.t0, dur: 0.35, release: landT + GREAT.liftAfter, back: 0.5, width: 2.0, alpha: 1 - fade });
  }
  ruled.end();
```
After it is applied, render 165.5, 167, 169 and 171.3 (16:9 and 9:16) to check the tethers reach the handle. Then do step 6 above.

## Review commands
```bash
R=/private/tmp/claude-501/-Users-intenex-Dropbox-code/2c15b3d9-b642-4358-b4d8-a7d4457c6133/scratchpad/ay3-ai/rN
npx tsx render/frames.ts --video andyet-3d --at 126.95,127.45,127.7,176.3,176.9,177.6,178.1,183.0,183.7,188 --out $R
npx tsx render/frames.ts --video andyet-3d --at 126.95,127.45,127.7,176.3,176.9,177.6,178.1,183.0,183.7,188 --w 1080 --h 1920 --out $R/p
# motion strip (12 fps) of the outro move:
npx tsx render/frames.ts --video andyet-3d --at $(python3 -c "print(','.join(f'{175.6+i/12:.3f}' for i in range(36)))") --sheet --out $R/strip
```
Word times: bridge "and" 126.74, "its" 126.88, "piece" 127.04, "AI" 127.64. Outro "It's" 175.84, "going" 176.0, "take" 176.28, "moves" 177.42, "But" 178.04, "I" 181.48, "think" 181.6, "bag" 183.64.

Before frames (the old stretched arm): `/private/tmp/claude-501/-Users-intenex-Dropbox-code/2c15b3d9-b642-4358-b4d8-a7d4457c6133/scratchpad/ay3-ai/before` (127.4, 127.9, 176.6, 177.6, 183.7). After frames: `.../ay3-ai/r4` (bridge 126.95–128.2, landscape and portrait) and `.../ay3-ai/r5`, `.../ay3-ai/r6` (outro).
