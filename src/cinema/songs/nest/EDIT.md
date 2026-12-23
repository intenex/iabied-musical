# Edit map · No. 06 Correct Nest (`nest-3d`)

A staged song (docs/numbers.md). The picture is in `show/numbers/`; this folder only lays the lyrics over it.

| to change | file |
|---|---|
| who is where, poses, faces, camera, light | `show/numbers/nest.hpp`, one function per section |
| the hill, nests, ships, worlds, greenhouse, pier | `show/numbers/nest-sets.hpp` |
| the painted signs and their words | `show/numbers/nest-art.hpp`, by `@"…"` |
| painted words in Japanese and Chinese | `show/numbers/words/<lang>.json` |
| the birds: feathers, colours, scarf, daisies | `show/numbers/bird.hpp` |
| the captains: fur, hats, eyes | `show/numbers/plush.hpp` |
| the lyrics: colour, size, place | `video.ts` (themes `tag` and `tagGrown`: a night-blue label, drawn in `kit/lyrics.ts` `BOARD.card`) |
| when a captain's chalkboard comes out from behind their back | `nest.hpp` `slateIn`, `BOARD_OUT` |
| the sung words | `src/videos/correct-nest/score.ts` |

## Shots

Every shot is an `at(when, where, who, wide view, tall view)` or, on the hill, a `hill(when, wide, tall, x, turn, push)`. A view is `{{x, y, z looked at}, width in mm, turn, tilt, push}`. `when` is a named word at the top of `nest.hpp`.

| time | function | places |
|---|---|---|
| 0–28.9 | `intro` | sky; the tale; stones; PRIME; six nests; the chick |
| 28.9–54.6 | `verse1` | title; hill; worlds; the reader; hanging nests; as he pictures it |
| 54.6–79.1 | `verse2` | hill; worlds; the captains' country; the slate; KNOWS and CARES |
| 79.1–103 | `chorus1` | wheel; compass; slate on deck; the sea; the crest; the little world |
| 103–144.8 | `verse3` | feast of ninety-one; seven rows; ages; one wind; the flight; eggs; her wing on his chest |
| 144.8–168.5 | `chorus2` | three wheels; three compasses; three slates; the fleet; the crest; the little world |
| 168.5–205.6 | `bridge` | clockwork planets; greenhouse; hill; supper in a nest; Earth |
| 205.6–229.5 | `chorus3` | the grown ship; its compass; the drawing; the pier; passing Earth |
| 229.5–247.2 | `outro` | the two of them; up to the yellow star |

## Common edits

- **A painted word:** change it in `nest-art.hpp` and its key in both files in `words/`.
- **Something lands early or late:** find its word at the top of `nest.hpp`; the lead is the number beside it.
- **Someone is cut off:** widen that shot's view, wide or tall.
- **The pair on the hill:** `lie(who, when, face, arm, arm, looking at, head)`. How far apart they lie is `SPLAY`, `HIP_X`, `HIP_Z`.
- **How warm a nest glows:** `warmth()`.
- **Lyrics cover something:** `PLACE` in `video.ts` (0 top, 1 bottom).

## Render and release

```bash
bash show/numbers/build.sh
LANES=2 SAMPLES=16 bash show/numbers/plates.sh correct-nest wide
LANES=2 SAMPLES=16 bash show/numbers/plates.sh correct-nest tall
```
Only the changed seconds need new plates: add FROM and TO in seconds. For Japanese and Chinese signs use `wide-ja`, `tall-ja`, `wide-zh-Hans`, `tall-zh-Hans`. Then render and release `nest-3d` like any other film (docs/11-editing.md).
