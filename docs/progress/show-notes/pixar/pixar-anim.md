# pixar-anim: the rest of June and Felix's animation (resume note)

The user (2026-10-29), after the mouths: "also raise the rest of their animation toward Toy Story or Moana 2". The items are
[docs/research/lipsync-pro.md](../../../research/lipsync-pro.md) §4 "Beyond the mouth": overlap, weight, moving holds, hands
and two-shots. The standard is the user's verdict in [../../pixar.md](../../pixar.md): calm, natural, appealing; felt rather
than noticed; never bigger, busier or uncanny; every earlier fix stays.

## RESUME HERE (run 1, 2026-10-30, branch `anim-r1`; nothing merged, the director reviews and merges)

**Where:** worktree `out/wt-anim` on `anim-r1` (from origin/main fac29d76), dev server :5300; node_modules, public/.cache,
assets/models, ref/book and ref/styles linked from the main tree. A base worktree `out/wt-anim-base` (detached at fac29d76)
serves its build `dist-base` on :5301 for the base probes and QA. Scratch `<S>` =
`/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/182719fa-16a0-4fd8-9b98-69414f0be436/scratchpad/anim`.

**Switches** (src/cinema/look/toy/anim.ts `animOn`; `&toyoff=a,b` in a page, `TOY_OFF=a,b` in node; `animr1` = all off):
| item | switch | where |
|---|---|---|
| moving holds: the head creeps into its poses | `holdlife` | follow.ts HOLD_CREEP, character.ts holdCreep |
| overlap: the head trails the chest's turns | `overlap` | follow.ts HEAD_DRAG, character.ts headDrag |
| weight: the walk's passing-pose rise | `weight` | perform.ts WALK_RISE (gait) |
| fingers that ripple through a gesture | `fingerwave` | hands.ts FINGER_WAVE (mixFingers' `wave`), gestures.ts mixArm, perform.ts mixArms |
| a two-handed gesture's hands out of step | `handlag` | perform.ts HAND_LAG, actingHands, trailHand |
| the resting hand yields while the other gestures | `restyield` | perform.ts REST_YIELD, otherPhraseW, phraseEnvelope |

**Landed on `anim-r1`:** 768d5ec6 (tools), 879129ed (holdlife, overlap), 756a85af (weight, fingerwave, handlag), d1a39da3
(the head drag leaves world yaw to the look; tools/toyanim/clippair.sh), 57844ff0 (restyield).

**Running (2026-10-30 03:15 JST):** my build `dist-anim` (57844ff0) on :5302 (vite preview from out/wt-anim). Lanes:
`<S>/off` (every film both aspects with `&toyoff=animr1`, for the identity proof against `<S>/base` + `<S>/base2`), `<S>/on`
(every film, all on, for the scope), `<S>/qa/base` and `<S>/qa/new` (finalqa5 NOCHECKOUT=1 on 01 16 19 13 14 06 08 15 10 04,
base on :5301, new on :5302), `<S>/clips1.sh` (the review clips into out/review/anim-r1-*).

**What the measures found before any change (main fac29d76, `tools/toyanim`):**
- Dead holds are rare in the films as released. With every tracked point (head, nose, neck, chest, hips, forearms, hands) under
  0.3 px a frame at 1080p and the face's channels still for 0.4 s or more: 01 1%, 16 0-3%, 19 0% of each character's on-screen
  time (the render's last bar runs past the voice and holds still, but the release cuts at the audio's end). Critic r17's 16
  34.01-34.59 is 33.6-34.2 in today's timing (16 lost 0.4 s at 21.84): the face point moves 0.3-1 px a frame there, a slow
  drift, not frozen.
- The walk had its down but no up: June's head rode 4 cm under its standing height all walk and dipped 3.6 cm after each
  contact; the stance knee stayed 40-50 deg bent through the passing pose (01 1.2-2.6).
- The sit already has its weight shift, lean, lowering and settle (PRE_SIT, SIT_PATH, SIT_SLUMP since critic r17). 01's sit,
  the critic's example, is off screen in both aspects (the camera is on Felix); the sits that show are 16 8.1 (establish),
  14 16.8 (wide) and 10 46.9 (wide), and they read as a lean, a reach to the table, a lowering and a settle.
- The hair and cloth springs work (16's close: June's sweep turns 3.6 deg on a head move, the knot 8, the loops 24; Felix's
  quiff 10-18 deg through 01's laugh), but they move as a whole cap: a few px of shift at 1080p. The head itself rode the
  chest as one block: nothing in the body overlapped.
- Two-shots: Felix's head is 4 cm over June's in the world; on screen the lens often lines them up (04~real-case: 69% of the
  frames within 0.15 of a head's height). 19's ending wide ("Yeah, bug"): both at one height, both turned to Ada.

**Next:** the identity proof (every film, `&toyoff=animr1` against the base probes), the QA of the touched films against the
base, the review clips, then the two-shot call.
