# r3-cast: Ada and Okafor brought to the human design

## RESUME HERE

**State (2026-11-14 07:06 UTC): both are on human heads and landed on `anim-r3`.** Okafor 751a54ee7 (+ d6cebbbda), Ada
8794dd55c. tsc clean. Nothing in flight. Every number is the character's own entry, marked `r3:cast`, with the toy's value
in a comment beside it; June's and Felix's values and the shared behaviour are untouched (one exception, the director's
ask: `WAIST_SINK`, below).

**To put either back on the toy head:** delete its `HEAD2` entry (sculpt-face.ts), its `GROOMS` entry (hair-groom.ts) and
restore the commented numbers in `rig.ts` `FACE` / `DIMS`. `&toyhair=shell` shows the sculpted hair shells.

### Okafor (an older man, kind)
- `rig.ts` `DIMS.okafor`: `headScale` 0.8, `head` 0.335 (the pivot raised by what the eyes came down, so his eye level and
  the cameras hold), `hand` 1.2. `FACE.okafor`: masses on Felix's layout: a rounder skull, a fuller jaw and cheeks, a broad
  low nose (r [0.0165, 0.0125, 0.0125], k 0.019), eyes r 0.036 set deeper (`proud` 0.125), `lidUp` 0.235 (heavier lids),
  `stubble` 0 (clean-shaven: the painted grey dots read as a pale patch round the mouth).
- `sculpt-face.ts` `HEAD2.okafor`: wide wings and bridge, `proj` 0.026; fuller lips; the lids' fold lower (`eye.up` 0.4),
  level corners; larger lobes. `JAW_SOFT.back.okafor` 2.5, `SMILE_CHEEK.okafor`. No `NECK_THICK` (see QA). The toy's extra
  bridge cone is skipped on a new head (`id === 'okafor' && !H2`).
- `hair-groom.ts`: `OKAFOR_HAIRLINE` / `okaforHairline` (Felix's line, the front higher, a soft M at the temples),
  `OKAFOR_HAIR` / `groomOkafor` (a close crop: about 38k hairs of 4 points, rigid on the head), `HAIR_COLOR.okafor`.
  `sculpt.ts` `HAIR_CAP_GEO` thick / inset for him.
- `eyes.ts`: `EYE_IRIS.okafor` (size 1.13), `LID_PAINT.lower.okafor` (the skin's tone: no dark ring), `BROW_COLOR.okafor`
  (soft grey). `face.ts` `EYE_READ.a.okafor` 0.03. `materials.ts` `SKIN.okafor`: tone 0x8e5a3b, flush 0.1, oil 0.45, no
  beard dots, lips a shade deeper than the skin.

### Ada (a child)
- `rig.ts` `DIMS.ada`: `headScale` 0.915 (0.88 of the toy's 1.04; she is about 4.7 heads tall), `head` 0.277, `neckR`
  0.04. Holding her eye level exactly wants `head` 0.288; at that the neck stood out of her collar as a peg, so the head
  sits 1.2 cm lower (the one place the eye level was not held). `FACE.ada`: a larger cranium over a short lower face, eyes
  below the head's middle (y 0.138, r 0.044), a small nose, mouth (hw 0.027) and chin, round cheeks, thin short brows.
- `sculpt-face.ts` `HEAD2.ada` (June's approach: a small scooped nose, small full lips resting in a faint smile, `lift`
  0.0036, a tall round eye `up` 0.53; no jaw `angle`), `JAW_SOFT.back.ada`, `NECK_THICK.ada` 1.15, `SMILE_CHEEK.ada`;
  `APPEAL.ada.chin` null (the toy's chin pad sat under the new chin).
- `hair-groom.ts`: `ADA_HAIR`, `adaHairline`, `adaPuffs()` (each puff's axis, foot, centre, radius), `groomAda`: the hair
  drawn over the scalp from a centre part to the puff on its side (about 8k hairs), each puff a cloud of curled locks
  (about 9k hairs a puff), rigid. `sculpt.ts`: the cap's cores inside the puffs (`ADA_HAIR.puff.core`), `adaBands` round
  each puff's foot, the shell's puffs moved to the same place.
- `eyes.ts`: `EYE_IRIS.ada` (size 1.14), `LID_PAINT.upper.ada` (a soft lash line), `.lower.ada` (the skin's tone).
  `face.ts` `EYE_READ.a.ada` 0.03. `materials.ts` `SKIN.ada`: flush 1.15, oil 0.4, lips 0.75.

### The director's extra (not Ada or Okafor)
`sculpt.ts` `WAIST_SINK.felix`: his jeans' front sinks 1.3 cm under the tee from its hem up; the waistband no longer comes
through the tee at the belly (08 at 2). Checked 08 at 2 and 01 at 60 (`out/r3/cast/wb1/`).

### Checked
- Okafor: 10 at 3.1, 19.7, 22 (his singles, speaking: teeth and tongue read, no pale lid rims, no glowing eyes), 6.1, 24.3;
  14, 30, 50, 66 are over his shoulder or June's (unchanged apart from his smaller head at the frame's edge).
- Ada: 19 at 59-66 (the doorway, beside June and Felix), 38, 54 (June, Felix: unchanged); 20 at 1-6 (she crosses the
  frame's corner). She has no spoken line. The lab: neutral, pout (t 3), one brow (t 7) work.
- Interaction QA (`render/toy-qa.ts --jump 0 --skin land --crops 0`), new against 7bc93842a (the snapshot tree):
  **book-19 identical** (skin-through 1 at 3.6 cm, penetration 8 at 1.4 cm worst, cloth-through 1, twin-hands 1).
  **book-10**: penetration 8 at 6.9 cm worst and June's 8.0 cm item unchanged; **5 new skin-through items, Okafor's neck
  at his pyjama collar's rim, 2-5 mm** (4.2-6.7, 9.9, 23, 24.3-25.1, 27.6-28.5): the collar's ragged top edge, which the
  toy's chin used to hide; it does not read as a pass-through in frame (`out/r3/cast/neck/sheet.jpg`). Not fixed.

### Left, ranked
1. Okafor's collar: a clean rim (sculpt.ts `COLLAR_OK`, his `topPiece` collar band) so the five 2-5 mm items go.
2. **Okafor's nose tip shows a paler round disc** in his singles (10 at 19.7, 22; `out/r3/cast/ok3/faces.jpg`). Ruled out:
   the skin's `thru`, `oil` and `zones` (`&toyskin=thru:0` etc., `out/r3/cast/nose/sheet.jpg`: the same in all four) and
   smaller nostril hollows (tried, no change, backed out). Suspect the tip's ellipsoid standing 0.3 of its depth proud of
   the bridge's end (sculpt-face.ts headUnder) on his wide nose: try `FACE.okafor.nose.r` z smaller with a wider `k`, or
   the face's baked occlusion round the wings. His face is smooth for his age (appeal first: nothing carved). Grey
   stubble as hairs (`stubbleOf` is Felix-only) was not tried.
3. Ada's lowered lid can show a faint paler oval (the lab at t 7), June's known item (qa.md 1). Her eyes were judged only
   in the lab and in 19's wide: there is no close of her in the films.
4. Neither has `trap` shoulders, new garments' cloth or the round's hands' styles beyond scale (`HAND_STYLE` untouched).
5. 9:16 and the other films they appear in were not looked at. Frame cost not measured (short hairs: small).

### Verify
```bash
npx tsx render/frames.ts --video book-10 --at 3.1,19.7,22 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-19 --at 59,62,66 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --lab look-toy-face --video easy-3d --at 0,20,40 --out <dir> --base $B --q '&who=okafor&fov=36'   # or ada
```
Evidence (`~/code/iabied-musical/out/r3/cast/`): `before/` (sheet10.jpg, sheet19.jpg), `ok3/` (faces.jpg, sheet.jpg),
`ok2lab/sheet.jpg`, `ada2lab/sheet.jpg`, `ada2/c62.jpg`, `ada3/sheet.jpg`, `ada4/sheet.jpg`, `wb1/`, `neck/sheet.jpg`,
`qa10/`, `qa10base/`, `qa19/`, `qa19base/` (the reports).
