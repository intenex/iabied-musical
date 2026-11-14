# r3-cast: Ada and Okafor brought to the human design

## RESUME HERE

**State (2026-11-14 ~06:42 UTC):** Okafor is on the human head (step 1 landed). Ada in flight (step 2).

**Okafor (landed):** every number is his own entry, marked `r3:cast`, the toy's values kept in a comment beside each.
- `rig.ts` `DIMS.okafor`: `headScale` 0.8, `head` 0.335 (the pivot raised by what the eyes came down, so his eye level and
  the cameras hold), `hand` 1.2. `FACE.okafor`: the masses on Felix's layout (a rounder skull, a fuller jaw and cheeks, a
  broad low nose, eyes r 0.036 set deeper (`proud` 0.125), `lidUp` 0.235 heavier lids, `stubble` 0: clean-shaven).
- `sculpt-face.ts` `HEAD2.okafor` (broad nose: wide wings and bridge, `proj` 0.026; fuller lips; the lids' fold lower, `up`
  0.4; level corners; larger lobes), `JAW_SOFT.back.okafor`, `NECK_THICK.okafor`, `SMILE_CHEEK.okafor`; the toy's extra
  bridge cone is skipped on the new head (`id === 'okafor' && !H2`).
- `hair-groom.ts`: `OKAFOR_HAIRLINE` / `okaforHairline` (Felix's line, the front higher, a soft M at the temples),
  `OKAFOR_HAIR` / `groomOkafor` (a close crop, about 38k short hairs, rigid on the head), `HAIR_COLOR.okafor` grey;
  `sculpt.ts` `HAIR_CAP_GEO` thick / inset for him. `&toyhair=shell` restores the sculpted shell.
- `eyes.ts`: `EYE_IRIS.okafor` (size 1.13), `LID_PAINT.lower.okafor` (the skin's tone, no dark ring), `BROW_COLOR.okafor`.
  `face.ts` `EYE_READ.a.okafor` 0.03 (a new head's almond). `materials.ts` `SKIN.okafor` (deeper tone, flush 0.1, oil 0.45,
  no beard dots).

**To put a character back on the toy head:** delete its `HEAD2` entry and restore the commented numbers in `FACE` / `DIMS`.

**Verify:** `npx tsx render/frames.ts --video book-10 --at 3.1,19.7,22 --out <dir> --base $B --q '&toysamples=4'` (his
singles; 14, 30, 50, 66 are over his shoulder or June's); the lab: `--lab look-toy-face --video easy-3d --at 0,20,40 --q
'&who=okafor&fov=36'`. Evidence: `out/r3/cast/before/`, `out/r3/cast/ok3/` (faces.jpg, sheet.jpg).
