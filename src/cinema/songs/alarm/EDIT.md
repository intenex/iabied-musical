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

## C · V2 (builder C)

## D · V3 + TODAY + BRIDGE (builder D)

### THE PRESS · `heroes/al-press.ts` (shared hero; API summary, full docs in the file header)
Every press canvas is laid out with `kit/fit.ts`; words come from the caller's copy block, the masthead and motto from `SHARED.press`, the page's filler from `copy.ts › PRESS`. `mode: 'film'` (default) authors paper and ink in silver; `'live'` keeps newsprint, ink and stamp red.
- **`Newspaper.create(cin, { id, date, headline, deck?, photo?(c, w, h), caption?, photoCols?, ears?, seed? }, { mode? })`** → a 0.5 × 0.7 m front page of THE EVENING UNDERSTATEMENT at `page.group`'s origin, facing +z: masthead, ears, date line, banner headline, deck, six justified columns, a halftone photo screened in the shader from your continuous-tone canvas (white = paper), the fold. `page.spinIn(u)` (0 = a speck whirling far back, 1 = square to camera at home) · `page.light(k)` · `page.local(name)` / `page.rect(name)` / `page.world(name)` for 'page' 'masthead' 'headline' 'deck' 'photo' 'columns' · `frameDistance(fov, aspect, w, h, fill)`.
- **`LanternSlide.create(cin, { id, ink?(k), dye?(k), window?: 'round'|'oval'|'arch'|'rect', seed?, silver? })`** → `s.projected` (a plane `SLIDE.aspect` × 1, unlit: the lantern's picture on the screen, soft-edged window, faint keystone, hot-spot) driven by `s.project({ gain, push, next, soft, keystone, flicker, hot })` (push 0..1 slides the carrier to `next`); `s.plate` (the glass plate itself, lit; `s.backlight(k)`); `s.face` (the finished canvas). In `ink(k)` draw the lettering and picture (`k.title(text, box)`, `k.text(text, box)`, or `k.c` directly) inside `k.win`; in `dye(k)` fill flat colour regions in `AL.slide*`: they're laid as transparent dye that strays and pools.
- **`PrintedCard.create(cin, { id, kind, lines?, draw?(c, W, H), w?, h?, seed? }, { mode? })`**, kinds: `card` [text] · `doily` [heading, line] (die-cut paper lace) · `transcript` [heading, quote, source] (a ruled index card) · `pass` [line, small, serial] (a ticket with a perforated stub) · `calendar` [year, month, day, note] (a tear-off leaf). `card.addStamp({ text, x, y, rot?, ink?: 'red'|'ink', size?, frame? })` → i; `card.stamp(i, k)` per sub-frame (0 = not yet, 1 = printed); `card.local('card'|'text'|'heading')`, `card.stampLocal(i)`.

## E · FINAL + OUTRO (builder E)

## Release (director)
