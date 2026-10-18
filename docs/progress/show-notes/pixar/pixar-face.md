# pixar-face: resume note

The face: rubric rows 1 (appeal of the head), 2 (expression), 3 (the mouth's shapes) and 4 (the eyes and lids). Brief: [../../pixar-briefs.md](../../pixar-briefs.md) › pixar-face. What's built, the constants and the recipes: [../look-toy.md](../look-toy.md) › "pixar-face now".

## Run 2 (2026-10-18, from 17:15 UTC): RESUME HERE

Jobs, in order (from critic r8, `critic-r8-final.md`): (1) Felix's lavender jaw sliver, (2) June's cheek crease in her grin (19 51.07-51.82), (3) the mouth's amplitude (OO a flat slot, small jaw on unstressed open vowels, F/V on "future"), (4) the head's appeal (goggle lower lids, a soft jaw), (5) the laugh instrument for pixar-acting.

- **(1) The jaw sliver: done, `b188e47f`.** It was geometry, not shading. The jaw's carve (`APPEAL.jawCut`) stopped at a cylinder 1.35 neck radii round the neck's axis, so the head kept an uncarved collar 2 cm proud of the neck under the whole jaw. Its wall, with the concave fillet into the jaw's underside, faced UP once the head pitched or rolled: lit by the room from above, a lavender strip (the shader's down-facing fixes never touched it, since it faced up). Found with the new `?toydbg=2` and `7` views (materials.ts). Now the carve stops 8 mm inside the neck piece (`APPEAL_NECK_CLEAR`), so the neck rises straight into the jaw's underside. Before/after, same frames: 01 89.6 and 16 24.0 (warm), 06 16.88, 16 33.76, 19 52.15 and 60.6, 12 11.46, 01 39.8. Regenerate: `tools/toyface/stills.sh <dir> <base>` (the before: `APPEAL_NECK_CLEAR.cyl` 1.35). The profile: `X=0 npx tsx tools/toyface/prof.mts felix` (the head's and the neck's outlines under the jaw).
  - QA (keeper's full toy-qa, every kind, both aspects) on 16, 14, 19 and 01: identical to keeper's baseline at 747b476a, kind for kind.
  - Left: a pale flat tab under the ear (the carve's back wall, `JAW_BACK`), seen in 19 at 60.6 on Felix in three-quarter; it was there before too. A slant back (`JAW_BACK.slant`) opened holes under the hair; next try shading it (extend `jawUnderShade` to vertices below the jaw plane just behind `jawCut.back`) or a gentler wall.

- **(3) The mouth's amplitude and (5) the laugh: `25935039`.**
  - lipsync.ts: a word's gain from the tag in force at it (`gainAt`, tagTimes), quiet 0.86 and hushed 0.7 (01's line 8 is tagged "quietly" then "frightened, almost angry", and was all quiet); the jaw's cut under rounding from rounded vowels only (a W's pucker took "was" down 40%); "we're"/"here"/"were" r-coloured. Measured with `npx tsx tools/toyface/lsync.mts book-01 JUNE 40.8 42.0` (the channels per frame, no browser).
  - OO/W: `PUCKER.narrow` 0.65 (was 0.5), `fwd` 0.013, `FUNNEL.narrow` 0.3, U/W visemes with more funnel, the cap `ROUND_OVER.narrowMax`. Better (narrower, forward, the O round) but the OO is still a narrow slot from the front, not Pixar's small round pout: see the next jobs.
  - The laugh's eyes: `LID_CRESCENT` (on a hard squint the lids and the lash arch: the middles stay, the sides come down; the lower lid capped at `lowMax` so the crescent shows the iris, fixed in `4633cd08` after pixar-acting's laugh showed white slivers at 19 51.4), `LIDS.squeeze` (a shut eye under squint closes high). Stills of the fix: 19 at 51.07, 51.4, 51.65. The values for a Pixar laugh were sent to pixar-acting (cheekRaise 1.2-1.25, squint 0.6, blink 0.9-1 on each "ha", 0.3-0.5 between).
  - F/V on "future" (01 91.55): already visible at close range since 7184c1a2 (the critic's r8 pack predates it); in the wide it's small.

## The next jobs, in order (run 2)

1. **June's cheek crease in her grin** (19 51.07-51.82, critic r8). Looked at in run 2 (19 at 51.4, full size, the screen-left cheek x 440-800 y 380-700): the "mask edge" is the JAW LINE, the rounded edge of the jaw's carve (`APPEAL.june.jawCut`, k 0.026), seen from below as her head tips back in pixar-acting's laugh: the face's side turns sharply into the carved underside from the ear to the chin. `?toydbg=2` shows it as the band where the world normal turns from up (green) to down (magenta); `?toydbg=3` shows no toyShade there, so it isn't JAW_UNDER's shade. Ending the cheek's lift above the jaw line (a `CHEEK.below` 1.6 squash of the cheek bump under its centre) changed nothing visible, so it was reverted. Tried `jawCut.k` 0.04 for June: the line softens near the chin but stays by the ear (not committed). Next: a jaw plane that meets the face at a shallower angle near the ear (`jawCut.back`), checked in the lab (t 20-59) and in 19 at 51.4, 01 at 39.8, 16 at 33.76; the critics also want the jaw defined, so judge both. QA: skin-through and self on 06, 14 (head turns).
   - The grin's cheek lift itself: `npx tsx tools/toyface/cheekx.mts june cheekRaiseL,lipCornerPullL 0.01` (8-11 mm up at a grin, gone by x ≈ 0.095 m).
2. **The goggle lids** (row 1): the lower lid shells are round discs standing out of a flat face. Committed but OFF, untried: `EYE_MOUND` in sculpt-face.ts (a sphere 0.97 × the eye's radius in each eyeball, blended into the face with k 0.3 r, so the skin rises round the eye to the lids' rims). Turn it on, look at the lab sheet (t 0-59, June and Felix), then iris-hidden and lid-through on 01, 14, 16. Watch: the morphs round the eye (CHEEK.lid, squint) moving the mound through the eyeball; the LID_FOLD occlusion darkening a ring round each eye.
3. **OO as a round pout**: the pucker narrows linearly in x, so the opening stays a slot. A hole at the middle (`PUCKER.hole`) gave a diamond; the point at the lower lip's middle (the jaw's lower-lip profile, `JAW.ell`, compressed by the narrowing) is the same problem. Next: a lower-lip corrective under pucker + jaw that drops the lip's sides, and an elliptical parting for the pucker driven from the lip's own outline.
4. The pale tab under the ear (`JAW_BACK`), the neck's top in profile.

## Done (pushed)

- `00c36c00`: the face split out of `character.ts` and `sculpt.ts` (a pure move). `0d547e65`: the channel API. `fbc6590d`: the face lab.
- `9c0baeaa`: **the morph-target rig.**
  - The parts: sculpted lips, a cut mouth, teeth, a tongue on an arcing jaw, the mouth's far wall (`MOUTH_BAG`, the mesh `mouth`).
  - Fixed: `LIP_SEAL` (no lip-cross), the corner specks, the jaw's normals.
  - Keeper: clean against the baseline.
- `1510608f`: **appeal and corners.**
  - The jaw line (`APPEAL.jawCut`), chin pads, Felix's jaw corners, a nose bridge and nostril wings.
  - The lips thin into the corners (`CORNER`, `MOUTH_CORNER_*`). A smile raises a nasolabial fold (`NASOLABIAL`).
  - `JAW.open` is 0.24.
- **Critic r3-face (on 9c0baeaa)** scored rows 1–4 at 2. Its largest gap: the upper face is dead. Critic r4-acting (0b8fd2fe) raised rows 1–4 to 3.

- `5bcf6773`: **the upper face and the visemes.**
  - The brows bend (`BROW`), and the lids follow the face (`LIDS`).
  - A new channel, `chinRaise` (`CHIN_RAISE`); stronger `CHEEK` and corner-depress fields.
  - Creases from the channels (`toyWrinkles`, `WRK_*`); the lab's expressions stronger and asymmetric.
  - Visemes:
    - O is rounder; U and W pucker (`PUCKER`, `FUNNEL`, through a round soft region).
    - FV shows the top teeth (`TUCK`).
    - The L and TH tongues (`TONGUE`); the lower teeth are level; A shows the upper teeth.
    - `JAW.ell` is 0.38.
  - Felix's chin is one pad. The lips are deeper (`LIP_*`). The stubble and speckle grain is filtered.
  - My QA on 01/14/16 (the face, skin and penetration kinds): no face items. The rest are hands, the top and the outer layer (pixar-body's).
  - Stills are in `<M>/pixar-face/`: `ex2/felix`, `ex1/june` (the expressions), `vis1`, `vis2` (the visemes).

- `161d5264`: **the creases, broad and soft** (`WRK_*`, about 3× wider). Each side's weight blends across the middle, and the knit's pull to the middle stops at the middle (crossing it, the sides folded over into a hairline up the forehead).

## Window 3 (2026-10-18, 02:00-07:00 UTC)

- `76097ac1` (+ pixar-body's `13562a80` in character.ts): **one neck.**
  - The head has no neck stub (`NECK_JOIN.stub` false). The neck piece rises into the head (`top`, `topR`) and is skinned between the neck and head bones (`blend`), so where it enters the head's underside (a clean crease, the jaw line over the throat) never moves on the head. Checked: its top stays inside the head at every turn (`<M>/pixar-face/neck/cover.mts`), 06's head turns QA clean for the neck.
  - Its shade under the head is baked, `toyShade` (materials.ts), and it takes no shadow map (the chin's texels drew a jagged wedge down the throat). Its occlusion is smooth in the distance to the head (`ao`, `aoFade`).
  - Tried and dropped: a fillet from the neck onto the head (cut where it lies on the head's skin, its edge sparkled and opened a crack onto the inside of the neck).
  - Skin colour (materials.ts): Felix's "pewter/lavender" band under the jaw was the moon's blue DIRECT light on the strip the lamp doesn't reach (found by zeroing the light terms). `SKIN_COOL` brings a cool direct light on skin back toward the skin's hue; `SKIN_WARM` (the predecessor's patch) for the indirect; `STUBBLE_UNDER`, `SKIN_UNDER_SPEC` where the skin faces down; `JAW_UNDER` (sculpt-face.ts) shades the jaw's underside.
  - The brow bridge (critic r6, 16 31.4-32.1): `BROW.bridge` (browDown squeezed a crease across the bridge) and the knit's creases as bells (`WRK_KNIT_W`).
- `b64878a7`: **the neck round and graded** (the director: "a paper cutout"): `NECK_ROUND` darkens it toward its sides as they turn from the lens (its toyShade carries a +2 mark), the occlusion deepest at the crease and fading over 4 cm.
- The r6 "grey slab" on Felix's temple in the rub is the hand's cast shadow (keeper softened the pendant's shadow); the r6 "mouth interior under the jaw" (19) was the old stub and the pewter band.
- `2255fefd`: **the mouth in the scenes rounds, and the lids fold.** lipsync.ts is mine since window 3 (the director moved it from pixar-acting; keep `lipsyncAt`'s signature and return shape, acting uses `jaw` for its press between words).
  - lipsync.ts: `ROUND` (rounded shapes spread into their neighbours, the jaw opens less under them), `JAW_OF` and `GAIN.emph` up, magic-e long vowels, open or r-led u and r-coloured vowels round, a word-initial y is a glide.
  - face.ts `ROUND_OVER`: a rounded mouth cancels the smile's corner pull and stretch; an open jaw evens the one-sided corner channels (the torn wedge, 16 23.54).
  - sculpt-face.ts `LID_FOLD`: the lid shells' occlusion takes the face, the face's takes the eyes; lid material aoAlb 0.45 (face.ts). The lids read less like discs.
- `b10daa5b`: **an open rounded mouth is an oval**: `ROUND_OVER.corners` (the corners down a little when rounded and open) and `FUNNEL.oval` (the funnel parts the lips on an ellipse). The point at the lower lip's middle is smaller, not gone.
- QA this window: 06 skin-through/self/penetration (the head-turn case) clean for the neck; 16 lip-cross/teeth-through/lid-through/iris-hidden 0 issues at 2255fefd. Keeper's skin parity at d4f17561: lamp-lit cheeks barely moved; SKIN_COOL dimmed the dawn faces ~11%, keeper compensated (17368a08).

- `7184c1a2` (after the 04:00 pause, the window extended): **a visible F/V.** "Fine." starts at 82.17 (01), not 82.06: the critic's frame was before the F. During the F the jaw was already dropping into the "i". Now the jaw channel is held near shut while F/V is on (lipsync.ts `FV_JAW`; only the channel: the `jaw` lipsyncAt returns stays as spoken, or acting's press between words closes the lips), the bite holds `LIPS.fvMin` 0.1 s, FV's upperLipRaise 0.95. Before/after: `<M>/pixar-face/fv2/fv.png` (82.14-82.22).
- `bf4d6724`: `ROUND_OVER.corners` 0.4 -> 0.65: the lower lip's middle point smaller again (`<M>/pixar-face/oval/sc3.png`).

## The next gaps, in order

1. **The point at the lower lip's middle** on open rounded vowels (smaller since b10daa5b). Its cause: the jaw's lower-lip drop (`JAW.ell` profile, faceFields' jawMask) is compressed when the pucker draws the corners in, so the lip's middle drops most; `ROUND_OVER.corners` and `FUNNEL.oval` only soften it. Next: a pucker-and-jaw corrective that drops the lower lip's sides (a new channel, or a shaped field in lipPucker that only shows with the jaw).
2. **The neck's top in profile** (seen in the lab at t 40, `<M>/pixar-face/prof/b40.png`, after 76097ac1): from the side, the neck under the jaw and ear reads as a dark brown collar band (the baked shade and occlusion near the head, `NECK_JOIN.shade`/`ao`, strongest where the head's underside is close behind the jaw). Lighten them toward the back of the neck (weight by the normal's z), and check the front views stay graded.
3. **June's eyeball past her cheek line in profile** (critic r6, ada_fg.jpg): the eye sits `proud` 0.22 r out of the face (rig.ts ADULT_EYE). An orbital fill behind the outer eye corner, or a smaller `proud`, checked in the lab's profile (t 40-59) and three-quarter (20-39).
4. **The brows bend more** on the inner and outer keys at the same channel values (`BROW.innerUp`, `sadDrop`, `outerUp`; the director: they slide and rotate as one shape).
5. **The jaw and chin plane** in three-quarter: the mouth slides onto a jowl with a hard dent at the near corner (01-june-my-job_land x820-940 y640-680; `CORNER`, `APPEAL.jawCut`).
6. **The goggle lids**: still visible shells; next would be a socket rim in the head sculpt so the shells' edges tuck under skin (the eye is proud of a convex face, no socket: the shell meets the face in a circle of radius ~0.74 r).

## How to check (window 3 additions)

- Mouth close-ups at the critics' moments: `<M>/pixar-face/lips/run.sh <out>` (cameras in `lips/cams.txt`; `SIDES="a:5191"` for after only).
- The neck: `<M>/pixar-face/neck/cover.mts` (does the neck's top stay inside the head at every turn), `shape.mts`, `aoprobe.mts`; the throat close-up camera in `neck/` renders (01 94.19 FELIX, 01 40.5 JUNE).
- Debugging a colour on the skin: zero one light term at a time in materials.ts' lights block (the pewter band was the direct light, found that way).

## Parked at the 23:00 UTC wrap-up (window 2; the neck items below are DONE in window 3)

- **The neck is mauve in shadow** (critics r3, r4; keeper measured it: hue 348° against the cheek's 16°, at 16 24.04). It's the light: the neck sits in the head's shadow under a blue room.
  - Tried: `<M>/pixar-face/wip/skin-warm.patch` (a `TOY_SKIN` define; the indirect diffuse on skin pulled to its own hue, `SKIN_WARM`). It barely changed it.
  - So the blue also comes from the specular, the clearcoat and the sheen reflecting the room. Next: warm or damp those on skin where it's occluded or shadowed (e.g. scale `indirectSpecular` and the clearcoat by the AO, or tint them toward the albedo), or ask keeper for a warm under-chin bounce.
  - Measure against keeper's crops `<M>/pixar-keeper/neck16.png` and `neck01.png`, then have keeper re-run skin parity.
- **Stripes under Felix's jaw and on his throat** (critic r5: 01-june-enters still; the port strip at 94.19). pixar-body says they're in `neckField` (sculpt-face.ts, mine).
  - The close-up: `<M>/pixar-face/throat/book-01_0094.190.png`, a free camera from `tools/headpos.mts` (`DIST=0.7 TY=-0.12 DY=-0.1`).
  - The diagnosis: under the jaw, the head's neck stub (`headUnder`'s cone, radius 1.03→1.0 × neckR) and the neck piece (`neckField`, 1.0→0.97 × neckR) run parallel about 1 mm apart, so they interleave in stripes. The stub's end makes June's U seam.
  - The fix to try: make the two surfaces cross at an angle, not run parallel. Taper the stub inside the neck piece quickly below the jaw (e.g. 1.03 × nr at y −0.01, down to 0.85 × nr at −0.04): the change is then one clean line, ideally hidden in the jaw's shadow. Then match the shading across it (the neck piece's AO and colour against the stub's).
  - Check head turns at 06 2.9 and 7.5 s (the old note: the stub's foot swung out through the shirt).
  - Tried at the wrap-up and parked: `<M>/pixar-face/wip/neck-stub-taper.patch` (`NECK_STUB`: waist 1.03 × nr at y −0.006, foot 0.8 × nr at −0.045). It's worse: the stub becomes a bulb under the jaw, wider than the neck piece, with a step below it (`<M>/pixar-face/throat2/`). Also tried the other way round: the neck piece's top at 1.07 × nr, over the stub. Far worse: the two interleave in stripes all over the throat (`<M>/pixar-face/throat3/`). The neck piece rides the neck bone and the stub rides the head, so whenever the head turns they cross in a pattern; no radius makes two near-coincident surfaces safe.
  - Next, structurally: keep the stub at least 3 mm clear of the neck piece wherever it shows, with its end inside the collar. Or make the visible neck one mesh: the neck piece alone from the collar up into the jaw, with the head carrying no stub below the jaw's underside, and the junction hidden by the jaw's own overhang (`APPEAL.jawCut` gives it one now). Check head turns (06 at 2.9 and 7.5 s) and skin-through.
- **June's neck seam at the chest:** the head's neck stub ends in a U on the neck piece.
- **The lid discs** (the director at 5bcf6773): each lid shell shows its round outer edge as a skin-coloured disc round the eye (smile, laugh, angry, tired, skeptical). Blend the lids into the cheek and brow: maybe fade the lid's outer rim into the skin (an alpha or AO edge), shrink the shell's reach, or let the face skin cover the shell's edge.
- **The facepalm** (16, 45.8 and 46.25; critic r5, a MUST-FIX) is penetration, not draw order. No face material changes depthTest or renderOrder. The proud eyeball comes out through a palm laid on the face, and the fingertips go into the open mouth. Reported to main for pixar-acting / pixar-body (the hand's target sits about 1 cm off the face). Crops: `<M>/pixar-face/palm/pair.jpg`.

## Window 2's next gaps (superseded by window 3's list above)

1. **The neck** and **the lid discs** (above).
2. **The visemes in the scenes are pixar-acting's** (amplitude, "AI", mouthClose, the lead). I've told them the channel changes.
3. **The eyes** (row 4): a cornea highlight, a wet line on the lower lid, the lids' shapes (heavy-lidded subtext).
4. **The teeth:** a gum line and softer ends. The modiolus bulges look lumpy on a pucker (`CORNER.mod`).

## How to check

- **My worktree:** `<M>/pixar-face/wt`, with vite on `:5191` (`npx vite --port 5191 --strictPort --host 127.0.0.1` from inside it).
  - Sync it with `git -C <wt> fetch`, then save my edited files, `git checkout -- .`, `git checkout --detach origin/main`, and copy them back. A checkout refuses while my files differ from the new HEAD's.
  - Render against it with `--base http://127.0.0.1:5191`.
- **Offline tools** (`<M>/pixar-face/tools/`, run from inside the worktree with `npx tsx ../tools/<x>.mts`):
  - `lipx.mts [id] [res]`: keeper's lip-cross check, emulated. `RAND=200` fuzzes it.
  - `chin.mts`: the jaw against the lower teeth.
  - `bag.mts <id> dy dz ry rz rx`: the mouth's bag inside the head.
  - `headpos.mts <video> <ACTOR> <t,…>`: a free camera in front of a face.
- **Keeper's lip view:** `npx tsx tools/toyqa/lipview.mts book-01 22,39.8,101.6 <out> --base http://127.0.0.1:5191`.
- **The lab:**
  - The expressions: t 0–9, with `--q '&who=felix'`.
  - The visemes: t 10–19, with `--q '&fov=10&dy=-0.085'`.
  - The corners: `&fov=6&dy=-0.1&dx=0.04`.
- **QA:** `npx tsx render/toy-qa.ts --video book-NN --out <dir> --crops 0 --base http://127.0.0.1:5191 --jump 0 --kinds skin-through,cloth-through,iris-hidden,teeth-through,lid-through,lip-cross,penetration,self`. That's about 20 minutes for 01, 8 for 14 and 10 for 16.
