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
- `viewState(view, over)`: the canonical print 1–7 (fractions blend), plus overrides. Params: `sun, sunDim, field, glass, factory (0..2), reactor, fusion, machines, androids, humans, heat, steam, birds (0..5), singing, flyOff, smoke, ink, wind`. `VIEW_STATES` holds the seven prints' values.
- `view.passes({ key, sky, sun, hills, sea, field, road, factory, clouds, birds, poles, androids }, wet?)`: each block 0..1 printed (the intro's colour passes; any section can "print" a block on).
- Fixed anchors for HUD and look-at: `ANCHOR.wire, birds, pole, farPole, factory, chimney, road, field, sea, hills, horizon, sun`; after `update()`: `view.birdHead(i)`, `view.birdFeet(i)`, `view.sunCenter()`, `view.wireAt(w, u)`.

**`src/cinema/heroes/wd-print.ts` · THE WOODBLOCK LOOK** (materials + the frame overlay; works on any scene)
- Colours are display hex and come out exact under `printGrade(cin)` (each material inverts the Cinema's AgX). `hdr(hex, gain)` for plain three.js materials.
- `fillMaterial({ ink, ink2, bokashi:{axis,from,to}, grain, pattern:'lines'|'rows'|'dots'|'grid', emboss, slip, density, pass, wet, alpha, heat })`; helpers `setInk`, `setAlpha`, `setPass`, `setHeat`, `setOver` (black ink over).
- `keyMaterial()` + `keyLine(points, { width, taper, pressure, normal })`: the sumi keyblock line with brush pressure; `printShape(points2D, { fill, key, z })`: a flat colour block with its keyline; `outline(mesh, { width })`: the keyline for a real 3D mesh (inverted hull, constant on-screen width).
- `curl({ r, turns, dir, rise })` (Hokusai curls for waves and steam), `cloudBand(w, h)`, `circle`, `ellipse`, `rect`.
- GLSL for your own print shaders: `PRINT_VERT` + `PRINT_GLSL` (`wdToHDR`, `wdPaper`, `wdGrain`, `wdLay`, `wdKeyAA`, `wdHeat`, `wdBaren`); bind `uPaperTex: { value: paperTexture() }`. `paperCanvas(w, h)` for washi in 2D canvases.
- `frame(cin, { view, alpha, parts, night, cartoucheReveal, sealReveal })`, `frameInset(cin)` (the image area inside the margin), `seal(c, x, y, size)`, `cartouche(c, box, [main, sub])`.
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
| 61.31–63.74 | v2 A WINDOW | the print (View 1); window 3 of the first hall lights machine blue (`windowGlow`) on "Three"; a printed label points at it; a zoom then a dolly off the locked view, under the birds, into the window; the print's frame fades out | Three years loose, the AI… | `v2.ts` · `update` (A), `hud` (A) | `B_V2.window`, `windowSub` | `PUSH_START`, `ZOOM_SPLIT`, `PUSH_FOV`, `PUSH_END_D`, `WINDOW_LEAD`, `FRAME_OUT`, `SHUTTER.A` |
| 63.74–69.56 | v2 B MIND | No. 03's medium: Sable's orb (tag `SABLE`) fading to show the grown tangle; five regions (the book's list) read one by one, a white-hot reading front, UNREAD → UNDERSTOOD; `UNDERSTOOD 0.000 → 100.000 %` (100 on "understood"); caption 1 | …reads the last page of its own mind / Every thought now | `v2.ts` · `update` (B–D), `hud`; `v2-mind.ts` `Mind`, `Orb` | `B_V2.understood`, `pct`, `name`, `regions`, `unread`, `read`, `caption1` | `MID_PCT`, `MIND`, `meter()` |
| 69.56–75.20 | v2 C CRAFTED | the tangle redraws itself from the centre out as a radial diagram (every leaf on one ring); `NOW CRAFTED, NOT GROWN`; on "writes" it is redrawn (a smarter self): STRONGER ×3, SAME ×2; `SAME PREFERENCES ✓` stamped on "refined", the region warm bone; caption 2 | understood, it writes a smarter self, refined | `v2.ts` · `update`, `hud` (stamp) | `B_V2.crafted`, `stronger`, `same`, `stamp`, `caption2` | `MORPH_DUR` |
| 75.20–81.46 | v2 D REDRAWS | three rewrites on "Smarter", "again", "again": smaller, denser (2-, 4-, 8-fold), brighter, finer; `REWRITE n`; the SABLE tag turns to unreadable marks; caption 3; it shivers into filament and flashes out | Smarter, and again, and again | `v2.ts` · `update`, `hud` | `B_V2.rewrite`, `caption3`, `name` | `REWRITES`, `SHUTTER.D` |
| 81.46–86.93 | v2 E REACTOR | the print again: the factory and the reactor (`reactor: 1`) cut heavy and shaky (`clumsy` on "looks"→"reactors"); its clean machine-blue sketch of a torus draws itself on "sees … inelegance"; labels OUR REACTOR / ITS SKETCH; caption 4 | It looks at our reactors and sees inelegance | `v2.ts` · `update` (E), `hud` (E), `buildSketch` | `B_V2.ours`, `its`, `caption4` | `E_CAM`, `SKETCH_AT`, `SKETCH_SCALE` |
| 86.93–89.38 | ch1 1 | the print changes on the strings: View 1.45 → 2 (fewer farms, more factory); cartouche No. 2 · FEWER FARMS | (strings) | `ch1.ts` · `update` | `SHARED.views` | `FROM_VIEW`, `CHANGE_DUR`, `CARTOUCHE_REPRINT` |
| 89.38–94.88 | ch1 2 | the locked view, the swallows singing | And the world goes on without you for a while | `ch1.ts`; kit `chorusCam` | – | – |
| 94.88–102.06 | ch1 3 | the counters' inset prints on ("Machines"); ×2 / DAY climbs its staircase, a step a day (from "doubling") | Machines doubling every day / The world goes on without you… | kit `chorusState`, `drawCounters` | `B_CHORUS`, `SHARED.counters` | `chorusState` o.dayStart |
| 102.06–103.90 | ch1 4 | ×2 / HOUR climbs the same steps as a cliff and hits HEAT LIMIT at the end of "hour" (`= 1¼ DAYS`); the footer caption | Then doubling every hour | kit | `B_CHORUS.caption`, `hourNote` | o.hourStart, o.hourArrive |
| 103.90–110.96 | ch1 5 | the push to the birds (the kit's `push`) | The world doesn't end when you die | kit `chorusCam` | – | `chorusCam` o.push |
| 110.96–115.73 | ch1 6 | back to the locked view; ×2 / DAY hits the line on "longer" | But it doesn't last much longer anyway | kit; `ch1.ts` | – | `DAY_ARRIVE` |

### Recipes
- **Change any word**: `copy.ts` › `B_V2` (v2) or `B_CHORUS` (the counters; the labels `×2 / DAY`, `×2 / HOUR`, `HEAT LIMIT` are `SHARED.counters`, director-owned).
- **Move a hit**: v2 hits are words in `v2Times` (`sections/v2-time.ts`); change which word a shot keys to in `shotAt()` / the `update()` line that uses it. ch1's counter arrivals: `DAY_ARRIVE` in `ch1.ts`, or pass `{ dayStart, dayArrive, hourStart, hourArrive, captionAt }` to `chorusState`.
- **The UNDERSTOOD climb**: `meter()` in `v2.ts` (`MID_PCT` by "mind", 100.000 % on "understood").
- **The rewrites' look**: `REWRITES` (scale, copies, glow, thin) in `v2.ts`; the crafted line weight and twig pruning are in `v2-mind.ts` VERT (`keep`, `0.0032 + 0.22 * r0`).
- **The push into the window**: `PUSH_*`, `ZOOM_SPLIT` in `v2.ts`; the window itself is wd-view's `ANCHOR.window` / `windowGlow`.
- **The counters' place on screen**: `countersBox(cin)` in `wd-chorus.ts` (or pass `{ box }` to `drawCounters`).

### Re-render and QA
```bash
npx tsx render/frames.ts --video world-3d --at 62.0,64.5,67.0,72.0,73.6,77.5,79.5,85.8 --out /tmp/wd-b/v2 --sheet
npx tsx render/frames.ts --video world-3d --at 87.6,95.5,99.0,104.1,108.0,113.8 --out /tmp/wd-b/ch1 --sheet
# portrait: add --w 1080 --h 1920
npx tsx render/qa-fit.ts --video world-3d --from 61.3 --to 115.7            # and --w 1080 --h 1920
```

## C · V3 + CH2 (builder C)

## D · BR (builder D)

## E · BD + OUTRO (builder E)

## Release (director)
