# Overture and curtain call: the edit map

These two scenes take place outside the kitchen window: the overture (`book-00`, 11:49 p.m., a quick lead-in of about 6.5 s) and the curtain call (`book-20`, 7:02 a.m., about 105 s). Neither has dialogue. `scene-section.ts` picks this look for any scene whose front matter says `set: city` or `set: city-dawn`.

## Files

| file | what it holds |
|---|---|
| `tools/voice/medley.ts` | The music. Each medley is a list of fragments: a song plus a bar range (or, `from`, a window of an audio file: the overture's two are cut from r4's 44 s medley, `show/music/overture-medley-r4.m4a`, since the stems aren't on every machine). The edit points are listed in the file's header. It also holds the staging (`@do`/`@set` events) that the toy kitchen acts out. |
| `copy.ts` | Every word on screen: the title, the bow name cards, the credits and the final card. Song titles come from `src/content/catalog.ts`. No asset credits in the film (CLAUDE.md directive 5): model credits go on the separate credit screen. |
| `look.ts` | The cameras, timings and grade. Its tunables are at the top. It wraps the toy look, so the kitchen and its cast are acted from the Blocking. |
| `world.ts` | Felix's building, its neighbours, the walk-ups across the street, the towers behind and the street. |
| `rooms.ts` | The story windows: the programmer, the couple, the nurse, and Mr. Okafor's room. Includes the little vinyl people. |
| `shade.ts` | The exterior's shaders: vinyl facades lit by the night, the ray-traced flush windows, and the windows' light spilling on the brick. |
| `cards.ts` | How the type is laid out. Layout uses frame units: the frame is 10 units tall. |

All timings follow the medley. Shots are keyed to the fragment marks in the timing JSON's `medley` list (`sting`, `piano`; and `build`, `groove`, `lift`, `hook`, `outro`, `button`). If you re-cut the music, the picture follows it.

## Shot table

### Overture (`book-00`)

A quick lead-in (the user, 2026-10-19: "No wasted space at all"). Until r4 it was a 44 s flight down the city past three story windows; that version is in git history before 2026-10-19.

| time | shot | where it's set (`look.ts`) |
|---|---|---|
| 0 – 3.2 | Title over black. "THE MUSICAL" pops on the piano run (`sting`, 1.5 s). | `TITLE_IN`, `TITLE_OUT` (from the `piano` mark), `OVERTURE` in copy.ts |
| 2.85 – 6.52 (piano) | The kitchen window on the fourth floor fades up from black under the fading title, one dissolve (`CITY_IN`; a black veil between the world and the type, `Cards.veil`, not the grade's fade, which took the title down with the world), Felix at the table through the glass; one steady push in on it. He looks up at June over the last 1.5 s (staging in medley.ts). The prologue cuts in to the room. | `WINDOW_PUSH`, `overtureKeys`, `CITY_IN` |

### Curtain call (`book-20`)

| time | shot | where it's set |
|---|---|---|
| 0 – 21.3 | One continuous shot. Felix sees Ada off and June waves; the camera pulls back out of the window, then cranes down to Mr. Okafor raising his coffee. | `CURTAIN_SHOTS` shot 1; `OKAFOR_RAISE` |
| 21.3 – 26.4 | Ada on the pavement, looking up past us and waving. | shot 2; `ADA_SPOT`, `ADA_WAVE` |
| 26.4 – 37.8 | From behind Ada, the camera cranes up the facade to the open window, where Felix and June wave down. | shot 3 |
| 37.8 – 56.4 (groove) | The bows, as held frames with name cards: window, street, Okafor. | `bows`; `CURTAIN.bows` in copy.ts |
| 56.4 – 61.5 | The company: both windows. | last shot, keys 1–2 |
| 61.5 – 96.4 | The camera rises into the sunrise while the credits roll. | last shot, keys 3–4; `rollAt` |
| 96.8 – end | Final card ("What you can do"), on the button. | `actAt`; `CURTAIN.act` |

## Recipes

- **Change a word:** edit `copy.ts`. The credits re-lay themselves out.
- **Re-cut the music:** edit `MEDLEYS` in `tools/voice/medley.ts`. Fragments are bar ranges from `public/timing/<song>.json` downbeats. Then run `npx tsx tools/voice/medley.ts book-00` (or `book-20`, or `all`). This rewrites the audio, the timing JSON and the index. The camera follows the new marks.
- **Move a story window:** change `ROOMS` in `world.ts`. Each entry is `[floor, column]`; floor 0 is the kitchen and columns are `COLS`.
- **Change a camera move:** edit `WINDOW_PUSH` (the overture's start and end frames) or the keys in `CURTAIN_SHOTS`. Each key is `{ t, pos, tgt, fov, hold? }`. A `hold` key drifts in a straight line to the next key. In 9:16, every fov is widened by `PORTRAIT_TAN`.
- **Night or morning light:** `KEY_NIGHT`, `KEY_DAY`, `FILL_NIGHT` and `FILL_DAY` in `look.ts`. The grade is in `light()`.
- **Staging (who walks where, waves, opens the window):** the `stage` list in `medley.ts`. It uses the Blocking's `@do`/`@set` vocabulary (`src/show/stage/blocking.ts`). Re-run the medley tool afterwards.
- **The overture's last frame:** the window push's end (`WINDOW_PUSH[1]`); 01 cuts in to the room from there. (Until r4 the overture flew through the glass and landed on book-01's first frame, the toy look's `openingCam()`.)
- **The faces at the cut:** the overture hands the wrapped kitchen book-01's first frame (`openingCam()`) as its master (`WRAPPED_MASTER` in `toy/set.ts`, set around `toy.frame()` in `look.ts`, with the shot's push off). The toy look's lens-relative choices (the eye-line cheat toward the lens, the cast's camera-space face light, the skin key from the camera side) are then made for the lens of the cut, so the faces in the last shot turn and light as in 01's first frame. A/B it with `&exwrap=0` (the kitchen on its own master, the old behaviour). Measure with `tools/facelum.py` on stills taken with `&toycamdebug` at the overture's last second and the prologue's first.

## Render and release

```
npx tsx tools/voice/medley.ts all                          # audio + timing
npx tsx render/frames.ts --video book-00 --at 1.7,3.4,4.6,6.5 --out /tmp/ov      # stills (add --w 1080 --h 1920)
npx tsx render/frames.ts --video book-20 --at 19,41,82,101 --out /tmp/cc
render/scene.sh book-00 r1 && render/scene.sh book-20 r1  # both aspects + HLS; then add them to src/show/scene-films.ts
```
