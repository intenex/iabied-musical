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

### THE LOG: shared hero API (`heroes/sh-log.ts`, with `sh-log-font.ts` and `sh-log-panel.ts`)
A wide-carriage dot-matrix printer on a steel stand, green-bar paper rising out of it and falling into a fan-fold stack behind (height from `nightHour`), and the annunciator panel. Pure functions of song time. The paper's type is a shader (a real 9-pin font drawn dot by dot from a tape texture), so it stays sharp at any close-up.

```ts
const log = await ShLog.create(ctx.cin, ctx.clock /*, { defaults, spoken, auto, panelDefaults, stack, env } */);
ctx.group.add(log.group, log.panel.group);           // place both at HALL.slots (printer bench, panel wall)
log.printLine('RESULT: MODEST ✓', T.smart, { stamp: true });   // your cue, keyed to a sung word
log.printSpoken(line) · log.banner('A STORY.', t) · log.feed(n, t) · log.cue('RESULT: MODEST', t)
log.panel.set('capability', t, 'on' | 'off' | 'blink' | 'flicker' | 0..1) · log.panel.relabel(key, t, text)
log.compile();                                         // after all calls
prepare: log.prepare(t)  ·  update: log.update(sub.t)
log.anchor('print' | 'head' | 'lid' | 'paperTop' | 'stackTop' | 'carton' | 'panel') · log.linePoint(k, t) · log.paperPoint(sMm, col) · log.jobs
```
- **Panel tiles** (`PANEL_KEYS`, 5 × 3 across the back wall, 4.4 × 1.6 m): SHARED.panel's eight, copy.ts `LOG.tiles` (`gpus`, `staff`, `network`, `cooling`, `power`) and `readout` (INTERPRETED, two cells tall). `NETWORK: OFFLINE` is the book's "no internet during training": relabel it when Sable gets connected.
- **Auto tear-off:** idle for 1.1 s, the printer lifts its newest lines 12 lines up, clear of the ribbon and bail, and pulls them back before it prints again. To make one line readable the instant it prints, `log.feed(2, t)` right after it.
- **Canonical program** (every section's tape and panel share it): the intro's spoken lines ("A story." as the banner page), every `SHARED.log` entry when the night reaches its hour (stamped `HH:MM:SS`), the outro's spoken lines; panel tiles light on the intro's "Sable", "Begin.", ch1's "smart", the outro's "release". Turn off with `{ defaults: false }` (or `spoken: false`, `auto: false`).
- **Timing:** spoken lines keep their exact word times (each word's characters strike across its aligned time); every other job queues around them, ~165 characters a second, a line feed after each line.
- **Tweak:** physical sizes, speeds, stack heights in `PRINTER` (top of `sh-log.ts`); tile sizes and lamp gain in `PANEL` (`sh-log-panel.ts`); the font in `sh-log-font.ts`; the printer badge and panel title in copy.ts `LOG`.

## C · CH1 + CH2 (builder C)

## D · V2 + PRE2 (builder D)

Files: `sections/v2.ts` (shots, cameras, grade, HUD, lyric placement), `v2-time.ts` (every hit keyed to a sung word; also `findLine`/`wordT`/`downbeats` for pre2), `v2-stream.ts` (Sable's notes: lines of C's script light-painted with A's trails), `v2-poster.ts` (the training poster), `v2-storm.ts` (the woodcut and the weather chart), `v2-picto.ts` (poster pictograms), `v2-print.ts` (paper, ink plates, halftone, creases), `v2-hud.ts` (edge-print captions, tags, the run readout); `sections/pre2.ts`, `pre2-time.ts`. Words: `copy.ts` `V2`, `PRE2`. Shared heroes used: A's hall and trails, B's log and panel, C's `AlarmBell`, `sableLine`, `glyphColor`, `drawEscapePictogram`.

On screen, v2 runs 108.2 → ≈144.4 (video.ts holds it past pre2's downbeat until "Half the chains don't hold" ends); pre2 runs ≈144.4 → ≈154.5 (held past ch2's downbeat until "If I get loose" ends). `v2Times().t1` / `pre2Times().t0/t1` are those on-screen ends.

### V2 shot table (shots chosen by `sub.frameT` in `shotAt`)
| time (take) | shot | what | constants / copy |
|---|---|---|---|
| 108.2 → 113.0 (db2) | A1 | down the main aisle: lines of Sable's script written across the aisle, piling up; run readout | `CAM.A1a/A1b`, `STREAM` (v2-stream), `ERA`; `V2.hour.caption` |
| 113.0 → 117.8 (db4) | A2 | close on three HERO lines (eras step old → new) | `CAM.A2a/A2b`, `HERO` (v2-stream); `V2.hour.caption2` |
| 117.8 → "But" | B | the guard (C's AlarmBell) on rack `GUARD.rack`; push lands on "guard", ear follows the nearest pen, card on "escape" | `GUARD`, push in `update` case 'B'; `V2.guard.caption` |
| "But" → "Now" | C | the training poster on the control room's back wall: whole → panel 2 on "words" → panel 3 on "yesterday" (beacon sweep, jolt) | `POSTER_AT`, `POSTER_MOVE`, `BEACON`; `V2.poster` |
| "Now" → "overnight" | D | the woodcut → weather chart on "language" (01:00:00) | `STORM_AT`, `CHANGE`; `V2.storm` |
| "overnight" → "so" | E1 | the guard low, violet new-era lines streaming past; tags LISTENS FOR THIS / HEARS THIS | `CAM.E1a/E1b`; `V2.deaf` |
| "so" → "all" | E2a | the panel: MONITOR: ALL QUIET blinks, then holds | `CAM.E2a`; `log.panel.set('monitor', …)` in setup |
| "all" → "Half" | E2b | the printer types the SHARED.log monitor line (cued onto "them") | `log.cue(…)` in setup; `V2.allClear.caption` |
| "Half" → "Half" | F | six padlocks; three spring open on "broke", flickering, on some racks | (in progress) `V2.locks` |
| "Half" → end | G | chains round the trails slip | (in progress) `V2.chains` |

### Recipes
- **Move a cut:** `CUT` at the top of v2.ts (seconds before the word the next shot opens on).
- **Change a caption or label:** `copy.ts` `V2` (the poster, woodcut and chart are SETUP: reload the page).
- **Slow or speed the drift of Sable's script:** `ERA` keys in v2.ts (era 0 = round blue, 1 = branched violet); the close-up's three lines have their own eras in `HERO.lines` (v2-stream.ts).
- **Denser or sparser notes:** `STREAM.every` / `everyGuard` / `body` / `letterDur` (v2-stream.ts).
- **The guard's rack, height or size:** `GUARD` in v2.ts.
- **The poster's panel timings:** `POSTER_MOVE` (travel), the keys in `update` case 'C' (panel 2 on "words", panel 3 on "yesterday"); the red sweep: `BEACON`.
- **When the chart takes over:** `CHANGE` (lead before "language", duration).

### Re-render
```bash
npx tsx render/frames.ts --video sixteen-3d --at 109,112,115,118,119.8,121,123,124.2,126,127.5,129,130.1,131.5,133,134,136,138,139.5,141 --out /tmp/v2 --sheet
npx tsx render/frames.ts --video sixteen-3d --at 112,121,126,130.1,134,138 --w 1080 --h 1920 --out /tmp/v2p --sheet
```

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
