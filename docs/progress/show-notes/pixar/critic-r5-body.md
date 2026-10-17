# Critic round 5, body: pack r5-body at e12f7648 (pixar-body's grip 7199538b, applied; acting round 2b's sit), 2026-10-17 22:55 UTC

Pixar wins all five pairs. The glass grip is now a real wraparound with the thumb behind (01, 92.77–93.94), and the mug is held by its body. But the body still snaps between held poses, and polish drops to 1 on three must-fix defects. The critic's crops are in `<M>/packs/critic-r5-body-crops/`.

| 1 appeal | 2 face | 3 lips | 4 eyes | 5 body | 6 hands | 7 overlap | 8 pose | 9 acting | 10 polish |
|---|---|---|---|---|---|---|---|---|---|
| 3 (2 below the neck) | 3 | 2 | 3 | 2 | 3 (weak) | 2 | 3 | 3 | 1 |

**The director's check of the sit:** in the pack's 12 fps strip (`<M>/packs/r5-body/ours/01-june-sits_land_strip.jpg`), June is standing at 37.95 and seated at 38.12. Round 2b's sit still drops in about 2 frames at 12 fps.

## The largest gap (rows 5 and 7): the body snaps between held poses (pixar-acting for the motion; pixar-body for the secondary)

**What's wrong now:** big moves happen in 1–3 frames at 12 fps, with no anticipation, arc, overshoot or settle, and nothing trails behind.
- **The sit (01, 37.87→38.12):**
  - A hand reaches toward the table edge (38.04) but stops in mid-air; no palm lands and no shoulder rises under load.
  - She never looks at the seat, lands bolt upright, and her forearms hover out in parallel (38.29–38.37).
- **The look-up (01-felix-glass, 94.10→94.19):** the head goes from bowed to upright, and the glass from chest to table, in one frame. Then everything holds dead.
- **The facepalm (16):** the hand rises in 2 frames (45.25→45.42) and drops in 2 (46.17→46.34).

**What Pixar does:**
- sitstand/luca_116.90 strip: an anticipation sink, a drive, an overshoot and a settle, all over more than 1 s.
- sitstand/toystory4_15.12: lowering on an arc, the hips leading.
- listen/insideout2_89.27: the eyes lead the head by about 2 frames, then the ponytail swings and settles.

**Fixed, the sit, 9–12 frames (0.75–1 s):**
- **f0:** the eyes, then the head, turn down and back to the chair.
- **f2:** the table-side hand plants palm-down on the edge, the fingers spread, the wrist broken back about 40°, and the shoulder rises under the weight.
- **f3–f7:** the hips travel back, then down on an arc. The torso pitches forward 25–30°, the head over the knees, the other hand trailing toward the seat and the hem swinging off the thighs.
- **f7:** seat contact, with a 1-frame squash.
- **f8–f11:** she rises into a relaxed, slightly slumped, asymmetric sit. The planted hand slides to its rest, the other settles in the lap, and the cardigan and bun settle 2 frames behind.

The test frame is about 38.04: the hips behind the heels and halfway down, the torso over the knees, one palm flat on the table bearing weight, the eyes on the seat.

**The look-up, fixed:**
- **94.02:** the irises and lids rise first, the head still bowed.
- **94.10–94.44:** the head lifts in 4–5 frames, chin leading, with about 2° of overshoot and a settle, the hair front lagging 2 frames.
- The glass hand lowers later on its own slower arc, landing around 94.6 with a settle.

**The rule:** no gross body or head reorientation in under about 4 frames; ease in and out; an anticipation on starts and an overshoot on stops; secondary parts trailing by 2–4 frames.

## Further gaps, ranked

1. **Contact is faked:**
   - The facepalm sinks into the face instead of pressing it: no compression, and no lid closing behind it (16, 45.42–46.17).
   - The letter is never pinched (a loose fist on the page in 01-felix-glass; edge-on in front of an open palm in 01-june-enters).
   - June's support hand never lands (38.04–38.20).
   - Fix: the thumb and index pads on opposite faces of the paper corner, the paper bending at the grip; the palm compressing the brow, with the lid closing under it. Refs: hands/soul_16.90, hands/turningred_79.09.
2. **Hand design and wrists:**
   - The four fingers share one curl in one plane: no index-to-pinky cascade, no lifted pinky.
   - The wrists are always straight, there's a ring-like step where the hand meets the forearm, and the forearms don't taper.
   - Fix: the index least curled and the pinky most, a 15–30° wrist break in every rest and grip, and a forearm that tapers into the wrist. Refs: hands/luca_41.14, hands/turningred_48.52.
3. **No secondary motion anywhere:** the hair, June's bun, the plant in the box and the cardigan hem never lag or settle (walk 1.35–2.52; the head lift at 94.19). Refs: walk/turningred_10.90, listen/insideout2_89.27.
4. **The walk is legs only:**
   - No weight shift onto the stance leg at the step-off (1.27).
   - The torso and box are locked: no hip sway, no shoulder counter-rotation, little bob.
   - Her arms hang dead round the table (36.62–37.20).
   - Refs: walk/luca_65.40, walk/turningred_10.90.
5. **Stiff and twinned poses:**
   - June stands upright with no contrapposto (37.62–37.95), and her forearms hover twinned (38.29–38.37).
   - Felix's two hands are near-identical flat fans (14-june-kettle still).

## Defects

- **MUST FIX, a torn sleeve:** Felix's glass-arm forearm comes out through a ragged hole in the side of the sleeve, not through the cuff (01-felix-glass, land and port, 92.77–93.94). pixar-body.
- **MUST FIX, the eye through the hand:** in 16 at 45.42–46.17 the eye's white, iris and lid lines draw on top of Felix's palm. At 46.25 the mouth's dark interior draws over his fingertips. This is a draw-order or depth problem on the face's inner pieces. pixar-face, with keeper.
- **MUST FIX, a pop:** 01-felix-glass 94.10→94.19, the head and the glass in one frame. pixar-acting.
- **Fingertips in the glass:** one dips inside the rim (01-june-sits still), one hooks over it (14-june-kettle still).
- **Shading on Felix:**
  - light and dark stripes under the jaw and on the throat;
  - a dark smudge at the mouth corner;
  - a dark curved scribble on the mustard tee at 94.10.
- **Clipping:** Felix's forearm is cut by the front wall of his right cuff (16 still).
- **Staging:** 14-june-kettle never shows June's hands or the kettle (0.10–2.52): she's behind Felix's head.
- **Clean:** the character look (hair, wardrobe, family skin, vinyl).
