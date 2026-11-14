# anim-r3 · hair (r3-hair): June's and Felix's hair as strands

## RESUME HERE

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
