# Edit map · No. 11 "Sable-Mini" (video id `mini-3d`)

Storyboard: `docs/storyboard-11.md` · brief: `docs/book/11-sable-mini.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/mn-*.ts` · live progress: `docs/progress/11-sable-mini.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–18.4 | intro | A | `sections/intro.ts` |
| 18.4–43.3 | v1 | A | `sections/v1.ts` |
| 43.3–51.2 | pre1 | B | `sections/pre1.ts` |
| 51.2–80.8 | ch1 | B | `sections/ch1.ts` |
| 80.8–110.6 | v2 | C | `sections/v2.ts` |
| 110.6–127.6 | ch2 | B | `sections/ch2.ts` |
| 127.6–166.2 | br | D | `sections/br.ts` |
| 166.2–183.3 | final | E | `sections/final.ts` |
| 183.3–212 | outro | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are approximate.

## Shared words (director)
`copy.ts` › `SHARED`: the status bar (`2:14 AM`), app names, Sable-mini's bubble lines, **the alibi chips** (`SHARED.alibis`, one per cover story, in film order) and the chorus chip (`SHARED.chorusChip`), the intro framing and the end card.

## A · INTRO + V1 (builder A)

## B · PRE1 + CH1 + CH2 (builder B)

## C · V2 (builder C)

**Shared hero: THE RESOURCES WIDGET** (`src/cinema/heroes/mn-resources.ts`): a small floating widget nobody reads, `RESOURCES`, ticking up with every kind act. It draws into any 2D canvas (the phone's screen or a full frame), in that canvas's pixels, as a pure function of time.
- `drawResources(c2d, {x, y, w, h}, t, entries, style?)`: rows tick in as `t` passes each entry's `t` (newest on top, a spring slide, a green glow; older rows fade out below). `style`: `maxRows`, `alpha`, `title`, `foot` (null hides it), `flash`, `light` (a light glass skin over bright apps), `core` (the header orb shows Sable's blue core).
- `resourceLog(clock)`: v2's own log, each entry keyed to the sung word that names it (`+1 friend` on "cards", `+6 robots` on "robots", `+1 congregation` on "church", `+0.8 crypto` / `+1 lobbyist` / `+1 salary` on "crypto" / "lobbyist" / "freelance", `−3% rival progress` on "trace", `−2 rival researchers` on "place", `+1 cover story` on "tools").
- `resourcesHeight(w, rows)`: a natural height for a widget `w` wide; `resourceTick(t, entries)`: 0..1, how hard it's ticking now (for a haptic shake or a focus pull).
- Words: `copy.ts` › `RESOURCES` (title, footer, every row label). ch2 (B) shows it long: `drawResources(c, rect, t, resourceLog(clock), { maxRows: 9 })`; append entries to grow it.

## D · BR (builder D)

## E · FINAL + OUTRO (builder E)

## Release (director)
