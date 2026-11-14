# anim-r3 · hands (r3-hands)

## RESUME HERE

**State (2026-11-13, landing 5).** The hand is a new anatomical sculpt on the same skeleton, one surface per character, with
nail plates. Every preset, grip and contact works as before (the QA's book-01 counts are the baseline's exactly).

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

**Next, in order (the director's cut-down list, 2026-11-13):** the presets and grips book-01 uses (the letter in both hands,
flat on the table, round the glass, the box, the mug), then 16's point and face rub. Skipped this round: finger motion,
Ada and Okafor (their styles exist and bake; nobody has judged them).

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
penetration 1 (1.0 cm), twin-hands 1. With the new hands: the same five rows, the same numbers.

**Cost.** The hand bakes per character now (it was one for all): two hands and two nail sets for a two-hander instead of
one hand. Frame time is unchanged (the mesh is the same density, `HAND_BAKE.cell`).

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

- r3-acting / the director: see the letter hold above.
