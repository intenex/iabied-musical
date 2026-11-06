# Sweep 8: hands (mv8-hands)

**RESUME HERE.** Done: the real hand (`heroes/hand-real.ts`), the motion kit (`kit/hand-motion.ts`); No. 02 intro re-performed and every other card-rig hand through the adapter; No. 11's phone hand; No. 14's e-stop, levers, steer (`FtHand`, also No. 13). Trying: the other films' hands, ranked by what a viewer notices. Next command: look at the next film's hand shot from the live master, then swap its hero to `RealHand`.

**Gated head:** see `git log origin/mv8-hands -1`; the last gate run is recorded in the table at the bottom.

## What a real hand is here
- `heroes/hand-real.ts`: each digit one swept surface (no capsule chain), webs, first web, knuckle domes, cupped palm; bind pose open with digits blended to the palm only, never to each other; dual-quaternion skinning (uniforms, shader patch `applyDQS`); weights along each bone, thumb first; hand-only lights (`hand.light(i, dir, r, g, b)`) so a film can light it without touching its set; `handSleeve`.
- `kit/hand-motion.ts`: pose vectors, `trackV` (bells between stops), `bellN`/`bellQ` (the low-pass: nothing changes within a frame), `digitClock` (wrist leads, fingers follow), `tapCurve` (rise, fall, soft contact, dwell, rebound), `drift`.
- Look-dev without a film: `tools/handqa/lab.html` + `npx tsx tools/handqa/shot.mts --out <prefix> --q 'kind=real&view=three&pose=point,...'`.
- Motion by numbers: `tools/handqa/probe-02.mts`, `probe-11.mts`.

## Numbers
No. 02 intro, 13.4-22.4 s, per output frame (world units/s²): wrist acceleration peak 110 → 17.7 (tap on "bag"), 65 → 9 ("game"); index tip 41 → 17; the carry's spikes at 14.6, 15.7, 17.5 (20-32) gone (under 8).

## Defects
| # | film | aspect | time (s) | what a viewer sees | notice | lens | status |
|---|---|---|---|---|---|---|---|
| 1 | 02 | both | 13.2-22.2 | the ringed hand's moves jerk, the tap snaps | 5 | 3 | FIXED |
| 2 | 02 | both | 13.2-22.2 | a clay hand: no nails, no knuckles, pale strips on the fingers | 4 | 3 | FIXED |
| 3 | 02 | both | 54-55, 57-68, 68-83, 112-124, 150, 157-163 | every other card-rig hand the same clay | 4 | 3 | FIXED (adapter) |
| 4 | 11 | both | every phone shot | a brown mitten with lumps for joints | 5 | 3 | FIXED |
| 5 | 11 | both | every tap | the thumb's middle on the target, its end a button above it | 4 | 3 | FIXED (`GRIP.contact`, pad to the glass) |
| 6 | 14 | both | 164.3-166.2 | a puppet hand, hooked fingers, a stick wrist into a fat tube | 5 | 3 | FIXED |
| 7 | 14 | both | 232.5-235.6 | the lever hands: same | 4 | 3 | FIXED |
| 8 | 14 | both | 53.5-55.4 | the steer hand foreshortened to a mitten | 4 | 3 | FIXED |
| 9 | 13 | both | FtHand shots | same hand as 8 | 3 | 3 | FIXED (inherits; check his shots) |

**Changed:** 02: 13.2-22.2, 53.9-55.4, 56.4-68.2, 68.8-83, 112.2-124, 150-152, 156.4-163.4. 11: every shot with the phone in hand. 14: 53.2-55.4, 164.3-166.2, 232.4-235.6. 13: every `FtHand` shot.
