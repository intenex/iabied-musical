# Edit map · No. 14 "Prompt Critical" (video id `pc-3d`)

Storyboard: `docs/storyboard-14.md` · brief: `docs/book/14-prompt-critical.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/pc-*.ts` · live progress: `docs/progress/14-prompt-critical.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section. Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–35.7 | intro | A | `sections/intro.ts` |
| 35.7–79.1 | v1 | A | `sections/v1.ts` |
| 79.1–92.8 | def | B | `sections/def.ts` |
| 92.8–115.7 | hook | B | `sections/hook.ts` |
| 115.7–145.3 | v2 | C | `sections/v2.ts` |
| 145.3–190.8 | build (the drop ≈178–191 at its end) | D | `sections/build.ts` |
| 190.8–234.2 | v3 | E | `sections/v3.ts` |
| 234.2–261.7 | final | B | `sections/final.ts` |
| 261.7–292 | outro | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are approximate.

## Shared words (director)
`copy.ts` › `SHARED`: the room (unit, date, "everybody wanted it safe"), the four curse lamps and the AI twin (with WORSE and the fifth tags), the sparks' counts (10,000 · 65 · 10,006 / 9,941 · 10,065 / 10,000 · 59 in 10,000), THE GAUGE's labels, prompt critical defined, the night (attempt 4, rods in, the rule of 15, 8, 18 s), the teakettle caption (the book's role, no name) and the end card.

## A · INTRO + V1 (builder A)

## B · DEF + HOOK + FINAL (builder B)

## C · V2 (builder C)

## D · BUILD + DROP (builder D)

## E · V3 + OUTRO (builder E)

## Release (director)
