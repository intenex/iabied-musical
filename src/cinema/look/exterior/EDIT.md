# Overture and curtain call: the edit map

These two scenes bookend the night: the overture (`book-00`, r8, 11:52 p.m., about 10.6 s: the prologue's first moment, seen first through the fine print on Felix's offer letter, all inside the kitchen) and the curtain call (`book-20`, 7:02 a.m., about 105 s, outside the kitchen window). Neither has dialogue. `scene-section.ts` picks this look for any scene whose front matter says `set: city` or `set: city-dawn` (the overture keeps `set: city` for that). The overture's concepts and why this one: `docs/progress/show-notes/overture-r8.md`.

## Files

| file | what it holds |
|---|---|
| `tools/voice/medley.ts` | The music. Each medley is a list of fragments: a song plus a bar range (or, `from`, a window of an audio file: the overture's two are cut from r4's 44 s medley, `show/music/overture-medley-r4.m4a`, since the stems aren't on every machine). The edit points are listed in the file's header. It also holds the staging (`@do`/`@set` events) that the toy kitchen acts out. |
| `copy.ts` | Every word on screen: the overture's fine print (`OVERTURE.terms`: the heading, the clauses, the title clause, "Signed") and THE MUSICAL, the bow name cards, the credits and the final card. Song titles come from `src/content/catalog.ts`. No asset credits in the film (CLAUDE.md directive 5): model credits go on the separate credit screen. |
| `overture.ts` | The overture's shot and its tunables (top of the file): the fine print's texture on the letter's back, the macro read, the lean-in on the title, the pull-back to the prologue's frame 0. |
| `handoff.ts` | The overture's cast settling into the prologue's frame 0 over its last `HANDOFF_BLEND` s (a second, never-drawn toy kitchen acts 01's t = 0; poses blended, held props carried). |
| `look.ts` | The curtain call's cameras, timings and grade (tunables at the top), and the overture's frame (`overtureFrame`, `ovWords`). It wraps the toy look, so the kitchen and its cast are acted from the Blocking. |
| `world.ts` | Felix's building, its neighbours, the walk-ups across the street, the towers behind and the street. |
| `rooms.ts` | The story windows: the programmer, the couple, the nurse, and Mr. Okafor's room. Includes the little vinyl people. |
| `shade.ts` | The exterior's shaders: vinyl facades lit by the night, the ray-traced flush windows, and the windows' light spilling on the brick. |
| `cards.ts` | How the type is laid out. Layout uses frame units: the frame is 10 units tall. |

All timings follow the medley. Shots are keyed to the fragment marks in the timing JSON's `medley` list (`sting`, `piano`; and `build`, `groove`, `lift`, `hook`, `outro`, `button`) and the scene's end. If you re-cut the music, the picture follows it.

## Shot table

### Overture (`book-00`, r8)

The prologue's first moment, one unbroken shot that becomes the prologue's opening shot (the user, 2026-11-01: a better introduction that flows into the prologue; 2026-10-19: "No wasted space at all"). The prologue's own room tone runs under all of it. Until r7 it was the title on black and a push in on the kitchen window from the street (git history before 2026-11-01); until r4 a 44 s flight down the city.

| time | shot | where it's set |
|---|---|---|
| 0 – 0.7 | Up from black onto the back of Felix's letter, so close its type fills the frame. | `OV_FADE_IN` (overture.ts); the veil in `ovWords` |
| 0.35 – 4.2 | The read: TERMS & CONDITIONS, 14, 15, then 16, the title; the lens glides down the page and leans in (all the clauses in frame at the start, the title clause at `OV_FILL.title` of the width at the end). | `OV_READ`, `OV_FILL`, `OV_LOOK`, `OV_MACRO_FOV`, `OV_MACRO_APERTURE`; the words in `OVERTURE.terms` |
| 4.2 – 5.6 | The title holds, in the quiet. | the `sting` mark (`OV_STING` in medley.ts) |
| 5.6 | THE MUSICAL pops on under it, on the bright piano run. | `OV_MUSICAL_Y`; `FOIL` and the size in cards.ts |
| 5.3 – 10.5 | The pull-back off the page to the prologue's frame 0 (01's `openingCam`, the toy look's own lens): steady, eased ends, in log distance from the page, its fastest at the QA's camera limit; THE MUSICAL goes at 6.8-7.4; Felix looks up at June at 7.6. | `OV_PULL_FROM_STING`, `OV_PULL_EASE`, `OV_PULL_LOG`, `OV_PULL_LAG`, `OV_PULL_SAMPLES`, `OV_MUSICAL_OUT`, `OV_LAND_EARLY`; staging in medley.ts |
| 8.2 – 9.3 | The fine print fades back to the letter's plain back (the prologue's letter has none). | `OV_TERMS_OUT` |
| 8.8 – 10.5 | The cast settles into the prologue's frame-0 pose; June's chair stands as 01 has it (pulled out) throughout. | `HANDOFF_BLEND`, `FREE_CHAIRS` (handoff.ts) |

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
- **Change a camera move:** the overture's is in `overture.ts`'s tunables (the read, the lean-in, the pull-back's timing and lag); it always lands on `book-01`'s `openingCam()`. The curtain call's: the keys in `CURTAIN_SHOTS`. Each key is `{ t, pos, tgt, fov, hold? }`. A `hold` key drifts in a straight line to the next key. In 9:16, every fov is widened by `PORTRAIT_TAN`.
- **Change the fine print:** `OVERTURE.terms` in copy.ts (keep each line about as long as the title's lines: the 9:16 frame is narrow and leans in to the title's width); its layout (sizes, line pitch, columns) is at the top of `overture.ts` under "the page".
- **Night or morning light:** `KEY_NIGHT`, `KEY_DAY`, `FILL_NIGHT` and `FILL_DAY` in `look.ts`. The grade is in `light()`.
- **Staging (who walks where, waves, opens the window):** the `stage` list in `medley.ts`. It uses the Blocking's `@do`/`@set` vocabulary (`src/show/stage/blocking.ts`). Re-run the medley tool afterwards.
- **The overture's last frame is the prologue's first.** Check it after any change to the toy look, 01's opening, or the overture: render 00 at its last frame and 01 at 0 at full size and diff them (the static set should match to the pixel; the cast to within a few levels, the lamp's sway and the ice cube's bob aside):
  `npx tsx render/frames.ts --video book-00 --at 10.6 …` and `--video book-01 --at 0 …` (both aspects). `&exhandoff=0` shows the cast without the settle; `&exwrap=0` the kitchen on its own master (the eye-line cheat and the face light then aren't 01's).
- **The faces at the cut:** the overture hands the wrapped kitchen book-01's first frame (`openingCam()`) as its master (`WRAPPED_MASTER` in `toy/set.ts`, set around `toy.frame()` in `overtureFrame`, with the shot's push off), so the toy look's lens-relative choices (the eye-line cheat toward the lens, the cast's camera-space face light, the skin key from the camera side) are 01's.
- **In the Show:** the hand-off from 00 to 01 has no dip to black (`SEAMLESS_INTO` in `src/site/Show.tsx`).

## Render and release

```
npx tsx tools/voice/medley.ts all                          # audio + timing
npx tsx render/frames.ts --video book-00 --at 1.0,3.0,6.2,7.6,9.0,10.6 --out /tmp/ov      # stills (add --w 1080 --h 1920)
npx tsx render/frames.ts --video book-20 --at 19,41,82,101 --out /tmp/cc
render/scene.sh book-00 r8 && render/scene.sh book-20 r1  # both aspects + HLS (out/films-site/<id>/<rev>, out/scenes); then the rev in src/show/scene-films.ts
npx tsx render/toy-qa.ts --video book-00 --out /tmp/qa00     # interaction QA (r8: no issues in either aspect)
```
