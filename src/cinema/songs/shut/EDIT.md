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

Files: `sections/chorus3.ts`, `sections/outro.ts`, and E's helpers `sections/e-*.ts` (below). Words: copy.ts › `E_CHORUS3`, `E_OUTRO` + `SHARED` (chant, count, treaty, notThese, asks, endCard) and `C_SEATCARD` (the slip C prints). Every hit keys to a sung or spoken word by text in `e-time.ts` (`eTimes(ctx)`: line text → word text, the k-th repeat; FB fallbacks are the take's own seconds); every cut is a word plus a named lead in `e-shots.ts › CUT`.

### Chorus 3 · ≈157.59–182.07 (`chorus3.ts`): UNWATCHED 0; the whole world breathes
A cappella from 158.36 (the floodlights at half: `FLOODS.half`); the band and every bank slam back on the downbeat under "pause" (`T.band`, 166.27; `FLOODS.warm`, `KICK.slam`, `g.flash`).
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| E1 voices | 157.59 → "(Shut" 158.67 | From a camera mast over the marchers packed on the field, looking at the far (east) stand: SHUT IT DOWN! flips in from the centre out on "Shut"; on the a cappella downbeat (158.36) the floodlights drop to half. | `camera('voices')`, `VOICES_CAM`, `SPREAD.far`, `FLOODS` |
| E2 echo | → "Every" 160.10 | The crowd's echo runs round the rest of the bowl from the far side; a crane up and back over the marchers. | `camera('echo')`, `SPREAD.echo` |
| E3 map | → "Shut" 162.30 | The money shot (A's `VIEWS.opposite`): the map at UNWATCHED 3; the last clusters ringed on "see". | `camera('map')`, `MAP` (stand-in until B's sd-map) |
| E4 zero | → "nation" 164.24 | The scoreboard's score row and caption (EVERY AI CHIP THAT COULD BUILD A SMARTER AI): the operator lifts the 3 on "(Shut" (162.66) and hangs the 0 on "down!)" (163.26); WATCHED 24 follows; a slow push that stops before the 0 lands. | `camera('zero')`, `ZERO_CAM`, `E_CHORUS3.watchedLag` |
| E5 nations | → "Not" 165.72 | From the south-west pylon across the bowl: every section's seal at once (A's `nationOfSection`, `sealPixels`); on "mean" each is stamped (a round seal on card stock). | `camera('nations')`, `e-pics.ts › SEAL`, `sealInk` |
| E6 gestures | → the band 166.27 | The money shot at half light: the three company gestures flip up across the far stand, a third each. | `camera('gestures')` (stand-in pictures until B's b-pics) |
| E6b slam | → +0.62 s | The north end from a camera tower on the field: every bank comes on at once with the band, the scoreboard between the pylons, the haze lit, the marchers' red cards below. | `camera('slam')`, `SLAM_CAM`, `CUT.slamLen` |
| E7 gestures2 | → "Shut" 169.54 | Back on the far stand, fully lit: each gesture turned face down (the cards' blank backs) for good on "pause", "promise", "press". | `camera('gestures2')` |
| E8 waves | → "And" 172.46 | High over the south-west: three red waves run round the bowl (B's `wave` with a red band), the marchers' cards thrown up as each crosses the field; the bowl red after the third "down!)". | `camera('waves')`, `WAVES` |
| E9 breathe | → 182.07 | The red lifts off (white stands: the paper shows through); the marchers inside the track lay their cards flat to the sky: the Earth seen from above (`e-earth.ts`), north up the frame, turning a flip frame per beat (`GLOBE_TURN`); a ring of sky-blue air round it breathes in and out (`AIR`); on "breathe" a sea-blue wave runs round the white stands and keeps going (`BREATH`). A slow aerial rising to nearly straight down. | `camera('breathe')`, `AERIAL`, `FIELD_SKY` |

### Outro · 182.07–195.97 (`outro.ts`): after the rally; the lights go off
| shot | frame time | what's on screen | constants |
|---|---|---|---|
| F1 card | 182.07 → "March," 185.54 | Your seat (SEC 37 · ROW 12 · SEAT 9, C's `SeatCard`): your hands hold the card in your lap and the slip turns over on its tape hinge: AFTER THE RALLY; each ask underlined in pencil over its spoken line. | `camera('card')`, `TURN`, `UNDERLINE` |
| F2 track | → "Talk" 189.46 | From high in the west stand over the north bend: the marchers leaving round the track (D's `SdCrowd` on `trackPoint`), loose, cards carried; on "loudly" they lift them overhead and the river turns red. | `camera('track')`, `MARCH` |
| F3 talk | → 190.62 | Back in your seat, the card raised a little (`TALK_POSE`): the slip's last line underlined on "Talk" at the foot of the frame; the focus racks to the rows in front (D's `SdPerson`s, `NEIGHBOURS`) turning to each other, talking. | `camera('talk')`, `NEIGHBOURS`, `TALK_POSE` |
| F4 fulltime | → 195.97 | The scoreboard over the north stand: in the silence the operator brings in the end card (`E_OUTRO.fullTime` on the head board; `SHARED.endCard` line 1 and line 2 in the two long rows; its title and sub on the caption row; its next on the NEXT FIXTURE panel under the face) beside WATCHED 24 · UNWATCHED 0; the great hit (191.96) every card comes up at once (the stand's top rows under the board); on "Shut" / "it" / "down." the floodlights go off pylon by pylon, bank by bank (A's `bankOff`); the board under its own work lamps is the last light, held to the end (legible from ≈191.3, ≥ 4.5 s). | `camera('fulltime')`, `FULL_CAM`, `END_CARD_AT`, `LIGHTS_OFF`, `HIT` |

### E's helpers (APIs in each file's header)
- `e-time.ts › eTimes` every word time; `nextBeat`, `lastBeat`.
- `e-shots.ts › chorusShot`, `outroShot`, `CUT`: which shot is on screen (by frame time).
- `e-world.ts › EWorld`: A's stadium (attached), B's card section, D's packed field crowd (`FIELD_SPACING`) and C's scoreboard on A's `boardFrame`, posed together per sub-frame.
- `e-pics.ts`: the far stand's region (`FAR`, `REST`), the chant picture, the seals in every section (`sealInk`, `SEAL`), the globe on the field (`GLOBE`, `GLOBE_TURN`, `fieldEarth`).
- `e-earth.ts`: the orthographic globe seen from above on the ground (No. 01's coastlines from `heroes/planet.ts`).
- `e-inks.ts`: card colours by name (B's `INK`), for the marchers' cards.

### Recipes
- **Move a cut:** `e-shots.ts › CUT` (lead in seconds before/after its word).
- **The 0 lands earlier/later:** it hangs on the crowd's "down!)" (`T.zero`); the lift-off is pinned to "(Shut" (`T.echoShut2`). Both in `chorus3.ts › setup`.
- **The globe:** its size and tilt `e-pics.ts › GLOBE`, which longitude faces up first and how far it turns per beat `GLOBE_TURN`; the air ring `chorus3.ts › AIR`.
- **The end card:** words in `SHARED.endCard` (director) and `E_OUTRO.fullTime`; which board carries which line and when it lands `outro.ts › setup` and `END_CARD_AT`; the framing `FULL_CAM` (land/port).
- **Which lights go off on which word:** `outro.ts › LIGHTS_OFF.groups` (pylons 0 NE · 1 SE · 2 SW · 3 NW), `bankGap`, `fade`.

### Re-render (both aspects)
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsx render/frames.ts --video shut-3d --at 158.3,159.6,161.9,163.5,165.4,166.4,168.5,170.3,173.5,178 --out /tmp/e-c3 --sheet
npx tsx render/frames.ts --video shut-3d --at 182.6,184.8,187.5,189.8,190.4,191.5,192.1,193.7,195.9 --out /tmp/e-out --sheet
# add --w 1080 --h 1920 for 9:16
npx tsx render/qa-fit.ts --video shut-3d --from 157.5 --to 196   # and with --w 1080 --h 1920
```

## Release (director)
- Video id `shut-3d`; catalog slug `shut-it-down`; audio `public/audio/shut-it-down.m4a`; timing `public/timing/shut-it-down.json`.
- Phone highlight start: TBD (suggested: chorus 3's a cappella opening into the band, ≈157.6).
- Re-render and release commands: as No. 17's EDIT.md › Release (chunked renders from a worktree, `render/phone.sh`, `render/hls.sh` into `out/films-site/shut-it-down/r1`, 720p fallbacks, wrangler, the catalog `film` entry, the Vercel deploy). Fill in when the film ships.
