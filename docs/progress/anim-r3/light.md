# r3-light: the light and the lens (anim-r3)

## RESUME HERE

Owner of `src/cinema/look/toy/look.ts`, `look-approved.ts`, the light levels in `set.ts` / `set-night.ts` /
`set-moonbeam.ts`, `tools/toycam/`, `tools/toyqa/skinpar*`. Worktree `out/wt-r3-light` (branch `r3-light`), dev server
:5458 (PID in `.vite.pid`), scratch `~/code/iabied-musical/out/r3/light/`.

**State (the round's wrap, 2026-11-13).** Landed on `anim-r3`, in order: the light and the grade (cc9f5713), the
re-frame for the smaller heads (cf98b0be), the apertures (22edc9bd), the per-shot step back (30bd8ceb), more direction
on faces with a cool rim and shade fill (b3fc07fe), the pull's rise, swing and reader's medium (d1f70a49, 86140509).
Nothing is uncommitted. No pin in `look-approved.ts` was touched and no set file was edited. The dev server is stopped;
start it again as in the brief (port 5458). What's left is under "The director's review" and "Next". Every R3 feature
has its own switch (`&toyr3frame=0`, `&toyr3pull=0`, `&toyr3read=0,0`, `&toyr3lens=`, `&toyr3grade=`) and `&toyr3=0`
turns the whole round's look off.

### Landed

1. **The R3 light, step 1** (look.ts; `&toyr3=0` plays the look as before the round, the before of any pair):
   - `R3_CLOSE` (feeds `CLOSE_LIGHT`): the subject of a close, single or OTS takes less of the room's flat direct light
     (`direct` 0.5 -> 0.3), the made-up key comes from further round to the lamp's side and higher (`lead` 0.5 -> 0.9,
     `min` 0.6 -> 0.7, `pitch` 0.35 -> 0.45) at `k` 0.45 -> 0.8: the cheek toward the lens falls into a soft shade (short
     lighting, as ref_030 and ref_017). The rim panel behind the head is the night's cool blue (`rimCol` 0xb0c4ff, `rim`
     35 -> 48) and goes back to the old warm one (`R3_RIM_DAY`) with the grey hour, the dawn and the day (a blue rim under
     the dawn's sun read as blue hair: 19 at 54). Old overrides still work: `&toyclose=direct,k,rim`,
     `&toyclosedir=lead,pitch`.
   - `R3_GRADE`: the film tone curve (`film` 0.6, `contrast` 1.35, `toe` 0.6: deeper darks that keep their colour, a real
     shoulder on foreheads and the cardigan), saturation x `sat` 0.92 (the curve enriches the skin's orange), and only
     lamps and glints bloom (`bloomAt` 1.2: at the engine's 0.8 every lit face wore an orange haze against the dark
     walls). `&toyr3grade=film,contrast,toe,sat,bloomAt`.
   - `R3_LENS.fill` 1.2 (cinema.ts `dofFill`): the lens's four views melt into one soft disc instead of four sharp copies
     of the kitchen and the city lights. `&toyr3lens=fill`.
   - Checked before/after (`&toyr3=0` against the default) on 01 (2, 30, 41, 46, 53, 84), 12 (10, 30), 16 (10, 33),
     19 (20, 54), 10 (11, 26, 50): sheets in `out/r3/light/cmp/` (`s1_*.jpg` ours before | after over the reference,
     `regA.jpg`, `regB.jpg` before | after). The dark kitchen (12, 10 at 50) reads the same, a little deeper.

2. **R3_FRAME, the shots on a face re-framed for the round's proportions** (look.ts `r3Frame`, called at the end of
   `shotCam`; `&toyr3frame=0` off, `&toyr3frame=zoomClose,zoomSingle,zoomOts,eyes,head` to try in 16:9). Every plan, pin
   and search still frames the head it knew; the played camera then:
   - takes a longer lens: tan(half-angle) / `zoom` (close 1.12, single 1.12, OTS 1.1; 9:16 OTS `otsPort` 1.04), by the
     share the subject's head is smaller than the toy's (`DIMS.headScale`: June and Felix whole, Okafor and Ada none). The
     camera stays where it was, so eye-lines, cheats, sides and clearances are untouched and nothing bulges;
   - tilts down until the subject's calm eyes (CALM's rest: what the camera itself follows) sit `eyes` of the frame's
     height from the top (16:9 0.36, 9:16 0.34): the reference's upper third. It only raises the picture, at most `max`
     0.13 of the frame, and stops where the calm crown would come within `head` (0.035 / 0.04) of the top;
   - 9:16 closes and singles are sized by height in `portraitSingle`: the frame now ends `below` 0.55 m (close) and
     0.86 m (single) under the eyes (0.62 and 0.95 before; tighter cut the hands of a gesture, 01 at 84).
   - Checked: 01 at 7, 15, 38, 41, 53, 84 in 16:9 (`cmp/f1.jpg`) and 15, 41, 53, 84 in 9:16 (`cmp/p1.jpg`, before over
     after at the first try's tighter `below`), 16 at 8 and 33, 19 at 20 and 54, 10 at 11 and 26, 12 at 30 and 40
     (`cmp/f2.jpg`), and a clip of 01 39.8-42.1 (`clip-f2-41.mp4`): a background patch moves by the grain alone.
   - Not done: two-shots and wides keep their lenses (the heads are smaller in them; the reference's two-shots are
     tighter); the released pins' `adj` values were not re-searched for the new proportions.

3. **R3_LENS apertures** (look.ts, where `cin.shot` is called; `&toyr3lens=fill,close,single,ots,two`): the lens's
   radius on a face, by the shot as it plays: close 0.012 m (0.0042 before), single 0.009 and OTS 0.008 (0.0036), two-shot
   0.004 (0.0024). With `fill` the kitchen and the city behind a close melt into soft discs; the face stays sharp from the
   nose to the ear (`cmp/d1.jpg`, `cmp/d1_41crop.jpg` at full size). Wides, establishing shots and inserts are unchanged.
   Also in this commit: June's top-knot may leave the frame (`R3_FRAME.knot`: hair more than `min` 0.075 m over the
   cranium counts only `keep` 0.03 for the headroom), as in ref_030; with the knot counted her eyes stayed at 44%.

4. **R3_PULL, closes and singles stand back on a longer lens** (16:9; look.ts `shotPull`, `pullBack`, `ShotPlan.pull`;
   `&toyr3pull=0` off, `&toyr3pull=closeDeg,singleDeg,max`; `[toy-pull]` lines under `&toycamdebug`). The plans put a
   close 1.25 m from the face on a 45 mm-equivalent lens (singles 42 mm at 1.95 m), near enough that a head bulges. The
   played camera steps back along its own axis and narrows its lens by the same factor: the subject keeps its size and
   place, the background comes forward and softens. Toward `lens` close 21 deg (65 mm), single 24 deg (56 mm), at most
   `max` 1.7 times the distance. Chosen once per shot from five poses sampled across it (the plans' way, the same for
   every render worker): the furthest of `steps` that stays where keepInRoom and keepOutOfSolids leave it, `gap` 0.45 m
   off the other's body, and brings no more of the other, their props, near furniture, the coats or the box over the face
   into the frame than the plan's own camera has. The eye-line cheat's camera is its own (`cheatCam`) and is untouched,
   so nobody's eyes moved.
   - 01: every close of June 1.29x (27 -> 21 deg, 1.27 -> 1.64 m); singles 81.64 1.21x, 88.02 1.11x; the close of Felix
     at 9.23 (31 mm at 0.90 m, the widest in the film) finds no clear step back and stays (see Next). 16's and 19's
     closes of June, 12's two, 10's close of Felix 1.29-1.30x; 10's single of Okafor none.
   - Checked: `cmp/pl1.jpg` (01 at 41, 62, 85, 89), `cmp/pl2.jpg` (16 at 33, 45; 19 at 20, 54; 10 at 26, 36; 12 at 30,
     40), and a clip across the cut into a pulled close with three workers (`clip-pull-57.mp4`: the background moves by
     the grain alone, nothing at the workers' joins).

5. **More direction on faces** (the director's review at 9f33c618, item 2): `R3_CLOSE` `direct` 0.3 -> 0.22, `k` 0.8 ->
   0.9, `lead` 0.9 -> 1.05, `min` 0.7 -> 0.8 (the near cheek further into the shade), `rim` 48 -> 85 with `rimCol`
   0xa8c0ff (a cool rim that shows on the strand hair and the shoulders), and `cool` 0.8 with `R3_COOL`: a blue fill on
   the skin's shade side, from the side of the lens away from the key (the skin's glow channel, which keeps its colour;
   only at night with the lamp on and no screen on the face). `cmp/k1.jpg`: 01 at 41 before | after, 53, 84. If the shade
   reads bruised on the new skin, lower `R3_CLOSE.cool` first.

6. **The pull's rise, swing and reader's medium** (look.ts `shotPull`, `ShotPlan.rise` / `.swing` / `.wide`, all once
   per shot from the same samples; `&toyr3pull=0` turns all of it off):
   - `R3_PULL.rise`: where the face's pitch is more than `allow` 0.1 rad above the line to the lens (the samples' mean),
     the camera comes up until it is within it, at most `max` 0.5 m, the aim kept.
   - `R3_PULL.swings` [0, 0.25, 0.45] rad round the subject, away from the other, when that buys `gain` 0.12 more step
     back and the face is still within `face` 1.0 rad of square at most samples. 01: the single at 81.64 swings 0.25 and
     steps back 1.52x (24 deg), the single at 92.39 swings 0.45 and 1.35x (`cmp/r2.jpg`, bottom row). The eye-line cheat
     still aims at the plan's camera: watch the eyes in swung singles.
   - `R3_PULL.read`: a close on someone holding a page or phone up widens about the eye-line until the lower hand is at
     `hand` 0.9 of the frame (at most `max` 1.6x), but only as far as the step back then brings the lens to `lens` 36 deg
     or under. Such a medium may take in a little of the other and their props as a soft foreground (`other` 0.04 of the
     frame, `props` 1.5 of intrusion more than the plan's camera; `&toyr3read=0,0` for none). **01's close of Felix at
     9.23 (the director's item 1) now plays from 1.6 m on a 45 mm, 1.35 m up (0.9 m, 31 mm, 1.17 m before), the letter
     and the hands mostly in frame, June's sleeve and the box's corner soft at the lower left** (`cmp/r5.jpg`; `cmp/r4.jpg`
     is the looser `&toyr3read=0.12,1.5`: the whole letter and hands at 37 mm with a quarter of the frame June).
   - Checked on 01 at 12, 17, 38, 41, 85, 93.5 and 16 at 12, 20, 33, 45 (`cmp/r2.jpg`, `cmp/r3-16.jpg`); other films'
     swung shots are not looked at yet: list them with `&toycamdebug` (`[toy-pull] ... swing`).

### The director's review at 9f33c618: what is not done

- **Item 1, 01's close of Felix at 9.23-22.46 (low, near, up his nose, the letter cutting the frame).** Found why: Felix
  (head 0.70, 1.15, 0.05) looks up at June standing behind the table (-0.03, 1.41, -0.55), his face pitched up about 17
  deg, and the close's camera stands at his own head height (1.17) 0.9-1.0 m off on the pin's `k` 0.7 dolly, so it looks
  up under his face. R3_PULL finds no step back (`[toy-pull] ... stopped by other,other,other,other,props,props,props`):
  June and her box stand beside the lens's axis and come into the frame as it backs off. Done as far as item 6's
  reader's medium goes (1.6 m, 45 mm, 1.35 m up, a small soft foreground). Still short of ref_017: the hands are cut at
  the frame's bottom at 17 s, the lens is a 45 mm not a 65, and the background is the door wall, not the window (he faces
  June's chair; the window is behind the camera's side). To go further: `&toyr3read=0.12,1.5` (more of June in the
  foreground), a hand re-pin (`&toyadjset=9.23:<ang>:1:<dy>`, then the read-back and `genapproved.py`), or June a step
  further from the table's end in 9-22 (the blocking is not this file's). The reader's medium was also looked at in 19
  (`cmp/r6-19.jpg`: the closes of Felix with the page at 1.70 and 11.62 play as mediums, 1.55x wider and 1.7x back; June's
  close at 25.54 swings 0.25); 11's phone and 17's letter are not looked at yet: list them with `&toycamdebug`
  (`[toy-pull] ... wide`).
- **Item 3, the city lights as square clusters.** The lit windows are small quads on the city's facades (set-night /
  the city, r3-set's), and the lens is four views at `&toysamples=4`: each window shows as four soft squares. Asks for
  r3-set below; on this side, more lens views on a face (`STROBE.min` 4 -> 8 for closes, singles and OTS: up to 2x those
  frames when nothing moves) would round the discs, not yet tried.

### Next (ranked)

1. **The wide lenses that are left.** 01's close of Felix at 9.23 (31 mm at 0.90 m: `[toy-pull]` says no clear step
   back; find which test stops it, probably June's body on her way in or the chair behind the lens, and either re-pin
   its `adj.k` toward 1 with `&toyadjset=9.23:NaN:1:NaN` or let the pull pass that test), the OTS at 24.27 (29 mm at
   1.50 m: OTS shots are not pulled, their foreground would change), the single at 92.39 (38 mm). 9:16 is not pulled
   (its closes and singles are sized by height at 30 and 32 deg).
2. Two-shots and wides: the heads are smaller in them; the reference's two-shots (ref_045, ref_049) are tighter.
3. Contact shadows and occlusion: `&lookdev=ao:0.7,contact:0.6` works today (cinema.ts grounding); needs a cost
   measure and a look at closes (chin, hands on the table) before it goes into `R3_GRADE`.
4. The room's low key: the reference's walls are darker round the lamp's pool (set.ts `LIGHT.fill` 4.5 and the
   hemisphere's lamp share); try 3.0 with the skin's exposure re-checked by `tools/toyqa/skinpar.mts`.
5. Skin parity after R3_CLOSE: run `skinpar.mts` on 01, 14, 16, 19 closes; step 1 was judged by eye.

### How to verify

```bash
B=http://127.0.0.1:5458
npx tsx render/frames.ts --video book-01 --at 2,30,41,46,53,84 --out <dir> --base $B --q '&toysamples=4'          # after
npx tsx render/frames.ts --video book-01 --at 2,30,41,46,53,84 --out <dir0> --base $B --q '&toysamples=4&toyr3=0'  # before
```

Engine look-dev that needs no code: `&lookdev=ao:0.7,contact:0.6,film:1,dofFill:1.2,bloomThreshold:1.2` (cinema.ts lays
these grade fields over every frame).

### Cost

A 1080p frame at `&toysamples=4`: the film curve, the bloom threshold, the re-frame and the apertures are free;
`dofFill` adds one full-screen blur pass per sub-frame; R3_PULL poses the cast five more times once per shot per page.
Not measured to a number: under the round's load (300-400) the same frame took 0.3 to 6 s between runs. Under that load
book-01's stills came in at 0.25-1.0 s a frame before the round and 0.45-1.5 s after, and a 75-frame 720p clip with three
workers rendered in about 20 s. Measure on a quiet machine: `&toyr3=0` against the default on the same frames.

### Asks

- **r3-set (the city behind the window):** for round bokeh the lights need to be points, not window-shaped quads: a few
  dozen small emitters (a pixel or two at 1080p in a wide, HDR 6-10) that write depth, so the lens fill (`dofFill`) and
  the aperture spread each into a disc. The facades' lit windows can stay for the wides.
- **cinema.ts (shared):** `dofFill` leaves additive sprites and glass at the blur of the surface behind them; the window
  glass in front of the city may be why the lights keep hard edges in closes.

## light2 (the fix-up pass: five defects from the director's review)

**RESUME HERE (light2, 2026-11-14 06:20 UTC).** All five items landed on `anim-r3` (30eb75f5 the rim, 6d171577 and
6ebbbb1c the reader's medium, 6157dab0 and f579d310 the knot, 804decd6 the city's discs, then the wides' key); nothing
is uncommitted; the dev server (:5467) is stopped. tsc clean. Checked in 01 (16:9 and 9:16), 16 and 19 stills. Open,
ranked: (a) June's box is still a soft corner at the lower left of Felix's medium, 01 at 9.23-16 (item 4: the
blocking's); (b) the near towers' lit windows blur to cups, not discs (item 5: r3-set's facades); (c) the wides' key
(item 6) is subtle: push it with `&toyr3wide=0.5,0.6` and look at every film's wides before raising the default;
(d) the eyes in a knot wearer's 16:9 close sit at 0.42-0.44 of the frame, under the upper third (item 3: a looser
`R3_FRAME.knot.zoom` raises them and shrinks the face).

Worktree `out/wt-r3-light2` (branch `r3-light2`), dev server :5467, scratch `~/code/iabied-musical/out/r3/light2/`
(`b0/` the stills before this pass, `n2.jpg`, `n3.jpg` before | after).

1. **The cool rim off the noses (landed).** look.ts `R3_CLOSE`: `rim` 85 -> 62, new `rimYaw` 0.26 rad (the panel's
   angle off straight behind the head; 0.5 before, `CLOSE_LIGHT.rim.yaw`), `cool` 0.8 -> 0.35, and `R3_COOL.front`
   0.36 -> -0.3 (the cool fill comes from behind the shade side: a normal that faces the lens takes none). June's nose
   tip keeps the lamp's colour (01 at 41, 46), the pale line down Felix's nose is gone (01 at 12, 05 at 2).
   `&toyr3rim=rim,yaw,cool,front` to try (`&toyr3rim=85,0.5,0.8,0.36` is the look before).
2. **Felix's close with the letter, 01 at 9.23-22.46 (landed).** Why it could not be the reference's long-lens medium:
   June stands 0.95 m from him, 39 deg off the lens's axis, with the box held toward the table; any camera 1.5 m or more
   from him with his hands in the frame (a 33 deg half-width) has her and the box inside it, whichever way it swings
   (swung, the wider lens took in more of her). So the reader's medium now stays nearer than she is: look.ts
   `R3_PULL.read` `other` 0.04 -> 0, `props` 1.5 -> 0.5 (no more of the other than the plan's own camera has), `lens` 36
   -> 54 deg (the widest lens a reader's medium may play on), `hand` 0.9 -> 0.84, `max` 1.6 -> 1.8, `tries` (finer steps
   of the wider lens), no swing unless it is clean, and `eyes` 0.25: the frame tilts down until the calm crown is
   `R3_FRAME.head` from the top, so both hands and the page are in. 01 at 9.23: 1.0 m, a 54 deg lens (wide 1.48, pull 1),
   him alone with a small soft edge of June's sleeve at the lower left (`h1.jpg`, `h2.jpg` top row; 19's reader shots
   bottom row). `R3_PULL.read.clean` 0.012 with `read.swings`: a swing that leaves nothing of the other or their props
   in the frame is taken first where one exists (none in 01). `&toyr3read=other,props,hand,max,lens,clean,eyes`
   (`&toyr3read=0.04,1.5,0.9,1.6,36,0,0.36` is close to the look before). 9:16 is not pulled or widened (as before): its
   own camera already holds his hands (`p0.jpg`). Left: the lens is wide (25 mm) at 1 m; the clean long-lens medium
   needs June a step further from the table's end in 9-22 (the blocking, acting's).
3. **June's top-knot whole in her closes (landed).** look.ts `R3_FRAME.knot`: `whole` (the headroom counts the knot's
   top, not `keep` of it), `zoom` 0.84 (a knot wearer's close, single is that much looser in 16:9: with her knot the
   head is a taller subject) and `eyes` 0.44 (the frame may tilt up for the knot until the eyes are that far from the
   top; r3Frame's new `knot` argument: it only ever tilted down before). 01 at 41, 46, 60 and 16 at 33: the knot's top
   is in with a little air, the eyes at 0.42-0.44 of the frame's height (`k1.jpg`). `&toyr3knot=0` is the old cut,
   `&toyr3knot=zoom,eyes` to try. 9:16 keeps its lens (sized by height), counts the whole knot and may tilt up for it
   too (`w2p.jpg`: 01 at 41, 46, 60 and 16 at 33 in 9:16). The tilt follows
   the steady eyes and crown as before: no new motion.
4. **The director's look at item 2 (6157dab0): eye level, and the table not white (landed; this replaces item 2's
   numbers).** The near camera kept the hands in by tilting down from above, so the floor filled the background. Now a
   reader's medium (`shotPull`, the `reader` branch):
   - stands at the reader's eye level (`R3_PULL.read.level`, `over` 0.02 m above the eyes, at most `drop` 0.25 m under
     the plan's camera: `plan.rise` may now be negative);
   - steps back first: the furthest of `read.backs` [1.7 ... 1.1] that stays clear on the lens the crown and the lower
     hand ask for *from there* (`wideFor(m)`: crown at `R3_FRAME.head`, hand at `read.hand` 0.88; the frame tilts for
     both, `read.eyes` 0.2, `read.tilt` 0.2), taking in at most `read.other` 0.02 more of the other and `read.props`
     1.25 more of their props than the plan's camera; only where no step is clear, the plan's distance on the wider
     lens (`read.tries`, `read.lens` 54);
   - holds the reader within `read.centre` 0.07 of the frame's middle (the plan's lead room let the box in).
   01 at 9.23: `rise 0.028 wide 1.39 swing 0.25 pull 1.70`: 1.7 m, a 31.5 deg lens (43 mm), eye level, the wall and
   bench behind him, both hands and the page in (`j67.jpg` top row, `v1.jpg`; 19's reader shots bottom row left).
   **What is left: June's box is a soft corner at the lower left (about a quarter of the width, a third of the height at
   10-12 s).** It cannot be cleared from eye level with the hands in: the box is held over the table's end between any
   such camera and his hands (item 2's geometry). The fixes are the blocking's (June a step back from the table's end
   in 9-22, or the box lower), or `&toyr3read=0,0.5` (no foreground: the near camera, looking down).
   `&toyr3read=other,props,hand,max,lens,clean,eyes,level,centre`.
   - **The white table was the rim panel**, not the grade: at 0.55 m behind the head its cool light washed the table
     top in front of a seated subject (`u012.jpg`: rim off | before | after). `R3_CLOSE.rimDist` 0.3 m and `rimSize`
     0.136 m (0.55 and 0.25: the same solid angle at the head, a third of the spill). `&toycloserim=w,h,dist`.
5. **The city's small lights as lens discs (landed).** Found which: not the blur's shape but its reach. The points
   (set-city.ts `CITY_POINTS`, 2.6-pixel additive dots that write no depth) were drawn once per lens view, and the lens
   fill's 28 taps cannot resolve a dot that small: each became a square cluster of ring-shaped specks (`cb60.png` left).
   Now each point draws its own disc when the lens is open: set-city.ts `CITY_LENS` (aperture and focus, written by
   look.ts after `cin.shot`; 0 with one sub-frame), `CITY_POINTS.bokeh` 0.85 (the disc's width as a share of the blur
   circle at the point's distance) and `level` 1.2 (its scene light); in focus they are the dots as before. `cb3.png`:
   01 at 60 and 41, 16 at 33. `&toycitybokeh=0` is the look before. Edits marked `// r3:light2`.
   Left: the near towers' lit windows are window-shaped quads on the facades (r3-set's), so they blur to soft cups, not
   discs; the roof garden's string lights (a few orange specks, 01 at 60 by the vase) are still dots.
6. **A little key direction in the wides and two-shots (landed, subtle).** look.ts `R3_WIDE` (`direct` 0.7, `k` 0.35,
   `soft` 0.2), in `lightCast`: in a wide, establishing shot or two-shot everyone's skin takes 0.7 of the lamps' flat
   light and the rest comes back as a made-up key from the lamp's side of the lens (the close key's direction; the side
   eases through the lens as a head crosses the lamp's line, so nothing pops). The room, clothes and hair are untouched.
   `x01.jpg`, `x01c.jpg` (01 at 2, 30, 96: off over on), `y01.jpg` (16 at 2, 28; 19 at 1, 32, 62). `&toyr3wide=0` off,
   `&toyr3wide=direct,k` to try.

## light3 (the camera fixer: a moved camera stays in the room)

**RESUME HERE (light3, 2026-11-14 07:15 UTC).** Landed on `anim-r3`: eb2a35853 (the wall fix), 2653a4d60 (an
over-the-shoulder's lens fallback, the sweep tool), 89e64577e (the other's head at the frame's side), then this note.
Nothing is uncommitted; both dev servers (:5487, the frozen :5587) are stopped; tsc clean. Worktree `out/wt-r3-light3` (branch `r3-light3`), scratch
`~/code/iabied-musical/out/r3/light3/` (`fix18/` and `final/` the stills after the fix, `c/` item c's pairs,
`before-final.txt`, `after-final.txt` and `sweep-final.txt` the sweeps' lists, `sweep-*.json` their samples).

1. **The camera behind the wall (landed, eb2a35853).** 18's three pinned singles of Felix at the window (1.70, 12.75,
   36.52) and `18~enforce`'s at 8.88 played from outside the back wall (lens at z -2.70; the wall's inner face is -2.30):
   a dark wall plane over most of the frame. Why: R3_PULL's "is it clear" test asked whether keepInRoom and
   keepOutOfSolids would move the camera, and both leave a camera where it is when its aim is itself within their margin
   of a wall (keepInRoom's `k <= 0.05` return, keepOutOfSolids finding no clear point on the line to the aim). Felix
   stands 0.45 m from the back wall, so the aim was inside the margin, the test passed everything, and the swing 0.45 with
   pull 1.7 went through the wall. The rise had the same hole: where no step of it was clear it kept the whole rise.
   Now (look.ts, `R3_PULL.wall`, `.sight`, `.every`; `r3Inside`, `sightBlocked`; `&toyr3safe=0` plays the rule as
   before, the before of the sweep):
   - a camera the rule moves (step back, swing, rise) must be `wall` 0.25 m inside every wall, front included, and clear
     of every solid, the kitchen run and the lamp (`camClear`);
   - no more of its line to the subject's head may run through a wall or a solid than the plan's own camera has
     (`sight`: sampled every 4 cm to 0.3 m short of the head; in the first 0.5 m a solid counts from 0.1 m off);
   - both are tested in the search at the pull's samples, and then the chosen camera is checked across the whole shot
     (every 1.5 s, its start, middle and end, past the search's 12 s): where it fails anywhere, the largest step of
     `steps` that fits, then the rise alone, then the plan's own camera (pull 1, no swing, no rise: the camera as before
     the round, always valid). `[toy-pull] ... leaves the room or loses the head at <t>` under `&toycamdebug`.
   - 18 now: 1.70 pull 1.18, 12.75 pull 1.24, no swing; 01's pulls are the same shot for shot.
   The nets themselves (keepInRoom, keepOutOfSolids) are untouched: the pinned plans were approved against them.
2. **The sweep (tools/toycam/roomsweep.mts).** Every film in `public/show/audio/` (37), 16:9 and 9:16, every shot at
   its start, middle and end: the played camera (`window.__toyPlayed`, written by look.ts each frame: lens, aim, lens
   angle, the plan's pull, swing, rise, wide, otsOwn, everyone's head, eyes and crown) against the room's walls, the
   solids (`insideSolid`), the line to the subject's head (a line out through the open front door or the hall's doorway
   to someone standing there is not a wall), and the subject's head against the frame.
   `npx tsx tools/toycam/roomsweep.mts <base> <out.json> ['&toyr3safe=0'] [films]`; `ASP=land`, `JOBS=n`,
   `REUSE=a.json,b.json` (the tests again on saved samples). Run it against a frozen server
   (`tools/i18n/vite.norld.config.ts`) while editing.
   **Before the fix** (`&toyr3safe=0`, 16:9, 309 shots): 4 shots with the lens outside the room and a wall on the line
   to the head (18 at 1.70, 12.75, 36.52; 18~enforce at 8.88), 0 inside a solid. **After** (16:9 and 9:16, 622 shots,
   1866 samples): 0 outside, 0 inside a solid, 0 blocked lines. 9:16 is never stepped back (`shotPull` is 16:9 only).
   Swept again in 16:9 on 89e64577e (item 4 in): 0, 0, 0; the other's head at the frame's side in a single, 18 shots
   before the round's fixes, 12 after (the 12 are the plans' own cameras: "Not done", 2).
   Looked at after the fix: 18 at 2, 6, 14, 38 and 18~enforce at 9, 10 (`fix18/sheet18.jpg`): Felix framed by the
   window, the camera in the room. 13 at 0-4 s is dark on purpose (the lights are off until June reaches the switch).
3. **An over-the-shoulder keeps the plan's own lens where the round's cuts the foreground head in half (landed,
   2653a4d60; the director's item c).** `R3_FRAME.otsCut`, `ShotPlan.otsOwn`, once per shot from the pull's samples: the
   other's head (a ball of `r` 0.105 m) shows a share of its width in the frame; between `out` 0.1 and `whole` 0.72 the
   frame's edge runs through the face. Where the round's lens (zoom 1.1) cuts it at half the samples or more and the
   plan's lens at `gain` 0.4 fewer, the shot plays on the plan's lens (the tilt for the eyes stays; the camera does not
   move). 08 at 1.70 and 13 at 25.18: June's whole head and shoulder are a foreground again (`c/ots.jpg`, before |
   after). `&toyr3ots=0` off; `[toy-ots-cut]` under `&toycamdebug`.

4. **A moved camera brings no more of the other's head in at the frame's side (landed, 89e64577e; item c).**
   `R3_PULL.head` (`r` 0.12 m, `more` 0.02, `least` 0.03), `headInFrame`: in the search and in the whole-shot check, the
   share of the other's head inside the frame may be no more than the plan's own camera has (or under 3%); else a smaller
   step, else the plan's camera. The body's share (`otherRayShare`) hardly counted a head at the edge. 03 at 37.71 (pull
   1.70 swing 0.25 -> 1.12, no swing) and 45.54 (1.49 swing 0.25 -> none), 06 at 15.51: clean singles of Felix
   (`c/head.jpg`, before | after); 01 at 36.49 loses a 1.18 pull (June's head crossed the edge at the cut); 01's closes
   of June (1.54), its single at 81.64 (1.52, swing 0.25) and the reader's medium at 9.23 (1.70) are as they were.

### Not done (ranked)

1. **June's bun cut in bowed closes (07 at 18, 08 at 22, 14~warning at 6-18, 04 at 30).** Not the round's camera move:
   `&toyr3frame=0` cuts it the same. Found why: the headroom is kept over `crownWorld()`, the point on the head's own
   axis at the hair's height, (0, crownY, 0) in head space. The knot sits behind that axis, so when the head bows it
   swings up and forward, 4 to 5 cm over that point (08 at 22: the crown point sits 3% under the frame's top, as asked,
   and a third of the knot is over it). To fix: take the knot's real top (the knot's ball in head space, sculpt.ts
   `JUNE_HAIR.knot`, turned by the head) for the headroom in `steadyHeads` (`@crown`) and in shotCam's R3_FRAME block,
   and decide what gives: `R3_FRAME.knot.eyes` 0.44 already holds the tilt (her eyes are at 0.42), so the whole knot in
   a bowed close means eyes near 0.5 or a lens about 10% looser. Needs looking at on faces; not rushed into the render.
2. **The other's head at the frame's side on the plan's own camera** (the sweep's `cover` list): 06 at 33.86 (June's
   hair at the left edge), 10's singles of Okafor and Felix at the door, 12 at 45.91, 01 at 22.46. Not the round's move
   (pull 1 or the same share as the plan's): they need the pinned singles re-searched for the smaller heads.
3. The sweep's `crown` list (the crown point within 1% of the top: 07~a-little-care at 16.93, 14~warning at 13.24, 16
   at 31.99, 17~china at 17.09) is item 1 in mild form; `edge`: 06 in 9:16 at 1.70 (Felix's head at the frame's side
   in the shot's first frames, the plan's own camera).
