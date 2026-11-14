# anim-r3 · hair (r3-hair): June's and Felix's hair as strands

## RESUME HERE

**Latest (2026-11-14 07:05 UTC): read the "hair3" section at the end first** (the soft hairline, the stubble as a blended
shade, June's fringe in broad lifted locks, the dim rooms' lift). What is left is ranked there.

**State (2026-11-14 05:15 UTC, the round's wrap-up):** June's and Felix's hair are strands, Felix has stubble as hairs;
all landed on `anim-r3` (last: `1812d238d`). Checked on the new heads (r3-face's, landed mid-round) in book-01 (17, 30, 41,
46, 60, 84), book-16 (24, 33.7), book-19 (51, 60.2), 16:9 and 9:16, from behind, above and the side of each head (no bald
patch), and frame by frame in two clips (Felix's single at 36.4-38.6, June's walk-in at 1.0-3.2: no sparkle or crawl; the
knot lags and settles on her steps). Ada and Okafor keep their sculpted shells (the director's call: June and Felix only).

**What landed** (in order)
- `b56882071` the strand system and a first June and Felix.
- `36836e088` near-black June, very dark brown Felix, a bigger knot, Felix's lifted tousled locks, an irregular hairline.
- `7a023c0f0` Felix's stubble; his quiff grows up off the hairline.
- `8cb7b6ad8`, `1e2b1ca33` June's fringe as a sweep; the stubble thins with distance; this note.
- `f59f91b80` (the director's review 1) June's fringe as fine tapered wisps ending above her right brow; her hairline
  measured off the face (`JUNE_HAIRLINE`); Felix's tallest spikes softened.
- `ac114c108` June: a sideburn in front of the ear (no bare temple), loose wisps of a few hairs, a clean cap edge.
- `6b4678f27` Felix's hairline rides the face's own brows, ears and skull (it sat across the new head's ear).
- `7895fe1f8` (the director's review 2) June's hair one near-black tone with warm highlights only where the light
  catches it; the fringe a soft swept lock of finer strands (no comb teeth); a rounder, messier knot with more ends out.
- `1812d238d` one soft lock and a wisp by each ear, fewer curling nape wisps, the room's light on the hair's dark side.

**What the two reviews taught (so nobody repeats it)**
- The highlights are Kajiya-Kay lobes with no normalisation, summed over a dozen lights: at `specA` 0.016+ / `specB`
  0.008+ they laid an even mid-brown over hair drawn UP over the skull (a top light catches it) and none on a fringe that
  hangs DOWN (black). With them off the hair is a black silhouette. So: `HAIR_LOOK.specA` 0.0075, `specB` 0.0035, `area`
  0.4 (the area lights' share), `kk` 0.15, and the albedo (`HAIR_COLOR`) carries the tone; `amb` 7 lifts the dark side.
- A lock that tapers to a point (`r1` much smaller than `r0`) with equal strand lengths reads as a comb tooth. A soft
  fringe keeps its width to the tip (`r1` about 0.7 `r0`), varies strand lengths (`cut` 0.6) and thins each strand.
- A thin strand drawn as a full lock's worth of hairs on one line reads as a wire: the `wisps` layer has 5 hairs a guide.
- The hairlines must be measured off `rig.ts FACE` (brows, ears, skull), not written as heights: the head changed twice
  this round (`JUNE_HAIRLINE`, the `fit` in `felixHairline`).

**Files**
- `src/cinema/look/toy/hair.ts` (new): the strand system. `makeScalp` (the head by query), `Groom` / `Layer` / `Guide`,
  `buildStrands` (lens-facing ribbons, built in the meshing workers as piece `strands`), `strandMaterial` (vinyl's hair
  medium patched: two Kajiya-Kay highlights along the tangent, wrapped diffuse on the lock's normal, occlusion by depth in
  the lock, a back light through the outline, a minimum width in pixels), `strandMesh`, `capLook`, and the stubble:
  `buildStubble` (short hairs rooted in a skin mesh's triangles, carrying their morph deltas), `stubbleMesh`.
  Constants: `HAIR_LOOK` (every shading value), `HAIR_CAP`.
- `src/cinema/look/toy/hair-groom.ts` (new): the grooms. `GROOMS` (june, felix), `HAIRLINE`, `HAIR_COLOR`, `JUNE_HAIR`,
  `FELIX_HAIR`, `FELIX_STUBBLE`, `stubbleOf`.
- `sculpt.ts` (hair section): pieces `cap` (the dark matte cap under the strands, `HAIR_CAP_GEO`; it casts the hair's
  shadow) and `strands`; `STRANDS_ON`; `PIECES` gives a groomed character `cap` + `strands` instead of `hair`. The old
  shells (`hairJune`, `hairFelix`) are untouched: they are still the hair's volume for the face's baked occlusion
  (`FACE_CTX.hair`) and what `&toyhair=shell` plays.
- `character.ts`: hooks marked `// r3:hair` (two imports; about 17 lines round the hair mesh: the cap takes the shell's
  place and look, the strands' mesh is added on the same lock skeleton, its material joins `allMats`; 9 lines after
  `faceRig.build` for the stubble's mesh, which shares the face mesh's `morphTargetInfluences`).

**Switches:** `&toyhair=shell` plays the old sculpted shells and no stubble hairs. `&toyhide=strands` hides the strands
(the cap alone), `&toyhide=hair` the cap, `&toyhide=stubble` the stubble.

**Follow-through:** the strands are skinned to the same lock bones as the shell was (`follow.ts LOCKS`, unchanged): June's
knot on bone 1, her two loose loops on 2 and 3, the fringe and the ear strands on the sweep (4, weight rising root to tip),
the pulled-back hair on the mass (5, by its height over the scalp); Felix's quiff on 1, his top on the mass (2). Not yet
re-tuned for strands or measured (tools/toycast/follow.mts): the springs are as they were for the shells.

**Next (ranked)**
1. June against ref_030: the reference's fringe has more body (a thick soft swoop off the forehead with a broad warm
   highlight) and longer, fuller face-framing locks; ours is finer and its lower edge still shows a few short pointed
   tips. `JUNE_HAIR.fringe` (`over`, `lift`, `kids`), the fringe layer's `cut` and `r1`, the `ear` layer.
2. The strands cast no shadow of their own (the cap does): the fringe throws no shadow on the forehead. It needs a custom
   depth material that widens the ribbons in the shadow pass (`strandMesh` sets `castShadow = false`).
3. June's knot against ref_045: the reference's has big smooth wound locks with a soft sheen; ours is messier and darker.
4. Follow-through: the springs are the shells' (follow.ts LOCKS, HAIR_MASS, untouched). The knot tips well on the walk;
   the fringe's sweep and Felix's quiff are not yet measured on strands (tools/toycast/follow.mts).
5. Felix: the front hairline is a fairly hard line in his biggest close (the cap's edge under the lifted front).
6. The face's baked occlusion still uses the old shells as the hair's volume (`FACE_CTX.hair`): a little shade remains on
   June's forehead where the old sweep was. A volume from the groom would be truer.
7. Ada (two puffs) and Okafor (close-cropped grey) as grooms: `GROOMS.ada`, `GROOMS.okafor` (not this round).

**How to verify**
```bash
B=http://127.0.0.1:5453
npx tsx render/frames.ts --video book-01 --at 17,30,41,60,84 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-01 --w 1080 --h 1920 --at 41,84 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-16 --at 24,33.7 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-19 --at 51,60.2 --out <dir> --base $B --q '&toysamples=4'
# behind / above / side of June, then Felix (book-01 at 60)
for cam in "-1.2,1.3,0.3,-0.62,1.16,0.06,60" "-0.78,1.85,0.06,-0.62,1.16,0.06,60" "-0.62,1.2,0.75,-0.62,1.16,0.06,60" \
           "1.2,1.35,-0.3,0.64,1.2,-0.03,60" "0.8,1.9,-0.03,0.64,1.2,-0.03,60" "0.64,1.22,-0.75,0.64,1.2,-0.03,60"; do
  npx tsx render/frames.ts --video book-01 --at 60 --out <dir> --base $B --q "&toysamples=4&toycam=$cam"; done
```
Evidence (the main checkout, gitignored): `out/r3/hair/base/` (the helmets before), `out/r3/hair/z/` and `z916/` (the
last landing, with `grid7.png` and `grid8.png`), `out/r3/hair/views2.png` (behind, above, side), `out/r3/hair/four.png`
(June from behind, the closes, the wide), `out/r3/hair/clip/sit.mp4` and `strip1.png` (eight consecutive frames of
Felix), `out/r3/hair/clip2/walk.mp4` and `strip_j.png` (June's walk), `out/r3/hair/jcmp46.png` (June beside ref_030,
mid-round), `out/r3/hair/nospec-cmp.png` (the highlights off and on: why the hair read brown).

## How a groom is written (for a second hair builder)

`hair-groom.ts` `groomJune` / `groomFelix` are the examples. A groom is `{ seed, scalp, layers }`. Each layer is a list of
guide curves (head space, root to tip) plus how a lock of `n` strands is laid round each guide: radius root to tip
(`r0`, `r1`), flattened against the surface (`flat`), strand half-width (`w0`, `w1`), `frizz`, flyaways (`fly`), ragged
ends (`cut`), a floor over the scalp (`minH`), the lock bone and weight (`bone`, `boneW`), and shading (`aoIn`, `aoRoot`,
`round`). Lay every guide with the scalp's queries (`S.dir(direction from the cranium's centre, height)`,
`S.cyl(azimuth, y, height)`, `S.n`, `S.h`), never with fixed positions, so a re-sculpted or re-scaled head keeps its hair.

## Asks
- none yet.

## Cost
1080p stills at `&toysamples=4`, the same frames with strands and with `&toyhair=shell`, steady state (after the page's
first frame), measured at the second landing: June's close at 41: 0.26-0.41 s against 0.24-0.35 s; Felix's single at 84:
0.41-0.53 s against 0.29-0.30 s; the wide at 30 with both: 0.63 s against 0.34 s. So 1.2x to 1.9x, inside the brief's 2x.
The page's first frame (the bake) went from 4.8 s to 5.6 s. June is now about 23,000 strands (about 0.6 M vertices), Felix
about 15,000 plus 10,000 stubble hairs (the fringe's strand count went up after the measurement: not re-timed).
A 2.2 s 720p clip at the film's own sub-frame counts rendered in 2 min 30 s on 3 workers.

## hair2 (r3-hair2): June's scribbles, temple, fringe tips, ropes from behind, the dim films

A short fix-up after the director's and the integration check's reviews. June's groom only (`hair-groom.ts`), plus one
shared shading constant (`hair.ts HAIR_LOOK.floor`). Felix's groom and stubble are untouched.

**What changed**
- **No lone strand over bare skin.** The `ear` lock, the `wisps` layer (the thin fringe strands past the eye's corner and
  the second ear strand) are gone: `JUNE_HAIR.fringe.thin` is 0 and a thin lock is never pushed. The fringe's flyaways are
  down to `fly` 0.004 at `flyR` 1.2 (they left the lock and drew as lines on the forehead).
- **The temple is filled.** `JUNE_HAIRLINE.temple` (0.01) brings the line forward between the fringe's end and the sideburn
  (a bump at azimuth 0.95, 0.18 wide); `JUNE_HAIRLINE.ragged` (0.003) makes it wander from the part to the ear (clean behind
  the ear and at the nape). The cap follows (`sculpt.ts` reads `HAIRLINE`). On top, the new **`temple` layer**
  (`JUNE_HAIR.temple`): 130 short locks a side of 22 fine strands, rooted at random along the line from azimuth `from`
  (0.52, under the fringe) to just behind the ear, combed down and back toward the ear, `len` 0.014-0.03 (about a
  centimetre past the line; `ear` 0.3 of that over the ear), bowing `fwd` toward the face, turning `back` at the tip. On the
  head (no lock bone). Evenly spaced equal tufts read as a braid: the roots, lengths and turns are random on purpose.
- **A finer fringe.** 96 + 42 locks of 64 strands (was 90 + 40 of 46), strands 0.66 the width at the root and 0.28 at the
  tip, the lock keeps its width to the tip (`r1` 0.0068 of `r0` 0.0078), more frizz (0.0034), tips held higher over the
  brow (`over` 0.02-0.04).
- **From behind (book-06 at 18 and 30, book-20 at 6).** The nape's wisps are 18 short soft tufts (0.01-0.028 long, 18 fine
  strands, no taper to a point); the knot's `ends` are shorter, fuller tufts (30 strands, `r1` 0.0065); the two `loose`
  loops are soft wide locks (70 fine strands, `r0` 0.012) and no longer cords.
- **The dim films (book-10, 11, 12).** `HAIR_LOOK.floor` (0.012) and `knee` (0.02): where the lit hair is darker than about
  `knee` in scene-linear luminance, a little of the hair's own warm tone is added, shaped by the depth in the lock, the
  lock's and the strand's tone and the outline's rim, fading out as the hair gets light (`exp(-lum / knee)`), so a normally
  lit scene is unchanged. Shared by June and Felix (one constant). `floor: 0` turns it off.

**Checked** (1080p, `&toysamples=4`): book-01 at 41, 46, 60 (16:9) and 60 (9:16), book-19 at 51, book-06 at 18 and 30,
book-20 at 6, book-10 at 60. Evidence in the main checkout: `out/r3/hair2/base/` (before; `tz2.png` is the temple with
and without strands) and `out/r3/hair2/d/` (after; `grid.png` the closes, `grid2.jpg` 19, 10, 20 and 01 at 46).

**Left (ranked)**
1. The temple's edge is soft but a little woolly in the biggest closes (short curled tufts); the reference has longer
   smooth face-framing locks. A fuller swept lock there needs strands that fade at the tip (the material has no alpha: a
   strand is opaque at `minPx`), or it scribbles again.
2. A small skin gap can show where the fringe's last lock lifts off the temple's tufts (book-06 at 18).
3. The low-light floor was judged on book-10 at 60 and book-06 only: look at 11 and 12 and nudge `floor` / `knee`.
4. Not re-timed: June has about 5,700 more temple strands and 2,300 more fringe strands than at the cost measurement.

## hair3 (r3-hair3): the soft hairline, the stubble as a shade, June's fringe with body, the dim rooms

A short last pass (50 minutes). Files: `hair.ts`, `hair-groom.ts`; hooks marked `// r3:hair3` in `character.ts` (the head's
skin mesh kept in `headSkin`, and 10 lines after the stubble's that add the hairline's baby hairs on the face's and the
head's skin) and `sculpt.ts` (`HAIR_CAP_GEO.inset`: June 0.006, Felix 0.005, was 0.005 and 0.0012).

**What landed**
- `85e33c266` **Felix's stubble is a soft shadow of fine hairs.** `buildStubble` makes a tapered blade a hair (three
  vertices, was a quad); the stubble's material is blended (`strandMaterial({ thin: true, alpha })`: transparent, no depth
  write): a hair thinner than a pixel is drawn at `alpha` x its share of the pixel (`uHairAlpha`, `vHairP.w`) and fades to
  its tip, so in mediums and wides it is an even shade and never dots (the old random drop-out is gone). `FELIX_STUBBLE`:
  `n` 34,000 (was 10,000), `len` 1.1-2.2 mm, `w` 0.19 mm half-width, `alpha` 1.9; the upper edge is a feather (`up`,
  `soft` 0.05, `softLip`, `feather` 1.7), no chin-strap line.
- `f1b85fb1a` **June's fringe has body.** `JUNE_HAIR.fringe`: `lift` 0.021 (was 0.013) and the lift comes at the root;
  `locks` [4, 3] broad locks a curtain, every strand's tip leaning `clump` (0.6) of the way to its lock's tip, gathering
  late (side by side off the root: gathering early drew a row of rolls); the right curtain's last lock goes on past the
  eye's corner and down beside the eye, turning in to the cheekbone (`cheek`: azimuth past the corner, height from the
  eye's, the bow out). Every other lock still ends above the brow. Layer: `r0` 0.0092, `flat` 0.4.
- `fd6f3c233` **A soft hairline (the second checker's first item).** Three causes of the sawtooth, three fixes:
  1. a big lock's round root (Felix's quiff, `r0` 17 mm) reached below the line as a tooth: a lock is now no wider at
     its root than its root is above the line (`groomFelix`, the `r:` of each guide);
  2. the front edge had no hair of its own: `FELIX_HAIR.edge`, 300 small locks of 16 fine strands rooted within 7 mm of
     the line, growing up and back 12-24 mm (layer `edge`);
  3. the cap's edge and the roots met the skin in a line: **baby hairs**, `HAIRLINE_FUZZ` / `hairlineFuzzOf` (June 14,000,
     Felix 18,000 hairs of 5-11 mm, blended like the stubble, mesh name `hairline`): rooted in the skin from `band`
     (13-14 mm) below the line, thinning to nothing there, to `over` above it, combed up and away from the line along the
     skin; the cap is drawn back under them; `FELIX_RAGGED` 0.3 scales the line's wander (1 was the teeth).
- (this landing) **The dim rooms.** `HAIR_LOOK.floorE` (0.18), `floorK` (0.3): the low-light floor also lifts in proportion
  to the light that reaches the hair (the diffuse light over the albedo), strongest where that light is about `floorK`
  and gone under the pendant, so 11~balance at 6 shows dark brown locks, a dark room's hair doesn't glow and a lit
  scene is unchanged. A first try without the `floorK` fall-off turned the hair mid-brown under the pendant: keep it.

- (last) **June's knot is a coil.** `JUNE_HAIR.knot.tilt` (0.4 rad, was 1.15: loops at every tilt made the ball of fuzz)
  and `pitch` (0.3): the loops wind one way round the knot's axis, each a little tilted and climbing or dropping, up to
  the crown of the bun; the `knot` layer's `fly` 0.025 (was 0.07), `frizz` 0.0022. The `ends` layer is unchanged (a few
  ends out). Checked at book-01 41 and 60 (`keep/knot.png`); not from behind or above.
- The lift in a lit scene was checked on and off at book-01 41 (`keep/lift-off-on.png`: no visible difference).

**Switches:** `&toyhide=hairline` hides the baby hairs, `&toyhide=stubble` the stubble; `HAIRLINE_FUZZ.<id>.n = 0`,
`FELIX_HAIR.edge.n = 0`, `HAIR_LOOK.floorE = 0`, `JUNE_HAIR.fringe.clump = 0` and `locks: [1, 1]` turn each off.

**Cost:** strands are unchanged for June (the fringe's count is the same) and +4,800 fine strands for Felix (`edge`).
The blended hairs are 34,000 + 18,000 triangles on Felix and 14,000 on June; the ones rooted in the face carry its
morphs (about 100,000 vertices x the morph count in the morph texture on Felix). Stills at 1080p `&toysamples=4` were
0.3-0.8 s a frame warm, as before, on a loaded machine; not measured in isolation.

**Checked** (1080p, `&toysamples=4`, full size): book-01 at 14, 41, 46, 60, 84; book-02 at 34; book-07 at 6; book-03 at
14; book-16 at 14; 11~balance at 6; book-13 at 2. Evidence in the main checkout, `out/r3/hair3/keep/`:
`base-felix84.jpg`, `base-june41.png` (before), `stubble-before-after.png`, `hairline-fringe.png` and `hairline-07.png`
(the hairline and the fringe), `dim-before.jpg` and `dim-after.png` (11~balance at 6), `knot.png`, `lift-off-on.png`,
`b19.png` (book-19 at 51 and 62 at the landed head: June, Ada and Felix intact).

**Not done, ranked (the director's list)**
1. **The strands' shadow on the forehead** (item 3). Not started. The pendant's shadow map is blurred 45 texels in a
   close (set.ts PENDANT_SHADOW), so letting the strands into it would show nothing; do it as an analytic shade: a
   blended multiply mesh built from the face's own triangles (as `buildStubble` roots its hairs, so it rides the
   morphs), weighted by the distance to the fringe guides' footprints dropped a little down the forehead.
2. **June's knot** (item 4) is a coil now but plain: the reference's has a few big wound locks with a soft sheen and a
   dark gap can show between two loops (the cap under them); look at it from behind and above.
3. Not checked this pass for lack of time: from behind, and June from above (Felix from above at book-01 60 showed no
   bald patch with the cap drawn back), 9:16, a stepped clip for crawl in the blended hairs, book-11 and book-12 stills (only
   11~balance and 13 were looked at), Ada and Okafor after the rebase on r3-cast's grooms.
4. Felix's hairline has a darker row right at the line in book-07 at 6 (the edge locks' roots plus the baby hairs):
   `FELIX_HAIR.edge.kids` or `HAIRLINE_FUZZ.felix.alpha` down a step if it reads as a drawn line.
5. June's fringe edge: the lower tips are opaque strands; a few short points remain. The blended material could carry
   the fringe's last centimetre if a layer's tips are built as a second, blended mesh.
