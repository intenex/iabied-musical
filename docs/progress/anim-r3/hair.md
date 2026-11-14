# anim-r3 · hair (r3-hair): June's and Felix's hair as strands

## RESUME HERE

**State (2026-11-14 04:35 UTC):** the strand system is landed with a first June and Felix. Both already beat the sculpted
helmets in book-01 closes and wides, 16 and 19, 16:9 and 9:16. Ada and Okafor keep their sculpted shells (the director's
call: June and Felix only this round).

**What landed**
- `src/cinema/look/toy/hair.ts` (new): the strand system. `makeScalp` (the head by query), `Groom` / `Layer` / `Guide`,
  `buildStrands` (lens-facing ribbons, built in the meshing workers as piece `strands`), `strandMaterial` (vinyl's hair
  medium patched: two Kajiya-Kay highlights along the tangent, wrapped diffuse on the lock's normal, occlusion by depth in
  the lock, a back light through the outline, a minimum width in pixels), `strandMesh`, `capLook`. Constants: `HAIR_LOOK`
  (every shading value), `HAIR_CAP`.
- `src/cinema/look/toy/hair-groom.ts` (new): the grooms. `GROOMS` (june, felix), `HAIRLINE`, `HAIR_COLOR`, `JUNE_HAIR`,
  `FELIX_HAIR`.
- `sculpt.ts` (hair section): pieces `cap` (the dark matte cap under the strands, `HAIR_CAP_GEO`; it casts the hair's
  shadow) and `strands`; `STRANDS_ON`; `PIECES` gives a groomed character `cap` + `strands` instead of `hair`. The old
  shells (`hairJune`, `hairFelix`) are untouched: they are still the hair's volume for the face's baked occlusion
  (`FACE_CTX.hair`) and what `&toyhair=shell` plays.
- `character.ts`: hooks marked `// r3:hair` (two imports; about 17 lines round the hair mesh: the cap takes the shell's
  place and look, the strands' mesh is added on the same lock skeleton, its material joins `allMats`).

**Switches:** `&toyhair=shell` plays the old sculpted shells. `&toyhide=strands` hides the strands (the cap alone),
`&toyhide=hair` hides the cap.

**Follow-through:** the strands are skinned to the same lock bones as the shell was (`follow.ts LOCKS`, unchanged): June's
knot on bone 1, her two loose loops on 2 and 3, the fringe and the ear strands on the sweep (4, weight rising root to tip),
the pulled-back hair on the mass (5, by its height over the scalp); Felix's quiff on 1, his top on the mass (2).

**Frame cost:** see "Cost" below.

**Next (ranked)**
1. June: the fringe's hanging lock down to the cheekbone is thin; the knot wants more volume and rounder loops; colour a
   touch redder than the reference's near-black.
2. Felix: bigger, clearer locks on top, more lift at the front; less red.
3. Felix's stubble (short strands on the jaw, chin and upper lip, carried by the face's morphs).
4. Follow-through check in motion (a 2 s clip stepped through for crawl).

**How to verify**
```bash
B=http://127.0.0.1:5453
npx tsx render/frames.ts --video book-01 --at 30,41,46,84 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-01 --w 1080 --h 1920 --at 41,84 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-16 --at 24,33.7 --out <dir> --base $B --q '&toysamples=4'
npx tsx render/frames.ts --video book-19 --at 51,60.2 --out <dir> --base $B --q '&toysamples=4'
```
Before: `~/code/iabied-musical/out/r3/hair/base/`. After: `~/code/iabied-musical/out/r3/hair/a/`.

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
(filled in at the next landing)
