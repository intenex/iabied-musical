# The cast: June, Felix, Mr. Okafor and Ada

One set of performers plays every June and Felix film, the curtain call and the staged songs (Nos. 02, 06, 07, 09, 16 and the opening and closing of No. 04). They are built in `show/figure/`: an anatomical body fitted to each performer, a rig with twist in every limb, clothes cut from patterns and hung by a cloth solver on every frame. Faces, hair, hands and shoes are the engine's own (`show/june-felix/face.hpp`, `form.hpp`, `groom.hpp`; `show/figure/shoes.hpp`).

## Files

| file | what it does |
|---|---|
| `body.py` | fits the body: `BUILD` holds shoulders, arm lengths, build and girths |
| `tailor.py` | the tailor's tools: shells, cut lines, pattern pieces, seams, stitches, buttons, cloth data |
| `wardrobe.py` | the everyday clothes and who wears them (`LOOKS`) |
| `costumes.py` | the 17 stage costumes (`june-gown`, `felix-tails`, …) |
| `cut.sh [NAME …]` | cuts clothes into `out/figure/cast/NAME.fig`, about 20 s each; names with a dash are stage costumes; no names: everything |
| `rig.hpp` | reads a `.fig`; `Body::fit(Pose)` gives a performance the new proportions; `Rig` moves the skin |
| `cloth.hpp` | the cloth solver |
| `wear.hpp`, `figure.hpp` | dress and draw the performer; `Dresser` keeps the cloth from frame to frame |
| `figure.hpp` `underJaw` | shades the jaw and the throat by how much they see of each other, so no line shows between them |
| `figure.hpp` `fillet`, `blend` | Ada's throat widens in a quarter circle (`ADA_FILLET`) into the underside of her head and takes its colour there; without it she is a ball on a post when she looks up |
| `june-felix/face.hpp` `ADA_CHEEK`, `ADA_TAPER` | how full Ada's cheeks are and how gently they start under the eyes; a steep start is a shelf that shows as a pale line in light from above |
| `touching.hpp` | what the clothes must not pass through: chairs, tables, the other arm |

`FIGURE=0` shows the old performers, for comparison.

## Set up on a new machine

The cut clothes are not in the repo (about 270 MB, made by the scripts). They need Google's GNM Body model (Apache 2.0):

```bash
mkdir -p ref/gnm/model && curl -L -o ref/gnm/model/gnm_body.npz https://huggingface.co/google/gnm-v4/resolve/main/v4_0/gnm_body.npz
```

```bash
python3.13 -m venv ref/gnm/venv && ref/gnm/venv/bin/pip install numpy scipy trimesh pillow pymeshlab scikit-image rtree
```

```bash
bash show/figure/cut.sh
```

The file's SHA-256 is `262c7a3ff1a3b28926b3b251324a58c465eace7a8d1950c9da28f41db3556353`.

## Look

| command | shows |
|---|---|
| `show/figure/film.sh NAME "14:15.0 01:20"` | stills from the films, `out/figure/NAME.png` |
| `show/figure/crop.sh NAME "FILM:SECOND:X:Y:W:H …"` | parts of 1080p stills, at full size |
| `show/figure/play.sh NAME FILM FROM TO` | a clip with sound |
| `show/figure/look.sh NAME "SECONDS"` | close stills on the rehearsal stage |
| `COLS=5 bash show/numbers/look.sh NAME fitting "0.9 1.7 2.4 3.1 3.9"` | the fitting room: every cut through the poses that ask most of a sleeve (four people to a group; add 4 s for the next). Look here after any change to a costume |
| Every gesture in the pose library, held by all four performers, one a second | `COLS=3 bash show/numbers/look.sh NAME poses "0.8 1.8 2.8 …"` (36 poses; `Poses` in `show/numbers/shows.hpp`) |
| `bash show/numbers/look.sh NAME lineup 1` | everyone in costume (`lineup-16`, `-16b` … `-16e`: No. 16's) |

| `show/figure/sheet.sh FILM [wide\|tall] [WIDTH] [EVERY]` | small frames from every shot, `out/figure/sheets/FILM-SHAPE.jpg` |

To look at one moment of a face from any side, set `JF_LOOK="who yaw pitch width [distance [height]]"` (0 June, 1 Felix; degrees from the front of the head; mm; a height of 25 to 35 is the mouth) before `film.sh`. After any change to teeth or lips run `check-mouth` (show/june-felix/README.md): it must list nothing.

`JF_DRAFT=1` hangs rougher folds, about four times faster: use it for anything but a final picture. `film.metal` and the `.motion` files are read when a still is drawn, so a change there needs no build.

A still starts the cloth cold, 26 frames ahead. A tear seen only in a still may not be in the film: check it with `play.sh`.

## Check

| check | finds |
|---|---|
| `out/figure/smooth FILM …` (`smooth.cpp`) | June and Felix: joints that jump, hands and heads that snap. 1.0 is the most a brisk gesture needs; look at anything over 2 |
| `out/numbers/smooth SONG` (`show/numbers/smooth.cpp`) | the same for a staged song; `WALKS=1` lists every walk with its speed |
| `out/figure/furniture FILM …` (`furniture.cpp`) | arms and knees inside a table, counter or window |
| `show/figure/check.sh FILM[:FROM:TO] …` | skin through cloth, cloth through cloth |
| `tools/capture/compare.py LABEL=FILE …` (`living.cpp` writes the files) | how alive a scene is beside the reference clips: how often heads turn, how long people hold still, brows, smiles, blinks |
| `out/june-felix/check-foreground FILM …` (`show/june-felix/check-foreground.cpp`) | an elbow, a hand or the back of a head between the lens and the one the shot is about; the cure is a row in `outOfFrame` |
| `tools/capture/again.py DIR` (`living.cpp` writes the files) | the same arm movement in two places. Two scenes alike at the same second mean the choreography runs on a clock |

The build line is at the top of each file. What the numbers can't see, the eye must: watch the clip at normal size.

## How they move

- **Weight first.** Hips lead, then chest, then head; a standing performer shifts weight from leg to leg at uneven intervals.
- **Eyes before heads.** The eyes arrive in about a tenth of a second and the head follows.
- **Nothing starts at full speed.** Every arm move takes at least as long as its distance needs, and the loose hand trails the forearm.
- **Walks stay near 1.3 m/s** (Ada 0.9), with one step on each beat, and opposite arms and legs.
- **A pose changes on the picture cut, never a frame before.** `settleCuts` in `show/numbers/puppet.hpp` sees to it.
- **June worries, she doesn't glare.** `direction.hpp` softens her frown everywhere.

## Where a performance comes from

The heads, shoulders and faces of June and Felix play measured human performances. The reference clips lie in `out/capture/clips` on this Mac. Nothing of their picture is used: only numbers are read off them, and those numbers are in the repo.

1. `tools/capture/track.py CLIP.mp4` measures heads, faces and shoulders frame by frame; `library.py` turns that into performances, one person without a cut.
2. `tools/capture/perform.py 05` gives a scene its performance. For every phrase and every pause it picks the moment that fits the words, the rhythm of the voice and the mood on the cue sheet, and writes two files:
   - `show/june-felix/acting/05.takes`: which moment plays where. To choose another, edit its line and end it with `keep`; the next run leaves that line alone.
   - `show/june-felix/acting/05.motion`: the numbers the engine plays.
3. `perform.py --same 05` measures the same moments again, after a change to how something is measured.

Where the hands rest and what they do while someone talks comes from the blocking, baked by `npx tsx show/june-felix/motion.mts 05` into `out/june-felix/poses` (a scene takes two seconds):

- People change how they sit on a beat of the talk: as their own line ends, or just before they answer (`REST_BEATS` in `src/cinema/look/toy/perform.ts`). Each change has its own length, one hand sets off after the other, and the hands never land in quite the same place (`REST_HANDS`).
- No two gestures of a kind are the same size (`VARY` in `gestures.ts`).
- A scene whose draw doesn't suit it takes another: a number in `REST_DRAW`. Try one out with `JF_DRAW=3 JF_POSES=out/june-felix/poses-try npx tsx show/june-felix/motion.mts 07`; everything that plays a scene reads `JF_POSES` too.

The rest of the body is worked out by the engine, in this order (`rehearse()` in `direction.hpp`):

| file | does | to change it |
|---|---|---|
| `farewell.hpp` | where someone stands, when the recorded spot is inside furniture or in someone else's picture: `standClear` (the window), `stepBack` (the cooker), `roundTheSideboard` (the light switch), `outOfFrame` (whoever crowds the other's close-up) | a row in the table at the top of each |
| `direction.hpp` `SIDE_ON` | how far Felix stands turned from the window in scene 18 | the number, in radians |
| `gait.hpp` | every walk: about two steps a second, heel to toe. It also finds every turn on the spot and gives it two to four easy steps, or none for a hand's breadth | a row in `WALKS`; `STILL`, `PIVOT_STEP` |
| `chairs.hpp` | every stand and sit: the trunk tips over the feet first | `SLOWER`, `BOW` |
| `laid.hpp` | a quiet hand over the table lies down on it: heel on the wood, every pad touching, and it stays put | `HEEL`, `BEND`, `STICK`, `SCOOT` |
| `hang.hpp` | an idle arm of someone on their feet hangs from the shoulder at its own length (with `HANG_…` in `show/figure/rig.hpp`) | `FLEX`, `HANG_BEND`, `HANG_BESIDE` |
| `intent.hpp` | the captured performance and the cue sheet (`acting/05.cue`). Blinks are the capture's; eyes the scene itself shuts for longer (`LONG_BLINK`), as when he rubs them, stay shut | `CAPTURED_HEAD`, `CAPTURED_BODY`, `CAPTURED_FACE` |
| `diction.hpp` | lips: they meet on every B, P and M | `SEALS` for a word the lip keys leave open |
| `solids.hpp` | elbows and fingers: where a shoulder allows, and no sudden change | |

`tools/capture/grip.py` solves how a hand holds a spoon or a sandwich. To see what one layer adds, leave it out: `JF_NO_CAPTURE=1`, `JF_NO_INTENT=1`, `JF_NO_GAIT=1`, `JF_NO_CHAIRS=1`.
