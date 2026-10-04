# Edit map · No. 16 "I Don't Want to Be Alarmist" (video id `alarm-3d`)

Storyboard: `docs/storyboard-16.md` · brief: `docs/book/16-i-dont-want-to-be-alarmist.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/al-*.ts` · live progress: `docs/progress/16-i-dont-want-to-be-alarmist.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section. Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–19.95 | intro (the house; the premise card; "Maestro!") | A | `sections/intro.ts` |
| 19.95–41.69 | v1 (REEL 1 · 1921: Midgley and leaded gasoline) | A | `sections/v1.ts` |
| 41.69–71.15 | ch1 (the parlour; a wisp of smoke) | B | `sections/ch1.ts` |
| 71.15–86.87 | v2 (REEL 2 · 1912: the Titanic's lifeboats) | C | `sections/v2.ts` |
| 86.87–116.43 | ch2 (the parlour; the curtains alight) | B | `sections/ch2.ts` |
| 116.43–134.68 | v3 (REEL 3 · 1986: Pripyat's weddings; REEL 4 · TODAY: the godfather on air) | D | `sections/v3.ts` |
| 134.68–146.74 | today (the test AI that broke out; the two-week pause) | D | `sections/today.ts` |
| 146.74–174.05 | bridge (the white-line cartoon; the film burns on "no second ship") | D | `sections/bridge.ts` |
| 174.05–207.56 | final (live: the house is on fire) | E | `sections/final.ts` |
| 207.56–234.6 | outro (the fire curtain; Freon; the end card) | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are what it gives for this take.

## Shared words (director)
`copy.ts` › `SHARED`: the slate, the house (THE TRANQUIL, the programme's title card), the newsreel (TEENY-TONE NEWS, its motto and monogram, the four reel cards), the premise card, THE GAUGE (its two needles, the ALARM knob, its six faces with their stops, readings and polite words), the estimates (each number with who said it; the rocket scale), the chorus's tiny-type card, the press masthead, the checked facts every card draws on, the Freon ad and the end card.

## Lyric looks (director)
`look.ts` › `REEL`: the crooner sung in Fraunces italic (the sing-along), spoken in Fraunces upright (a dialogue intertitle), the barbershop asides in Big Shoulders caps in straw gold. Until the kit's intertitle and sing-along grounds land they stand in as `serif` / `roman` on `night` and `display` on `gold`; `look.ts` switches them and no section changes.

## A · INTRO + V1 (builder A)

## B · CH1 + CH2 (builder B)

Sections: `sections/ch1.ts`, `sections/ch2.ts` (in progress). Shared heroes: `src/cinema/heroes/al-gauge.ts` (THE GAUGE), `src/cinema/heroes/al-fire.ts` (THE FIRE). Full APIs in each file's header; summaries below.

### THE GAUGE (`heroes/al-gauge.ts`) API summary
- `const g = await AlGauge.create(cin, { face, mode: 'film' | 'live', legend = true, glass = true })`; faces `'parlour' | 'lead' | 'ship' | 'dose' | 'radio' | 'today'` (words from `SHARED.gauge.faces`). `g.group` is in METRES at real size: origin at the case's back centre, +z out of the face; `g.size = { w, h, d }`.
- Red needle = THE READING (slim, arrow tip, crescent tail; stencil-dyed on film); black hand = SAID ALOUD (broad spade tip, in front), driven by the brass ALARM knob.
- A `Stop` is a stop label (case-insensitive, or the face's reading/polite word, e.g. `'MORE THAN 50%'`) or a fraction 0..1 (polite end → the truth). `g.stopF(stop)`.
- `g.set(hand, t, to)` · `g.ease(hand, t0, t1, to, { over = 0.04, settle = 0.45, antic })` · `g.knob(t0, t1, to, { lag = 0.07 })` (the knob turns, the black hand follows) · `g.tremble(hand, t0, t1, amp = 0.006)` · `g.pin(t)` (the red needle slams the stop pin) · `g.update(t)` every sub-frame.
- `g.anchor('hub' | 'knob' | 'face' | 'redTip' | 'blackTip' | 'legend' | 'top' | 'bottom' | 'center')` (local), `g.stopPoint(stop, rFrac)` (local), `g.knobGrip(t)` → `{ pos, normal, axis }` (world: where fingertips meet the knob's rim, turning with it), `g.knobAngle(t)`.
- `const row = await AlGauge.row(cin, { mode: 'live', height = 0.5, gap = 0.12, faces? })` → `row.group` (centred on x = 0, bottoms on y = 0), `row.gauges[face]`, `row.x[face]`, `row.settle(t0, step)` (every red to its reading, every black to its polite word, one after another), `row.update(t)`.

### THE FIRE (`heroes/al-fire.ts`) API summary
- `const f = AlFire.create(cin, { mode: 'film' | 'live', region, ceiling?, tongues?, embers?, puffs?, light = true, lightPower?, lightRange?, scale?, seed? })`; `f.group` is the region's local frame (metres).
- Regions: `{ kind: 'line', a: [x,y,z], b: [x,y,z], h }` (a sill, a hem, footlights), `{ kind: 'box', w, d, h }` (a bed of fire), `{ kind: 'sheet', w, h, d? }` (a curtain or wall in the xy plane, y 0..h; the fire climbs as its front rises).
- `f.level(keys | t0, t1, from, to)` 0..1.5 (0.1 a wisp, 0.3 a lick, 1 ablaze) · `f.smoke(...)` (default follows the level) · `f.front(...)` (sheet: how far up it has climbed) · `f.levelAt / smokeAt / frontAt(t)` · `f.flicker(t)` and `f.glowAt(t)` (to flicker rim lights elsewhere) · `f.light` (a PointLight: white on film, flame-orange live) · `f.scorch(mat, { holes, edge })` chars a Standard/Physical material behind the fire (holes = burning cloth) · `f.update(t)` every sub-frame.
- Film: fire is light in the print with the flame stencil dye cut a little large and off register (stepping per film frame); live: HDR fire.

## C · V2 (builder C)

## D · V3 + TODAY + BRIDGE (builder D)

### THE PRESS · `heroes/al-press.ts` (shared hero; API summary, full docs in the file header)
Every press canvas is laid out with `kit/fit.ts`; words come from the caller's copy block, the masthead and motto from `SHARED.press`, the page's filler from `copy.ts › PRESS`. `mode: 'film'` (default) authors paper and ink in silver; `'live'` keeps newsprint, ink and stamp red.
- **`Newspaper.create(cin, { id, date, headline, deck?, photo?(c, w, h), caption?, photoCols?, ears?, seed? }, { mode? })`** → a 0.5 × 0.7 m front page of THE EVENING UNDERSTATEMENT at `page.group`'s origin, facing +z: masthead, ears, date line, banner headline, deck, six justified columns, a halftone photo screened in the shader from your continuous-tone canvas (white = paper), the fold. `page.spinIn(u)` (0 = a speck whirling far back, 1 = square to camera at home) · `page.light(k)` · `page.local(name)` / `page.rect(name)` / `page.world(name)` for 'page' 'masthead' 'headline' 'deck' 'photo' 'columns' · `frameDistance(fov, aspect, w, h, fill)`.
- **`LanternSlide.create(cin, { id, ink?(k), dye?(k), window?: 'round'|'oval'|'arch'|'rect', seed?, silver? })`** → `s.projected` (a plane `SLIDE.aspect` × 1, unlit: the lantern's picture on the screen, soft-edged window, faint keystone, hot-spot) driven by `s.project({ gain, push, next, soft, keystone, flicker, hot })` (push 0..1 slides the carrier to `next`); `s.plate` (the glass plate itself, lit; `s.backlight(k)`); `s.face` (the finished canvas). In `ink(k)` draw the lettering and picture (`k.title(text, box)`, `k.text(text, box)`, or `k.c` directly) inside `k.win`; in `dye(k)` fill flat colour regions in `AL.slide*`: they're laid as transparent dye that strays and pools.
- **`PrintedCard.create(cin, { id, kind, lines?, draw?(c, W, H), w?, h?, seed? }, { mode? })`**, kinds: `card` [text] · `doily` [heading, line] (die-cut paper lace) · `transcript` [heading, quote, source] (a ruled index card) · `pass` [line, small, serial] (a ticket with a perforated stub) · `calendar` [year, month, day, note] (a tear-off leaf). `card.addStamp({ text, x, y, rot?, ink?: 'red'|'ink', size?, frame? })` → i; `card.stamp(i, k)` per sub-frame (0 = not yet, 1 = printed); `card.local('card'|'text'|'heading')`, `card.stampLocal(i)`.

## E · FINAL + OUTRO (builder E)

## Release (director)
