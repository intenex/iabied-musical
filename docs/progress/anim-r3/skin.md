# anim-r3 · skin (r3-skin)

June's and Felix's skin, lips and mouth interior. Owner of `src/cinema/look/toy/materials.ts` (the `vinyl` material's
skin, face, lip, mouth-inside, teeth and tongue media). Read `brief.md` first.

## RESUME HERE

**State (2026-11-14 05:40 UTC):** all landed on `anim-r3` for June and Felix, on r3-face's human head, r3-hair's strands
and stubble, r3-eyes' lids and r3-light's key: the skin shading, the colour zones, the lips, the mouth's inside, the teeth
and the tongue, re-fit to the new head, with the director's three reviews and the integration check's two skin items
(the goggle lids' tone, the neck's step) applied. The page's console is clean in book-01, 05, 12, 16 and 19 (every skin
variant compiles). Ada and Okafor ride the same shader on their toy heads with their own `SKIN` rows: not tuned (the
director: June and Felix only), checked drawn and sane in 16 and 19.

**Landed** (`git log --oneline -- src/cinema/look/toy/materials.ts`)
1. the skin shading: diffusion, penumbra tint, light through thin flesh, zones, lips, the oily lobe, pores, `SKIN[who]`.
2. the first tune (calmer transmission and gloss), `&toydbg=8..11`, this note.
3. lips, teeth, tongue, the mouth's inside: coral-rose lips for June and near-skin lips for Felix that stay warm under a
   cool light; the teeth's lip shadow, dark ends and translucent edge; the tongue's root and groove; the inside's falloff.

4. the re-fit to the human head (r3-face's `HEAD2`) and the director's review at 9f33c618: `SKIN.june.tone` 0xdfa585 and
   `SKIN.felix.tone` 0xd0946b (were 0xd6966c, 0xc98656: a sunburn under the warm key), `SKIN_SCATTER` (0.3, 0.15, 0.08)
   (was 0.5, 0.2, 0.07), `SKIN_PENUMBRA`, `SKIN_KEY_SCATTER` and `SKIN_AO_TINT` at half their colour, `SKIN_THRU` 0.2 (was
   0.55: June's ear glowed), `SKIN_KEY_WRAP` 0.2 (the exposure key's wrap on skin, was 0.3: the shadow side now falls off),
   the flush lower (`SKIN_FLUSH_*`), `uSkinEye` (the eye's opening from `HEAD2.eye`) for the under-eye, the cheekbone and
   `SKIN_LID_CLEAR`, the forehead's oil band lower (over the brows).

5. cool light on the lighter tones: skin keeps more of its own hue under a screen's glow (`SKIN_GLOW_HUE` 0.6; June went a
   pale pink-mauve by the laptop, 12 at 28), the lips lose less of that glow (`LIP_GLOW_CUT` 0.35: at 0.7 they read as
   lipstick there), June's lip a touch softer (0xb85a56 at 0.8). `SKIN_COOL` stays 0.7 (0.5 tried: June greyed at 12 30).

6. a softer sheen: `SKIN_BASE` (the base lobe's roughness at least 0.58, specular intensity 0.75), `SKIN_COAT_OIL` 0.2 and
   `SKIN_COAT_ROUGH` 0.48 (were 0.32, 0.4). The thin pale streak down the side of Felix's nose at 01 17 is the cool rim
   light's diffuse on a tight form (it is there with `&toyskin=off` too), not the skin's gloss: r3-light's, or the nose's.

7. the director's review 2 (at 86140509) and r3-lips' two asks:
   - June a light warm tan again, not grey-pink: `SKIN.june.tone` 0xe0a37c (was 0xdfa585), the flush a peach
     (`uSkinFlush` 1.09, 0.74, 0.67; cheeks 0.5, nose 0.42), the cool zones at half (`SKIN_COOL_UNDER` 0.15, `SKIN_COOL_JAW`
     0.1, `SKIN.june.cool` 0.6), `SKIN_COOL` 0.8 (more of a cool lamp comes back warm).
   - the eye sockets: the baked occlusion round the eyes and at the nose's root gives back half (`SKIN_SOCKET_LIFT`; the
     fragment's occlusion is now `toyAO`), and 0.85 right round an opening (`SKIN_LID_AO_LIFT`: the lid shells carry no
     such occlusion, so the face beside them was darker: June's laugh at 19 51). Felix's frown at 16 31 no longer reads
     as dark hollows.
   - the speck under the nose's tip: a nostril's hollow and a soft reach round it are dark and take little light
     (`uNostrilC`, `uNostrilR` from `HEAD2.nose.nostril`; `SKIN_NOSTRIL_COL`, `SKIN_NOSTRIL_DARK`, `SKIN_NOSTRIL_REACH`).
     It was the hollow's far wall lit by the unshadowed key and fill, not a highlight.
   - r3-lips: the tongue's highlight at a quarter (`TONGUE_SPEC`), the mouth's inside near black through a sealed pucker
     (`MOUTH_IN_SEAL`).

8. a compile fix (af764ecb5): the oily lobe's two lines are inside `#ifdef USE_CLEARCOAT`. r3-eyes' new lid shells are a skin
   with `coat: 0` (face.ts `lidM`, `LID_TONE2`): three then defines no clearcoat fields, the program failed, and the lids
   were not drawn from that change until this fix (r3-cloth read the console error). With the lids drawing, `LID_TONE2`
   reads darker than the face round it (r3-eyes told: see Asks).

9. the director's review 3 (at 1812d238): June's lips a soft natural rose only a little deeper than her skin
   (`SKIN.june.lip` 0xcc7a6e at 0.65; Felix's nearly skin, 0xb9735a at 0.45), the darkening by the lip line thin and light
   (`LIP_INNER` 0.12 over `LIP_INNER_W` 0.003: at 0.3 over 0.0065 it covered a thin lip's whole height), a pucker barely
   deeper (`LIP_PURSE2`, `LIP_PURSE2_DEEPEN`), lighter corners (`SKIN_CORNER`), and the teeth shaded from their own biting
   edge toward the gum (`TEETH_LIP_SHADE` is now measured in from the edge: off the lip line it darkened the edge itself
   once r3-lips lowered the teeth, and a slightly open mouth was one dark shape with brown teeth).

10. the integration check's must-fix 1, the goggle lids (my side of it; `docs/progress/anim-r3/qa.md` row 1): a lid shell
    is a dome over the eyeball and was lit as a dome, so it read paler or deeper than the socket round it. `asLid(lidM)`
    (one line in face.ts after `lidM.vertexColors = true`, marked `// r3:skin`) sets `TOY_LID`: the shell's shading normal
    turns `LID_FLAT` 0.7 of the way to the eye's forward axis, about the face's own normal there, so the shell takes the
    light the face round it takes. On the face, the rim of an eye's opening is matt (`SKIN_RIM_MATT` 0.9: the fold's tight
    edge drew a pale hard line) and the occlusion's lift right round the opening is 0.5 (`SKIN_LID_AO_LIFT`, was 0.85).
    **r3-eyes: nothing of yours is changed or reverted** (`LID_TONE2`, the coat of 0.02, the vertex colours stand): with
    the flattened normal the shells could take the face's own sheen and roughness again (the pale crescents that made you
    matt them came from the dome's grazing edge). What is left of the oval is the shell's own edge and fit (yours), and
    the shells take no shadow map (`receiveShadow = false`, face.ts) while the face does.

11. the integration check's neck step: the neck and the bust under it (both carry the neck's mark on `toyShade`) give back
    0.8 of their baked occlusion (`SKIN_NECK_AO`): the two meshes' bakes differ where they cross, and the bust came out a
    deeper orange with a hard edge across the base of June's neck (05 at 36, 19 at 54). One tone now. The proper fix is in
    the bake (sculpt.ts `bustGeo`, r3-body's): if the bust's occlusion is made to meet the neck's, bring this back down.

**In flight:** nothing uncommitted.

**What is left, ranked** (the exact next step is the first)
1. **A slightly open mouth still reads as a dark slot** (01 at 41). The lips are right now (a soft rose, a thin line);
   the dark is the opening: the upper teeth are in the mouth's shade there. Mine: `MOUTH_INNER_KEY` 0.5 (how much of the
   exposure key the teeth and tongue lose inside the mouth; 0.3 tried: the teeth at 41 barely lighter, so it is not the
   lever, left at 0.5) and `TEETH_LIP_SHADE`. Not mine, and the lever: face.ts
   `MOUTH_SHADE` / `TEETH_SHOW` (the run-time darkening of the teeth by how open the mouth is; r3-lips). Check a laugh
   (19 at 50.6, 09 at 32) after: an earlier round's teeth glowed as a white bar.
2. **June's nose tip goes mauve on its shade side** under r3-light's cool rim (01 at 41), and the rim draws a thin pale
   streak down the side of Felix's nose (01 at 17; there with `&toyskin=off` too). `SKIN_COOL` is 0.8; 0.9 would bring
   more of it back warm, or the rim comes down on faces (r3-light).
3. **Form**: the shade side of a face is warm brown, not the reference's cooler tone (ref_030). `SKIN_COOL` and
   `SKIN_WARM` hold cool light off skin on purpose (the brief: no grey, green or lavender; 0.5 tried, June greyed in 12).
   A stronger key against the fill is r3-light's.
4. **Ada and Okafor**: `SKIN.ada` (a child: more flush, almost no oil; her tone is June's now) and `SKIN.okafor` (darker,
   older: less flush, a deeper lip) on their toy heads; when they get human heads the zones follow `HEAD2` by themselves.
5. **The sculpt's limits in an extreme close**: the teeth are one band (no single teeth) and the tongue shows meshing
   rings under a highlight (dimmed now, `TONGUE_SPEC`). sculpt-face.ts.
6. Light through the ears is a faint warm rim by the director's word (`SKIN_THRU` 0.2); with a real back light on a
   profile it could go to 0.3.

**How to verify**
```bash
B=http://127.0.0.1:5454
npx tsx render/frames.ts --video book-01 --at 30,41,46,84 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-01 --w 1080 --h 1920 --at 41,46,84 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-12 --at 10.5 --out <dir> --base $B --q '&toysamples=4'      # blue moonlight, the laptop
npx tsx render/frames.ts --video book-16 --at 24 --out <dir> --base $B --q '&toysamples=4'        # warm lamp, Okafor
npx tsx render/frames.ts --video book-19 --at 60.2 --out <dir> --base $B --q '&toysamples=4'      # dawn, Ada
# the mouth close (r3-lips' lab): rest, FV, AH, EH, EE, OO
npx tsx render/frames.ts --lab look-toy-lips --video easy-3d --at 0,3,4,8,9,11 --w 640 --h 480 --out <dir> --base $B --sheet --q '&who=june'
# A/B: add &toyskin=off (every feature at 0: near the old vinyl skin) or &toyskin=scatter:0,thru:0,zones:0,oil:0,pores:0,lips:0,tone:0
# look-dev: &toydbg=8 zones, 9 thin flesh (r) / a nostril (g) / an eye's surround (b), 10 the albedo, 11 the lips' gloss / the coat / the roughness, 3 toyShade (r) and the occlusion as used (g)
```
**Always look at a whole frame after a GLSL edit, and after another builder changes a skin material's options.** A skin
material that fails to compile draws nothing and prints nothing in `frames.ts`: the neck, arms and hands, the face or the
lids just vanish (the browser console has "program not valid"). It happened twice here: a `#define` under `TOY_FACE` used
by all skin (caught before landing), and the oily lobe writing `material.clearcoat` on a skin built with `coat: 0` (landed;
fixed at af764ecb5). Every skin variant must compile: with and without `face`, `hand`, a coat, a sheen. Anything that
reads `clearcoat*` or `sheen*` goes inside `USE_CLEARCOAT` / `USE_SHEEN`.

Evidence kept in `~/code/iabied-musical/out/r3/skin/`: `base/` (before: the vinyl skin on the old proportions, book-01 at
30, 41, 46, 84), `lips0/` (the mouth before, the lips lab), `c1/` (the first fit on the human head: the "sunburn" the
director's first review flagged, book-01 at 41, 46, 84), `final/` (the landed state at 19c4750d5: book-01 at 17, 41, 60,
84 and 9:16 at 41, 60 in `final/v`; book-05 at 36; book-12 at 10.5, 28; book-16 at 24, 34; book-19 at 51, 54).
`px.sh <image> <x,y>...` prints a patch's mean colour.

## What the skin is (all in `materials.ts`, medium `'skin'`, the define `TOY_SKIN`)

| feature | constants | switch (`&toyskin=`) |
|---|---|---|
| **Diffusion**: every punctual lamp wraps past the terminator further in red than in green and blue; the falloff is `((n·l + w) / (1 + w)) ^ (1 + w/2)` per channel | `SKIN_SCATTER` (the reach per channel), `SKIN_SCATTER_THIN` (more on thin flesh) | `scatter:0` |
| **Penumbra**: a cast shadow's edge on skin comes back red first | `SKIN_PENUMBRA` (the shadow's power per channel) | `scatter:0` |
| **The exposure key** (look.ts's made-up lamp) takes the same shift where it wraps | `SKIN_KEY_SCATTER` | `scatter:0` |
| **Occlusion tint**: a crease goes warm red-brown, not grey (albedo and indirect) | `SKIN_AO_TINT` | `scatter:0` |
| **Light through thin flesh** (ears, the nose's wings, fingers) from a lamp behind: deep red, gated by that lamp's shadow map read `SKIN_THRU_BIAS` nearer the lamp (the flesh's own thickness passes, a head in the way doesn't) | `SKIN_THRU`, `SKIN_THRU_COL`, `SKIN_THRU_WRAP`, `SKIN_THRU_BIAS` (TS const) | `thru:0` |
| **Zones** painted in rest space: flush (cheeks, nose tip, ears, chin; knuckles and fingertips on a hand), deeper warmer eye sockets, cooler under-eye and jaw, a lighter forehead, a slow hue mottle, a pinker palm | `SKIN_FLUSH_*`, `SKIN_SOCKET`, `SKIN_SOCKET_TINT`, `SKIN_COOL_*`, `SKIN_FOREHEAD`, `SKIN_MOTTLE`, `SKIN_PALM`, `uSkinFlush` | `zones:0` |
| **Beard shadow** where stubble grows (Felix): cooler and darker, no painted dots (the hairs are r3-hair's) | `SKIN_BEARD_TINT`, `SKIN[who].beard`, `.beardDots` | `zones` doesn't switch it; set `beard: 0` |
| **Lips**: `SKIN[who].lip` at `lipAmt`, darker by the line where they meet, lighter on the lower lip's middle, a moist highlight on the lower lip | `LIP_INNER`, `LIP_INNER_W`, `LIP_LOWER_MID`, `LIP_UPPER`, `LIP_CREASE_*`, `SKIN_LIP_COAT`, `SKIN_LIP_ROUGH`, `LIP_ENV` (less of the room in their coat), `LIP_COOL` and `LIP_GLOW_CUT` (warm under the moon and a screen) | `lips:0` |
| **Teeth** (medium `'teeth'`, `TOY_TEETH`): the upper lip's soft shadow toward the gum, the row going dark toward its ends, a slightly translucent biting edge | `TEETH_LIP_SHADE`, `TEETH_SIDE`, `TEETH_SHADE_COL`, `TEETH_EDGE_W`, `TEETH_EDGE_COL` | none (set the amounts to 0) |
| **Tongue** (medium `'tongue'`, `TOY_TONGUE`): deeper toward its root, a faint middle groove, a fine grain in closes | `TONGUE_ROOT_COL`, `TONGUE_GROOVE` | none |
| **The mouth's inside**: the falloff runs the bag's whole depth, a dark warm red near, near black at the back | `MOUTH_IN_NEAR`, `MOUTH_IN_DEEP`, `MOUTH_IN_REACH` | none |
| **Specular**: the base lobe is the broad sheen (rougher than the vinyl's, a skin's reflectance); the clear coat is the oily lobe, faint everywhere and stronger on the oil zones (nose bridge and tip, a band over the brows, cheekbones, chin) | `SKIN_BASE` (TS), `SKIN_COAT_BASE`, `SKIN_COAT_OIL`, `SKIN_COAT_ROUGH` | `oil:0` |
| **Pores**: a dimpled bump that is gone once a cell nears a pixel (closes only); the vinyl fleck is off on skin | `SKIN_PORE_GRAIN`, `SKIN_PORE_H` | `pores:0` |
| **Tone** per character: `SKIN[who].tone` re-tints the wardrobe's skin colour (rig.ts `FACE.skin`), so the lids keep their shade | `SKIN` | `tone:0` |

`SKIN` (exported) holds each character's numbers: `tone, flush, cool, lip, lipAmt, oil, beard, beardDots`.

**Where the zones come from:** `skinUniforms()` reads `FACE[who]` (rig.ts: `nose`, `ear`, `cheek`) and `faceAnchors(who)`
(sculpt-face.ts: the nose's tip) and the face's existing uniforms (`uEyeGeo`, `uBrowGeo`, `uMouthLine`, set in face.ts).
No hard-coded coordinates: a re-sculpt that moves the anchors moves the zones. A hand's joints and tips come from
`hands.ts` (`handBindJoints`, `bindCapsules`).

**What stays from earlier rounds** (the critics' fixes; don't remove): `SKIN_COOL`, `SKIN_WARM`, `SKIN_UNDER_*`,
`NECK_ROUND`, the baked `toyShade`. The diffusion runs before them, so a cool lamp still comes back in the skin's hue.

## Hooks in files I don't own (all marked `// r3:skin`)

- `character.ts` `look()`: `who: id` on every `vinyl()` call (one word), so a skin finds its `SKIN` row and anchors.
- `face.ts` `skinMaterials()`: `asLid(lidM)` after the lid material is made (one line, and `asLid` in the import).
- `face.ts` `teethM`, `tongueM`: `medium: 'teeth'` and `medium: 'tongue'` in place of `'plain'` (two words).
- `character.ts` hands: each hand gets its own skin material, `look(W.skin, { hand: mir ? -1 : 1 })`, pushed to
  `skinMats` (three lines), so knuckles, fingertips and thin fingers can be painted in hand space.

## Frame cost

1080p at `&toysamples=4`. At the first landing (the old heads), book-01 46-46.5 and 84-84.3: 250-320 ms a frame with the
skin, 200-300 ms with `&toyskin=off` (the baseline before this round: 240 ms at 46). On the final state (the human head,
strands, the new cloth; the machine shared with nine other builders), book-01 46-46.7: 490-730 ms with the skin, 520-660
ms with `&toyskin=off`: the skin's share is inside the noise, under 10%. It adds one more shadow-map read per shadowed
lamp on skin, a few noise reads, and 19 small exponentials on a hand.

## Judged against the reference

- `ref_030`, `ref_073` (June, close) against book-01 at 41, 46 and 60 and book-19 at 51: a light warm tan with a peach
  flush on the cheeks and nose tip, soft lips a little deeper than the skin with a gentle highlight on the lower one,
  off-white teeth in an open mouth, a dark warm inside. Short of it: the reference's shade side is deeper and cooler, its
  nose and cheeks a touch pinker, and its slightly open mouth shows light teeth where ours is a dark slot (item 1 above).
- `ref_017`, `ref_053` (Felix) against book-01 at 17 and 84: a deeper warm tan (lit cheek 196,127,83 against the
  reference's 238,156,100: the same hue, a stop darker, the exposure's), lips nearly skin, r3-hair's stubble over a cool
  shadow. The ear is warm, not a lamp.
- Cool light: book-12 at 10.5 and 28 (the moon, the laptop): both faces stay a warm tan, the lips a natural rose; no
  grey, green or lavender. Hands and neck match the face in 01 at 41, 60 and 84 and in 9:16.

## Asks

- **r3-light:** the reference's faces have a stronger key against a deeper, slightly cooler shade (ref_030: lit cheek
  229,164,113, shade 128,63,48; ours 227,164,117 and 117,59,31). The skin now holds its colour in shade, so a higher
  key-to-fill ratio on faces is safe. A soft rim from the window side would show the new transmission on ears.
- **r3-face:** keep `FACE[id].nose`, `.ear`, `.cheek`, `faceAnchors().nose` and the uniforms `uEyeGeo`, `uBrowGeo`,
  `uMouthLine` meaning what they mean now (or tell me): the zones read them. Keep the `lipc` attribute on the face mesh.
- **r3-eyes:** the skin has no socket darkening any more (removed at 17be4e6f) and no zone right round an eye's opening
  (`SKIN_LID_CLEAR`), and the face's baked occlusion there is lifted (`SKIN_LID_AO_LIFT` 0.85), so the face beside a lid is
  plain skin. `LID_TONE2` (k 0.84, warm 1 / 0.9 / 0.82) was set while the lid shells were not drawing (the compile bug
  above) and against the old sockets: now that they draw it reads darker and browner than the face (June's blink in the
  face lab, 19 at 51). It wants about k 0.95-1.0, warm 1. The lids take `SKIN[who].tone`, the diffusion and the key as the
  face does (medium `'skin'`).
- **r3-hair:** Felix's painted stubble dots are off (`SKIN.felix.beardDots = 0`); a cool shadow stays under where the
  stubble grows (`SKIN.felix.beard`). Okafor keeps his painted grey dots until he has hairs.
