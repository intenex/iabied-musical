# ay3-motion notes: items 3 (natural hand motion) and 9 (hands never through cards)

Builder: ay3-motion. Live notes so a later session can pick up mid-way.

## Kits (reusable, every film)
- `src/cinema/kit/motion.ts`: natural motion as pure functions of time. Easing (`minJerk`, `easeIO`, `hold`), springs (`springStep`, `springKick`, `wobble`), keyframes that flow through via points (`curve`, `curveV3`), `move` (anticipation + overshoot/settle), `stagger` (fingers one after another), `arc`, follow-through (`follow`, `followV3`, `sway`), gestures `reach`, `knock`/`knocks`, `place`. API in the file header.
- `src/cinema/kit/contact.ts`: grip frames (`gripLocal(pose, 'card'|'pinch')`, `handForGrip`, `heldFrame`/`gripForHeld`, `holdOffset`), placement (`handForPoint`, `handBasis`), release (`releaseFlight`, `frameVel`), the probe (`boxOf`, `planeBox`, `probe`, `contactCheck` → `window.__contactLog` with `?qacontact=1`). API in the file header.
- `heroes/cards-hand.ts`: `HandPose.thumbTip` (thumb IK: put the thumb tip exactly), `HandPose.deviate` (sideways wrist), poses `hold` (card by its edge, thumb on the face: tuned with the probe), `open`, `letgo`; `mixPoseDigits`, `nudgePose`; `handSpheres` + `Hand.spheres()` (collision proxy); `tipLocal`, `tipSurfaceLocal`.
- `heroes/cards.ts`: `dealMotion` (a hand deals a card: carry in the grip, release with matched velocity, slap, skid into rest, hand withdraws), `cardPoseFromFrame`, `cardBox`, `slapSettle`. `slapMotion` unchanged numerically (its doc now states the real units: offset/from/skid are group-local; card units only when the group carries the scale).

## Decisions
- Hold grip: thumb on the card's face, the edge on the side of the curled index (a dealer's pitch). The hand rolls thumb-up; `deviate` brings the forearm down from above. Because the hand is tall when rolled, the card is let go ~25 cm up and flies onto its spot (it can't be carried to the table: the index is under the edge).
- `slapMotion` left as is for v1/bridge (bridge is ay3-ai's); pre and ch3 move to `dealMotion`, which takes the FINAL rest pose (the old code skidded 12 cm past `rest` in pre, so ch1 opened 12 cm off).

## Status
- [x] kits written, typecheck clean
- [ ] ch3 humanSlap → dealMotion (+ visible taps on "bubble"/"bet")
- [ ] pre god hands → dealMotion (keep the pile's look: rest = old final position)
- [ ] intro re-key (reach, place, slide, knocks)
- [ ] render/qa-contact.ts, probes in intro/pre/ch1/ch2/ch3
- [ ] review rounds (strips in scratch ay3-motion/), docs/07-cinema.md section, EDIT.md rows

## Next step
Wire ch3 first (simplest: one hand, one card per beat), render strips 156.9–158.0, iterate the hold/release look.
