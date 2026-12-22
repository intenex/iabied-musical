# Edit map · No. 09 Could a Superintelligence Do That? (`quiz-3d`)

A staged song (docs/numbers.md). The picture is in `show/numbers/`; this folder only lays the lyrics over it.

| to change | file |
|---|---|
| who stands where, poses, faces, camera, light | `show/numbers/quiz.hpp`, one function per section |
| scenery and props, when they move, and the song's landmarks (`Q1`, `ALGAE`, `FLOOR`…) | `show/numbers/quiz-sets.hpp` |
| the drawings and the words painted on them | `show/numbers/quiz-art.hpp`, by `@"…"` |
| painted words in Japanese and Chinese | `show/numbers/words/<lang>.json` |
| costumes and glasses | `show/numbers/sixties.hpp`, `company.hpp` |
| the lyric cards: colour, size, place | `video.ts` |
| the sung words | `src/videos/could-a-superintelligence-do-that/score.ts` |

## Shots

Every shot is a `shoot(when, who, wide view, tall view)` line. A view is `{{x, y, z looked at}, width in mm, turn, push, tilt}`. `out/numbers/stage could-a-superintelligence-do-that shots` lists every shot's start time.

| time | function | on stage |
|---|---|---|
| 0–20.9 | `opening` | the announcer; SUPERINTELLIGENT AI; YES!; the Hostess comes round; TONIGHT'S RULE; the Skeptic |
| 20.9–32.0 | `chorus` 0 | the sign, the bell, the two lamps, WOULD IT? |
| 32.0–54.9 | `one` | phone, speaker, camera, the code; plaque 1 |
| 54.9–74.9 | `two`, `ooh` | the open computer, the bin, SEALED, the radio rings; plaque 2 |
| 74.9–85.9 | `chorus` 1 | from the Skeptic's side |
| 85.9–106.3 | `three`, `ooh` | the dome, the painted factory, the grass, the algae; plaque 3 |
| 106.3–121.4 | `bonus` | the tree on its scale, SOIL?, SUNLIGHT?, carbon and oxygen; plaque 4 |
| 121.4–138.1 | `bridge` | the newspaper, the protein chain, the experts' glasses |
| 138.1–151.9 | `answer` | AlphaFold, the medal, guess and fact; plaque 5; the floor rises |
| 151.9–171.0 | `last` | everyone on the floor, under the stars |
| 171.0–191.6 | `signoff` | June alone; the dust sheets; HUMANITY; ON AIR goes out |

## Common edits

- **A painted word:** change it in `quiz-art.hpp` and its key in both files in `words/`.
- **Something lands early or late:** find its word in the constants at the top of `quiz-sets.hpp`; the lead is the number beside it.
- **A figure or label is cut off:** widen that shot's view, wide or tall.
- **Lyrics cover something:** `PLACE` in `video.ts` (0 top, 1 bottom).
- **Too bright or dark:** the `State` lines in `lamps()` in `quiz.hpp`.

## Render and release

```bash
bash show/numbers/build.sh
LANES=1 SAMPLES=16 bash show/numbers/plates.sh could-a-superintelligence-do-that wide
LANES=1 SAMPLES=16 bash show/numbers/plates.sh could-a-superintelligence-do-that tall
```
Only the changed seconds need new plates: add FROM and TO in seconds, with `FRESH=1`. Then render and release `quiz-3d` like any other film (docs/11-editing.md).
