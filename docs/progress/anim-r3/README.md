# anim-r3: the director's log

June and Felix rebuilt toward the user's reference film. The shared brief every agent reads is [brief.md](brief.md).
Each builder's state is in its own note here (`face.md`, `eyes.md`, `hair.md`, …), opening with RESUME HERE.

## RESUME HERE (2026-11-14 04:00 UTC, wave 1 launched)

**The ask (the user, 2026-11-13 ~19:35 PST):** the June and Felix animations are "very poor quality in terms of how well
the characters in particular are animated"; hill-climb them across all the films to the level of the attached reference
(`ref/anim-ref/scene01-ref.mp4`, a Pixar-grade version of scene 01), spending the whole Fable week before it resets at
2026-11-14 16:00 UTC, "wisely and efficiently on the highest value items": the characters first, the lip-sync second, the
environment third. Usage at the start: weekly all models 29%, weekly Fable 1%.

**The director's diagnosis:** the gap is the characters themselves, not only their motion. Ours are vinyl toys (a head a
third of the body, helmet hair, bar brows, a slot mouth, no neck). The reference is stylised humans with strand hair, deep
eyes, soft skin, knit and woven cloth, and faces that act. So this round rebuilds the cast's surfaces on the same
skeleton, then the acting and the lip-sync on the new faces.

**Where the work is:**
- Branch `anim-r3` (from origin/main 987579aa + `anim-r2` merged). Everyone lands there by rebase and push. Nothing is on
  main, nothing is released, nothing is deployed. The live book films are release 2 (lips-r2 + anim-r1).
- The director's tree: `out/wt-anim-r3` (dev server :5440, started from `~/Dropbox/code/.claude/launch.json` as
  `anim-r3`). Review renders: `bash out/r3/director/review.sh` → `out/r3/director/<sha>/` (stills of 01, 16, 19, sheets,
  and pairs against the reference).
- Builders' trees: `out/wt-r3-<name>`, branches `r3-<name>`, scratch `out/r3/<name>/`.
- The reference stills: `ref/anim-ref/` (gitignored). The user's upload is also at
  `~/.claude/uploads/f687f608-5676-4fa1-9341-9f8ce8a3d84e/fae2a888-scene01-anim-full-phone.mp4`.

**Wave 1 (started 03:55 UTC, all on Fable 5.2, the user's word for this round):**

| builder | port | owns | first landing asked |
|---|---|---|---|
| r3-face | 5451 | sculpt-face.ts, face-rig.ts, face.ts (mouth, morphs), face lab | new heads for June and Felix, ~70 min |
| r3-eyes | 5452 | new eyes.ts, face.ts (eyes, lids, brows run-time) | eyeball shader, ~50 min |
| r3-hair | 5453 | new hair.ts, sculpt.ts hair section, follow.ts LOCKS | strand hair system + first June and Felix, ~70 min |
| r3-skin | 5454 | materials.ts (skin, lips, mouth inside, teeth, tongue) | skin shading, ~50 min |
| r3-cloth | 5455 | new cloth.ts | cardigan knit and chambray, ~50 min |
| r3-body | 5456 | rig.ts, sculpt.ts (not hair), character.ts, bake.ts, follow.ts CLOTH | proportions (headScale ~0.78/0.80, neck, shoulders), 30 min; then garment forms |
| r3-hands | 5457 | hands.ts, hand lab | new hand sculpt, ~60 min |
| r3-light | 5458 | look.ts, look-approved.ts, light levels | lighting and grade step, ~50 min; then DOF, re-framing |
| r3-set | 5459 | set*.ts (not set-layout positions) | table, box, letter, glass, mug, ~60 min |
| r3-acting | 5460 | perform.ts, acting.ts, gestures.ts, poses.ts, director.ts | expression range, ~60 min; then scene 01 beat by beat |

**Wave 2 (the director starts these as wave 1's first landings integrate):**
- r3-lips (lipsync.ts and the mouth's speech shapes on the new lips; the user's second priority);
- a second hair builder on Felix, stubble, brows and lashes once hair.ts's API is in;
- blind critics: a fresh agent given pairs of our stills and the reference's, naming the largest gap per area;
- a QA keeper: `render/toy-qa.ts` on 01, 14, 16, 19 against the baseline, then all 36 films;
- per-film reviewers (36 films in groups) once the cast reads right in 01: 12 fps strips, dead or odd moments, fix lists;
- Ada and Okafor on the same treatment.

**If you are a new session picking this up:** agents from the old session can't be reached. Read brief.md and each
builder's note, check `git log origin/anim-r3`, run `review.sh`, look at the pairs at full size, and relaunch a fresh
builder per unfinished area from its note (model "fable" while the Fable week lasts). The Mac is kept awake by
`caffeinate` (pid in `out/r3/director/caffeinate.pid`).

**Release (not started; the user's call):** the recipe is `docs/progress/show-notes/pixar/pixar-release.md` and
`pixar-keeper.md`: freeze, the full QA against live, finaldiff and re-pin, 1080p renders of all 36 films in both aspects,
`render/release.sh`, phone cuts. Don't deploy without the user's word: every earlier release of the book films waited
for it.

## Log

- **03:35 UTC** The Dropbox checkout turned out to be a stale October copy; the work is in `~/code/iabied-musical`.
  `anim-r3` cut from origin/main with `anim-r2` merged (clean). Baseline stills of 01 in the session scratchpad.
- **03:55 UTC** brief.md committed (6b5d75da); the ten wave-1 builders launched.
