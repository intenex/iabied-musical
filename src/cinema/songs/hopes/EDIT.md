# Edit map · No. 07 Hopes and Copes (`hopes-3d`)

A staged song (docs/numbers.md). The picture is in `show/numbers/`; this folder only lays the lyrics over it.

| to change | file |
|---|---|
| who stands where, poses, faces, camera, light | `show/numbers/hopes.hpp`, one function per section |
| scenery and props, and when they move | `show/numbers/hopes-sets.hpp` |
| the drawings and the words painted on them | `show/numbers/hopes-art.hpp`, by `b.text(@"…")` |
| painted words in Japanese and Chinese | `show/numbers/words/<lang>.json` |
| costumes and moustaches | `show/numbers/costumes.hpp`, `company.hpp` |
| the lyric boards: colour, size, place | `stage.ts` |
| the sung words | `src/videos/hopes-and-copes/score.ts` |

## Shots

Every shot is a `shoot(when, who, wide view, tall view)` line. A view is `{{x, y, z looked at}, width in mm, turn, push, tilt}`. `when` is a named word in `hopes-sets.hpp`.

| time | function | shots | on stage |
|---|---|---|---|
| 0–16.6 | `intro` | curtain; June at the curtain; close; title; the men | HOPES & COPES |
| 16.6–32.1 | `verseOne` | power plant; horse and cart; "not a chance"; motorcar; PASTURE and GLUE; machine arms; June and the men; the tally | cranks, cart, car, robot arms |
| 32.1–52.4 | `verseTwo` | two countries; THE RULE OF TRADE; June reads it; the small print; the country taken; a bulb each; BETTER USES | islands, poster, magnifying glass, bulbs, lever |
| 52.4–66.1 | `verseThree` | cats; wolf, dog, better dog; the couch; June close; the star-sized mind | basket, couch, star |
| 66.1–79.5 | `verseFour` | hugging the Earth; the pie; STARTS HERE; the billionaire; the ants' palace; NO. | planets, pie, chair, palace |
| 79.5–93.7 | `chorusLine` | kick line; the letter; hunting for a reason; June close; favourite things; five NOs | letters, magnifying glasses |
| 93.7–117.4 | `questions` | moral; SMART and GOOD; love; SMART and GOOD; law; the house comes down; "Won't it…" | two dials, scales, deed, wrecking machine |
| 117.4–138.1 | `alone` | June alone; atoms; factories; June close; the sea boils | chimneys, steam |
| 138.1–147.5 | `finish` | two hooks and the final picture | everyone |
| 147.5–183.7 | `after` | the ghost light: June and one Hopeful; the last NO | one bare bulb |

## Common edits

- **A painted word:** change it in `hopes-art.hpp` and its key in both files in `words/`.
- **Something lands early or late:** find its word in the constants at the top of `hopes-sets.hpp`; the lead is the number beside it.
- **A figure is cut off:** widen that shot's view, wide or tall.
- **Lyrics cover something:** `place` in `stage.ts` (0 top, 1 bottom, or `low`).

## Render and release

```bash
bash show/numbers/build.sh
LANES=2 SAMPLES=16 bash show/numbers/plates.sh hopes-and-copes wide
LANES=2 SAMPLES=16 bash show/numbers/plates.sh hopes-and-copes tall
```
Only the changed seconds need new plates: add FROM and TO in seconds. Then render and release `hopes-3d` like any other film (docs/11-editing.md).
