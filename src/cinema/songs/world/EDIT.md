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

## C · V3 + CH2 (builder C)

## D · BR (builder D)

## E · BD + OUTRO (builder E)

## Release (director)
