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
- [~] ch3 humanSlap → dealMotion: the r1 strip (before the last tweaks) looked right: the card hangs from the thumb-up hand at its top edge, the fingers open, it flies on and slaps on "chatbot". NOT yet re-reviewed after the edge snap / higher drop.
- [ ] pre god hands → dealMotion (HAND_SCALE probably up to ~0.26; rest = old final positions; update pre-pile.ts PILE so ch1 matches)
- [ ] intro re-key with `place` (carry in + set down on "apes"), regrip with `reach`, slide with `place` on "moves", `knocks` on "game"/"bag", plus `sway` on the hanging piece; replace `PINCH_ADJ` with a real pinch grip (`gripLocal(pose,'pinch')`)
- [ ] probes: add `contactCheck` to intro (hand vs table `planeBox(GT.tileY)`), pre (hand vs its card), ch1/ch2 (stamp hand vs pile cards)
- [ ] docs: "Natural motion and contact" section in docs/07-cinema.md; EDIT.md rows for the new constants (intro, pre P1–P4, ch3 B: `DEAL`, `DEALER`, `TAP`); quality-bar checklist line for `render/qa-contact.ts`

## Known issues (from `npx tsx render/qa-contact.ts --video andyet-3d --from 156.5 --to 163.2`)
1. Hold penetration in-scene (palm / index.0 / thumb.1 in the card, up to ~25 mm, during the carry) although the tuner says the hold is clean. Lead: compare the tuner (`scratch tune/hold5.ts`, no `deviate`, pose `hold`) with the scene: check `holdOffset` sign for toHand (0,+1) vs (0,-1) (ang = atan2(-d.x,-d.y)), and that `dealMotion`'s snapped `edge` is (0,-1) for ch3 cards (their top edge faces the human side). Print `toHand` and `edge` for chatbot. Possibly the first QA run had these too (its output was cut by `tail`).
2. ch3/chatbot arm & sleeve pass through the ape and AI pieces on NOW during the carry/withdraw (boundsBox 10% shrunk; may be partly the coarse AABB). Fix by swinging `DEALER.chatbot.side` further, raising `DEAL.height`, or arcing the carry higher.
3. Brief pinky/ring touches of the card at the release frame (160.41) and table touches right after release (earlier run; the fall-catch tweak should have fixed the table ones: re-check).
4. The hand-held card droops toward camera ~30° in the carry (reads well, but check it isn't too steep).

## Review commands
- Strip helper (12 fps, 960×540): `scratch/ay3-motion/strip.sh <name> <t0> <t1> [w h]` (scratch = `/private/tmp/claude-501/-Users-intenex-Dropbox-code/2c15b3d9-b642-4358-b4d8-a7d4457c6133/scratchpad`). Before-strips: `before-intro-reach` (13.3–14.8), `before-intro-slide` (15.9–17.9), `before-intro-knock` (20.3–21.7), `before-ch3-chatbot` (156.9–157.9), `before-pre-tiger` (56.6–57.6). r1: `r1-ch3-chatbot`, `r1-ch3-full` (156.95/157.05/157.13 at 1920).
- Contact QA: `npx tsx render/qa-contact.ts --video andyet-3d` (windows: intro 13–23.2, pre 56.4–68.2, ch1 68.8–74, ch3 156.4–163.4) or `--from/--to`.
- Word times: intro I 13.66, apes 14.26, its 15.74, take 16.08, moves 17.24, but 19.24, game 20.34, bag 20.92; pre slaps 56.98, 59.60, 62.16, 65.58; ch3 chatbot 157.18, hands 159.42, decades 160.38, bubble 161.66, bet 162.32, flips (And) 158.00, 159.70, 162.68.

## Next step
Fix known issue 1 (print toHand/edge in ch3, compare with the tuner), re-run the QA on ch3 until clean, render `r2-ch3-*` strips (156.75–157.67, 159.0–159.8, 160.0–162.7) in both aspects, then do pre, then the intro.
