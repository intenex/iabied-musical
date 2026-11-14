# anim-r3 · hands (r3-hands)

## RESUME HERE

**State (2026-11-14 05:20 UTC, landing 7; wrapped up for the round's call).** The hand is a new anatomical sculpt on the
same skeleton, one surface per character, with nail plates; the table rest, the wrap round a glass or mug, the point and the
fist are re-posed for it; r3-body's larger hands (felix 1.16, june 1.09, anim-r3 6e8a489c) are rebased in and checked: the
wrists meet the new forearms and June's cuffs, the grips hold. Nothing of mine is in flight. The dev servers are stopped
and the scratch worktree is removed; the before/after stills and QA reports are in
`~/code/iabied-musical/out/r3/hands/evidence/`.

**Exact next step for whoever continues:** the letter in both hands (see Asks): it is the reference's most visible hand
moment and needs perform.ts, so start by agreeing the hold with r3-acting; then the palm-first field (see Cost).

**Landed**
1. *The new sculpt, per character, with nails* (this commit).
   - `hands.ts` `handField(style)`: a palm that is a rounded slab (wider at the knuckles than the heel, its back highest
     over the index and middle, `palmBody`), a thumb mound (the thenar, on the thumb's bone) and a heel pad, a soft mound
     under each knuckle, knuckle heads and faint ridges behind them on the back, fingers that taper with a soft head at
     each joint and a pad under each segment, a broader flatter thumb.
   - `HAND_STYLE` (june, felix, okafor, ada): finger thickness `r`, the tip's taper `tip` and bluntness `square`, the
     whole hand's breadth `broad` (the hand frame's X scale), knuckles, pads, and the nail's shape. June: slender, tapered
     tips, longer oval nails, 5% narrower. Felix: blunt square tips, short square nails.
   - `NAILS` / `buildNails(who)`: a nail plate per digit, its own small mesh on the digit's end bone, dropped onto the
     hand's surface, lifted in the middle and sunk at the sides and root (set into the fingertip). `NAIL_LOOK`: the skin's
     colour mixed toward a pale pink, a glossier coat. **Off switch:** `&toyoff=nails` (or `&toyhide=nails`).
   - The thumb is slimmer (`THUMB.r`), so its capsules (the QA's, the wraps') are too.
   - Hooks in files I don't own, all marked `// r3:hands`:
     - `character.ts`: `piece(id, HAND_PIECE)` and `piece(id, NAIL_PIECE)` (each character's own), the nail material
       (`look({...W.skin, color: nailColor(...)})`, pushed to `skinMats` so it is lit as the skin), the nail mesh on each
       hand's skeleton, the hand frame's X scale (`HAND_STYLE[id].broad`), `NAILS_OFF`.
     - `sculpt.ts`: `NAIL_PIECE`, and `buildPiece`'s `hand` and `nails` cases take the character.
   - The lab (`look-toy-hands.ts`): `&who=june|felix|okafor|ada`; t = 30 a free view (`&pose=<HANDS name>&az=&el=&dist=`);
     t = 31..33 June's beside Felix's.

2. *A hand lying on a table* (`HANDS.table`): the knuckles stay up and each finger arcs down to its pad, the thumb lies out
   to the side in the palm's plane with its pad on the wood (it hung under the palm and never showed). perform.ts's
   `TABLE_FINGERS` is now `HANDS.table` (a one-line hook, `// r3:hands`; the old numbers are in its comment).
   `thumbAim(dir, pad)` gives a thumb's root turn from where its metacarpal points and which way its pad faces, so a
   preset can say where the thumb lies. Softer finger pads (shallower creases between them). QA book-01: unchanged.

3. *Round the glass and the mug* (`HAND_WRAP.fan` 0.2, 0.04, -0.12, -0.36; it was 0.32, 0.06, -0.2, -0.6): the fingers
   wrap near each other, each a little lower than the one before, instead of splayed round the cup. QA book-01 after it
   (and after rebasing on the others' work): foreground 1, self 2 (4.1 cm), held-inside 2 (1.5 cm: the letter against
   Felix's forearm at 22.6, the arm's), twin-hands 1; no penetration.

4. *Straight fingers that are straight, and bends by digit* : `BIND_CURL` 0.1, 0.14, 0.08 (it was 0.22, 0.3, 0.18: a
   finger held straight kept its bind's creases as notches, a gnarled stick in a point's outline); `skinHand` (replaces
   bakeSkin for the hand): a digit's vertex is weighted only among its own digit's bones and the palm, so neighbours
   never drag each other, and the blend along a digit is wider (`HAND_BAKE.softChain` 0.0036). The fist and the point
   curl a little less at the tips (`HANDS.fist`, `HANDS.point`): the nails were digging into the palm's new pads.
   QA book-01: unchanged from landing 3. Seen in 16 at 30.3 (the point) and 45.6 (the rub), 01 at 50, 93.

5. *Felix's fingers thicker* (`HAND_STYLE.felix.r` 1.08): the reference's hands are chunkier than ours were (ref_017,
   ref_089). The QA's capsules stay the skeleton's (r 1), so his fingers stand under 1 mm into what they touch.
   Tried and backed out: `HANDS.carry` with the thumb laid on the box's side (`thumbAim`): the QA found June's right hand
   1.2 cm into the box as she sets it down (01 at 28.9), and the film's camera at 1-6 doesn't show the thumbs.

6. *The bake back near its old cost* (see Cost): `palmBody` without Math.hypot, `HAND_AO` 11 rays of 15 steps.

7. *Re-fit to r3-body's larger hands and slimmer forearms* (no code: `HAND_WRIST.r` x `DIMS.hand` carries the wrist's ball
   to the forearm's end and June's cuff): checked in 01 at 27, 50, 93 and 16 at 30.3, 45.3
   (`evidence/after-landing6-hands-1.16.jpg`), QA above.

**What's left, ranked**
1. Hand size (`DIMS.hand`, r3-body's): the middle step is in (1.16 / 1.09); the reference's size (about 1.26 / 1.18)
   needs Felix's rest spot by the glass moved (see Asks).
2. The letter in both hands and the box carried from underneath (r3-acting's placement; see Asks).
3. The nail bed is not sculpted (the plate sits on the fingertip's own curve); a flatter bed under it would read in closes.
4. Volume at a tight bend: plain linear skinning. A half-turn helper bone per joint (appended after the 16 in
   `HAND_BONES`, posed by `poseHand`) would hold the knuckle's ball through a fist.
5. Finger motion (settle after the wrist, no pops between presets) and Ada's and Okafor's hands: not started. Their
   styles exist and bake (seen in 19 and 10: nothing broken); nobody has judged them.

**How to verify**
```bash
B=http://127.0.0.1:5457
npx tsx render/frames.ts --lab look-toy-hands --video easy-3d --at 0,1,2,31,32,33 --out <dir> --base $B --q '&who=felix'
npx tsx render/frames.ts --lab look-toy-hands --video easy-3d --at 30 --out <dir> --base $B --q '&who=june&pose=flat&az=180&el=0'
# in the film, close on a hand with a free camera (lens x,y,z, target x,y,z, mm):
npx tsx render/frames.ts --video book-01 --at 93 --out <dir> --base $B --q '&toycam=0.2,0.9,0.6,0.49,0.76,0.26,60&toysamples=4'   # the glass
npx tsx render/frames.ts --video book-01 --at 50 --out <dir> --base $B --q '&toycam=0.1,0.85,0.25,0.36,0.66,-0.03,60&toysamples=4' # on the table
npx tsx render/frames.ts --video book-01 --at 12 --out <dir> --base $B --q '&toycam=-0.1,0.9,0.35,0.27,0.77,-0.03,60&toysamples=4' # the letter
npx tsx render/toy-qa.ts --video book-01 --base $B --crops 0 --jump 0 --skin 0 --out <dir>   # the contacts
```
QA, book-01 (8 fps scan, no crops): baseline at anim-r3 2ca71a1d = foreground 1, self 2 (4.1 cm), held-inside 2 (1.3 cm),
penetration 1 (1.0 cm), twin-hands 1. At landing 5 (with the others' work rebased in): foreground 1, self 2 (4.1 cm),
held-inside 2 (1.5 cm, the letter against Felix's arm at 22.6), twin-hands 1, no penetration.
At landing 7 (hands 1.16 / 1.09): self 2 (4.0 cm), penetration 1 (June's left hand and the box, 1.1 cm at 28.6: the
baseline's row), twin-hands 1, and two framing rows (edge-prop, other-in-single: the cameras'). The continuity pass
(`--jump land --kinds jump,overspeed,strobe`): overspeed 9 and strobe 1 as the baseline; jump 4 against 2, the two new ones
Felix's right ELBOW (2.3 cm at 19.43, 4.2 cm at 22.67, the arm holding the letter): the arm's solve under the new
proportions, not the fingers. The skin pass (`--skin land`, 46-56 s) runs with the nail mesh: 0 records.
QA, book-16: baseline 6 penetrations (1.1 cm), two of them June's left hand in the laptop for 5.3 s and 4.3 s
(26.3-31.5, 35.1-39.4). At landing 5: 8 (1.5 cm): her hand on the laptop only in single frames (10.1, 30.3, 31.4, 39.3);
the rest are arms against the table, a mug and the phone (the new proportions'). At landing 7: 6 (1.1 cm), her hand on the
laptop for 1.6 s and 1.9 s (29.9-31.5, 35.8-37.6) and four single frames.
QA, book-19 at landing 5: 7 penetrations (1.4 cm) against 6; June's left hand on the laptop 1.4 s + 0.5 s + two frames,
against 13 s + 4.8 s at the baseline.

**Cost.** Frame time is unchanged (the mesh is the same density, `HAND_BAKE.cell`, about 32k vertices a hand, plus
about 800 for the nails). The bake is per character now (it was one hand for all): in node, warm, one hand takes about
5 s (mesh 1.5-3.5 s, occlusion 3 s; the old hand 2.5 s), the nails 0.1 s. It was 22 s before landing 6: `palmBody` used
Math.hypot (7 s of meshing by itself) and the occlusion cast 16 rays of 22 steps (`HAND_AO`, now 11 of 15). What is left
is the field's own cost: the fingers are added before the palm, so every finger primitive's box is grown by the palm's
blend (Tagged.seal) and a point on one finger asks its neighbours too. Palm first, with a short root stub per finger
carrying the web, would cut it again.

## Constants (hands.ts)

| name | what |
|---|---|
| `HAND_STYLE[who]` | `r`, `wide`, `broad`, `tip`, `square`, `palm`, `knuckle`, `pad`, `nail {w, root, past, free, oval}` |
| `HAND_SHAPE` | the fingers' joint heads and pads, the palm's edge, back and underside, knuckles, ridges, every blend |
| `PALM_PADS` | the heel pad, the mounds under the knuckles, the thenar |
| `THUMB_FLAT` | the thumb's phalanges: width and depth |
| `NAILS` | the plates' grid, `lift`, `sink`, `edge` |
| `NAIL_LOOK` | `tint`, `mix`, `rough`, `coat`, `coatRough`, `sheen` |

`broad` over 1 is not safe: the contacts and the QA's solids are the skeleton's at 1, and at 1.07 Felix's hand round the
glass stood 3 mm lower, into the table (the QA's penetration, 01 at 97.0). June's 0.95 only takes her hand off things by
under a millimetre.

## What the reference shows that the films don't do yet (for r3-acting)

- **The letter in both hands** (`ref_017`, `ref_053`): each hand a loose fist at a bottom corner, the thumb on the front of
  the page, the page pinched against the side of the index finger, the other fingers curled under the page's edge where
  the lens sees them. Ours: one hand flat behind the page (`HANDS.page`, `GRIPS.page`, perform.ts `pageFingersAt`), so
  from the front only a thumb shows. That hold is perform.ts's and character.ts's `PAGE_GRIP`.

## Asks

- **r3-body / r3-acting: Felix's right elbow jumps** 2.3 cm at 19.43 and 4.2 cm at 22.67 in book-01 (the QA's jump, the
  arm holding the letter); not there at anim-r3 2ca71a1d.
- **r3-body: bigger hands (`DIMS.hand`).** (The middle step landed, 6e8a489c; the larger one is still open.) Against the reference the hands are small for the new, smaller heads: in
  `ref_017` Felix's fist is about half his face's height wide, ours about a third. Trials (rig.ts changed locally only,
  never landed; before/after in `~/code/iabied-musical/out/r3/hands/evidence/`):
  - felix 1.16, june 1.09: 16's point (30.3) and brow rub (45.3) read better; toy-qa book-01 stays at the baseline
    (one penetration, June's left hand and the box as she sets it down, 1.1 cm at 28.6; self 4.3 cm from 4.1);
    toy-qa book-16 goes from 8 penetrations to 11, the three extra all June's left hand on the laptop at the 1.0 cm
    threshold (single frames at 36.1, 37.0, 56.6). No blocking change needed.
  - felix 1.26, june 1.18: an adult's hand at once (the rub covers the brow), but toy-qa book-01 goes to 9 penetrations
    (worst 3.4 cm): seven are Felix's resting left hand overlapping the glass beside it (35.3, 52.8-54.5, 65.3-66.9,
    92.1, 97.5). It needs the rest spot by the glass moved about 2 cm (perform.ts), and `PAGE_GRIP.k` re-solved.
  The wrist ball, June's cuff bore and the cup grips follow the scale on their own.
- **r3-acting: the letter in both hands** (above): a two-handed hold at the page's bottom corners, its text toward the
  lens as the reference has it. `thumbAim(dir, pad)` and a loose-fist preset are what hands.ts can give it; the grip
  frame and the hands' placement are perform.ts's and character.ts's `PAGE_GRIP`.
- **r3-acting: the box** (`ref_021`): fingers under the base, thumbs up the sides. Ours: both hands flat on the sides
  (`GRIPS.side`, `HANDS.carry`), the thumbs inside the box. The hands need to sit lower on the box (the prop's grip
  points) before `HANDS.carry` can curl under it.
- **r3-acting: a hand on the table** is pitched down from a raised wrist (the arm's pose); the reference's lies with its
  heel on the wood. `HANDS.table`'s pads and heel are level when the hand frame is.
