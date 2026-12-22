# New characters (June, Felix, Mr. Okafor, Ada)

**Why:** the user asked for 3D characters that are far better in rigging, movement, design and detail (2026-12-21). Every June and Felix film and the staged songs (Nos. 07, 09, 16) use them.

**What:** `show/figure/`. An anatomical body (GNM Body, Apache 2.0) fitted to each performer, a rig with twist in every limb, and clothes cut by a tailor and hung by a cloth solver each frame. Faces, hair, hands, shoes, performances and cue sheets stay the engine's own.

| File | What it does |
| --- | --- |
| `rigs.cpp` | prints the performers' rest skeletons (`out/figure/rigs.json`) |
| `body.py` | fits the body: `BUILD` holds shoulders, arm lengths, build and girths |
| `tailor.py` | shells, cut lines, solver data, pattern pieces, trimmings |
| `wardrobe.py` | every garment and who wears it (`LOOKS`) |
| `cut.sh [name]` | runs all of it into `out/figure/cast/NAME.fig` (about 20 s each) |
| `rig.hpp` | reads a `.fig`; `Body::fit(Pose)` gives a performance the new proportions; `Rig` moves the skin |
| `cloth.hpp` | the solver |
| `wear.hpp` | draws garments; `Dresser` keeps the cloth from frame to frame |
| `figure.hpp` | the whole performer |
| `look.sh NAME "SECONDS" [X]` | close stills on the rehearsal stage; `HIGH= WIDE= YAW=` frame them |

Needs `ref/gnm/` (model and Python environment, not in the repo) only to cut clothes. `FIGURE=1` turns the new figures on; the old ones are still the default until every costume is ready.

## Done
- June and Felix in everyday clothes, on the rehearsal stage (`FIGURE=1 PLAIN=1`).
- Stage walks turn the body the way it goes; arms hang from the new shoulders.

## Next
1. June and Felix films: use `figure::build` where `Costume::build` draws the everyday clothes; chairs and tables as `Slab`s; run `qa.sh` and `audit.sh`.
2. Okafor's robe, Ada's jacket and backpack; Ada's square head; hair colour bands; blue teeth.
3. Stage costumes (suit, tailcoat, gown, cocktail dress, crew, flapper, middy) with the same tailor.
4. Make the new figures the default, credit GNM in `docs/models.md` and `assets/models.json`, delete this file.
