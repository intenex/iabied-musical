# The cast: June, Felix, Mr. Okafor and Ada

One set of performers plays every June and Felix film, the curtain call and the staged songs (Nos. 07, 09, 16 and the opening and closing of No. 04). They are built in `show/figure/`: an anatomical body fitted to each performer, a rig with twist in every limb, clothes cut from patterns and hung by a cloth solver on every frame. Faces, hair, hands and shoes are the engine's own (`show/june-felix/face.hpp`, `form.hpp`, `groom.hpp`; `show/figure/shoes.hpp`).

## Files

| file | what it does |
|---|---|
| `body.py` | fits the body: `BUILD` holds shoulders, arm lengths, build and girths |
| `tailor.py` | the tailor's tools: shells, cut lines, pattern pieces, seams, stitches, buttons, cloth data |
| `wardrobe.py` | the everyday clothes and who wears them (`LOOKS`) |
| `costumes.py` | the ten stage costumes (`june-gown`, `felix-tails`, …) |
| `cut.sh [NAME …]` | cuts clothes into `out/figure/cast/NAME.fig`, about 20 s each; names with a dash are stage costumes; no names: everything |
| `rig.hpp` | reads a `.fig`; `Body::fit(Pose)` gives a performance the new proportions; `Rig` moves the skin |
| `cloth.hpp` | the cloth solver |
| `wear.hpp`, `figure.hpp` | dress and draw the performer; `Dresser` keeps the cloth from frame to frame |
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
| `bash show/numbers/look.sh NAME lineup 1` | everyone in costume (`lineup-16`, `-16b` … `-16e`: No. 16's) |

A still starts the cloth cold, 26 frames ahead. A tear seen only in a still may not be in the film: check it with `play.sh`.

## Check

| check | finds |
|---|---|
| `out/figure/smooth FILM …` (`smooth.cpp`) | June and Felix: joints that jump, hands and heads that snap. 1.0 is the most a brisk gesture needs; look at anything over 2 |
| `out/numbers/smooth SONG` (`show/numbers/smooth.cpp`) | the same for a staged song; `WALKS=1` lists every walk with its speed |
| `out/figure/furniture FILM …` (`furniture.cpp`) | arms and knees inside a table, counter or window |
| `show/figure/check.sh FILM[:FROM:TO] …` | skin through cloth, cloth through cloth |

The build line is at the top of each file. What the numbers can't see, the eye must: watch the clip at normal size.

## How they move

- **Weight first.** Hips lead, then chest, then head; a standing performer shifts weight from leg to leg at uneven intervals.
- **Eyes before heads.** The eyes arrive in about a tenth of a second and the head follows.
- **Nothing starts at full speed.** Every arm move takes at least as long as its distance needs, and the loose hand trails the forearm.
- **Walks stay near 1.3 m/s** (Ada 0.9), with one step on each beat, and opposite arms and legs.
- **A pose changes on the picture cut, never a frame before.** `settleCuts` in `show/numbers/puppet.hpp` sees to it.
- **June worries, she doesn't glare.** `direction.hpp` softens her frown everywhere.
