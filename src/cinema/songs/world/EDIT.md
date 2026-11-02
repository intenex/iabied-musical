# Edit map · No. 12 "The World Doesn't End When You Die" (video id `world-3d`)

Storyboard: `docs/storyboard-12.md` · brief: `docs/book/12-the-world-doesnt-end-when-you-die.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/wd-*.ts` · live progress: `docs/progress/12-the-world-doesnt-end-when-you-die.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–32.4 | intro | A | `sections/intro.ts` |
| 32.4–61.8 | v1 | A | `sections/v1.ts` |
| 61.8–86.4 | v2 | B | `sections/v2.ts` |
| 86.4–114.9 | ch1 | B | `sections/ch1.ts` |
| 114.9–156.9 | v3 | C | `sections/v3.ts` |
| 156.9–186.1 | ch2 | C | `sections/ch2.ts` |
| 186.1–228.3 | br | D | `sections/br.ts` |
| 228.3–259.6 | bd | E | `sections/bd.ts` |
| 259.6–303.2 | outro | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are approximate.

## Shared words (director)
`copy.ts` › `SHARED`: the series name, the seven views' titles and the cartouche template, the edition note, the doubling counters' labels, the Coda plate and the end card.

## A · INTRO + V1 (builder A)

Files: `sections/intro.ts`, `sections/v1.ts`, `sections/intro-print.ts` (the intro's timeline, shared with v1 so the print finishes seamlessly after the cut at 32.28), `sections/intro-time.ts` (word times for both). Words: `copy.ts` › `A_PRINT`, `A_INTRO`, `A_V1` (and `SHARED` via the frame). Shared heroes: `heroes/wd-view.ts`, `heroes/wd-print.ts` (below).

### Shot table
| time (word) | file | shot | copy | constants |
|---|---|---|---|---|
| 0 → 1.3 | intro-print.ts | blank washi laid on the bench, slides into the kento; the bench is old cherry boards (a seamless 2048 px tile: five planks, seams, cathedral grain, pigment smears) under a lamp up to the left: the boards fall off to the far corner, the sheet a little (sweep 7: the 1024 px tile printed a grid of round stains and no light) | — | `SHEET.start`, `LAY`; wd-print `BENCH_TILE`, `BENCH_BOARDS`, `BENCH_LAMP` (at, reach, dark, benchFar, sheetFar, sheen); intro.ts calls `benchLight` once at the end of `hudIntro` (the sheet's share eases to 0 from `SHEET.passes` to full) |
| 1.5 → 9.4 | intro-print.ts | the keyblock proof: wire, poles, two swallows, the rest; margin and cartouche | SHARED.cartouche, edition, A_PRINT.publisher | `KEY_T`, `CART_AT` |
| "One" → "ending"+1.2 | intro-print.ts | the camera moves in over the sheet; the spoken line as a dedication (read-along) | — | `SHEET.passes`, intro.ts `LYRIC_PLACE` |
| "prediction" end | intro-print.ts | the red seal stamped | — | `SEAL_LAG` |
| "prediction" end + `PASS_LEAD` (≈16.8 → 29.9) | intro-print.ts | the baren comes in on the beat after the seal; five passes, each ONE slow eased stroke over where that colour goes, on the piano's beats: ground+sea+hills (R→L across the fields), factory+folk+poles (L→R along the horizon), sky+clouds (R→L), sun, swallows; it lifts and carries between strokes, then leaves the sheet | — | `PASSES` (blocks, beats, stroke per aspect), `BAREN` (radius, colour lag), `BAREN_IN`/`BAREN_OUT`, `TRANSFER`, `LIFT`, `STROKE_TAIL`, `TWIST`, `SOAK`; intro.ts `BAREN_BLUR`/`BAREN_SHUTTER` (the pad's light motion blur) |
| 27.8 → 35.6 | intro.ts / v1.ts | the slip "AFTER NO. 11 …" in the sky | A_INTRO.after | `SLIP_T`, intro.ts `SLIP_BOX` |
| 29.8 → 32.0 | intro-print.ts | the sheet fills the frame: View 1 finished | — | `SETTLE`, `SHEET.full` |
| "The world doesn't end…" (32.4) | v1.ts S1 | the full print, swallows start singing, slow push | — | `S1_PUSH` |
| "The birds keep singing" (38.88) | v1.ts S2 | close on the birds (one eased arc move after "die" ends, landing after "birds"); two more swallows land on "birds"; song swells on "singing" | — | `MOVE.BIRDS`, `LAND` |
| "the sun still climbs the sky" (42.44) | v1.ts S3 | up to the sun (an arc: the view turns at an even rate); it climbs on "climbs" | — | `MOVE.SUN`, `SUN` |
| → "The factories hum" (47.02) | v1.ts S4 | down from the sun to the factory in one move, shot from in front of the wire; smoke on "hum" | — | `MOVE.FACTORY`, `FACTORY_FROM` (per aspect) |
| "the androids work the line" (49.9) | v1.ts S5 | the gate and the androids; on "line" pull back wide, parcels turn to earth | A_V1.staffed, farms | `MOVE.GATE`, `WIDE`, `FIELD`, `SLIP_STAFF`, `SLIP_FARMS` (16:9 top right, clear of the swallows), `SLIP_HOLD` |
| "The world doesn't end…" (54.42) → 61.31 | v1.ts S6 + `v1-window.ts` | the locked view, held; in the instrumental after it the telephoto push into the factory window begins (v2 lands it) | — | `HELD_PUSH`, `PUSH` (v1-window.ts) |

### Recipes
- **Change a caption:** `copy.ts` › `A_V1` / `A_INTRO`; boxes are `SLIP_*` at the top of the section file (fractions of the image area, `l` 16:9, `p` 9:16).
- **Retime or re-route a colour pass:** `intro-print.ts` › `PASSES` (order, blocks printed together, beats, and each aspect's stroke `a` → `b` in sheet fractions, u right, v down). The baren comes in `PASS_LEAD` after "prediction" ends (snapped to a beat); each pass's last `TRANSFER` beats lift it to the next stroke. The colour arrives under the pad and lags `BAREN.lag` px at 540 px off its line, so a stroke laid through the middle of a block's area prints all of it; a stroke must reach past the far edge of every block it prints. Peaks ~32 px a frame (16:9); check with the pad-speed sum (pad positions are a pure function of t in `introState`).
- **Move a hit:** every hit is keyed to a word in `intro-time.ts` (`introTimes`, `v1Times`); change the lead/lag constant named in the table.
- **v1's camera** is one chain of eased arc moves (`MOVE`, `WIDE` in v1.ts): each starts from where the last one landed and lands at rest; the camera holds between them. Keep a move's start after the previous move's end, or the camera jumps. `arcPose` (wd-view.ts) turns the view at an even rate; use it whenever one end of a move looks far away (the sun), or the start of the move whips.
- **The print at v1's end** is `V1_END` in `v1-window.ts` (sun, farmland, smoke, road folk): v1 eases into it and v2's window shot holds it, so the hand-off has no jump. Change it there only.
- **Change how much farmland is lost in v1:** v1.ts `FIELD` (the view's `field` param: 1 = all farmed, 0.86 View 1, 0.5 View 2).
- **The bench and its lamp** (the intro and the end card): the wood is `benchCanvas()` in wd-print (seamless: keep every grain wave a whole number of periods across `BENCH_TILE`, and draw anything near an edge again one tile over); the light is `BENCH_LAMP` + `benchLight(cin, sheet, sheetK)`, drawn ONCE after everything lying on the sheet. It is a translucent umber laid over (source-over): the HUD is an overlay on the 3D print, and `multiply` there paints the transparent sheet opaque white.
- **Check any print state at the locked view:** `npx tsx render/frames.ts --video world-3d --at 20 --q "&wdview=4" --out /tmp/v4` (the intro's look-dev hook).

### Re-render
```bash
npx tsx render/frames.ts --video world-3d --at 8.5,21,31.8,39.1,45,52.5,60 --out /tmp/wd-a
npx tsx render/frames.ts --video world-3d --at 8.5,21,31.8,39.1,45,52.5,60 --w 1080 --h 1920 --out /tmp/wd-a-p
npx tsx render/qa-fit.ts --video world-3d --from 0 --to 61.3   # and with --w 1080 --h 1920
```

### Shared heroes (builder A): the API every builder uses
Full API in each file's header comment. In short:

**`src/cinema/heroes/wd-view.ts` · THE VIEW** (the one shot: wire, poles, swallows, field parcels, road, androids, factory, reactor, fusion plants, hills, sea, sun, clouds)
```ts
const view = new View();                          // setup(): ctx.group.add(view.group)
view.update(viewState(3, { heat: 0.8 }), sub.t);  // update(): a pure function of (params, t)
viewCam(ctx.cin, { push: 0.2 });                  // THE LOCKED CAMERA, both aspects (push = slow dolly to the birds)
shotOn(ctx.cin, 'birds', k);                      // locked view (k=0) → close framing (k=1): birds|sun|factory|road|field|sea|hills
printGrade(ctx.cin);                              // (wd-print) the clean grade the pigments are made for
frame(ctx.cin, { view: 3 });                      // (wd-print, in hud()) margin, border, cartouche, seal, edition
```
- `viewState(view, over)`: the canonical print 1–7 (fractions blend), plus overrides. Params (black ink, `ink`, prints black-on-black: wd-print `INK_TONE` sets the matte and glossy blacks and the lamp's sheen): `sun, sunDim, field (share of parcels still farmed), glass, factory (0..2), reactor, fusion, machines, androids, humans, heat, steam, birds (0..5), singing, flyOff, land (later birds swooping in), windowGlow, clumsy, smoke, ink, inkBirds, wind`. `VIEW_STATES` holds the seven prints' values. Pines are cut as `field` falls; boats and shore crests leave once `heat` > 0.35 or `steam` > 0.2; the grass dries with heat; machine light (window, tokamak bores and ports) ignores the heat.
- **The halls and the lit window** (sweep 7): `HALL_WINDOW` in wd-view.ts. `boards` is the halls' clapboard, a finer block (the fill's `lines` pattern) over the wall that fades to the wall's tone at a distance, so the far views don't change; `sill`/`lintel` are every window's stones; `bars` (panes, line width), `racks` (count, width, lights per rack, light size) and `spill` (rx, ry, drop below the window, strength; `SPILL_FRAG`) dress the window that lights in v2 A (`windowGlow`: the racks, lights and spill fade with it; the bars are key lines on a dark pane, unseen until it lights).
- **The fusion plants** (`fusion` > 0: v3 OUT raises them, then every view from View 3 on; sweep 7 re-drew them as woodblock specimens): `TOKAMAK` + `buildTokamak()` in wd-view.ts. Each is a torus projected from a print's high viewpoint (`R`, `r`, `k` = the tilt, `cy`): the outline, the bore's lens, the near tube's top edge and the field coils (`coils`, `coilW`, `coilPhase`; key lines, so they stay on the night and black prints) all follow the form, each coil cut where the tube turns away or the near side hides it; the lower front in shade, a pale sheen along both crests, ports between the coils and the bore in machine blue (`port`), the central column and its cap through the bore (`column`), a ribbed drum (`drum`) on a hall with windows and a vermilion door (`hall`). Lines behind the ring stop at its under edge (a hidden line shows on the night and black prints). Three vermilion heat lines over each ring (`shimmer`) print as `heat` climbs from `shimmer.from` to `shimmer.to` (v3 OUT: on "heat's"; full from View 3 on) and drift `shimmer.sway`. Where they stand: the `[x, hill, scale]` list in the constructor (two on the near hill, two up the far mountain).
- Cameras: `viewCamPose(cin, { push })`, `closePose(cin, at)`, `blendPose(a, b, k)`, `shoot(cin, pose)` build any move between the locked view and the close framings; `viewCam(cin, { fit })` fits the view to a sheet lying on the bench.
- `view.passes({ key | keyWire | keyPoles | keyBirds | keyLand, sky, sun, hills, sea, field, road, factory, clouds, birds, poles, androids }, wet?)`: each block 0..1 printed (colour blocks rub on along the baren's zigzag rows, keylines draw along their length); a third argument, a `BarenStroke` (wd-print `setStroke`), rubs the passes in progress on along one stroke instead (the intro), and colour lines (grass, crests) grow from the root as its front passes.
- Fixed anchors for HUD and look-at: `ANCHOR.wire, birds, pole, farPole, factory, chimney, road, field, sea, hills, horizon, sun, window, reactor`; `wirePoint(w, u)`; after `update()`: `view.birdHead(i)`, `view.birdFeet(i)`, `view.sunCenter()`.
- Look-dev: `--q "&wdview=N"` on frames.ts renders print N finished at the locked view (the intro's hook).

**`src/cinema/heroes/wd-print.ts` · THE WOODBLOCK LOOK** (materials + the frame overlay; works on any scene)
- Colours are display hex and come out exact under `printGrade(cin)` (each material inverts the Cinema's AgX). `hdr(hex, gain)` for plain three.js materials.
- `fillMaterial({ ink, ink2, bokashi:{axis,from,to}, grain, pattern:'lines'|'rows'|'dots'|'grid', emboss, slip, density, pass, wet, alpha, heat })`; helpers `setInk`, `setAlpha`, `setPass`, `setHeat`, `setOver` (black ink over).
- `keyMaterial()` (uniforms `uWide`, `uWobble` for a clumsy cutter's line) + `keyLine(points, { width, taper, pressure, normal })`: the sumi keyblock line with brush pressure; `printShape(points2D, { fill, key, z })`: a flat colour block with its keyline; `outline(mesh, { width })`: the keyline for a real 3D mesh (inverted hull, constant on-screen width).
- `curl({ r, turns, dir, rise })` (Hokusai curls for waves and steam), `cloudBand(w, h)`, `circle`, `ellipse`, `rect`.
- GLSL for your own print shaders: `PRINT_VERT` + `PRINT_GLSL` (`wdToHDR`, `wdPaper`, `wdGrain`, `wdLay`, `wdKeyAA`, `wdHeat`, `wdBaren`); bind `uPaperTex: { value: paperTexture() }`. `paperCanvas(w, h)` for washi in 2D canvases.
- `frame(cin, { view, alpha, parts, night, cartoucheReveal, cartoucheWipe, sealReveal, sheet })` (a `sheet` < 1 also draws the bench, at the sheet's own `alpha`), `frameInset(cin)` (the image area inside the margin), `seal(c, x, y, size)`, `cartouche(c, box, [main, sub])`.
- `slip(c, box, text, { id, reveal, sub, size, voice })`: the printed caption slip every caption in this film uses. `baren(c, x, y, r)` + `barenAt(cin, pass)`: the rubbing pad on its zigzag path (br, the outro); `setStroke()` / `BarenStroke` + `wdStroke` (GLSL): one stroke's coverage (the intro). `bench(cin, sheet)`, `sheetRect`: the sheet on the printer's bench (deckle, shadow, kento).
- Words: the cartouche and edition come from `SHARED`; the publisher's mark is `A_PRINT.publisher` in `copy.ts`.

## B · V2 + CH1 (builder B)

### Shared hero (builder B): THE DOUBLING COUNTERS and the chorus kit
`src/cinema/heroes/wd-chorus.ts` (full API in its header). A printed inset (a koma-e) with one log chart: machines up (×2 per step; ticks 1 · a thousand · a million · a billion), days across. `×2 / DAY` climbs a staircase (a step a day), `×2 / HOUR` the same 30 steps in 30 hours (a cliff); both stop at the vermilion `HEAT LIMIT`. Words: `copy.ts` › `B_CHORUS` (+ `SHARED.counters`).
```ts
const T = chorusTimes(ctx, 'ch2');            // every hook word by line text (ch1's seconds as shifted fallbacks)
const s = chorusState(T, sub.t, { dayArrive, hourArrive, … });   // pure choreography (defaults: day starts on
                                              // "doubling" (echo 1), arrives on "longer"; hour starts on "doubling"
                                              // (echo 2), arrives at the end of "hour")
view.update(chorusView(s, viewState(3)), sub.t);  // the hook in the view (machines/factory grow, field shrinks, heat kick)
chorusCam(ctx.cin, s, sub.t);                 // locked view + push to the birds on "The world doesn't end when you die"
drawCounters(ctx.cin, chorusState(T, t), { box? });   // in hud(): the printed inset (default box: countersBox(cin))
```
Inset layout (all inside `drawCounters`): title band · the log chart on the left (`plotW`) · the two readouts on the right (hour on top, day under it) · the footer caption. The thirty doublings to the line are `o.steps` (default 30).

### Shot table
Times are aligned word starts (`public/timing/the-world-doesnt-end-when-you-die.json`); every hit is found by its lyric text (`sections/v2-time.ts` `v2Times`, the kit's `chorusTimes`). Spans on screen: v2 61.31–86.93, ch1 86.93–115.73 (`video.ts` `screenSpan`).

| time | shot | what's on screen | lyric | file · function | copy group | constants |
|---|---|---|---|---|---|---|
| 61.31–63.74 | v2 A WINDOW | the print as v1 left it (`V1_END`); the first hall's second window lights machine blue (`windowGlow`) on "Three"; a printed label points at it; the telephoto push begun in v1's tail (the lens zooms from behind the wire, the camera barely moves) lands on it 0.2 s before "AI"; the print's frame fades out (sweep 7: it lands on the whole hall, its clapboard and the window's stone sill and lintel, and the lit window shows glazing bars, racks of machines with their lights behind them, and spills machine blue on the wall, most of it below the sill; it was a plain blue rectangle on a blank wall, magnified; 9:16 aims 0.45 right of the window so the road folk's hats are whole) | Three years loose, the AI… | `v2.ts` · `update` (A), `hud` (A); `v1-window.ts` `windowPushPose` | `B_V2.window` | `PUSH` (lead, land, frame 5.6/7.6, rise, shift per aspect: 9:16 dips under the wire so no swallow crosses the window), `WINDOW_LEAD`, `FRAME_OUT`, `SHUTTER.A`; the window: wd-view `WINDOW_I_X`, `HALL_WINDOW` (boards, sill, lintel, bars, racks, spill) |
| 63.74–69.56 | v2 B MIND | No. 03's medium: Sable's orb (tag `SABLE`) fading to show the grown tangle; five regions (the book's list) read one by one, a white-hot reading front, each tag turning blue as it is read; `UNDERSTOOD 0.000 → 100.000 %` (100 on "understood"); caption 1 | …reads the last page of its own mind / Every thought now | `v2.ts` · `update` (B–D), `hud`; `v2-mind.ts` `Mind`, `Orb` | `B_V2.understood`, `pct`, `name`, `regions`, `caption1` | `MID_PCT`, `MIND`, `meter()`; `MIND_SLIP_HOLD` (the first line keeps its poem slip 0.6 s into the whiteout, until the grey has darkened) |
| 69.56–75.20 | v2 C CRAFTED | the tangle redraws itself from the centre out as a radial diagram (every leaf on one ring); `NOW CRAFTED, NOT GROWN`; on "writes" it is redrawn (a smarter self): STRONGER ×3, SAME ×2; `SAME PREFERENCES ✓` stamped on "refined", the region warm bone; caption 2 | understood, it writes a smarter self, refined | `v2.ts` · `update`, `hud` (stamp) | `B_V2.crafted`, `stronger`, `same`, `stamp`, `caption2` | `MORPH_DUR` |
| 75.20–81.46 | v2 D REDRAWS | three rewrites on "Smarter", "again", "again": each smaller, cleaner (fewer, sharper branches), brighter, with rising symmetry (2-, 4-, 8-fold); the previous self recedes and fades behind each redraw (from full brightness, so nothing dims in one frame; also on "writes"); the SABLE tag turns to unreadable marks; caption 3; it shivers into filament and flashes out. The camera eases (no shake) (sweep 7: the last self is larger, 0.62, with less glow, and the camera eases in further, so the strange self stays crisp curled line work round its 8-fold core at ~40 % of the frame; it bloomed into a small fuzzy ball) | Smarter, and again, and again | `v2.ts` · `update`, `hud`; `v2-mind.ts` `makeGhost` | `B_V2.caption3`, `name` | `REWRITES` (scale, copies, glow, thin, keep), `STRANGE` (glow, shrink, push, blue: the last self turning strange), `SELF`, `PRE_SELF`, `GHOST`, `SHUTTER.D` |
| 81.46–86.93 | v2 E REACTOR | the print again (a short white flash, `E_FLASH`): the factory and the reactor (`reactor: 1`) cut heavier (`clumsy` on "looks"→"reactors"; sweep 7: the shake cut right down, it read as a glitch) and the dome prints how it was built: mismatched patch plates riveted over it, a bundle of bolted pipes out of its wall (a wall flange each), along it and down its face into the ground (a floor flange each), a scaffold up its right flank; the plates, pipes and scaffold print on with the heavier lines (wd-view `CLUMSY`); its clean machine-blue sketch of a torus draws itself on "sees … inelegance"; labels OUR REACTOR / ITS SKETCH | It looks at our reactors and sees inelegance | `v2.ts` · `update` (E), `hud` (E), `buildSketch` | `B_V2.ours`, `its` | `E_CAM`, `SKETCH_AT`, `SKETCH_SCALE`, `SKETCH_INK`/`SKETCH_W` (deep machine blue, printed as ink), `SKETCH_ORDER` (prints over the smoke and clouds), `E_GLOW` (0: a bloom washes the thin strokes out); the clumsy look: wd-view `CLUMSY` (wide, wobble, plates, tilt, plateInk, rivet/rivetStep, pipes, pipeFrom/pipeTo/pipeStep, flange, scaffold; keep the pipes' legs on the dome, clear of the shore, ITS SKETCH and the 9:16 frame's right edge) |
| 86.93–89.38 | ch1 1 | the print changes on the strings: View 1.45 → 2 (fewer farms, more factory); cartouche No. 2 · FEWER FARMS | (strings) | `ch1.ts` · `update` | `SHARED.views` | `FROM_VIEW`, `CHANGE_DUR`, `CARTOUCHE_REPRINT` |
| 89.38–94.88 | ch1 2 | the locked view, the swallows singing | And the world goes on without you for a while | `ch1.ts`; kit `chorusCam` | – | – |
| 94.88–102.06 | ch1 3 | the counters' inset prints on ("Machines"); ×2 / DAY climbs its staircase, a step a day (from "doubling") | Machines doubling every day / The world goes on without you… | kit `chorusState`, `drawCounters`; `look.ts` `chorusLook` | `B_CHORUS`, `SHARED.counters` | `chorusState` o.dayStart; `CHORUS_BREAK_L` (16:9: the long line breaks after "you,", no WHILE widow; ch2 too) |
| 102.06–103.90 | ch1 4 | ×2 / HOUR climbs the same steps as a cliff and hits HEAT LIMIT at the end of "hour" (`= 1¼ DAYS`); the footer caption | Then doubling every hour | kit | `B_CHORUS.caption`, `hourNote` | o.hourStart, o.hourArrive |
| 103.90–110.96 | ch1 5 | the push to the birds (the kit's `push`) | The world doesn't end when you die | kit `chorusCam` | – | `chorusCam` o.push |
| 110.96–115.73 | ch1 6 | back to the locked view; ×2 / DAY hits the line on "longer" | But it doesn't last much longer anyway | kit; `ch1.ts` | – | `DAY_ARRIVE` |

### Recipes
- **Change any word**: `copy.ts` › `B_V2` (v2) or `B_CHORUS` (the counters; the labels `×2 / DAY`, `×2 / HOUR`, `HEAT LIMIT` are `SHARED.counters`, director-owned).
- **Move a hit**: v2 hits are words in `v2Times` (`sections/v2-time.ts`); change which word a shot keys to in `shotAt()` / the `update()` line that uses it. ch1's counter arrivals: `DAY_ARRIVE` in `ch1.ts`, or pass `{ dayStart, dayArrive, hourStart, hourArrive, captionAt }` to `chorusState`.
- **The UNDERSTOOD climb**: `meter()` in `v2.ts` (`MID_PCT` by "mind", 100.000 % on "understood").
- **The mind's framing**: `MIND` in `v2.ts` (distances per aspect, `aim`/`paim` lift it above the lyric); captions sit top right in 16:9 and under the readout in 9:16 (`capBox` in `hud`).
- **The rewrites' look**: `REWRITES` (scale, copies, glow, thin) and `STRANGE` (the last self's strange phase: extra glow, shrink, the camera's ease in, its machine blue, `uStrangeBlue`) in `v2.ts`; the crafted line weight and twig pruning are in `v2-mind.ts` VERT (`keep`, `0.0032 + 0.22 * r0`).
- **The push into the window**: `PUSH_*`, `ZOOM_SPLIT` in `v2.ts`; the window itself is wd-view's `ANCHOR.window` / `windowGlow`.
- **Our clumsy reactor** (v2 E, sweep 7): `CLUMSY` in wd-view.ts. The key lines' extra width and shake are `wide`/`wobble` (keep the shake small: at 0.5 it read as a glitch); the patch plates are `plates` (x, y, w, h on the dome: 10 wide, wall 4, crown 8; clamped inside its outline) in the three `plateInk`s, riveted every `rivetStep`; the pipes are `pipes` ([y, radius]), out of the wall at `pipeFrom` through a `flange`, along to `pipeTo` (+`pipeStep` per pipe up) and down the dome's face into a floor flange; the scaffold is `scaffold` (poles, ledgers, top, lean). They print on with `clumsy` (v2.ts, "looks" → "reactors"); in every other view `clumsy` is 0 and they're hidden. Check 82.0, 84.5, 86.5 in both aspects: the legs stay on the dome (the shore is just right of the scaffold in 16:9) and clear of ITS SKETCH's axis, the scaffold inside the 9:16 frame.
- **The counters' place on screen**: `countersBox(cin)` in `wd-chorus.ts` (or pass `{ box }` to `drawCounters`).
- **How a chorus line breaks in 16:9**: `CHORUS_BREAK_L` in `look.ts` (the line's text, the narrower width while it is up, and the margins before and after it); ch1 and ch2 both read it through `chorusLook`. 9:16 keeps the kit's width.

### Re-render and QA
```bash
npx tsx render/frames.ts --video world-3d --at 62.0,64.5,67.0,72.0,73.6,77.5,79.5,85.8 --out /tmp/wd-b/v2 --sheet
npx tsx render/frames.ts --video world-3d --at 87.6,95.5,99.0,104.1,108.0,113.8 --out /tmp/wd-b/ch1 --sheet
# portrait: add --w 1080 --h 1920
npx tsx render/qa-fit.ts --video world-3d --from 61.3 --to 115.7            # and --w 1080 --h 1920
```

## C · V3 + CH2 (builder C)

No shared hero. v3 is a natural-history chromolithograph plate (after Haeckel) built in its own files; ch2 reuses B's counters kit (`heroes/wd-chorus.ts`) and A's view. Spans on screen (`video.ts` `screenSpan`): v3 115.73–156.76, ch2 156.76–185.34.

### Files
- `sections/v3.ts`: the timeline (IN · PLATE · OUT), the plate camera (`plateKeys`, `solveFrame`, `rectAt`, `plateCam`), every figure's print-on (`posePlate`), the swarm (`poseSwarm`), the fusion plants and the gauges (`fusionAt`, `mercuryAt`, `drawGauges`). Tweakables at the top.
- `sections/v3-time.ts`: every v3 word by its line's text (`v3Times`; fallbacks `FB`), `downbeatNear()` (the cuts land on downbeats).
- `sections/v3-plate.ts`: the sheet and its layouts, `LAND` (a folding plate, 16 × 9: columns, the right half in two bands, `LAND_RIGHT`: Fig. 6 / Fig. 8 over Fig. 7) and `PORT` (upright, 9 × 16: rows). Each layout has the figure places (`x, y, s`) and every label box (plate units); `cam.grassClose` is the one hand-set framing (the cut onto the plate). Also the printed furniture, the figure labels and `WeekPad`.
- `sections/v3-figs.ts`: the figures, modelled in code: grass tuft (`grassTuft`, `TUFT`: the hero blade, its dew drop, companions, clod and roots; 9:16 draws the companions upright, `TUFT.portSpread`, so they stay in the upright plate's narrow grass column), `Alga` (divides 1 → 2 → 4), `Ribosome` (RNA read through it, the protein folding out; `RNA_HALF`), `machineGeo` (the geodesic diamond machine; `regular` 0..1 for the tool generations), `birdWing` (a swallow's: long, narrow, pointed; `WING`: the primaries turn out through only `turn` radians so each lies over the next and the trailing edge sweeps smoothly to the tip, each flight feather with a light shaft), `planeWing`, `coilTorus` (a five-period stellarator: twisted plasma, fifty coils).
- `sections/v3-litho.ts`: the chromolithograph look (black stone ground, figures in reserve, three colour stones in crayon grain, stipple; plate sheet; label printing).
- `sections/ch2.ts`: the chorus in View 3.

### Shot table
Times are aligned word starts; every hit is found by its lyric text.

| time | shot | what's on screen | lyric | file · function | copy group | constants |
|---|---|---|---|---|---|---|
| 115.73–118.2 | v3 IN | ch1's View 2; the counters lift off; a push down into the foreground grass | (ch1's last line) | `v3.ts` · `update` (IN), `hud` | – | `IN_PUSH_START`, `GRASS_AT`, `GRASS_FROM`, `GRASS_FOV`, `CUT_IN_MIN` |
| cut (downbeat ≈118.2) → 122.74 | PLATE 1–2 | the same blade drawn as Fig. 1, now a whole specimen (sweep 7: the lone blade read as a green stripe on black): the hero blade with a dew drop on its midrib, four companion blades behind it in deeper stones, its foot in a clod of earth with fine roots (`grassTuft`, `TUFT` in v3-figs.ts: every part stays in the grass column and above the stone's lower edge); a slow pull back to the whole plate (a zoom about the one point that stays put); a cut on the beat to Fig. 2, an algae cell, which prints and divides 1 → 2 → 4; PROOF IT'S POSSIBLE | (instrumental) | `v3.ts` · `plateKeys` (full, alga), `posePlate` | `C_PLATE`, `C_FIGS.grass/alga`, `C_V3.proof` | `PLATE_FOV`, `TILT`, `MOVE`, `CUT_SNAP`, `ZOOM_ABOUT`; `cam.grassClose` (16:9 moves with the blade: `GRASS_DROP`) |
| 122.74–127.86 | PLATE 3 | Fig. 3, the ribosome: RNA read through it, a protein folding out at 7.5 acids/s with a running count; framed with the cell it works in | A week with ribosomes, the tiny factories in cells | `posePlate`; `Ribosome.pose` | `C_FIGS.ribosome`, `C_V3.rate/added/rna/protein` | `ACID_RATE`; key `pair` (9:16: `ribo`, the ribosome alone; no leader) |
| 127.86–130.8 | PLATE 4 | Fig. 4, the week: seven leaves torn off, DAY 1 … DAY 7 | (gap) | `WeekPad.pose`, `leafTimes` | `C_FIGS.week`, `C_V3.day` | `LEAF_START`, `LEAF_GAP` (after the camera arrives); key `week`, `WEEK_PAD`; the pad shows from the cut to it on (`posePlate`'s frame-time gate: its print-in used to show half cut at the bottom of the shot before) |
| 130.8–136.06 | PLATE 5 | the ribosome's colour lifts off; Fig. 5, gens. I–IV of its own tools, each more crystalline, each greying the last; 16:9 holds the plate's left part whole: Fig. 1 and its label, the algae with their flagella, the ribosome's chain under ↑ PROTEIN OUT, the week | then it never needs them again / (instrumental) | `posePlate`, `genTimes` | `C_FIGS.tools`, `C_V3.gen` | key `never` (16:9: its spec takes in the algae and the `protein` label, `NEVER_PAD`); `GRASS_DROP` in v3-plate.ts |
| 136.06–140.46 | PLATE 6–7 | Fig. 6, the diamond machine; the C/H/O/N legend on "machines"; Fig. 7 on "size": a swallow's wing beside an airliner's, a cell beside its machine: TO CELLS WHAT AIRPLANES ARE TO BIRDS (9:16, sweep 7: Fig. 7's frame hangs off the sheet's foot, the lyric on the bench under the foot imprint, and holds Fig. 6's machine whole above the 2 x 2 grid, its top just under Fig. 4/5's captions: h 12.2, was 17.1 and then 14.45; it fits only in a narrow window of sizes, so `FIG7_PORT_FRAME` has no pad and a fine search `step`, and `xBias` keeps Fig. 6's caption whole and the grass out of frame. The analogy is one line in a `compareW` 6.0 box centred on the grid (it was 7.1 wide and set the frame's width; it prints the same size on screen). The wings are larger (`scaleA` 0.97) and the cell and its machine (`scaleB` 0.82; both were 0.76), each row centred between the captions above and under it; the C/H/O/N legend sits 0.1 higher to give the wings room. If a layout change breaks the narrow fit, the solver falls back to a frame that takes in Fig. 4/5's captions, h ~14: check `--q "&wdcdebug=1"`) | Diamond-hard machines the size of cells | `posePlate` | `C_FIGS.machine/compare`, `C_V3.elements/compare` | keys `machine`, `compare`; `solveFrame` (`tableY`, `Spec.step`); 9:16: `PORT_FIG7` (`rowA`/`rowB`, `scaleA`/`scaleB`, `compareW`) in v3-plate.ts; `FOOT_PORT` (9:16 foot imprint, sweep 7: the title's line `hi` and drawn · printed's line `lo` as [bottom, height] of the foot margin; `title`, `side` widths, `gap`) in v3-plate.ts, `FIG7_PORT_FRAME` in v3.ts |
| (16:9) 136.06–140.46 | PLATE 6 close, PLATE 7 close | 16:9 (mv-1213): the plate's right half is two 16:9-shaped bands (`LAND_RIGHT`): Fig. 6 on top (the machine, its caption and the C/H/O/N legend in a column to its right), Fig. 7 under it (a row of four: bird's wing, airliner's wing, cell, its machine; their captions; the analogy on one line). A cut on the beat to Fig. 6's close (h 3.9 plate units, was the whole plate), a cut on the beat before "size" to Fig. 7's (h 3.8), a cut on the beat before "copy" to the whole plate (`WIDE_BY_CUT`): captions and legend ~7-8 -> ~15-20 px at 720p. Fig. 8, the coils, takes Fig. 6's place on the plate later (its caption and reaction in the same column) | Diamond-hard machines the size of cells | `plateKeys`, `posePlate` | `C_FIGS.machine/compare/coils`, `C_V3.elements/compare/reaction` | `LAND_RIGHT` (`R7_CAP_Y`, `R7_COMPARE_Y`) in v3-plate.ts; `COMPARE_CUT_LEAD_P`, `WIDE_BY_CUT` in v3.ts |
| (9:16) 136.06–138.6 | PLATE 6 close | 9:16 only (mv-small): Fig. 6 is one narrow column on the upright plate (the machine, its label, the C/H/O/N legend under it), so the camera holds it close enough to read on a phone (h 8.2 plate units, was the whole plate: labels ~9 -> ~18 px at 720x1280); a cut on the beat before "size" to Fig. 7's frame (Fig. 6's machine above it; see the row above), where Fig. 7 is a 2 x 2 grid (bird's wing | airliner's wing over cell | its machine, the analogy under them) whose captions print ~twice the old size (~11 px); the wings print after the cut | Diamond-hard machines the size of cells | `posePlate` | `C_FIGS.machine/compare`, `C_V3.elements/compare` | `PORT` in v3-plate.ts (`machine`, labels `machine`/`elements`; `PORT_FIG7` for the grid: `rowA`/`labA` the wings and their captions, `rowB`/`labB` the cell and its machine; keep each figure clear of the caption above it, sweep 7), `COMPARE_CUT_LEAD_P` in v3.ts |
| 140.46–143.58 | PLATE swarm | the whole plate; the machine doubles every "hour" across it, HOUR 1 … 7, 128 machines; each copy buds off the nearest machine already there and slides one slot over (9:16, sweep 7: the move out from Fig. 7's frame on "copy" takes 2.0 s, `PORT_MOVE.swarm`, peak ~20 px/frame at 1920 tall, was 1.2 s at 32.6; the HOUR counter prints `PORT_MOVE.label` of the way through it, as before) | a copy every hour, and then | `poseSwarm`, `hoursAt`, `buildParents` | `C_V3.hours/machines` | `DOUBLINGS`, `SWARM_END`, `PORT_MOVE` (9:16), `BUD_FROM` (a copy buds at its parent's rim, spike tips touching, and grows as it slides; sweep 7: it was born inside the parent), `SWARM_CLEAR` (no slot under the HOUR counter: the swarm hid it); `swarm` in the layout; key `swarm` |
| 143.58–150.1 | PLATE 8 | the swarm gathers straight in and becomes Fig. 8, fifty coils round a twisted plasma; p + ¹¹B → 3 ⁴He on "dream"; close on the coils; the whole plate again (16:9, sweep 7: the whole plate holds while the swarm gathers, then a cut on the beat nearest "mind" onto the coils with a little room and a slow ~6 % push over 2.2 s to h ≈ 4, `PUSH_LAND`; both framings keep Fig. 7's row wholly out of the frame (`Spec.clear`, `CLEAR_PAD`), where the old 3.0 s push from the whole plate slid that row down under the lyric for ~1 s; the whole plate is a cut on the beat, `WIDE_BY_CUT`; 9:16, sweep 7 window 7: the same cut-and-push, `PORT_COILS`: Fig. 8 sits a little higher and smaller in PORT (`coils` 0/0.36/0.45, was -0.1/0.6) with its caption and the reaction in a column under it, so the close (h 4.8 → 4.5) sits between Fig. 4/5's captions and Fig. 7's wings and the coils fill ~80 % of the width (they were a third of it in a 16-tall frame); the coils are measured by their vertices over the hold, `Spec.exact`; the cut back to the whole plate on "draw" is a cut too, `WIDE_BY_CUT.portEnd`) | Coils in shapes no human mind could ever dream to draw | `poseSwarm`, `posePlate`, `coilTorus` | `C_FIGS.coils`, `C_V3.reaction/reactionNote` | `FLY_DUR`, `FLY_STAGGER`, `FLY_CURL`; keys `coils`, `push` (`PORT_COILS` 9:16: `room`, `pad`, `endLead`; `PUSH_LAND` 16:9: `dur`, `room`), `end` (a cut on the beat after "draw" in both aspects; 9:16's push peaks 1.7 px/frame at 1920 tall); the coils' build `COIL_WARP`, `COIL_R` (v3-figs: no two coils touch; sweep 7) |
| downbeat before "Fusion" → 156.76 | v3 OUT | the view (View 2.5 → 2.9): four fusion plants rise, one per word on Fusion/power/like/sun's (tokamaks drawn as woodblock specimens: coiled rings, glowing ports and bore, the central column, a hall; wd-view `TOKAMAK`; their heat lines print on "heat's" as the heat passes `TOKAMAK.shimmer.from`); the pull back to the locked view; the FUEL/HEAT inset, the thermometer stopping at HEAT LIMIT on "wall"; the caption slip on "heat's"; the inset lifts off before the cut | Fusion power like the sun's, and heat's the only wall | `v3.ts` · `outCam`, `drawGauges`, `gauge` | `C_V3.fuel/fuelNote/heat/caption`, `SHARED.counters.limit` | `CUT_OUT_WINDOW`, `OUT_VIEW`, `OUT_HEAT`, `MERCURY`, `THERMO_X`, `GAUGES_OUT` |
| 156.76–156.88 → | ch2 1 | View 2.9 → 3 (*Heat haze*); the cartouche re-prints as No. 3 | (into) And the world goes on without you… | `ch2.ts` · `update`, `hud` | `SHARED.views` | `FROM_VIEW`, `CHANGE_DUR`, `CARTOUCHE_DELAY`, `CARTOUCHE_DUR`, `HEAT` |
| 161.92–169.18 | ch2 3–4 | the counters print; ×2 / DAY climbs; the machines spread over the hills as it climbs (`chorusView`); the locked view (an optional lean to the hills, `HILLS`, is off) | Machines doubling every day / The world goes on without you… | `ch2.ts` · `camAt`; kit | `B_CHORUS`, `SHARED.counters` | `HOOK`, `HILLS` |
| 169.18–171.34 | ch2 5 | ×2 / HOUR races up and hits HEAT LIMIT on "hour"; heat kick; DAYS OR HOURS: THE SAME WALL, AND THE WALL IS HEAT. | Then doubling every hour | kit `chorusState`; `ch2.ts` | `C_CH2.caption` | `HOUR_ARRIVE`, `INSET_HEAT` (no camera shake: the inset flashes) |
| 171.34–178.02 | ch2 6 | ×2 / DAY hits the line on "The"; the push to the still-singing swallows | The world doesn't end when you die | kit `push`; `ch2.ts` · `camAt` | – | `DAY_ARRIVE`, `PUSH_BIRDS` |
| 178.02–185.34 | ch2 7 | back to the locked view; the inset lifts off after the line; the heat haze thickens; all four swallows still on the wire (br empties it) | But it doesn't last much longer anyway | `ch2.ts` | – | `HIDE_AFTER`, `HEAT.end` |

### Recipes
- **Change any word**: `copy.ts` › `C_PLATE` (the sheet's margins), `C_FIGS` (figure labels), `C_V3` (notes, counts, the gauges and caption), `C_CH2` (ch2's counters caption). A caption that wraps to two lines with one word alone: join its last words with non-breaking spaces (`\u00a0`), as Fig. 5's REPLACING THE LAST (16:9 read "…REPLACING THE / LAST") and Fig. 3's EVERY CELL (9:16 read "…IN EVERY / CELL"); sweep 2026-10-31.
- **"never" (16:9), Fig. 2's flagella and the ribosome's chain** (sweep 2026-10-31, mv-sweep-6): the frame's top used to cut both (131-135): the key framed the ribosome's body and its tools only (the chain is instanced, which `boxOfObj` doesn't measure), and a frame tall enough for them could not come up past Fig. 1's label without cutting it. Now the 16:9 key takes in the algae (`figs`) and the `protein` label (the chain folds up under it), with `NEVER_PAD` 0.05 (0.3 pushed the top into the book line and the solver fell back to the whole sheet), and Fig. 1 sits `GRASS_DROP` (0.15) lower in `LAND` (the blade, its label and `cam.grassClose` together, so the cut onto the blade is unchanged), so its label is whole inside that frame: h 7.74, the plate's left part with its top and left margins at the frame's edges. The alga and pair framings re-solved a little tighter (4.92, 5.02; were 5.14). 9:16 untouched (its own layout). If you move Fig. 1, the algae or the ribosome's labels, check "never" with `--q "&wdcdebug=1"`: a frame over h ≈ 8 means it fell back towards the whole sheet.
- **Move a figure or a label on the plate**: its place or label box in `LAND` / `PORT` (`v3-plate.ts`). The cameras re-frame themselves (below); keep a gutter of about 0.4 plate units between neighbouring columns of labels, or the framings grow to take in the neighbours.
- **A framing too tight on a growing figure**: give its key a `pad` (plate units), or add the label that sits past its growing end to the key's `labels` (16:9 "never" takes the `protein` label, so the instanced chain under it is inside; `NEVER_PAD` is its pad); in 9:16 a pad made the solver fall back to the whole sheet: check both.
- **The plate camera** (`v3.ts`): `plateKeys()` lists each framing: when its move starts (keyed to words in `T`), how long it takes (`MOVE`; 9:16's moves to and from the whole plate around the swarm and the coils: `PORT_MOVE`, kept under ~25 px a frame at 1920 tall, check with `tools/mvqa/campath.mts --w 216 --h 384` + `camana.py`; `dur: 0` is a cut, snapped to the nearest beat within `CUT_SNAP` by `cut()`, and switched on the frame's time so no frame straddles it), and what it must show (`figs`, `labels`, `pad`). Join far framings with a cut, near ones with a move: a fast move between far framings is a whip. `solveFrame` finds the smallest frame that shows that whole, keeps every other printed label wholly in or wholly out of frame, keeps the bottom `PLATE_BAND` of the frame (across the lyric's width: `PLATE_BAND_X`) free for the read-along, and keeps the frame on the sheet (`SAFE.table`). Labels print once the camera arrives (`arrive(id)` in `posePlate`), so they are read while the camera is still; the moves between framings use the short `SHUTTER.whip`. To see the solved framings: `--q "&wdcdebug=1"` on frames.ts prints them.
- **Keep a figure out of a framing** (sweep 7, the coils in both aspects): list it in the key's `spec.clear` (`plateKeys`); the solver only accepts frames that leave it wholly out (its box over every hold that lists it, plus `CLEAR_PAD`). `spec.hMul` asks for a frame that much taller than the tightest one (room without a `pad`, which would make the frame take in the labels round it). If a key with `clear` solves to the whole sheet (`--q "&wdcdebug=1"`: `grow for` lines), the room it asks for doesn't fit: lower `hMul` (16:9's coils: the ↑ 52 ADDED label on the left and the plate's title above bound it; 1.12 found no frame, 1.08 does).
- **Frame a figure that turns by its real shape** (sweep 7, 9:16's coils): `spec.exact: true` measures the key's `figs` by their vertices over the whole hold (`EXACT_BOX`), not their meshes' box corners (the twisted coils' corner bound was 1.4x their width); give it a small `pad` for the lens's perspective (what stands off the sheet prints larger in a close). `?wdcdebug=1` prints `[wd-c] coils box … exact …` and every key's rect.
- **Move a hit**: the word fields of `v3Times` (`v3-time.ts`) used in `posePlate` / `plateKeys`; ch2's counters: `HOUR_ARRIVE`, `DAY_ARRIVE`, `HIDE_AFTER` in `ch2.ts`.
- **The algae's division** (`Alga.pose` in v3-figs): each daughter grows out of her mother's side with the walls just touching, then they ease apart to `ALGA_GAP`; the lower pair are turned `ALGA_TURN` so their flagella sweep sideways (upright, they ran up through the cells above). Keep a new daughter's centre one half-width (×1.04 for the tilt) from her mother's edge, never inside her.
- **The ribosome's speed**: `ACID_RATE` (the book: 5–10 a second). **The swarm**: `DOUBLINGS` (2^n machines).
- **The heat**: v3's `OUT_HEAT` and `MERCURY`; ch2's `HEAT` (br opens at 0.55) and `INSET_HEAT`.
- **The cuts**: `CUT_IN_MIN` (the first downbeat after it) and `CUT_OUT_WINDOW` (the downbeat before "Fusion").
- **The pull back to the view** (OUT): `outCam` arcs from the hills' close to the locked view (`arcPose`), so the turn is even; no shake on "wall".

### Re-render and QA
```bash
npx tsx render/frames.ts --video world-3d --at 115.5,118.0,121.0,123.0,126.0,129.0,132.0,134.5,136.3,139.0,141.5,143.8,146.5,148.5,150.4,153.0,155.5 --out /tmp/wd-c/v3 --sheet
npx tsx render/frames.ts --video world-3d --at 157.1,159.5,162.1,164.3,166.5,169.4,171.5,174.0,176.5,178.2,181.0,184.0 --out /tmp/wd-c/ch2 --sheet
# portrait: add --w 1080 --h 1920
npx tsx render/qa-fit.ts --video world-3d --from 115.73 --to 185.34            # and --w 1080 --h 1920
```

## D · BR (builder D)

No shared hero. Uses A's view (`wd-view.ts`) and woodblock look (`wd-print.ts`). Words: `copy.ts` › `D_BR` (+ `SHARED.views`, `SHARED.cartouche`). Section file `sections/br.ts`; helpers `br-time.ts` (every word found by its lyric text), `br-diagram.ts` (the two-Earths plate), `br-globe.ts` (the printed globe shader and its land and cloud textures), `br-thermo.ts` (the thermometer slip), `br-steam.ts` (the Great Wave of steam), `br-panels.ts` (`Sheet`: the triptych's render-to-texture sheets), `br-print.ts` (a radial-bokashi disc material), `br-night.ts` (the night print's sky, stars and probes).

### Shot table
Times are aligned word starts (`public/timing/the-world-doesnt-end-when-you-die.json`), found by text in `brTimes` (`sections/br-time.ts`). Span on screen: 185.34–228.14. Shots are chosen from `sub.frameT` in `shotAt()`, and motion within them runs on `sub.t`.

| time | shot | what's on screen | lyric | file · function | copy group | constants |
|---|---|---|---|---|---|---|
| 185.34–190.18 | A DIAGRAM | a printed plate of two Earths, A COOL EARTH and A HOT EARTH, each a woodblock globe turning slowly (`br-globe.ts`, one shader: a bokashi sea with wave lines, green land with deserts and mountain marks, Hiroshige cloud bands, the Arctic ice, a hand-wiped night side, graticule; sweep 7, r1-r3's flat discs read as clip art); the second heats on "hotter world" (clouds and ice go, the sea bleaches then dries to a cracked ochre bed, the land burns, a printed flame halo grows round it) and throws off extra heat arrows (×16) on "sheds heat faster"; its machines multiply; the caption MORE HEAT OUT = MORE MACHINES IT CAN RUN | A hotter world sheds heat faster | `br.ts` `poseA`/`hudA`; `br-diagram.ts` `Diagram`; `br-globe.ts` `globeMaterial`/`setGlobe` | `D_BR.diagram` | `A_PRINT`, `A_HEAT_LEAD`, `A_MORE_TAIL`, `HOT_LABEL` (the hot Earth's label prints as it heats), `A_PUSH`, `CUT_AB`; br-diagram `CAM` (9:16 stands back and aims low, the hot globe above the lyric), `LAYOUT`, `LABEL_UP` (labels clear the flames; 9:16's hot label sits in the gap), `BETWEEN_X_L`/`BETWEEN_X_P` (9:16: the arrow stands left of the hot label, which hid it), `SPIN`/`SPIN_FROM`/`CLOUD_DRIFT` (the turn), `HALO_CLEAR`, `MACHINES` (no two icons overlap in the turn), `COOL`/`HOT`/`BLEACH` (pigments); br-globe `DESERTS`, `RANGES`, `CLOUDS`, `FLAME`, `flameRow` (the tongues) |
| 190.18–192.84 | B HEAT | the locked view (View 3); the blue bleaches to white and ochre; the thermometer slip prints on and climbs from 15° | So it lets the Earth get hot | `poseBCD`, `hudBCD`, `heatState`; `br-thermo.ts` | `D_BR.thermo` | `HEAT`, `FIELD`, `THERMO`, `THERMO_BOX` |
| 192.84–197.00 | C HATE | a push to the swallows on the wire; the caption NOT HATE. WE'RE MADE OF ATOMS IT CAN USE… | Not from hate, we're just in the way | `viewShotCam` | `D_BR.hate` | `PUSH_BIRDS`, `CAP_BOX` |
| 197.00–201.52 | D BOIL | back to the view; the thermometer passes WATER BOILS on "boil"; the Great Wave of steam rises off the sea; the swallows leave (the wire empties: View 4); the cartouche reprints No. 4 · THE WIRE, EMPTY; THE SEA BECOMES ITS COOLANT. | The oceans boil away to cool its machines | `steamAt`; `br-steam.ts` `SteamWave` | `D_BR.boil`, `boilSub` | `STEAM`, `STEAM_PUFFS`, `WAVE`, `FLY` |
| 201.52–210.23 | E TRIPTYCH | the print shrinks into sheet 1 of a triptych (stacked in 9:16, ending above the lyric); sheet 2 prints on once sheet 1 has shrunk, the wheat turning to solar glass (No. 5); sheet 3 prints on "Until", the swarm wrapping the sun (No. 6); THREE WAYS IT COULD GO; on "and the sky goes dark", black ink floods all three and the verdict ONE WAY OR ANOTHER, THE WORLD FADES TO BLACK. replaces the header; the middle sheet opens back to the full frame | Solar panels where the wheat once grew / Until it wraps the sun and the sky goes dark | `poseE`, `hudE`, `verdict`, `rectsAt`, `sheetLens`, `glassState`, `swarmState`, `inkK`; `br-panels.ts` | `D_BR.triptych` | `SHRINK`, `S2_PRINT`, `S3_PRINT`, `INK`, `GUTTER`, `BAND`, `P_STACK_BOTTOM`, `MERGE`, `MERGE_OUT` (the sheets' cartouches, seals and route slips leave in 0.14 s at the merge's start, never greying into blank bars over the ink), `SIDE_FADE` (sweep 7: the side sheets' key lines go under the ink in the merge's first 0.4 s, br-panels `Sheet` `uFade`, so they slide off as plain black sheets, not as ghost copies of the middle sheet's view), `VERDICT_IN` (the verdict is laid over the header) |
| 210.23–228.14 | F NIGHT | the woodblock night print FIREWORKS FOR NO ONE (the sun below the hills, no clouds): three launches burst like Hiroshige's fireworks on the first "Probes" and fan out to the nearest stars; on the second, every claimed star sends probes to its neighbours; on the third, the front spreads until every star is machine blue; the caption THE EARTH ITSELF IS MADE INTO FACTORIES, COMPUTERS AND PROBES.; the map key A STAR IT HAS CLAIMED; the camera tilts up so the sky fills the frame by about 228.0 (bd opens on a sky) | Probes to every star ×3 | `poseF`, `hudF`, `nightState`, `nightPose`; `br-night.ts` `NightSky` | `D_BR.night` | `TILT`, `NIGHT_CART_IN` (the cartouche prints down with its words from the first "Probes", a wipe: `frame()`'s `cartoucheWipe`), `NIGHT_GLOW`, `NIGHT_FAR`, `LEGEND`; in `br-night.ts`: `LAUNCH`, `BURST` (per aspect), `W1_FAN`, `W2_PER`, `W2_RADIUS`, `STARS`, `STAR_X`, `STAR_H` |

### Notes
- The night uses `sun: -0.6` (the sun below the horizon). That is outside wd-view's documented 0..1, with the director's OK. It also uses `clouds: 0`.
- Shot F raises `cin.camera.far` to 1400 (`NIGHT_FAR`), because the 9:16 tilt sees the sky plane more than 400 away. br's other shots reset it to 400; bd sets its own if it needs to.
- The probes' schedule is built from word times in `setup` (`night.schedule`), and rebuilt if the aspect changes (`night.setPortrait`), because the wave-1 bursts are placed per aspect.
- The hand-off to bd (wd-e): br's last frame shows the night sky filling the frame, claimed stars `WD.cherenkov` #3D7BFF. If the last frame changes, tell wd-e.
- The triptych sheets' HUD (border, cartouche, seal, route slip) is clipped to the image area (`frameInset` + the border's width) in `hudE`, so while a sheet is bigger than it (sheet 1's shrink, the merge) nothing crosses the margin's publisher line or edition note; that drawing is exempt from the text-fit audit only then (`within`).

### Recipes
- **Change any word**: `copy.ts` › `D_BR`. View titles and cartouches are `SHARED.views` / `SHARED.cartouche` (director).
- **Move a hit**: every hit is a word in `brTimes` (`br-time.ts`). The shot cuts are in `shotAt()`; the per-shot timings are the constants at the top of `br.ts`.
- **The thermometer**: `THERMO` (°C at each word), its box `THERMO_BOX` (per aspect), and its marks and labels in `D_BR.thermo`.
- **The steam wave**: its placement and size are `WAVES` in `br-steam.ts`, its colour `STEAM_SHADE`/`FLOW_INK`, its shape `outline()`. The view's own billows behind it: `STEAM_PUFFS`.
- **The triptych layout**: `sheetRects()` (with `GUTTER`, `BAND`, `P_STACK_BOTTOM`); the timing is `SHRINK`, `S2_PRINT`, `S3_PRINT`; the black ink is `INK` (lead, duration, per-sheet stagger); the merge into the night is `MERGE`.
- **Each route's look**: `heatState`, `glassState`, `swarmState` in `br.ts` (wd-view params).
- **The two globes** (shot A): everything on a globe is `br-globe.ts`'s shader; its pigments are `COOL`/`HOT` in br-diagram (the sea passes through `BLEACH` as it heats); deserts, mountain ranges and cloud bands are lists in br-globe (`DESERTS`, `RANGES`, `CLOUDS`, lat/lon); the flame halo's two rows are the `flameRow` calls in `GLOBE_FRAG` (count, offset, min and extra height in globe radii; keep the tallest under ~0.32 R or move `LABEL_UP`/`HALO_CLEAR` with it). The turn is `SPIN` (degrees a second) from `SPIN_FROM`; a machine added to `MACHINES` must not overlap another anywhere in the turn. `REACH` (br-diagram: the quad each globe is drawn on, in globe radii: raise it if the flame halo clips).
- **The night sky**: the colours are the `uTop/uMid/uLow/uEmber` uniforms in `NightSky`; the burst points are `BURST.l`/`BURST.p` (they must stay inside the locked frame: 16:9 sees plane y ≈ 2–111, x ±164; 9:16 sees x ±93); the tilt is `TILT`.

### Re-render and QA
```bash
S=/tmp/wd-d
npx tsx render/frames.ts --video world-3d --at 186.3,188.5,190.4,193.0,197.2,200.5,201.7,203.5,205.0,207.5,208.6,210.5,213.0,216.0,221.5,225.7,227.9 --out $S/br --sheet
npx tsx render/frames.ts --video world-3d --at 188.5,193.0,200.5,203.5,207.5,213.0,221.5,227.9 --w 1080 --h 1920 --out $S/brp --sheet
npx tsx render/qa-fit.ts --video world-3d --from 185.3 --to 228.2           # and --w 1080 --h 1920
```

## E · BD + OUTRO (builder E)

No shared hero. bd is its own medium (the star atlas, `bd-atlas.ts`); the outro uses A's view (`wd-view.ts`) and woodblock look (`wd-print.ts`), and No. 01's watershed (`heroes/terrain.ts`, read-only). Words: `copy.ts` › `E_BD`, `E_OUTRO` (+ `SHARED.coda`, `SHARED.endCard`, `SHARED.series`). Word times: `sections/bd-time.ts` (`bdTimes`, `outroTimes`: every word found by its line's text and then its own; the outro's SWELL and DROP are found in the recording's loudness envelope).

Files: `sections/bd.ts` (shots, camera keys, slips), `bd-atlas.ts` (`Atlas`: the plate drawn in Canvas2D at load, the page shader with the ink wall, the book, the desk, the lamp), `outro.ts` (View 7 and the bird; picks the shot), `outro-coda.ts` (`Coda`: the watershed, the roads of light, the Coda's lines), `outro-colophon.ts` (the end card).

### Shot table
Spans on screen: bd 228.14–259.03, outro 259.03–303.2. bd is one continuous camera that holds a pose per shot with one eased move into each (`camPlan()` in `bd.ts`, each move keyed to words); the outro picks its shot from `sub.frameT` (`shotAt()` in `outro.ts`).

| time | shot | what's on screen | lyric | file · function | copy group | constants |
|---|---|---|---|---|---|---|
| 228.14–235.0 | B1 THEIR SKY | close on the atlas's aquatint night (a match on br's sky); one slow rise off the page to the plate, landing on "AI" as CUSTOS (a lantern on a crook = their AI) floods gold; held; COELUM ALTERUM, their constellations; slip ALIENS WHO SOLVED THE PROBLEM WE DIDN'T. | Somewhere far, some aliens who got their AI right | `bd.ts` `camPlan` (entries 1–2), `slips`; `bd-atlas.ts` `drawCustos`, `drawCustosWash` | `E_BD.title…keeperSub`, `slipAliens` | `MOVE_IN.rise`, `CUSTOS`, `FOV`, `APERTURE`, `SLIP_ALIENS_L` (16:9: right of the Keeper), `SLIP_P` (9:16 slips, above the title cartouche); `AT.custos`, `AT.title` |
| 235.0–242.0 | B2 THE WALL | across the gutter; from "wall" blue-black ink spreads from the plate's right edge, each star flaring machine blue as it's reached, then out; HIC FUERUNT STELLAE / here there were stars engraved in the ink on "stars"; on "night" the treaty line draws along the ink's edge with its rose wash, and the two seals stamp (theirs vermilion with the lantern, ours blue with a ring); slips THE WALL… then THEIR AI AND OURS MEET HERE, AND MAKE PEACE. | Will find a wall of eaten stars across their night | `camPlan` (the move across the gutter lands on "wall" + `MOVE_IN.wall`, held until both seals stamp); page shader `PAGE_FRAG` (the wall); `drawOverlays` | `E_BD.wall`, `wallSub`, `sealTheirs/Ours`, `slipWall`, `slipPeace` | `INK`, `FRONT_END`, `LETTER`, `TREATY`, `SEALS`, `SEAL_DUR`; `WALL`, `wallR()`, `TREATY_TH`, `AT.hic`, `AT.sealTh`, `SEAL_SIZE` |
| 242.0–245.3 | B3 THE TREATY | one slow move to the whole treaty, held: both seals on the line (the PEACE slip is about them), TERRA ⊕ printing on at the wall's far end (Earth: where the wall began), the ink where the young worlds will surface; 9:16 stands back and a little left so the seals and TERRA both fit (r2 pushed in to TERRA and lost the seals while their slip was up) | They'll know we didn't mean to | `camPlan` (from "night" + `MOVE_IN.terraFrom` to "mean" + `MOVE_IN.terra`); `drawOverlays` (TERRA layer) | `E_BD.earth`, `earthSub` | `TREATY_HOLD` (per aspect), `TERRA`; `AT.terra`; slips: `SLIP_FADE`, `SWAP_FADE` (PEACE laid over THE WALL) |
| 245.3–251.4 | B4 YOUNG WORLDS | the same held frame: the young worlds surface in the ink; slip ALSO LOST: YOUNG WORLDS… | That we never meant to waste it all | (no move: B3's hold) ; `drawOverlays` (young layer) | `E_BD.slipYoung` | `YOUNG`; `AT.young` |
| 251.4–259.03 | B5 CLOSED | back to the whole book; on "been" the pages relax and the right half swings over; the gilt cover COELUM ALTERUM; the lamp goes out | But they'll wish we'd never been at all | `camPlan` (back to the book, landing on "been"; then down onto the cover); `Atlas.update` (close), the cover: `COVER` (gilt and blind fillets, the lozenge roll, tool depth, grain), `coverCanvas` (the dyed skin, rubbed edges), `coverTools` (R gold leaf, B blind, G the tools' depth), the cover's shader in `Atlas.build` (morocco grain, the gold as metal catching the lamp) | `E_BD.cover` | `CLOSE`, `LAMP`, `COVER` |
| 259.03–270.1 | O1–O2 VIEW 7 | the locked view, all black, printed black-on-black (sweep 7: a flat black fill before, so it read as faint grey lines on a blank sheet): every block keeps a trace of its own value under the black, matte where it was dark and a glossier black where it was pale (the sun ringed by the swarm's dots, the clouds, the machine-covered hills), with a soft warm sheen from a lamp up to the left (wd-print `INK_TONE`, `wdBlackOn`; br's flood and the inked bird use it too); one swallow printed back in colour on "world", sings, slow push; the black takes it on "longer" | The world doesn't end when you die / It just doesn't last much longer | `outro.ts` `update` (shot 'view') | — | `BIRD_KEY`, `BIRD_COLOUR`, `SING`, `INKED`, `PUSH` (0.85: the swallow reads on a phone; its key lines and feet print in View 7's key grey, wd-view `update()`'s over-ink: on the black sheet sumi feet vanished and it floated over the wire, sweep 7), `BIRD_CAM`, `LAST_LINE_HOLD` (the song's last line leaves 0.7 s after "longer", before the Coda's first card; the kit's `lastHold`) |
| 270.1–296.1 | O3 THE CODA | the swell: No. 01's watershed in light; one road (THE STORY YOU JUST HEARD), then every road, crane down behind the story's source; the sea flares (THE ENDING); the light drains back to the spark at the source (NOT YET BEGUN); SHARED.coda engraved line by line (sweep 7: the first view leans back over the story's source and a low moon lights the massif's contours while the one road runs, so the land reads as ridges and valleys from the first frame; it was looking straight down at a near-black land with the sea as a blue splat; 9:16's first tag is smaller and sits right of the road, it was pushed back across it) | (instrumental swell) | `outro-coda.ts` `Coda` | `SHARED.coda`, `E_OUTRO` | `LINE_BARS`, `LINE1_LAG`, `TAG1_IN` (the first tag waits for the last sung line to leave), `TAG1_PORT` (9:16: its leader and type scale), `LAND_GHOST`, `OPEN_KEY` (the moon on the land while the one road runs), `ENGRAVE`, `STORY_RUN`, `ALL_RUN`, `RIVULET_LAG`, `DRAIN`, `CAM` (top/low/clamp/crane), `TYPE`, `STORY_MIN_R`, `STORY_MAX_XZ`, `TAG_OPAQUE` (`codaTag()`: the tags wipe open crisp) |
| 296.1–303.2 | O4 END CARD | the series' colophon on washi on the bench, the seal, the edition note | (piano decay) | `outro-colophon.ts` `drawColophon` | `SHARED.endCard`, `SHARED.series`, `E_OUTRO.colophon` | `SCALE`, `FADE` (the bench and the card fade up together: the bench is drawn once, by `frame()`, from the sheet's alpha), `SEAL_AT`, `BOX`; the lamp: wd-print `benchLight` (as the intro) |

### Notes
- The atlas's plate and overlays are drawn into textures ONCE, on the first bd frame (`prepare` → `atlas.build()`, ≈0.3 s); reload the page to see edits to anything drawn there (every `E_BD` word but the slips). The watershed is likewise built on the first Coda frame.
- The wall's border is one function, `wallR(θ)` in `bd-atlas.ts`, used by the shader (the ink stops there), the treaty line, the seals and which stars flare. Change its shape there only (and keep `wallR` in `PAGE_FRAG` identical).
- Plate coordinates: P.x 0..1.6 (gutter at 0.8), P.y 0..1 bottom to top. `atlas.at(px, py)` gives the world point on the open page.
- bd and the outro pin `cin.camera.far = 400` every sub-frame (br raises it for its night).

### Recipes
- **Change any word**: `copy.ts` › `E_BD` / `E_OUTRO`. Coda lines and end card: `SHARED` (director).
- **Move a hit**: the reveals are constants at the top of `bd.ts`, each relative to a word in `bdTimes`; camera poses are `camPlan()` (each entry: a move's start and end, keyed to words, a target on the page and an offset from it; the camera holds between moves). Keep each move's peak under ~25 px a frame (`tools/mvqa/camana.py`): lengthen it rather than speed it.
- **Move a constellation or label**: `AT` in `bd-atlas.ts` (P coordinates); each figure's drawing is in `FIGURES` (unit coords, y up) and CUSTOS in `crookPath`/`lanternPath`/`drawCustos`.
- **The ink's look**: `uInk`, `uInkWet`, `uPale` in `Atlas.build`; flare colour/strength in `PAGE_FRAG` (`uCher`, the `flare` line) and `uFlareW`; bloom `GLOW` in `bd.ts`.
- **The lamp**: `LIGHT_U` (position, colour, ambient) and `lampLight()` in `bd-atlas.ts`.
- **View 7's black-on-black**: `INK_TONE` in `heroes/wd-print.ts` (`matte`/`gloss`: how much darker the dark blocks and lighter the pale ones print under the black, by their value between `from` and `to`; `sheen` and `lamp`/`reach`: the warm sheen's strength and where its lamp sits on screen). It applies wherever black ink goes over the view (View 7, br's flood, the inked bird); keep the glossiest black well under the key lines' grey. Check 262 and 268.5 in both aspects and 210.3 (br).
- **The Coda's camera**: `CAM.top` (h, fov, f, tilt: how far the first view leans back over the source; 16:9 h 1.5 so the land's rim stays out of frame) and `CAM.low` (along, h, fov, aim, side) per aspect; the story's road is chosen by `STORY_MIN_R` / `STORY_MAX_XZ`.

### Re-render and QA
```bash
S=/tmp/wd-e
npx tsx render/frames.ts --video world-3d --at 228.5,231,233.5,235.2,238,240.5,242.2,244,245.5,248,251.6,254.5,257.5 --out $S/bd --sheet
npx tsx render/frames.ts --video world-3d --at 228.5,231,233.5,235.2,238,240.5,242.2,244,245.5,248,251.6,254.5,257.5 --w 1080 --h 1920 --out $S/bdp --sheet
npx tsx render/frames.ts --video world-3d --at 259.8,262.5,265,266.2,268,272,277,283,290,297,302.5 --out $S/outro --sheet   # and --w 1080 --h 1920
npx tsx render/qa-fit.ts --video world-3d --from 228.1 --to 303.2           # and --w 1080 --h 1920
```

## Release (director)
Follow [docs/11-editing.md › Re-release after an edit](../../../../docs/11-editing.md#re-release-after-an-edit). This film uses **no downloaded models**, so the worktree needs only the `node_modules` symlink.

| what | value |
|---|---|
| id | `world-3d` |
| audio | `public/audio/the-world-doesnt-end-when-you-die.m4a` (303.2 s) |
| slug | `the-world-doesnt-end-when-you-die` |
| release folder | `out/films-site/the-world-doesnt-end-when-you-die/r<N>` (r1 is the first release) |
| phone highlight | starts at 87.0 (ch1: the doubling counters on the wire, the title line, then v3's push into the grass and the plate) |
| catalog | No. 12's entry in `src/content/catalog.ts` |

The catalog entry needs:
- `film` URLs: `https://iabied-films.pages.dev/the-world-doesnt-end-when-you-die/r<N>/{landscape,portrait}/master.m3u8`
- fallbacks: `/films/the-world-doesnt-end-when-you-die-720p.mp4` and `/films/the-world-doesnt-end-when-you-die-720x1280.mp4`
- `video: 'world-3d'`, `score: 'world-3d'`, and the real `minutes` (5.1)

## Re-render a single moment
```bash
npx tsx render/frames.ts --video world-3d --at 22.0,98.0,137.0,205.0,246.0 --out /tmp/wd
```
```bash
npx tsx render/frames.ts --video world-3d --at 22.0,98.0,137.0,205.0,246.0 --w 1080 --h 1920 --out /tmp/wd-p
```

## The camera rules (the polish pass, mv-12, 2026-10-23)
- A camera holds still within a shot or makes one slow, eased (min-jerk) move; no shakes, no drift that never rests, no whips. Far framings are joined by cuts on the beat; a move starts where the last one landed.
- Shots are picked on `sub.frameT`, motion runs on `sub.t` (every section does).
- Check any change with the probe: `npx tsx tools/mvqa/campath.mts --video world-3d --base http://127.0.0.1:<port> [--w 216 --h 384] > cam.jsonl && python3 tools/mvqa/camana.py cam.jsonl` (calm peaks under ~25 px a frame; over ~60 reads as a whip).
- Progress and the defect list: `docs/progress/mv/12.md`.

## Open for r2 (from the builders' notes, `docs/progress/12-notes/`, and the director)
- br: the ink reads as a dimming rather than a visible flood (D). (The merge's ghosted borders: slowed to 0.94 s, `MERGE`.)
- bd: a foreground prop on the desk (brass dividers) for depth in B1/B5; the seals are small in the wide B5 (E).
- ~~v2: the label IN THERE: THE AI THAT ESCAPED ITS LAB breaks with LAB alone on its second line (62.5).~~ Fixed: two balanced lines in `copy.ts`.
