# Staged songs: June and Felix perform the numbers

Some songs are staged as numbers in a small theatre, performed by the show's own cast on June and Felix's native renderer. The picture is rendered in C++ and Metal; the read-along lyrics are laid over it by the same Cinema page every other video uses, so the lyric checks, the render and the release tools all work unchanged.

| song | staging | page |
|---|---|---|
| No. 07 Hopes and Copes | `show/numbers/hopes.hpp`, `hopes-sets.hpp`, `hopes-art.hpp` | `src/cinema/songs/hopes/` |

## How a frame is made

1. `show/numbers/song.mts` writes the song's clock (beats, sections, each sung word, each mouth shape) from the same aligned timing the lyrics use.
2. `out/numbers/stage SONG WIDTH HEIGHT SAMPLES FRAME COUNT [STEP]` builds the performers, the set and the props for each frame and writes raw RGBA.
3. `show/numbers/plates.sh SONG wide|tall` saves those frames as pictures in `out/plates/SONG/wide|tall/`.
4. The dev server serves `out/plates/` at `/plates/` (`PLATES_DIR` points it elsewhere). `src/cinema/kit/plates.ts` loads the frame for the moment and shows it untouched: no grade, no grain. Lyrics go on top.

## The files

| file | what's in it |
|---|---|
| `score.hpp` | the clock: `t0("power plants")` is when those words are sung; beats and mouths |
| `puppet.hpp` | a performer: poses, faces, hands, steps, kicks, holding things |
| `costumes.hpp`, `company.hpp` | what everyone wears, and who is in the cast |
| `flats.hpp` | the paint shop: drawings that become sawn plywood, and every painted word |
| `theatre.hpp` | boards, gilded arch, curtain, footlights, front rows, hand props |
| `lights.hpp`, `stage.hpp` | the lighting board; the shutter and the lens |
| `words/ja.json`, `words/zh-Hans.json` | the painted words in the other languages, keyed by the English |

## Rules of the staging

- **Cue by words, never by seconds.** `june.at(t0("motorcar")-.1f).left(HIP).face(SLY).over(.4f)`.
- **A shot starts 0.12 s before its first word.** Scenery, marks and lights change 0.01 to 0.03 s before that, so nothing jumps inside a shot. The pose a shot opens on is cued a little earlier with `.over(.1f)`.
- **The camera eases or holds.** It never shakes.
- **Overlapping flats stand at least 5 mm apart,** or they flicker.
- **A hand on a handle is a `Hold`:** the wrist follows the handle, and the elbow follows the wrist. Keep the handle within about 400 mm of the shoulder.
- **Every painted word goes through `Brush::text`.** A word with no translation stops the render in that language.

## Commands

```bash
bash show/numbers/build.sh                                               # build
COLS=3 bash show/numbers/look.sh NAME hopes-and-copes "49.7 52.2"        # single frames on one sheet: out/numbers/NAME.png
JF_LANG=ja bash show/numbers/look.sh NAME hopes-and-copes "26 41 76"     # the same in Japanese
bash show/numbers/clip.sh hopes-and-copes 40 50 NAME                     # a clip with sound: out/numbers/NAME.mp4
LANES=2 SAMPLES=16 bash show/numbers/plates.sh hopes-and-copes wide      # every frame for the film (also: tall, wide-ja, tall-zh-Hans)
STEP=30 SAMPLES=8 bash show/numbers/plates.sh hopes-and-copes wide 40 60 # one frame a second, to check the lyrics over them
```

The shows `rehearsal`, `faces` and `paint-hopes` are for checking poses, faces and every flat of the song on a bench.

A song's plates take about 2.3 GB per shape and language at 1080p. Delete them once the film is encoded.
