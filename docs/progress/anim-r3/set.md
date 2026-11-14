# anim-r3 · set (the kitchen set and the props)

## RESUME HERE

**State (2026-11-13):** step 1 of four is landed and the builder was stopped there (the director cut the set to its
first step: the usage budget). Nothing is in flight; the worktree `out/wt-r3-set` (branch `r3-set`) is clean and equal
to what is on `anim-r3`.

**Landed on `anim-r3`:**
- `76d3e88c6` the table, June's box and its contents, the offer letter, the glass, the mugs.
- `4bdc4d600` the night city's small lights (`CITY_POINTS`), the table's relief switch, this note.

**What changed, and where:**
| thing | before | now | file |
|---|---|---|---|
| table top | a pale card with faint plank bands | seven boards, each with its own tone, growth rings (some arched), pores and a dark joint; a data map dips and roughens the latewood, so the lamp's pool breaks along the grain | `set-furniture.ts` `TABLE_WOOD`, `set-tex.ts` `woodBoards()` |
| June's box | smooth slabs; a snake plant (green tubes), a photo, a pen mug, a stapler | corrugated board: kraft liners with fibre, every cut edge shows the flutes, tape on the long flaps' free edges and up the end walls; inside, on a stack of folders: a rosette succulent in a terracotta pot, a spiral notebook, three pens | `set-props.ts` `BOX_FILL`, `set-geo.ts` `cardPanel` `rosette` `spiral`, `set-tex.ts` `kraft` `fluteEdge` `succulentLeaf` `notebookCover` |
| offer letter | mark, name, heading, five grey lines, perks, deadline, signature | the same design fuller: an address block, date and addressee, two paragraphs, a signature over its rule, a footer; on paper with fibre and the tri-fold's creases; the back shows the print through | `set-tex.ts` `letterFront` `letterBack` `paper` |
| glass | a white shell that took the lamp as a milky veil | a near-black clear body: edges and lip darken what is behind them, highlights stay opaque | `set-props.ts` `GLASS_LOOK` |
| mugs | a straight cylinder, a thin ring handle, salmon pink | stoneware: a rolled lip, a turned bare-clay foot, a strap handle; Felix's is terracotta orange | `set-props.ts` `MUG_TERRACOTTA` |
| city | lit windows on toy blocks only | plus about 300 small HDR points under the skyline (window grids of far buildings, a line of sodium lamps) for depth-of-field bokeh | `set-city.ts` `CITY_POINTS` |

**Nothing moved.** Rest spots, grips, the table's top height and edge, the glass's and mugs' radii and heights, the box's
walls (outer faces where the hands' grips expect them) and flaps are as they were. `set-layout.ts` is untouched.

**Switches and constants:**
- `TABLE_WOOD` (tile, base colour, figure, rough, coat, bump) · `&toytable=flat` (colour map only) · `&toytable=nobump`.
- `BOX_FILL` (stack height, the plant's and the notebook's places, the pot, the rosette's radius).
- `GLASS_LOOK` (body, face opacity, edge, pow, shine, env) · `MUG_TERRACOTTA`.
- `CITY_POINTS` (clusters, gain, minPx, size, avenue) · `&toycitypts=0` off · `&toycitypts=K` scales the gain.
- `CARD` (flute pitch, kraft tile) in `set-geo.ts`.

**Cost.** Per frame: no measurable change. Base and this branch rendered interleaved from two servers (the set lab,
1080p, 4 samples, the machine heavily loaded by the other builders): base 172-220 ms, this 160-200 ms a frame, so
about 1.0x. The table's relief on or off (`&toytable=flat`) is inside the noise. Page load: the per-pixel textures
(the wood at 2048x1024, the paper, the kraft) are drawn once per page; not timed on a quiet machine. If it matters,
halve `woodBoards`' `w`/`h`.

**Checked.** book-01 at 2, 10, 30, 46, 60, 84 (16:9) beside the reference stills; book-16 at 22.5 and book-19 at 37
(Felix holds the new mug, the letter face down); the set lab at 0, 3 (dawn: the points are out), 4, 10 (lamp off), 11,
12, 15. A 2 s clip of book-01 28.5-30.5 at 720p: consecutive frames differ by 58 dB PSNR on the floor and 63 dB in a
static wall patch (no crawl there).

**Not checked (say so before calling it done):**
- No 9:16 still was rendered after the change.
- The 2 s clip turned out to be a single on Felix, not a wide, so the table's grain and the city points were not
  measured for crawl under a moving camera. Both are mip-mapped and at least 2.6 px; a wide clip with the window in
  frame is still owed (`render/render.ts --from 22 --to 24`, look at the table and the window).
- `render/toy-qa.ts` (interaction QA) was not run. The box's contents are lower than the snake plant was (the box's
  own height is now 0.345 m, not about 0.47 m), which lowers `set.targetWorld('box')` by about 6 cm (eye-lines at the
  box) and the planner's cover points for shots that are not pinned.

**Evidence** (main checkout, gitignored): `out/r3/set/base/` (before, six stills), `out/r3/set/base-close/`,
`out/r3/set/s1/std/` (after, six stills), `out/r3/set/s1/{box,top,tbl,glass,other}/`, `out/r3/set/s2/` (the city
points: lab crops, the 2 s clip).

## What to do next, ranked (none of it started)

1. **The glass's ice cube and base.** The cube still reads as a rounded plastic block; give it a clear shell with a
   frosted heart and facets. The thick base wants a bright lens ring. Small, and it sits by Felix's hand all night.
2. **Tiles behind the counter** (`set-kitchen.ts`, `set-tex.ts tiles`): grout with depth, each tile slightly off
   plane (a normal or bump map), a glaze that mirrors the under-shelf light as soft streaks. Seen behind June in her
   closes (ref_030, ref_037).
3. **The fridge door** (ref_001, ref_037): magnets, the child's drawing (`set-tex.ts crayon` exists, unused on the
   door), notes, a brushed-metal sheen instead of white vinyl, a real handle. Behind Felix's and June's closes.
4. **The window and its bokeh, with r3-light.** The points are in; the near toy blocks' windows are large rounded
   squares that blur to squares. Either shrink them or let depth of field do it. Sill plants in terracotta (the
   reference has three), a frame with more depth.
5. **Coats with folds** (`set-room.ts`): the olive coat as a knit with pockets and buttons, the raincoat with a
   placket, hanging from their hooks with gravity folds (`set-geo.ts loft` builds a skin over rings).
6. **Cabinet fronts, the stove, the kettle**: rounded satin doors with small wooden knobs, enamel with oven knobs and
   a glass door, the kettle's highlight (a tighter coat, an env reflection of the lamp).
7. **Walls, floor, door**: a roller texture and a darker dado; the herringbone with per-board relief like the table
   (`woodBoards` takes any board count); the hallway beyond the red door as a cool space with a lamp.
8. **The other scenes' props**: the carton, the spoon, the sandwich, the laptop, the phone, the plate.
9. **Table**: the rings read a little like pinstripes in a top-down close; widen `rings` variation or lower `figure`.

## How to verify

```bash
B=http://127.0.0.1:5459
npx tsx render/frames.ts --video book-01 --at 2,10,30,46,60,84 --out <dir> --base $B --q '&toysamples=4'
# the box from above, the table and props close, the glass
npx tsx render/frames.ts --video book-01 --q '&toysamples=4&toycam=0.05,1.25,0.25,-0.1,0.82,-0.24,60' --at 60 --out <dir> --base $B
npx tsx render/frames.ts --video book-01 --q '&toysamples=4&toycam=0.1,1.0,0.75,0.28,0.66,0.1,50' --at 60 --out <dir> --base $B
# the set alone: master, dawn, the window wide, lamp off, the table close, the letter, the dawn table
npx tsx render/frames.ts --lab look-toy-set --video easy-3d --at 0,3,4,10,11,12,15 --out <dir> --base $B
```

## Asks

- **r3-light:** the table top is darker and warmer than it was (`TABLE_WOOD.base`), so the lamp's pool on it and the
  bounce you model off it may want a look. `CITY_POINTS.gain` is yours to scale for the bokeh; tell the set owner if
  the points should be denser or larger.
- **r3-acting / the director:** `set.targetWorld('box')` sits about 6 cm lower (see "Not checked").

## set2 (the environment behind the faces: the second set builder)

### RESUME HERE (set2)

**State (2026-11-14, 07:10 UTC):** stopped at the round's deadline with three landings on `anim-r3`; nothing in flight,
the worktree `out/wt-r3-set2` (branch `r3-set2`, port 5486, server stopped) is clean and equal to what is on `anim-r3`.
`set-layout.ts` is untouched; nothing moved; no file outside the set's was edited.

**Landed:** `d6af971e3` the facades' bokeh · `775b6e768` the tiled wall, the fridge · `8f1ecf223` the utensil rail, the
sill's plants. In order:

1. **The facades' lit windows as bokeh** (`set-city.ts` `FACADE_BOKEH`, the building shader). Found what the "cups" were:
   not the panes' shape but the lens. Behind a close the blur circle at the towers (40-50 px) is wider than a pane (35
   px), and the lens is four views: four offset copies of a small bright pane sum to a shield. So, as the city's points
   already do, each lens view now draws a lit pane as its own disc: as the blur circle at the facade passes `from` …
   `full` (2.5 … 6 px at 1080p) the pane becomes a round disc at least the pane's size and `CITY_POINTS.bokeh` of the blur
   circle wide (never past its own cell), soft-rimmed (`rim` 0.4 of the radius), one flat colour pulled `warm` 0.8 toward
   lamp-warm at `level` 1.15. Sharp (wides, `&toysamples=1`, the day) nothing changes. The sky's `onBeforeRender` hands
   the lens to the shader (`SHARED.uLensK`, `uApD`, `uFocus`). `&toyfacadebokeh=0` is the look before.
   At 4 lens views the discs are round and soft with a faint trace of the view pattern; at 16 they are clean discs
   (`out/r3/set2/s1/zoom.jpg` history: 4 | 16). Cost: a few more operations per facade pixel, not measurable.
   Checked: book-01 at 2, 41, 46, 60; book-19 at 37 (dawn), book-12 at 30 (moonlight), book-05 at 30, book-16 at 22.5.
2. **The tiled wall** (`set-tex.ts` `glazedTiles`, `tileGlint`; `set-kitchen.ts` `TILE_WALL`). Square 75 mm glazed tiles
   with grey grout: each tile its own tone, the glaze thinner at its edges, a pale pool; the data map pillows each
   tile's edge, tilts each a hair its own way (`bump` 0.02) and keeps the grout matte (`rough` 0.9 under the map). The
   under-shelf strip glints in the three rows below it, tile by tile (`glint` 0.07, an additive plane that shares the
   strip's colour object, so it dims and goes out with the strip). The tiles' vertical repeat now matches the plane's
   height (they were stretched a fifth tall). `&toytiles=flat`: the colour map alone, no glint.
3. **The fridge** (`set-kitchen.ts` `FRIDGE_LOOK`, `set-tex.ts` `brushed`, `stickyNote`). A satin, faintly brushed enamel
   (fine vertical streaks in the roughness, `rough` 0.5, `coat` 0.5); on the door, beside the homework and the menu that
   were there: Ada's crayon drawing under two magnets, a yellow and a pink sticky note. The freezer door is untouched.
   Checked: book-01 at 2, 30, 84 and two free cameras on the wall and the door (`out/r3/set2/s2/close.jpg`); book-19 at
   37, book-12 at 30, book-05 at 12 and 45, book-16 at 22.5 (`out/r3/set2/s2/other/sheet.jpg`).
4. **The utensil rail and the sill's plants** (`set-kitchen.ts` `UTENSIL_RAIL`, `set-room.ts` `SILL_PLANTS`). A steel rail on
   the tiles over the hob, under the hood (y 1.42, 4 cm off the wall), with a ladle, a turner, a whisk and a wooden spoon
   on wire hooks: all within 6 cm of the wall, behind the kettle, clear of every hand. On the sill, with the cactus:
   a rosette succulent and a pot of upright blades in terracotta, both outside the casement's swing (x -1.05 … -0.45).
   Checked: book-01 at 2, 30, 84 and free cameras on the wall and the sill (`out/r3/set2/s3/close.jpg`); book-19 at 37
   and 60, book-12 at 30, book-05 at 45 (Felix at the hob, in front of the rail), book-16 at 22.5.

**Switches and constants (set2):** `FACADE_BOKEH` (from, full, size, rim, warm, level) · `&toyfacadebokeh=0` ·
`TILE_WALL` (rough, coat, bump, glint) · `&toytiles=flat` · `FRIDGE_LOOK` (rough, coat) · `UTENSIL_RAIL` (y, inset, off) ·
`SILL_PLANTS` (rosette, blades).

**Cost.** Not measurable: the machine ran at a load of 150-200 while this was timed. Ten book-01 stills (1080p, 4
samples) took 0.9-3.5 s each with everything on and 1.1-2.7 s with `&toytiles=flat&toyfacadebokeh=0`: the two runs
overlap. What was added: about 45 small meshes, four small canvas textures (the tiles' 1024x512 pair, the glint, the
streaks), a few operations per facade pixel. Measure on a quiet machine before relying on "about 1.0x".

**Crawl.** A 2 s clip of the wide with the window and the tiled wall (book-01 29-31, 720p, 30 fps:
`out/r3/set2/s3/wide-29-31.mp4`): three consecutive frames of the wall at 4x show the grout and the glints holding still
(`s3/crawl.jpg`); a static patch of the window holds 41-48 dB frame to frame. The wall's own patch dips to 24-29 dB on
some frames: heads cross near it and the shot drifts, so that number is not a clean crawl measure. So a second clip
with a locked camera at 1080p (`s3/locked-60-61.mp4`, 1 s, `&toycam=0.3,1.6,2.6,0.9,1.25,-2.3,28`: the window, the tiled
wall, the rail and the fridge in one wide, `s3/locked.jpg`): frame to frame the tiles hold 52-72 dB, the fridge door
46-66 dB, the city in the window 44-65 dB (all three dip to 41-42 dB on the encoder's key frames only). No crawl.

**Not checked:** the interaction QA (`render/toy-qa.ts`) was not run (the rail and the plants are against the wall and on
the sill, outside every grip and seat, by the layout's numbers only); the open freezer in 05 was not found on a still
(the freezer door and its pivot were not edited; 05 at 12 and 45 render); 9:16 was looked at once (book-01 at 30, 60, 84:
`out/r3/set2/v916/sheet.jpg`).

**Left, ranked (none started):**
1. The lens's four views still show faintly in the facades' discs (a soft shield at 4 views, a clean disc at 16:
   `s1/zoom.jpg` history). The cure is on the lens side (more views on a close: r3-light's `STROBE.min`) or drawing each
   disc past its own cell (the shader would read the 3x3 neighbours).
2. The window frame with more depth; the radiator's fins and valve; the roof garden's string lights as lens discs.
3. Cabinet fronts: rounded satin doors with small round knobs (they are flat slabs with brass bars); the stove's knobs
   and oven glass; the kettle's tighter highlight.
4. The red door (panels with a soft bevel) and the coats (seams, the backpack's straps and zip).
5. Walls (a roller texture, a darker dado) and the herringbone (board variation, a soft reflection): both change every
   film's look, so a director's eye first.
6. The first builder's list above: the glass's ice cube, the other scenes' props.

**Asks (set2):**
- **r3-light:** the facades' discs take the lens from `CITY_LENS` as the points do; `FACADE_BOKEH.level` and `warm` are
  yours to grade. With 8 views on a close the discs would be clean.
