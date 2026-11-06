# Sweep 8: hands (mv8-hands)

**RESUME HERE.** Done: the real hand (`heroes/hand-real.ts`), the motion kit (`kit/hand-motion.ts`); No. 02 intro re-performed and every other card-rig hand through the adapter, his bronze skin and rings restored to match the live master; No. 11's phone hand, the thumb on every lit key; No. 14's e-stop, levers, steer; No. 18's POV; Nos. 16 and 09's puppet hands. No. 13 draws no hand (`FtGap` is created without one). No. 10's hands belong to mv8-10 (`heroes/sh-hand.ts`, a real hand in a sleeve on the timer and the tongs): take its `sections/intro-hand.ts` whole when it merges, mine is dropped. Nothing is running. Next: nothing owed; the ideas left are ranked in the report (porting sh-hand's surface to `realField`, the crowd hands in No. 18).

**Gated head:** c64d5619a, on main at ee499d968 (tsc; textfit No. 11: 142 measured, 0 failing). On this head: `qa-contact` No. 02 all windows OK (682 frames, no interpenetration), No. 14 e-stop OK. On the head before the rebase, unchanged since: No. 14 53.2-55.4, 232.4-235.6, No. 16 45.8-48.2, 90.8-93.3; `taps-11`: IT note and final's chip.

**Seen at 9:16 on this head:** No. 14 54.4, 233.2, 234.6 (normal hands, sleeve, no clipping). **Not checked:** No. 02 ch1, ch2 and the bridge at 9:16; the accuracy of No. 11's report typing was not printed (the thumb was seen on the keys at 143.0); No. 09's hostess finger touches her card for about 2 frames at 52.99-53.0 (believed older than this work, not confirmed).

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
| 9 | 02 | both | 13.2-22.2 and every shot of his hand | director: the first pass paled his skin and thinned his rings | 5 | 7 | FIXED (`HAND_LOOKS.player`, `HAND_KEY`, `REAL_RIG`; measured: back of hand (108,47,16) live, (91,44,13) now) |
| 10 | 11 | both | every typed note | keys lit with the thumb at rest | 5 | 5 | FIXED (`typingHits`; contact 0.4-1.9 px at 1080p) |
| 11 | 11 | both | every phone shot | the thumb large and blunt | 4 | 3 | FIXED (`GRIP.size` 0.86, `THUMB_PROFILE.tipCap`) |
| 12 | 18 | both | 48.6-50 | your hands on the card, the old hand | 3 | 3 | FIXED |
| 13 | 16, 09 | both | every puppet hand | stubby, thumb sticking out of a fist | 3 | 3 | FIXED (surface, tucked thumb) |
| 14 | 10 | both | 19.9-21.7 | a mannequin's hand of tubes on the timer | 4 | 3 | mv8-10's `sh-hand.ts` replaces it; my ghost version is dropped |
| 15 | 09 | both | 52.99-53.0 | hostess' middle finger brushes her card (QA, 2 frames; not from this work) | 1 | 2 | OPEN |

**Changed:** 02: 13.2-22.2, 53.9-55.4, 56.4-68.2, 68.8-83, 112.2-124, 150-152, 156.4-163.4. 11: every shot with the phone in hand. 14: 53.2-55.4, 164.3-166.2, 232.4-235.6. 18: 48.6-50. 16: every shot with the crooner's or the crowd's hands. 09: every puppet shot.
