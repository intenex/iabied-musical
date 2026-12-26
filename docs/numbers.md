# Staged songs: June and Felix perform the numbers

Some songs are staged as numbers in a small theatre, performed by the show's own cast on June and Felix's native renderer. The picture is rendered in C++ and Metal; the read-along lyrics are laid over it by the same Cinema page every other video uses, so the lyric checks, the render and the release tools all work unchanged.

| song | staging | page |
|---|---|---|
| No. 02 And Yet | `show/numbers/gods.hpp`, `gods-sets.hpp`, `gods-art.hpp`, `gods-bench.hpp`, `world.hpp` | `src/cinema/songs/andyet/` |
| No. 04 Go Hard, its opening and closing | `show/numbers/lecture.hpp`, `lecture-sets.hpp`, `lecture-art.hpp` | `src/cinema/songs/gohard/sections/lecture.ts` |
| No. 03 Grown, Not Crafted, the actor (165.97–169.0) | `show/numbers/actor.hpp` (show `grown-actor`, a cutout drawn in the film's engraved lines) | `src/cinema/songs/grown/sections/bridge-theatre.ts` |
| No. 05 Ice Cream, the peacock and the tiger (59.16–63.12) | `show/numbers/jungle.hpp` (show `ice-cream`) | shots F–F3 in `src/cinema/songs/icecream/sections/v2.ts` |
| No. 06 The Correct Nest | `show/numbers/nest.hpp`, `nest-sets.hpp`, `nest-art.hpp`, `bird.hpp`, `plush.hpp` | `src/cinema/songs/nest/` |
| No. 07 Hopes and Copes | `show/numbers/hopes.hpp`, `hopes-sets.hpp`, `hopes-art.hpp` | `src/cinema/songs/hopes/` |
| No. 09 Could a Superintelligence Do That? | `show/numbers/quiz.hpp`, `quiz-sets.hpp`, `quiz-art.hpp` | `src/cinema/songs/quiz/` |
| No. 16 I Don't Want to Be Alarmist | `show/numbers/alarm.hpp`, `alarm-sets.hpp`, `alarm-art.hpp` | `src/cinema/songs/alarm/` |
| No. 10 Sixteen Hours, two shots (cutouts) | `show/numbers/sixteen.hpp` | `src/cinema/songs/sixteen/` |
| No. 18 Shut It Down, five shots (cutouts) | `show/numbers/shut.hpp` | `src/cinema/songs/shut/` |

The performers' bodies, clothes and movement are described in [characters.md](characters.md).

## How a frame is made

1. `show/numbers/song.mts` writes the song's clock (beats, sections, each sung word, each mouth shape) from the same aligned timing the lyrics use.
2. `out/numbers/stage SONG WIDTH HEIGHT SAMPLES FRAME COUNT [STEP]` builds the performers, the set and the props for each frame and writes raw RGBA.
3. `show/numbers/plates.sh SONG wide|tall` saves those frames as pictures in `out/plates/SONG/wide|tall/`.
4. The dev server serves `out/plates/` at `/plates/` (`PLATES_DIR` points it elsewhere). `src/cinema/kit/plates.ts` loads the frame for the moment and shows it untouched: no grade, no grain. Lyrics go on top: a song's `video.ts` is its score, its audio and `staged(...)` from `src/cinema/kit/staged.ts`.

## The files

| file | what's in it |
|---|---|
| `score.hpp` | the clock: `t0("power plants")` is when those words are sung; beats and mouths |
| `puppet.hpp` | a performer: poses, faces, hands, steps, kicks, holding things |
| `costumes.hpp`, `sixties.hpp`, `twenties.hpp`, `outdoors.hpp`, `company.hpp` | what everyone wears (Victorian, 1960s, 1920s, a cold night outdoors), and who is in the cast. An `Outfit` can also give a performer another person's `skin` and face (`cast`: width, length, jaw) on the same bones |
| `cutout.hpp` | a show without scenery, filmed through a shot of a three.js film (below) |
| `staged.hpp` | a song's shot list (`shoot`) and light plot (`cue`), for any new song |
| `flats.hpp` | the paint shop: drawings that become sawn plywood, and every painted word |
| `theatre.hpp` | boards, gilded arch, curtain, footlights, front rows, hand props |
| `lights.hpp`, `stage.hpp` | the lighting board; the shutter and the lens |
| `words/ja.json`, `words/zh-Hans.json` | the painted words in the other languages, keyed by the English |

## Rules of the staging

- **Cue by words, never by seconds.** `june.at(t0("motorcar")-.1f).left(HIP).face(SLY).over(.4f)`.
- **A shot starts 0.12 s before its first word.** Scenery, marks and lights change 0.01 to 0.03 s before that, so nothing jumps inside a shot. The pose a shot opens on is cued a little earlier with `.over(.1f)`.
- **The camera eases or holds.** It never shakes.
- **Someone who is carried is a `Ride`:** `p.rides.push_back({from,to,where,yaw,turn})` for a boat, a revolve or a waltz. Walking is `go`, appearing is `place`.
- **After staging or moving anyone, run the movement check:** build `show/numbers/smooth.cpp` (the line is in the file), then `out/numbers/smooth SONG`. Anything over 2 is a jump you can see.
- **Overlapping flats stand at least 5 mm apart,** or they flicker.
- **Walking follows the beat,** or a performer's own step: `cadence={seconds a step, first step}` (.44 to .47 at a stroll; longer steps bob like a march). `afoot=0` for someone who is carried.
- **Two cues at the same moment for the same part replace each other:** chain both legs on one cue, `.kick(0,…).kick(1,…)`.
- **A hand on a handle is a `Hold`:** the wrist follows the handle, and the elbow follows the wrist. Keep the handle within about 400 mm of the shoulder.
- **Every painted word goes through `Brush::text`.** A word with no translation stops the render in that language.

## Cutouts: performers in a three.js shot

Most films are built in three.js, and their figures were simple. Where people come near the lens, our own company plays them:

1. **Write the shot's lens down.** `npx tsx render/lens.ts --video sixteen-3d --name sixteen-results --from 229 --to 233.3 [--looks wide,tall]` plays the shot and writes the camera of every frame (place, turn, field, focus, aperture) to `show/numbers/lenses/<name>-<look>.txt`. Commit those files. (The recorder opens the page with `cutouts=0`, which shows any shot without its people.)
2. **Stage it.** A show derived from `Cutout` (`show/numbers/cutout.hpp`): give it the point of the film's room where the performers stand and which way they face, and place everything with `at(x, z)` in the film's own metres. No scenery, only people, their props and their light. Examples: `sixteen.hpp`, `shut.hpp`.
3. **Film it.** `CUT=1 bash show/numbers/plates.sh <show> wide|tall FROM TO` writes `out/plates/<show>/<look>/<frame>.png`: scene light (square-rooted, full scale 4) and a matte, both with the lens's own focus and motion blur.
4. **Hang it.** `src/cinema/kit/cutout.ts`: `new Cutout(show)`, `load` in the section's `prepare`, `place` in its `update` after `cin.shot`. The film's grade, bloom, grain and lyrics treat the people like the rest of the shot. `gain` and `tint` match their light to the room's.

The card covers whatever it is drawn over, so people always stand in front of the set. `behind: true` in `place` lets set pieces nearer than they are cover them: the seat backs in front of a row that sits down, a desk, the wall once somebody is through the door. `plates.sh` notes how far off they are in every frame (`near.txt`), and the card hangs there. When people at different distances need different cover, film each as a show of their own. `glass: true` hangs them behind a window pane. If the shot's camera or timing changes, do steps 1 and 3 again.

**Their shadow:** `new CutoutShade(show, lamp)` puts a second film of them, black, seen from a spotlight of the scene, in front of that light like a slide. The shadows then lie under their feet, over the floor and up the wall. The show's lens stands where the lamp does, with its aim and angle (`LeavingShade` in `sixteen.hpp`; look `square`).

## Commands

```bash
bash show/numbers/build.sh                                               # build
COLS=3 bash show/numbers/look.sh NAME hopes-and-copes "49.7 52.2"        # single frames on one sheet: out/numbers/NAME.png (BUILD=1 builds first)
bash show/numbers/look.sh NAME hopes-and-copes "shots 0 60" 405 720 6     # the middle of every shot in that minute, here in 9:16
bash show/numbers/strip.sh NAME hopes-and-copes 0 64 .4                   # a small frame every 0.4 s, 8 across, to check movement
SHEET=out/numbers/edges.png bash tools/dev/edges.sh hopes-and-copes       # does anything change a frame before or after its cut? (6 min; run it before the final frames)
bash tools/dev/lyzone.sh hopes-and-copes hopes-3d tall                    # does the read-along cover a sign, a face or a hand? every shot, with its lyrics (2 min; wide, then tall)
bash show/numbers/scan.sh faces hopes-and-copes                          # is a face ever covered, or something pushed into a head? every frame, both shapes (15 min; before the final frames)
bash show/numbers/scan.sh cropped hopes-and-copes                        # does the edge of the picture cut through a face, or leave only a sleeve in it? (mostly 9:16; 4 min)
bash show/numbers/scan.sh signs hopes-and-copes                          # which words on signs does the edge of the picture cut? Many are signs behind somebody in a close picture, which is fine: look at the rest
out/numbers/stage hopes-and-copes edges                                  # is a shadow cut off where its map ends (the map turns a little with every sample)? Look there for a pale strip with a straight edge; `Rig::cover` widens the map
bash show/numbers/scan.sh pops hopes-and-copes                           # does anything appear, vanish or jump without a cut? the same way
out/numbers/stage hopes-and-copes lights                                 # does the light ever step without a cut?
out/numbers/stage hopes-and-copes shots                                  # when each shot starts
JF_SLOW=0.5 out/numbers/stage ice-cream 1920 1080 16 3615 120 | …          # true slow motion: frame i is i/30*0.5 s into the song (the homepage loop, tools/trailer/hero.py)
JF_LANG=ja bash show/numbers/look.sh NAME hopes-and-copes "26 41 76"     # the same in Japanese
bash show/numbers/clip.sh hopes-and-copes 40 50 NAME                     # a clip with sound: out/numbers/NAME.mp4
LANES=2 SAMPLES=16 bash show/numbers/plates.sh hopes-and-copes wide      # every frame for the film (also: tall, wide-ja, tall-zh-Hans)
STEP=30 SAMPLES=8 bash show/numbers/plates.sh hopes-and-copes wide 40 60 # one frame a second, to check the lyrics over them
```

**Reading a face scan:** a face behind the house curtain, a card that is meant to cover someone, or one person passing another is staging. An arm through a face, a prop inside a head or a hat brim over an eye is a mistake, even for three frames; a sheet with one picture a second never shows it. When people stand side by side, the arm next to the neighbour goes straight up (`HIGH`) or stays low (`OFFER`, `HIP`), and the wide poses (`VEE`, `WELCOME`) go on the side with room.

`plates.sh` keeps frames that are already there and makes the missing ones; `FRESH=1` makes them again. It always starts at a cut (clothes are simulated from there), so redoing one bad frame plays its shot up to that frame, but only the missing pictures are drawn: delete the bad ones and run it again. One stage render runs on the GPU at a time (`tools/dev/gpu-lane.sh`), and a long run goes under `tools/dev/give-way.sh`, which pauses it while anything else needs the Mac. `tools/dev/go-first.sh COMMAND` does the same for a render that should go ahead of the one under `give-way.sh`. Opening a render page (`render/browser.ts`) pauses it too: beside a native render, a page loses uploads without any error (a whole sign missing), and alone its frames are the same to the pixel.

**Films in other languages:** render `wide` and `tall` first. They note which frames show any words that change (`out/plates/SONG/LOOK/lettered.txt`, found by `lettering.hpp`: it paints every flat in all three languages and looks for the changed parts inside the frame). `wide-ja` and the others then render only those frames and share the rest as hard links. In Nos. 06 and 07 that is more than half of the film.

The shows `rehearsal`, `faces`, `lineup` (every costume), `paint-hopes` and `paint-quiz` are for checking poses, faces, clothes and every flat of a song on a bench.

**Lamps:** the material `LAMP` only shines where the kitchen lamp does. A song sets `white=art.blank_()` (No. 09) to make every `LAMP` surface light itself.

A song's plates take about 2.3 GB per shape and language at 1080p. Delete them once the film is encoded.
