# Edit map · No. 02 And Yet (`andyet-3d`)

A staged song (docs/numbers.md). The picture is in `show/numbers/`; this folder only lays the lyrics over it.

| to change | file |
|---|---|
| who stands where, poses, faces, camera, light, costumes | `show/numbers/gods.hpp`, one function per section |
| the table, thrones, pieces, crowns, Moon, cube, props | `show/numbers/gods-sets.hpp` |
| the drawings and the words painted on them | `show/numbers/gods-art.hpp`, by `@"…"` |
| the coastlines on the board | `show/numbers/world.hpp` |
| painted words in Japanese and Chinese | `show/numbers/words/<lang>.json` |
| the lyric cards: colours, size, place | `video.ts`; the cards themselves are the `gods` themes in `src/cinema/kit/lyrics.ts` |
| the sung words | `src/videos/and-yet/score.ts` |

## Shots

Every shot is a `shoot(when, who, wide view, tall view)` line. A view is `{{x, y, z looked at}, width in mm, turn, tilt, push}`. `when` is a named word at the top of `gods-sets.hpp`. `out/numbers/stage and-yet shots` lists every shot's start time.

| time | function | on stage |
|---|---|---|
| 0–35.8 | `opening` | the board; A FABLE; the table; Felix and his monkey; the laugh |
| 35.8–56.9 | `verse1` | each god and their gift; the checklist; the glowing head |
| 56.9–69.7 | `taunts` | four cards; the germs' victory dance |
| 69.7–90.0 | `chorus1` | he's on the table; TOOLS, HOUSES, MEDICINE; fire; gold on the map; the Moon |
| 90.0–110.9 | `verse2` | the scales; the paper country; PREDICT and STEER; the car; the wires |
| 110.9–124.0 | `chorus2` | the chorus line (`LINE`; in 9:16 the children stand in front, `FRONTROW`); arms go straight up between the heads (`UP`); THE SPECIAL POWER |
| 124.0–154.0 | `bridge` | the ninth chair; the sum; statues; Einsteins; the cube grows; the hand |
| 154.0–175.7 | `chorus3` | us in the crowns; three cards; the map turns blue |
| 175.7–210 | `outro` | the cube moves; the lights go out; the empty chair |

## Common edits

- **A printed card** (words, size, where it stands): `card(...)` calls in `build`. In portrait the taunt cards stand beside the speaker: `before()`.
- **AND YET!** letters: `letter(...)` calls in `build`, with their sizes for wide and tall.
- **How far the gold or the blue has spread:** `power()` and `blue()`.
- **The dance:** `soul()` steps side to side on the beat. Its last argument is how big.
- **Someone is cut off:** widen that shot's view, wide or tall.
- **A painted word:** change it in `gods-art.hpp` and its key in both files in `words/`.
- **Light:** the `State` cues in `lamps()`.

## Render and release

```bash
bash show/numbers/build.sh
LANES=2 SAMPLES=16 bash show/numbers/plates.sh and-yet wide
LANES=2 SAMPLES=16 bash show/numbers/plates.sh and-yet tall
```
Only the changed seconds need new plates: add FROM and TO in seconds. For Japanese and Chinese signs use `wide-ja`, `tall-ja`, `wide-zh-Hans`, `tall-zh-Hans`. Then render and release `andyet-3d` like any other film (docs/11-editing.md).
