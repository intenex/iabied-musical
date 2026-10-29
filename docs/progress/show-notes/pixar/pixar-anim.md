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
notes. Docs: e6a61fb0, 67358be9 and this note.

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
4. **Hands.** FINGER_WAVE: through a gesture's blend each finger runs 0.1 of it behind the one before, index to pinky (so the
   index leads a hand opening and the pinky leads it closing back); the ends and every grip are unchanged. HAND_LAG: a
   two-handed phrase's second hand plays it 0.08 s behind (01's "Earth." at 17.3, "Till nine." and June's "nine.", 19 37.4, 04's two "big"
   phrases, 16's lap at 33.5, 18 34.5); the hand trails 4-6 cm at its fastest. REST_YIELD: Felix's "Yeah, bug" (19 60.5-61.5)
   is a one-handed offer beside the other hand's palm-up rest, two open palms; the resting hand now gives back half its
   upturn while the other gestures and curls. **Two-shots:** critic r17 meant contrast (one high, one low; one open, one
   closed) in 06's window pair and 19's ending. Felix's head is 4 cm over June's in the world; the lens lines them up in some
   shots (04~real-case: 69% of the frames within 0.15 of a head's height; 19's ending wide). Not changed: a posture rule that
   moves the listener on each turn is the "listener that changes posture on a clock" the user rejected; restyield and handlag
   break 19's mirrored hands; the lens height is the keeper's.

**Proofs and QA:** (filled in at the wrap, below)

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

**Next:** the director's review of the clips; on a merge, the release recipe's camera re-pin and finaldiff (the trailed
heads move a close's framing by a few px).
