# Critic round 3, face: pack r3-face at 9c0baeaa (the morph-target face rig), 2026-10-17 22:20 UTC

Pixar wins all ten pairs. The rig adds sculpted lips, teeth and a jaw, but the face rows stay at 2. This pack predates acting round 1 (04e49691), so the darts and thought blinks aren't in it. The critic's crops are in `<M>/packs/critic-r3-face-crops/`.

| 1 appeal | 2 face | 3 lips | 4 eyes | 5 body | 6 hands | 7 overlap | 8 pose | 9 acting | 10 polish |
|---|---|---|---|---|---|---|---|---|---|
| 2 | 2 | 2 | 2 | 3 | 3 | 2 | 3 | 2 | 2 |

**Why each row scored:**
- **1, appeal:** the head is a jawless pear. The lower face bulges with no chin or jawline, and the small mouth sits high. In three-quarter view the cheek runs straight into the neck, and the far brow floats as a blob on the silhouette (lab 0020–0030).
- **2, expression:** at thumbnail size neutral, sad, tender, tired, angry and skeptical are near-identical (lab 0000/0003/0005/0008/0009). The brows are rigid sausages that slide without moving any skin. The laugh keeps the eyes wide open, and in every scene strip the brows never move.
- **3, lips:**
  - The jaw barely drops in dialogue: "AI" (01, 41.47) and "was" (40.47) are slits.
  - OO/W never puckers. F/V never bites.
  - M/B/P closes, but late on "making" (40.63→40.72) and "building" (42.22). Nothing leads the sound.
- **4, eyes:** the gaze is locked for whole strips, with no dart or blink in 2.4 s (16-june 32.51–34.93, 19-june 50.90–53.32). Felix's blink lands mid-word (90.72).
- **5, 6, 8 at 3:**
  - Felix's eased arm sweep on "Don't".
  - Five fingers with knuckles.
  - Felix asymmetric (pointing, a hand on the glass).
  - Against that, June's hands lie flat and mirrored in both portrait shots.

## The largest gap: the upper face is dead, so no emotion reads with the sound off (pixar-face; pixar-acting for driving it)

**What's wrong now:**
- Across every strip the brows, lids and cheeks hold one mild, pleasant mask whatever the line:
  - Felix smiles with level brows on "Don't. Don't use Ada." (16, 29.92–32.17);
  - June is neutral on "I'm not using her";
  - "Ha!" (01, 89.55) has wide eyes and no cheek rise.
- The rig itself can barely tell its emotions apart:
  - angry is neutral with the brows dropped a few pixels;
  - sad is neutral with the corners down by a pixel;
  - the brows are separate rigid pieces that translate, never bend, and never move the forehead;
  - the lower lids rise only in the laugh, and even there the eyes stay open.

**What Pixar does:**
- closeup/toystory4_84.50: Woody is vinyl too, yet his brows bend up and in and crease the forehead, and his lids sit over the top of the iris.
- closeup/turningred_102.38: Ming's worry brows knit and fold the forehead.
- emotion/insideout2_109.50: grief brows rise in the middle, the corners pull down, and the chin bunches.
- laugh/insideout2_23.92 and laugh/elemental_34.55: the cheeks lift and push the lower lids into crescents, and the eyes squeeze shut at the peak.

**Fixed:**
- In the lab, all ten expressions are distinct at 480 px tiles.
- The brows bend, with inner, mid and outer control. The skin between them bunches when they knit and folds above the inner ends when they lift.
- Angry: the inner brow ends come down to touch the upper lid, the upper lids cut the top third of the iris, and the mouth goes square with the upper teeth showing.
- Sad: the inner ends lift about one brow-height while the outer ends drop, the lower lip pushes up, and the chin bunches.
- Laugh and smile: the cheeks rise and the lower lids cover the bottom third of the iris, so the eyes become crescents.
- Everything is asymmetric.
- In the scenes:
  - 16 at 30.00 "Don't.": the brows knit down, the lids lower, and the jaw drops on the stressed word.
  - 16 at 33.51 "her.": the brows go up and in, the eyes cut down and away, and the corners pull down.
  - 01 at 89.55 "Ha!": crescent eyes, the cheeks up, the brows up, the jaw dropped.

## Further gaps, ranked

1. **Mouth amplitude in dialogue (pixar-acting with pixar-face).**
   - The lab's A is usable, but the scenes drive the mouth at roughly a quarter of it: every word is a 2–4 px slit with teeth.
   - Needed:
     - the jaw drops on open vowels, with stressed words the biggest;
     - OO/W narrows and pushes forward;
     - F/V tucks the lower lip under the upper teeth;
     - TH puts the tongue between the teeth.
   - The shapes should lead the sound by 1–2 frames.
   - The mouth must stay still in silence. It flaps at 19-june 50.98–51.82 and Felix 89.72–90.05.
2. **The rig's visemes are wrong (pixar-face):**
   - O (0013) is a wide trapezoid that reads as a grimace.
   - U (0014) is an upturned smile with teeth, not a pucker.
   - FV (0016) is a closed slit.
   - L (0017) has the tongue low.
   - The corners of every open shape are blade-sharp, with no commissure volume.
3. **Eyes:**
   - No saccades between the other character's eyes, and the gaze never leads the head.
   - Blinks aren't tied to thought changes. Acting round 1 adds some of this, but it isn't in this pack.
   - The lids never take a shape: no squint, no heavy-lidded subtext (closeup/soul_76.68).
4. **Head design (pixar-face):**
   - The head needs a chin, a jawline and cheek volumes separate from the jowl.
   - The mouth is undersized and the lower face oversized, so even a correct shape reads small.
5. **Lips (pixar-face):** they read as a pale applied pill with a hard highlight on the upper edge. They should sit in the skin tone, with corner tucks.

## Defects

- **Tongue through the lower lip:**
  - TH (lab 0018): the tongue tip shows as a pink oval outside the lower lip and chin.
  - O (0013): the tongue pokes through the inner lower lip.
- **A philtrum seam:** on O and U a pale horizontal band runs across the upper lip toward both cheeks, with a diagonal shading crease. It looks like a normal or deformation seam.
- **A lone lower tooth:** only one side of the lower teeth shows, so the character reads as gap-toothed.
  - Seen at 19-june-moved_land (right), 01-felix-ha_land (left) and 16-june port 32.84–33.09.
  - In the three-quarter open mouth (lab 0030) the upper teeth are missing.
- **June's neck seam:** a step line where the neck meets the chest (01-june-my-job_port y 1180–1260; land ~700,820).
- **Felix's neck and cheek:**
  - Under the collar the neck renders as a lilac, translucent-looking tube (01-felix-ha_land ~1010,700, and in 16).
  - The shadow-side cheek and chin show grainy, stubble-like noise (~1000,610).
- **Minor:** jaggies on the top edge of June's cardigan collar (01-june-my-job_port).
- **Clean:** no pops, no broken eyes, clean mid-blinks, and the identity is consistent.
