# Edit map · No. 18 "Shut It Down" (video id `shut-3d`)

Storyboard: `docs/storyboard-18.md` · brief: `docs/book/18-shut-it-down.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/sd-*.ts` · live progress: `docs/progress/18-shut-it-down.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section. Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–20.26 | intro (the bowl wakes; the race to build an AI smarter than every human; the crowd's first two chants) | A | `sections/intro.ts` |
| 20.26–40.24 | v1 (the sort: one lab? the good guys? no reins; IF ANYONE, ANYWHERE … EVERYONE, EVERYWHERE; "DIES!" a stadium of black cards; you can't wall off the air) | A | `sections/v1.ts` |
| 40.24–52.06 | pre1 (the clock reads NOW; WHO? US; no miracle; the one missing card: you) | C | `sections/pre1.ts` |
| 52.06–72.20 | chorus1 (THE COUNT: the map's AI chips ringed by watchers, UNWATCHED 24 → 12; the treaty's seals; not a pause, a promise or a press release; the Earth breathes) | B | `sections/chorus1.ts` |
| 72.20–79.94 | v2 (World War II: 60–80 million, 600,000 planes; the whole stadium is the war, one section is 1%) | C | `sections/v2.ts` |
| 79.94–92.22 | rules (every rack counted; nine chips in your garage, unwatched: ILLEGAL; DO NOT PUBLISH) | C | `sections/rules.ts` |
| 92.22–103.97 | pre2 (the same questions; every empty seat fills at once) | C | `sections/pre2.ts` |
| 103.97–124.67 | chorus2 (UNWATCHED 12 → 3; the hidden site's power draw and the somberly written letter) | B | `sections/chorus2.ts` |
| 124.67–140.30 | bridge (the stands disagree on jobs, robot war and everything else, then all flip to WE'D RATHER LIVE) | D | `sections/bridge.ts` |
| 140.30–157.59 | quarter (a quarter of the cards up in the dark; the torches; everyone sees everyone; moms, dads, cops, soldiers; the march) | D | `sections/quarter.ts` |
| 157.59–182.07 | chorus3 (a cappella, then the band; UNWATCHED 0; the whole bowl becomes the Earth and breathes) | E | `sections/chorus3.ts` |
| 182.07–195.97 | outro (your instruction card's back: call, vote, march, talk; the floodlights go off; the end card) | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are what it gives for this take.

## Shared words (director)
`copy.ts` › `SHARED`: the slate; what "it" is (the fixture board's TONIGHT · THE RACE TO BUILD AN AI SMARTER THAN EVERY HUMAN ALIVE · VS · EVERYONE ALIVE, the race's finish banner); the chant; verse 1's sort (THE FIX? and its three questions, NO, the reins, the air); the thesis in three parts; the pre-chorus (NOW, WHEN?, WHO?, US, NO MIRACLE NEEDED, NOT EASY. JUST EVERYONE., YOU); THE COUNT (the map's caption, WATCHED / UNWATCHED and its steps 24 → 12 → 3 → 0, the watchers, the power draw, the letter); the treaty; the three gestures and the real thing; World War II's checked numbers and the stadium arithmetic; the rules (racks, FINE, eight chips, nine unwatched, why the line is low, the recipe, DO NOT PUBLISH); the bridge's two-sided disagreements and WE'D RATHER LIVE; the quarter's CARDS UP; the outro's four asks; the number of nations; the checked facts; the end card.

## Lyric looks (director)
`look.ts` › `RALLY`: the narrator sung in bone condensed caps (`display` on `night`), the crowd's chants and "DIES!" in red condensed caps (`display` on `red`), the narrator spoken in calm upright roman (`roman` on `night`). A `card` ground (each word on a flip card that turns over as it's sung) is proposed for the kit (storyboard › The voices on screen); `look.ts` switches to it when it lands and no section changes.

## Timing (director)
`public/timing/shut-it-down.json` from `tools/align` (407/407 words from the audio); the crowd's chants and a few line starts are anchored on the vocal stem in `songs/18-shut-it-down/anchors.json` (each with its "why"). Every chorus's third chant is sung three times ("Shut it down! (Shut it down!) (Shut it down!)"), and verse 1's "DIES!" is the crowd's own line. To fix a word's time: `docs/11-editing.md` › A lyric word is timed wrong.

## A · INTRO + V1 (builder A)

## B · CHORUS1 + CHORUS2 (builder B)

## C · PRE1 + V2 + RULES + PRE2 (builder C)

## D · BRIDGE + QUARTER (builder D)

## E · CHORUS3 + OUTRO (builder E)

## Release (director)
- Video id `shut-3d`; catalog slug `shut-it-down`; audio `public/audio/shut-it-down.m4a`; timing `public/timing/shut-it-down.json`.
- Phone highlight start: TBD (suggested: chorus 3's a cappella opening into the band, ≈157.6).
- Re-render and release commands: as No. 17's EDIT.md › Release (chunked renders from a worktree, `render/phone.sh`, `render/hls.sh` into `out/films-site/shut-it-down/r1`, 720p fallbacks, wrangler, the catalog `film` entry, the Vercel deploy). Fill in when the film ships.
