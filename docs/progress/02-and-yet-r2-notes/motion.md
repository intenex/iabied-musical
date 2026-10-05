# ay3-motion notes: items 3 (natural hand motion) and 9 (hands never through cards)

Builder: ay3-motion. Live notes so a fresh session can resume cold. Owner files: `src/cinema/kit/motion.ts`, `src/cinema/kit/contact.ts`, `render/qa-contact.ts`, `src/cinema/heroes/cards-hand.ts`, the motion functions in `src/cinema/heroes/cards.ts`, and the hand/card parts of `sections/intro.ts`, `pre.ts` (+ `pre-pile.ts`), `ch-three.ts`, `ch-rig.ts`, `ch-one.ts`, `ch-two.ts`. Don't touch `lightplayer.ts`, `outro.ts`, `bridge.ts`, `v2-*.ts`, masks, pieces.

## Commits
- `8f83ead` the kits: `kit/motion.ts`, `kit/contact.ts`; `cards-hand.ts` (thumb IK, deviate, `hold`/`open`/`letgo` poses, `mixPoseDigits`, `nudgePose`, `handSpheres`, `Hand.spheres()`, `tipLocal`, `tipSurfaceLocal`); `cards.ts` (`dealMotion`, `cardPoseFromFrame`, `cardBox`, `slapSettle`; `slapMotion` numerically unchanged, doc corrected).
- (handoff commit, see `git log -- docs/progress/02-and-yet-r2-notes/motion.md`) `render/qa-contact.ts`; `contact.ts` gains `boundsBox`, `slabSpheres`, `handForPoint`, `handBasis`; `dealMotion` tweaks (edge snap, fall caught after release, withdraw arc); **ch3 WIP**: `humanSlap` now uses `dealMotion` (the card rides the grip, is let go, flies on, slaps on its word) + visible index taps on "bubble"/"bet" (`knocks`).

## Kit APIs (full docs in each file header)
- `kit/motion.ts`: `minJerk`, `easeIO(u,pIn,pOut)`, `hold`; `springStep`, `springKick`, `wobble`; `curve`/`curveV3` (Hermite keys; interior keys flow through, ends ease; `d` sets a velocity), `curveV3Vel`; `move(t,t0,t1,{antic,over,settle,pIn,pOut})`; `stagger(t,t0,dur,step,order)` + `CLOSE_ORDER`/`OPEN_ORDER`; `arc(a,b,u,lift,side)`; `follow`/`followV3` (spring chaser, pure: integrates a window), `sway`; gestures `reach(t,from,to,t0,dur,o)`, `knock(t,t0,o)`/`knocks(t,[…],o)` (h = tip height ≥ 0, wrist, squash, trail[5]), `place(t,o)` (carry, touchdown, rock, staggered release). Finger arrays are [index, middle, ring, pinky, thumb].
- `kit/contact.ts`: `gripLocal(pose,'card'|'pinch',mirror)` → {pos, quat, gap} (hand-local; +Y toward the thumb, +Z out); `gripWorld`, `handForGrip(target,grip,scale)`, `heldFrame`/`gripForHeld`, `holdOffset(w,h,scale,toHandDir,inset)`; `handForPoint`, `handBasis(fingers, back)`; `releaseFlight(t,tRel,held,tLand,land,{landVel})`, `frameVel`, `frameSpin`; probe: `boxOf`, `boundsBox`, `planeBox`, `slabSpheres`, `boxDistance`, `probe(spheres,boxes,{allow,tol})`, `contactCheck(label,t,spheres,boxes,{allow})` (logs to `window.__contactLog` only with `?qacontact=1`).
- `cards.ts dealMotion(t, { rest (FINAL rest), tLand, from, cardScale, handScale, groupScaled, mirror, carry, dist, height, flight, dropH, back, skid, spin, droop, stay, leave, deviate })` → { hand Frame, pose, handVisible, cardVisible, held, card (CardPose to merge), cardFrame, grip, tRel, allow, phase }.

## Decisions
- Hold grip = HAND_POSES.hold: thumb lies on the card face, the edge on the side of the curled index (a dealer's pitch); the hand rolls thumb-up, `deviate` brings the forearm down from above. Tuned numerically (scratch `tune/hold5.ts`): clean for a card held square by an edge (toHand (0,-1)). It is tall when rolled (~0.65 hand units below the card), so the card is let go ~30 cm up and flies on (`dropH`), and after release the hand catches its fall (keys in `dealMotion`).
- `slapMotion` kept as is (v1 and bridge use it; bridge is ay3-ai's). Its units: `from`/`skid` go into the group-local offset, so they are metres in pre/v1 (scale via set) and card units in the chorus rig. `dealMotion` takes the FINAL rest; pre's old final positions = PILE + 12 cm along each flight, while ch1 opens on PILE exactly (a 12 cm jump at the cut). Plan: make PILE the true final positions (keep pre's look) so ch1 matches.

## Status
- [x] kits (8f83ead), QA script, typecheck clean
- [x] **ch3 deals clean** (`qa-contact --from 156.4 --to 163.2`: OK, 0 interpenetrations). Fixes (session 2, 2026-10-05):
  - the probe read a STALE parent matrix (boxOf used updateMatrixWorld, which trusts the parent's cached matrixWorld, a sub-frame behind): all the "carry" hits were phantoms. Fixed with updateWorldMatrix(true, …) in contact.ts and Hand.spheres()/tip().
  - the real hits were at release: the card was thrown DOWN through the curled fingers under it. dealMotion now PITCHES: the card leaves level along its own plane at back/flight m/s, the hand rides its height while it slides `slide` (9 cm) off the fingertips (the fingers tuck, the thumb lifts along the grip normal), then the card drops (quadratic) onto its word; the hand checks, relaxes, withdraws. Defaults flight 0.24, back 0.36, dropH 0.3, slide 0.09/0.1 s.
  - ch3 chatbot deals from the far left (`DEALER.chatbot.side` -2.0: holds the card by its long edge) so the arm clears the ape and AI pieces (25 cm); the decades hand turns palm-down for its taps on an arc (`TAP.arc`), never through the table.
  - ay3-ai's note done: the great stamp's tethers start `TETHER_LEAD` 0.35 s before 'last'.
- [ ] pre god hands → dealMotion (HAND_SCALE probably up to ~0.26; rest = old final positions; update pre-pile.ts PILE so ch1 matches)
- [ ] intro re-key with `place` (carry in + set down on "apes"), regrip with `reach`, slide with `place` on "moves", `knocks` on "game"/"bag", plus `sway` on the hanging piece; replace `PINCH_ADJ` with a real pinch grip (`gripLocal(pose,'pinch')`)
- [ ] probes: add `contactCheck` to intro (hand vs table `planeBox(GT.tileY)`), pre (hand vs its card), ch1/ch2 (stamp hand vs pile cards)
- [ ] docs: "Natural motion and contact" section in docs/07-cinema.md; EDIT.md rows for the new constants (intro, pre P1–P4, ch3 B: `DEAL`, `DEALER`, `TAP`); quality-bar checklist line for `render/qa-contact.ts`
- [ ] (optional, director said YES) v1 head-tap on "now" with `knock`

## Review commands
- Scratch (session 2): `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/c5056e79-2b39-4f91-9430-ef05daebb54a/scratchpad/ay3-motion/`: `build.sh` (vite build snapshot + preview on port 5263), `strip.sh <name> <t0> <t1> [w h]` (12 fps sheet), `tune/ch3.ts` (node replica of the ch3 deals: probe vs card, table and the pieces' boxes; `SIDE=… EXTRA='{"back":…}'`).
- Strips: `before-ch3-chatbot` (156.75–157.67, the WIP), `r2-ch3-chatbot` (156.5–157.5, fixed), `r2-ch3-full` (full-size 156.9/157.0/157.04).
- Contact QA: `npx tsx render/qa-contact.ts --video andyet-3d --base http://127.0.0.1:5263` (windows: intro 13–23.2, pre 56.4–68.2, ch1 68.8–74, ch3 156.4–163.4) or `--from/--to`. Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.
- Word times: intro I 13.66, apes 14.26, its 15.74, take 16.08, moves 17.24, but 19.24, game 20.34, bag 20.92; pre slaps 56.98, 59.60, 62.16, 65.58; ch3 chatbot 157.18, hands 159.42, decades 160.38, bubble 161.66, bet 162.32, flips (And) 158.00, 159.70, 162.68.

## Next step
The intro re-key (item 3, the user's direct complaint): read `sections/intro.ts` `handAt`/`placeHand`, rebuild the ape-god hand's carry/set-down/regrip/slide/knocks with kit/motion.ts, add contactCheck, render strips 13.3–14.8, 15.9–17.9, 20.3–21.7 in both aspects. Then pre's god hands.
