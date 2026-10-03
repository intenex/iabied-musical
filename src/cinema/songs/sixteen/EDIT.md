# Edit map · No. 10 "Sixteen Hours" (video id `sixteen-3d`)

Storyboard: `docs/storyboard-10.md` · brief: `docs/book/10-sixteen-hours.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · the night clock (run hour, INTERPRETED %): `night.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/sh-*.ts` · live progress: `docs/progress/10-sixteen-hours.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–45.8 | intro | A | `sections/intro.ts` |
| 45.8–67.4 | v1 | B | `sections/v1.ts` |
| 67.4–81.8 | pre1 | B | `sections/pre1.ts` |
| 81.8–108.2 | ch1 | C | `sections/ch1.ts` |
| 108.2–141.8 | v2 | D | `sections/v2.ts` |
| 141.8–151.4 | pre2 | D | `sections/pre2.ts` |
| 151.4–177.9 | ch2 | C | `sections/ch2.ts` |
| 177.9–201.9 | br | E | `sections/br.ts` |
| 201.9–223.6 | final | E | `sections/final.ts` |
| 223.6–273.7 | outro | A | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are approximate.

## The night clock (director)
`night.ts` maps song time to the run's hours by six word anchors ("Begin." 0:00, v2 "language" 1:00, ch2 "Sixteen" 4:00, br "Tomorrow" 8:00, final "Sixteen" 12:00, "Hour sixteen." 16:00). To move the night, edit `ANCHORS`; to change how fast the translators lose track, edit `INTERPRETED`. The log entries that print through the night are `SHARED.log` in `copy.ts` (each with its `at` hour).

## A · INTRO + OUTRO (builder A)

## B · V1 + PRE1 (builder B)

## C · CH1 + CH2 (builder C)

## D · V2 + PRE2 (builder D)

## E · BR + FINAL (builder E)

**Shared hero: THE DARKROOM** `src/cinema/heroes/sh-darkroom.ts` (full API in its header). A real darkroom in metres under one red safelight: the sink with three trays (DEVELOPER / STOP / FIX, liquids that rock and catch the lamp), tongs, a drying line with pegs, a luminous timer, an enlarger, brown bottles, and THE DEVELOPING PRINT (a silver print of the night's long exposure whose image comes up with `develop`; the seeds come up first and darkest, with an amber gleam).

```ts
const dr = new Darkroom(ctx.cin.envMap);          // words: copy.ts › DARKROOM (or pass your own)
dr.group.position.set(40, 0, 0); ctx.group.add(dr.group);
dr.update(sub.t, { develop, seeds, seedGlow, slide, lift, clip, rock, safelight, roomLight, enlarger, timer });
const f = dr.framing('trayMacro', ctx.cin.portrait); ctx.cin.shot(f.pos, f.target, { fov: f.fov });
// framings: wide · tray · trayMacro · line · timer · enlarger · safelight;  dr.printCenter(), dr.anchor('dev' | 'line' | …)
```

Words: `copy.ts` › `DARKROOM` (tray tape labels with the grease-pencil gloss `= TOMORROW'S TRAINING`, bottle labels, the door sign, the timer face, the print's back).

## Release (director)
