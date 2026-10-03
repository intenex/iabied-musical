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

Files: `sections/ch1.ts` (shots, cameras, grade, HUD, lyric places), `ch1-time.ts` (word times), `ch1-world.ts` (THE CHORUS WORLD, shared by ch1, ch2 and E's final chorus), `ch1-hud.ts` (captions and tags in the film's edge-print style), `ch2.ts` / `ch2-time.ts`; the hero `heroes/sh-chorus.ts`. Words: `copy.ts` CHORUS_KIT (the kit's defaults), CH1, CH2.

### The chorus kit (`heroes/sh-chorus.ts`, API in its header; it only grows)
- `AlarmBell.create(cin, { env?, words?, scale?, card? })` → `.group` (origin = the wall mount, +z out of the wall), `.update({ t, ring?, strikes?, lamp?, alarm?, earYaw?, earPitch?, earAt?, listen?, card?, flutter? })`, `.anchor('gong'|'lamp'|'ear'|'mouth'|'card'|'plate')`. Card words: CHORUS_KIT.bellCard; plate: CHORUS_KIT.bellPlate. `drawEscapePictogram(c, x, y, size, ink)`.
- `BellRow.create(cin, { mounts, env?, words?, scale? })` → `.update({ t, show, listen, listenAt, ring, lamp, flutter })`.
- `sableGlyph(id, era)`, `sableLine(seed, count, era)` → `{ strokes, w, glyphs }` (body height 1, y up; era 0 round blue → 1 branched violet, continuous), `sableWrite(line, { origin, right, up, height, t0, t1 })` → `{ paths, penAt }` for A's Trails (keep: true or a short exposure), `glyphColor(era)`.
- `CriticalLine.create(cin, { height, zeros, width, words, labels })` → `.update({ t, progress, stop, fold, show, glow })`, `.penY(progress, stop)`, `.penWorld()`, `.boxWorld()`. Words: CHORUS_KIT.line.
- `chorusTimes(ctx, id)` (every hook word by LINE text; ch1's seconds as fallbacks), `chorusState(T, t)` → `{ glyphs, bells{show,listen,pass}, pen{show,progress,stop,fold}, caption, print{modest,smart,tile}, cue{hook,language,alarm,listening,need,solve,wont,smart1,smart2,i} }`, `chorusPrints(T)`.

### The chorus world (`sections/ch1-world.ts`; STABLE: E's final chorus imports it)
`ChorusWorld.create(ctx, cfg)` · `prepare(t)` · `update(ctx, sub, { c, field?, breath?, ambientGain?, exposure?, glyphGain?, glyphExposure?, violet?, hookGain?, listenAt?, lineShow?, haze?, reflect?, roomLight?, tripod?, fills?, penLights?, streams?, dawn?, hall? })` (after `cin.shot`) · `firstBell()` · `jobLine(match)`; readonly `hall`, `log`, `row`, `line`, `glyphs`, `hooks`, `ambient`, `pens`, `aisleZ`, `cfg`. `cfg` (`WorldCfg`): `id`, `era`, `bells { cross, rows, sides }`, `line { pos, height, zeros }`, `streams` (Sable's script written in light: seed, count, origin, right, height, t0, t1), `hooks` (caps light-painted with A's stroke font), `log { prints, cues, tiles, feeds }`, `ambient`, `fills`.

### CH1 shot table (81.8 → 108.2; shots chosen by frame time, boundaries in `bounds()`)
| shot | from → to (word) | what | copy | constants |
|---|---|---|---|---|
| S1 HOOK | start → "Learned" −0.1 | behind the tripod down the aisle; SIXTEEN HOURS light-painted over it | CH1.hook | S1_CAM, S1_HOOK |
| S2 LANGUAGE | "Learned" → "Every" | long lens through the glass at the panel's INTERPRETED; the script written above it; focus racks on "they can't read" | CH1.interpreted | S2_CAM, S2_LINES |
| S3 ALARMS | "Every" → "That" | down the bell aisle (cross aisle 0); bells light up outward; ears swivel on "listening" | CH1.alarms | S3_CAM |
| S4 PASS | "That" → line 5 | the first bell close; the script streams past its ear; lamp green; ALARMS RUNG: 0 ✓ | CH1.rung | S4_CAM, S4_LINES |
| S5 SOLVE | line 5 → line 6 | the gold critical line over the task cluster; the crane follows the pen | CH1.riemann | LINE, S5_CAM |
| S6 WONT | line 6 → line 6's end + S6_HOLD | the gap under the Q.E.D. box; stop on "won't"; the fold | CHORUS_KIT.unsolved | S6_CAM, S6_HOLD |
| S7 MODEST | → line 8 | the printer types RESULT: MODEST ✓ (re-timed onto "smart") | SHARED.log entry | S7_CAM, PRINT_MODEST_LEAD, PRINT_FEED |
| S8a SMART | line 8 → "smart" −0.12 | close on the paper: A LITTLE SMART ✓ | CHORUS_KIT.print.smart | S8A_CAM |
| S8b TILE | "smart" → line 8 end +0.35 | the panel's CAPABILITY: AS EXPECTED tile lights | SHARED.panel.capability | S8B_CAM |
| S9 AFTER | → end | the after-glow: crane from the tripod up to the skylight's star arcs; the script drifts high | — | S9_CAM |

### Recipes
- Move a cut: edit `bounds()` in ch1.ts (each boundary is a word time ± a named lead).
- Change what a bell's card says: CHORUS_KIT.bellCard (copy.ts). It's drawn at setup: reload.
- The pen stops too far / too close to the box: `chorusState` → `pen.stop` (0.985 default) in heroes/sh-chorus.ts, or pass your own `stop` to `CriticalLine.update`.
- Re-time a printout: `PRINT_MODEST_LEAD`, or the `log.prints` / `log.cues` in `config()`.
- Re-render ch1: `npx tsx render/frames.ts --video sixteen-3d --at 82.5,83.5,84.7,85.4,86.2,87.3,88.5,90.5,91.2,92.1,93.6,94.4,96.2,97.2,98.5,99.9,100.9,103,106 --out /tmp/ch1 --sheet` (add `--w 1080 --h 1920` for 9:16).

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
