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

## E · FINAL + OUTRO (builder E)

## Release (director)
