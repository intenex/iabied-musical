# pixar-anim: the rest of June and Felix's animation (resume note)

The user (2026-10-29), after the mouths: "also raise the rest of their animation toward Toy Story or Moana 2". The items are
[docs/research/lipsync-pro.md](../../../research/lipsync-pro.md) §4 "Beyond the mouth": overlap, weight, moving holds, hands
and two-shots. The standard is the user's verdict in [../../pixar.md](../../pixar.md): calm, natural, appealing; felt rather
than noticed; never bigger, busier or uncanny; every earlier fix stays.

## RESUME HERE (run 1, 2026-10-30, branch `anim-r1`; nothing merged, the director reviews and merges)

**Where:** worktree `out/wt-anim` on `anim-r1` (from origin/main fac29d76); node_modules, public/.cache, assets/models,
ref/book and ref/styles linked from the main tree. `<S>` (this Mac only) =
`/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/182719fa-16a0-4fd8-9b98-69414f0be436/scratchpad/anim`.

**Switches** (src/cinema/look/toy/anim.ts `animOn`; `&toyoff=a,b` in a page, `TOY_OFF=a,b` in node; `animr1` = all off):
| item | switch | where |
|---|---|---|
| moving holds: the head creeps into its poses | `holdlife` | follow.ts HOLD_CREEP, character.ts holdCreep |
| overlap: the head trails the chest's tips and rolls | `overlap` | follow.ts HEAD_DRAG, character.ts headDrag |
| weight: the walk's passing-pose rise | `weight` | perform.ts WALK_RISE (gait) |
| fingers that ripple through a gesture | `fingerwave` | hands.ts FINGER_WAVE (mixFingers' `wave`), gestures.ts mixArm, perform.ts mixArms |
| a two-handed gesture's hands out of step | `handlag` | perform.ts HAND_LAG, actingHands, trailHand |
| the resting hand yields while the other gestures | `restyield` | perform.ts REST_YIELD, otherPhraseW, phraseEnvelope |

With `holdlife` or `overlap` on, the acting reads the head as asked (character.ts `headTargetMatrix`, used by perform.ts
EYE_HOLD), never the trailed one: on the dragged head EYE_HOLD's soft threshold flipped and Felix's head turned 0.2 rad less
looking up from his glass (01 92.8-93.8; found by the scope probe, fixed in 0285c154).

**Landed on `anim-r1`** (each pushed): 768d5ec6 tools; 879129ed holdlife + overlap; 756a85af weight, fingerwave, handlag;
d1a39da3 HEAD_DRAG off world yaw (a head leads a turn); 57844ff0 restyield; 0285c154 headTargetMatrix for EYE_HOLD; f934f94f
notes; 6c76846d FINGER_WAVE 0.1 -> 0.06 (the QA's two finger strobes). Docs: e6a61fb0, 67358be9, e5bb6186 and this note.

**The items** (numbers from `tools/toyanim`, posed fast at 30 fps; base = main fac29d76):
1. **Overlap.** HEAD_DRAG: the head trails the chest's tips and rolls by 0.4 of a 1.6 Hz spring's lag (at most 0.08 rad), the
   neck taking 0.4: a sit's lean, a laugh's arch and curl, a lean in break through the spine to the head and settle a beat
   later. Felix's laugh, 01 89.3-90.4: the head's peak turn 7.1 -> 6.3 deg a frame and it carries on 0.5 deg a frame for
   0.2 s after (before: 0.1), at most 1.9 deg off its old line; June's sit in 16 (8.1): a few px of head lag, no neck kink
   (strips `<S>/ab16sit.jpg`). The hair and cloth springs were left as they are: they work (16's close: June's sweep 3.6 deg on
   a head move, the knot 8, the loops 24; Felix's quiff 10-18 deg through 01's laugh) but read as a cap moving 3-5 px; more
   amplitude is what the user called fidgety in run 4 (the knot's squash was halved then).
2. **Weight.** WALK_RISE: over the passing pose the pelvis rises up to 2.4 cm above the stride's double-support height (eased
   into the legs' reach at the standing knee's bend), and the dip after contact is 2.6 cm (was 3.6). June's walk-in (01 1.2-2.6):
   the head's low-to-high per step 3.5 -> 4.4 cm, its highest 2.7 -> 0.6 cm under standing, the stance knee as the other foot
   passes 43 -> 35 deg (standing is ~20): it dips after contact and vaults up instead of gliding crouched. The cameras don't
   bob with it (14's OTS walk: the camera's place within 0.1 mm, its aim a slow 4-6 px higher). Walks round a chair (short
   steps) already stood tall and only round off at the standing bend. Sits and stands left as they are: since critic r17 they
   have their weight shift, lean, lowering and settle (PRE_SIT, SIT_PATH, SIT_SLUMP); 01's sit, the critic's example, is off
   screen in both aspects; the sits that show (16 8.1 establish, 14 16.8 and 10 46.9 wides) read as a lean, a reach to the
   table, a lowering and a settle.
3. **Moving holds.** HOLD_CREEP: the head's turn on the chest trails what the acting asks by 0.2 of a 0.9 Hz, zeta 0.8 spring
   (at most 0.08 rad): a nod, a tilt or a new eye-line arrives at ~4/5 and creeps the rest in, a settle instead of a dead stop.
   Head accents move 0-1 frame later and change by at most 0.34 deg (16 31.5-36.6). Dead holds were already rare in the films as
   released: with every tracked point under 0.3 px a frame at 1080p and the face still for 0.4 s or more, 01 1% (Felix 0.4 s),
   16 0-3%, 19 0% (the render's last bar runs on past the voice and holds, but the release cuts at the audio's end); critic
   r17's 16 34.01-34.59 is 33.6-34.2 in today's timing and moves 0.3-1 px a frame there.
4. **Hands.** FINGER_WAVE: through a gesture's blend each finger runs 0.06 of it behind the one before, index to pinky (so the
   index leads a hand opening and the pinky leads it closing back); the ends and every grip are unchanged (at 0.1 two fast
   strokes' fingers strobed 3.1-3.5 px, 01 57.63 and 04 3.97: gone at 0.06). HAND_LAG: a
   two-handed phrase's second hand plays it 0.08 s behind (01's "Earth." at 17.3, "Till nine." and June's "nine.", 19 37.4, 04's two "big"
   phrases, 16's lap at 33.5, 18 34.5); the hand trails 4-6 cm at its fastest. REST_YIELD: Felix's "Yeah, bug" (19 60.5-61.5)
   is a one-handed offer beside the other hand's palm-up rest, two open palms; the resting hand now gives back half its
   upturn while the other gestures and curls. **Two-shots:** critic r17 meant contrast (one high, one low; one open, one
   closed) in 06's window pair and 19's ending. Felix's head is 4 cm over June's in the world; the lens lines them up in some
   shots (04~real-case: 69% of the frames within 0.15 of a head's height; 19's ending wide). Not changed: a posture rule that
   moves the listener on each turn is the "listener that changes posture on a clock" the user rejected; restyield and handlag
   break 19's mirrored hands; the lens height is the keeper's.

**Proofs and QA (2026-10-30):**
- **Off = main.** Every film in both aspects (37 x 2), posed from 0 at 30 fps (`tools/toyanim/probeall.sh` + `animdiff.py`:
  every joint, the head's and the face's points, the follow-through's turns, the face's channels, the camera): with
  `&toyoff=animr1` 74 of 74 IDENTICAL to main's build. The fingers aren't in that probe: by construction (every new path is
  gated, and a blend's `wave` 0 is main's arithmetic) and checked in node, mixFingers with the wave off and poseHand on it equal
  main's for all 1,800 blends of the presets.
- **Scope** (`<S>/report*/scope.txt`, all on against main): joints move over 1.5 cm only in walks (the rise, 2-3.5 cm), the
  two-handed phrases (4-9 cm at their fastest) and a few resting hands' yields (1.3-1.8 cm); heads within 2-4 deg of main;
  the cameras' aim within 6.1 px at 1080p (14's OTS on June walking, 13.7; 08's and 03's on Felix walking 1.9-2.9 px; the
  95th percentile 0 everywhere) and their place within 8 mm: the framing follows the walk's higher passing pose, smoothly.
- **The QA:** tools/toyqa/finalqa5.sh (every kind, both aspects) on 01 04 06 08 10 13 14 15 16 19 against main's build, then
  qadiff. The NEW items my changes caused were the two finger strobes of FINGER_WAVE at 0.1; at 0.06 the continuity pass
  (jump, head-whip, strobe, snap; both aspects) on all ten matches main's (`<S>/qa/cont2`). Every other NEW item reproduces
  with every switch off in a window run on this build, or comes and goes between identical runs, so it is the QA's own
  variance at its borderlines, not the change: 10's 10.9 rad/s head-whip at 31.00 (9:16), Okafor's hand 1.1 cm at 31.10 and
  June's hand 1.0 cm into the laptop at 56.75; 16's laptop at 32.9 and three 0.2-0.4 cm cardigan slivers; 08's 0.2 cm sliver;
  13's 3.0 px finger strobe at 0.60; 15's 3.6 px wrist strobe at 57.23; 10's 3.6 px finger snap at 57.77; 01's 9:16 framing at
  31.88 (0% out). Otherwise the counts are equal or fewer (13 head-whip 5 -> 3, 04 penetration 21 -> 20, 14 3 -> 2). The
  scan and skin kinds ran at 0.1; the wave at 0.06 is closer to main.
- **Found on main, not mine (for the keeper):** the QA's verdicts depend on a run's start: the same code flags June's left
  hand 5.6 cm through her cardigan in 13 at 1.90 (246 px at 1280x720, the establish; `<S>/qv/s13-none/crops/`) from a window
  starting at 1.5 and not from 1.8 or a whole-film run, and 10's laptop contact likewise. And Felix's first step in 06 (0.9-1.2)
  dips his head 16 cm under standing (20 at 3.0-3.8: 15 cm; the other walks 6-10): strides too long for his legs (gait's step
  count), a lunge in the establish; WALK_RISE doesn't touch it (1 cm shallower).

**Review clips** (before | after, with sound; out/review/):
- `anim-r1-hands-book-01-82.9-84.8-land.mp4` (and `-port`): Felix's "Fine. Till nine.": the hand of four trails the hand of five
  up and down; the fingers ripple.
- `anim-r1-hands-book-19-59.8-62.4-land.mp4`: "Yeah, bug. It's morning.": the table hand relaxes as the other offers.
- `anim-r1-hold-book-16-31.8-35.4-land.mp4` (and `-port`): June's "I'm not using her. I'm counting her.": the head settles
  into each move.
- `anim-r1-overlap-book-01-89.0-91.2-land.mp4`: Felix's "Ha!": the head trails the laugh's arch and curl.
- `anim-r1-weight-book-14-12.9-14.7-land.mp4` (and `-port`), `-book-01-1.0-2.8-land`, `-book-13-0.3-3.4-land`: the walks.
- `anim-r1-all-book-16-6.0-12.8-land.mp4`, `anim-r1-all-book-19-49.8-56.6-land.mp4`: everything together.

**Parked / not done (and why):**
- More hair and cloth swing: the springs are physical and visible in a diff, but more is the fidgetiness of run 4. If a critic
  still asks: the sweep's gain (follow.ts LOCKS june sweep 0.8) before anything on the bun.
- A breath locked to speech (inhale before a line, out through it): the breath is a fixed 3.6 s sine (perform.ts
  `body.breath`); the head's own lift before a line exists (acting.ts BREATH). A phase-warped sine through the line starts
  would do it; not tried.
- countFingers(3) leaves the pinky up (curl[3] unset: ring 0.06 + HAND_CASCADE 0.1), so a "three" would show four; no film
  counts three today.
- The face's flesh lag (face.ts FLESH_LAG, gain 150 a metre) sits at its limits through every walk on main (fleshY -1/+1 in
  3-frame plateaus, 01 1.4-2.4) and swings -0.75..0.82 in a seated close (01 39-45): a cheek bounce worth pixar-face's look.
- 06's lunging first step (above): a stride cap in gait's step count would fix it; it moves every walk's foot plants, so it
  wants its own QA.

**Tools** (tools/toyanim, committed): animprobe.mts (a film posed fast: camera, joints, heads, follow, face per frame),
probeall.sh (whole films in a lane), animdiff.py (two probes: IDENTICAL or the differences and their spans), camdelta.py,
holds.py (dead holds on screen), walkbob.py (the walk's low/high and stance knee), moves.py (where walks, sits and stands show),
headmove.py, headturn.py, strip.sh + abpair.py (frame strips and before/after pairs), clippair.sh (the review clips),
report.sh (identity, scope, holds and walks over three probe folders).

**Next:** the director's review of the clips; on a merge, the release recipe's camera re-pin and finaldiff (the trailed
heads move a close's framing by up to a few px), then the release.
