# Edit map · No. 16 I Don't Want to Be Alarmist (`alarm-3d`)

A staged song (docs/numbers.md). The picture is in `show/numbers/`; this folder only lays the lyrics over it.

| to change | file |
|---|---|
| who stands where, poses, faces, camera, light | `show/numbers/alarm.hpp`, one function per section |
| the room, the fire, the gauge, the four pictures, props | `show/numbers/alarm-sets.hpp` |
| the drawings and the words painted on them | `show/numbers/alarm-art.hpp`, by `@"…"` |
| painted words in Japanese and Chinese | `show/numbers/words/<lang>.json` |
| costumes and moustache | `show/numbers/costumes.hpp`, `company.hpp` |
| the lyric cards: fonts and themes | `look.ts`; which lines the trio sings on a card of their own: `TRIO` in `video.ts` |
| when the crooner takes the paper off the tray | `alarm-sets.hpp` `TAKE`, `TAKING` |
| where they hang | `PLACE` in `video.ts` |
| the sung words | `src/videos/i-dont-want-to-be-alarmist/score.ts` |

## Shots

Every shot is a `shoot(when, who, wide view, tall view)` line. A view is `{{x, y, z looked at}, width in mm, turn, tilt, push}`. `when` is a named word at the top of `alarm-sets.hpp`.

| time | function | on stage |
|---|---|---|
| 0–21.5 | `welcome` | the paper; "teeny"; Maestro! |
| 21.5–41.9 | `lead21` | the filling station; the sign; the basin; the bed |
| 41.9–71.5 | `chorus` 1, `nono` | the room; the gauge; Ada and the curtain |
| 71.5–87 | `titanic` | the deck; the lifeboat; the pass |
| 87–116.7 | `chorus` 2, `nono` | the mantel burns; 1 SHIP IN 10 |
| 116.7–124.3 | `chernobyl` | the wedding; the meter |
| 124.3–135.7 | `wireless`, `rope` | AT LEAST 10%; REALLY; the rope |
| 135.7–148.4 | `today` | the glass case; ANOTHER FIRM; two weeks |
| 148.4–174.3 | `bridge` | DANGER; SALARY (hangs exactly in front of DANGER: `WARNING()`, `ENVELOPE()`, `PAY` in `alarm-sets.hpp`); three slides; the toy ships |
| 174.3–207.5 | `chorus` 3, `nono` | everything burns |
| 207.5–217 | `freon` | the refrigerator; the ozone hole; BANNED |
| 217–233.5 | `imagine`, `rescue` | he turns round; FIRE!; the buckets |

## Common edits

- **How much is on fire, and when:** `soot()` and the flame list at the top of `alarm-sets.hpp`.
- **What the gauge says:** the two hands are functions of time beside `dial()`.
- **A painted word:** change it in `alarm-art.hpp` and its key in both files in `words/`.
- **Someone is cut off:** widen that shot's view, wide or tall.
- **Light:** the `State` cues in `lamps()`.

## Render and release

```bash
bash show/numbers/build.sh
LANES=2 SAMPLES=16 bash show/numbers/plates.sh i-dont-want-to-be-alarmist wide
LANES=2 SAMPLES=16 bash show/numbers/plates.sh i-dont-want-to-be-alarmist tall
```
Only the changed seconds need new plates: add FROM and TO in seconds. For Japanese and Chinese signs use `wide-ja`, `tall-ja`, `wide-zh-Hans`, `tall-zh-Hans`. Then render and release `alarm-3d` like any other film (docs/11-editing.md).
