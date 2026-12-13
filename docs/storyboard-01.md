# Storyboard · No. 01 "Easy Call" (overture) · Cinema

The take is Suno take 1: 120.2 BPM, D minor, 3:47. The score is `src/videos/easy-call/score.ts`, timing is `public/timing/easy-call.json`, and the video is `src/cinema/songs/easy/video.ts` (id `easy-3d`).

**Read first:**
- the book brief, [book/01-easy-call.md](book/01-easy-call.md)
- the Introduction in full, `ref/book/chapters/00-introduction-hard-calls-and-easy-calls.md`
- the bar, [08-quality-bar.md](08-quality-bar.md) and `docs/img/bar/`
- the API, [07-cinema.md](07-cinema.md)
- the lyrics layer, [09-lyrics.md](09-lyrics.md)

Every time below is an aligned word start. Key visuals to the word via `ctx.clock.linesIn(id)` (match lines by text, never by index), not to these numbers.

## The idea

The overture is a **sorting machine for the future**. The book's opening move is a distinction: some questions about the future are *hard calls* (which path, and when) and some are *easy calls* (where the paths end up). The song sorts its examples one at a time:
- the ice cube
- the lottery ticket
- flight
- then the thesis

The video makes the sort visible every time, so that by the first chorus the viewer has *watched* three undisputed easy calls land. The fourth, "if anyone builds it, everyone dies", arrives as the same kind of call.

**The recurring device is THE BOARD.** It's a monumental split-flap departures board for THE FUTURE, with these columns:

| column | behaviour |
|---|---|
| DEPARTS | the *when*: its flaps riffle forever and never land |
| ROUTE | the *path*: unknowable |
| DESTINATION | the *endpoint*: lands with a slam |
| STATUS | HARD CALL / EASY CALL |

The board has rows like `ICE CUBE, HOT WATER → MELTED`, `YOUR LOTTERY TICKET → LOSES`, `HEAVIER-THAN-AIR FLIGHT → BUILT` and `SUPERINTELLIGENCE, BUILT BY ANYONE → EVERYONE DIES`.
- The joke is the song's thesis: departure times are fog, destinations are certain.
- The payoff is the final chorus: *nobody's built it yet*, so the last row's status flips to `NOT BUILT`, and a new row lands: `DECISION: STILL OURS`.

**Between board shots, every example gets a verdict chip** (`src/cinema/kit/verdict.ts`): `verdict(cin, x, y, 'hard'|'easy'|'no', t, t0, {sub})`. The chip is a HUD split-flap row that lands on HARD CALL (fogged, and it won't hold still) or EASY CALL (bone, and it slams and blooms), with a one-line reason under it. Use it on every hard/easy moment named below. It's the thread that lets a non-reader follow the argument.

**Colour arc:**
1. void black and Cherenkov (intro)
2. glass, steam and cold white, plus one red stamp (v1)
3. engraved terrain with blue rivulets (pre)
4. the board: bone flaps on black, signal red only on the thesis and the NO strikes (chorus)
5. dusk sand and blueprint cyan (v2)
6. deep time: rust sky, then oxygen blue, forest green, barley gold, then blank paper (bridge)
7. cold and red whisper (breakdown)
8. everything, then the single point (final chorus)
9. the barest dawn on a planet's limb (outro; a foreshadowing of the finale, so keep it faint)

## Ownership (five builders)

| builder | sections | owns | new heroes |
|---|---|---|---|
| **A** | v1, break | `sections/v1.ts`, `sections/break.ts`, `sections/v1-*.ts`, `sections/break-*.ts` | `heroes/ice.ts` (refractive ice cube in a glass, melt), `heroes/lottery.ts` |
| **B** | pre1, pre2, v2 | `sections/pre.ts`, `sections/v2.ts`, `sections/pre-*.ts`, `sections/v2-*.ts` | `heroes/terrain.ts` (engraved watershed + rivulets), `heroes/flyer.ts` (1901 glider, 1903 Flyer) |
| **C** | intro, ch1, ch2, ch3 | `sections/intro.ts`, `sections/chorus.ts`, `sections/intro-*.ts`, `sections/ch-*.ts` **except** `ch-fall*` / `ch-planet*` | `heroes/flapboard.ts` (THE BOARD) |
| **D** | bridge | `sections/bridge.ts`, `sections/bridge-*.ts` | `heroes/popup.ts` (the pop-up book of deep time); may *import* `heroes/growth.ts` but not edit it |
| **E** | outro, plus two chorus sub-shots | `sections/outro.ts`, `sections/outro-*.ts`, `sections/ch-fall*.ts`, `sections/ch-planet*.ts` | `heroes/planet.ts` (night-side Earth, lights, atmosphere, dawn line), the falling glass |

All paths are under `src/cinema/songs/easy/`, except `heroes/`, which is `src/cinema/heroes/`.
- **Shared files are read-only for everyone:** `cinema.ts`, `song.ts`, `kit/*` (including `verdict.ts`), `hud.ts`, `atmosphere.ts`, `dust.ts`, existing heroes, `video.ts`, `shots.ts`, the score and the timing. Report bugs or needs instead of editing them.
- Don't make git commits.

**The contract between C and E is `src/cinema/songs/easy/shots.ts`.**
- C's `chorus.ts` owns every chorus timeline. In setup it calls `buildFallShot(ctx)` (from `sections/ch-fall.ts`) and `buildPlanetShot(ctx)` (from `sections/ch-planet.ts`).
- For the spans below, it delegates the whole frame (objects, camera, grade, HUD, lyric look) via `ChorusShot.update/hud/lyrics(ctx, …, span)`.
- Stubs exist now, so C can integrate from minute one and E replaces them.

| chorus line | span owner | mode |
|---|---|---|
| "Don't have to see it coming to see the fall" (all three choruses) | E | `fall` |
| ch1/ch2: 2nd "If anyone builds it, everyone dies" | E | `builders` |
| ch1/ch2: 3rd "If anyone builds it, everyone dies", until "Not a metaphor" | E | `lightsOut` |
| ch3: 2nd "If anyone builds it, everyone dies" | E | `lightsOut` |
| ch3: "But nobody's built it yet" + "(not yet)", until "We can still decide" | E | `notYet` |
| ch3: "And I thought you should know" to the end of ch3 | E | `collapse` (continues into the outro's first frame) |
| everything else | C | the board |

A span runs from the line's first word − 0.08 s to the next span's start. `span.words` carries the aligned words to hit.

---

## INTRO · 0.18–16.30 · C · "The board of the future"

Book: *prediction is very difficult, especially about the future*. Competent futurism is knowing which questions are hard calls and which are easy.

| time | lyric / beat | image | wit and clarity |
|---|---|---|---|
| 0.2–3.5 | the clock ticks | Black. A single Cherenkov point, the glowing split line of one flap, far away. Each tick (use the audio onsets) makes a hairline flash. A slow dolly and focus pull reveal it's one cell of a **monumental split-flap board** in a vast dark hall (fog, engraved columns, a lamp beam, dust). Header: `DEPARTURES · THE FUTURE`. | a departures board for the future is instantly legible: when do we leave, where do we arrive |
| 3.56–7.07 | *Some things about the future, you can't know.* | The DEPARTS column riffles and never lands (heavy motion blur on flaps). One cell nearly settles on `1000 YRS` and re-riffles (a foreshadow of Wilbur). Verdict chip **HARD CALL**, `WHEN: UNKNOWABLE`, tracks the column. | the *when* is fog |
| 7.1–9.9 | breath | The camera drifts along the rows. ROUTE cells shimmer through fog. | |
| 9.96–10.67 | *Some things…* | Every DESTINATION cell starts riffling at once (anticipation), and the hall's lamps swell. | |
| 11.94–12.44 | *…you can.* | The DESTINATION column slams into place, top to bottom: `MELTED`, `LOSES`, `BUILT`. The last row (`SUPERINTELLIGENCE, BUILT BY ANYONE`) keeps riffling and is held for the chorus. STATUS flips to **EASY CALL** row by row. Camera kick, bloom flash. | three certainties land, and the fourth is withheld: the viewer wants to see it |
| 12.5–16.3 | music | The header flips to `EASY CALL`, with a small `No. 01 · OVERTURE` under it. Push into row 1 (`ICE CUBE, HOT WATER`). Its white flap turns and match-cuts to the white of the ice cube at 16.3. | |

Lyrics: serif, low, night theme. These are spoken lines, so keep them calm and elegant.

## VERSE 1 · 16.30–32.41 · A · "Plate I: the ice cube · Plate II: the ticket"

Book: the ice cube in hot water and the lottery ticket. Uncertainty in the details adds up to certainty in the outcome. "We can't calculate which exact path gets taken, but we know where almost all paths lead."

| time | lyric | image | wit and clarity |
|---|---|---|---|
| 16.50–18.20 | *Drop an ice cube in the water* | Title chip `PLATE I · THE ICE CUBE`. Extreme slow-motion macro: a **refractive ice cube** (raymarched: internal fractures, trapped bubbles, frosted edges, caustics) falls into a glass of *steaming* water. It hits on "wa-" (17.64): a crown splash, bubbles, and a camera dip under the waterline. | steam says *hot* water, as in the book |
| 18.56–20.07 | *Every molecule's a storm* | Dive into the water to molecular scale: thousands of engraved H₂O molecules in thermal chaos with collision streaks. HUD `≈ 3.3 × 10²³ MOLECULES`. On "storm" a gust tears through the swarm. | |
| 20.54–22.19 | *Couldn't tell you where a single one goes* | The HUD locks **one** molecule on "single" (callout `H₂O #4,812,337`). Its predicted futures fan out as 40 dashed paths, and each one fails as the molecule zigzags elsewhere. **HARD CALL** `PATH: UNKNOWABLE` lands on "goes". | the hard call, shown failing |
| 22.48–24.21 | *I can tell you it gets warm* | Pull out through the surface into time-lapse: the cube shrinks, rounds and vanishes. Two thermometer traces (ICE 0 °C, WATER 80 °C) converge to one lukewarm line on "warm". The molecule paths now all end in one even glow. **EASY CALL** `ENDPOINT: MELTED`. | chaos converges on one outcome |
| 24.58–25.92 | *Buy a ticket for the lottery* | `PLATE II · THE TICKET`. A thermal printer feeds a curling glossy ticket. Numbers print word by word. `PLAYER: YOU`. | |
| 26.60–28.11 | *Pick your numbers, make a wish* | Five numbers get circled in light. On "wish" a tiny star glints across the gloss. | a little tenderness before the verdict |
| 28.60–30.19 | *Couldn't tell you what the balls will say* | **The drum:** a clear sphere of 69 engraved balls tumbling, blurred, each tagged `?`. **HARD CALL** `DRAW: UNKNOWABLE` on "say". | |
| 30.50–31.81 | *I can tell you this:* | Back to the ticket. A rubber stamp slams on "this" (31.38): red **WILL NOT WIN**. Readout: `P(JACKPOT) = 1 in 292,201,338`. **EASY CALL**. Camera kick, a paper jolt, ink spatter. | the verse's funniest frame; the colon hands over to the pre-chorus |

Lyrics: night theme, placed clear of the HUD. On the ticket shots, paper theme near the ticket works.

## PRE-CHORUS · pre1 32.41–42.47 · pre2 96.48–106.45 · B · "The watershed"

Book: "we can't calculate which exact path… but we know where almost all paths lead." Part II's story is *one* path, and only its ending is a prediction. **Hero:** an **engraved topographic landscape** (contour-line engraving following the form, ridges, deep valleys, layered volumetric fog) with thousands of **luminous rivulets** that flow downhill by following the terrain's gradient. They all converge into one glowing sea.

| time (pre1) | lyric | image |
|---|---|---|
| 32.54–34.60 | *I can't see the path* | Low on a fogged ridge. A single raindrop strikes the crest on "path" and splits into rivulets that vanish into the fog. **HARD CALL** `ROUTE: ???`. |
| 34.66–36.24 | *But I know where the paths all go* | Crane up through the fog layer. The whole range is revealed: thousands of rivulets threading every valley into **one sea** that flares on "go". **EASY CALL** `DESTINATION: THE SEA`. |
| 36.46–38.58 | *You don't need a map* | A folded paper map (engraved routes) tumbles through the foreground wind and flies off on "map". The camera ignores it. |
| 38.60–40.79 (to 42.0) | *When every road runs downhill, you know* | A fast dive down one rivulet (motion blur, rushing contours) toward the sea. On "know" the glow fills the frame. Whiteout falling into light, then cut to the board at the chorus pickup (≈ 41.9). |

**pre2 (after "Somebody builds it") is the same land at night, and now the argument is about AI.** The rivulets are labelled routes, small HUD tags riding the streams:
- `JUST MAKE IT BIGGER` (was SCALING; plain words, round 9)
- `A WHOLE NEW DESIGN` (was NEW ARCHITECTURE)
- `FREE TO DOWNLOAD` (was OPEN WEIGHTS)
- `NATIONAL PROJECT`
- `STARTUP IN A GARAGE`
- `AI BUILDS AI`

Every one drains into the same basin, labelled `SUPERINTELLIGENCE`. The chips are **HARD CALL** `WHICH ROUTE: ???` then **EASY CALL** `DESTINATION: SAME`. A quiet nod for the attentive: the streams move by *gradient descent*, which is also how these minds are grown (Ch. 2). One faint HUD label is enough.

## CHORUS · ch1 42.47–78.52 · ch2 106.45–138.28 · ch3 182.05–217.98 · C (with E) · "The board"

Book: the core warning. *Any* company or group, anywhere, builds superintelligence with anything like today's methods, and *everyone, everywhere* dies. It is explicitly **not hyperbole**. The authors don't know *when*, and say so; they know the *destination*. Nobody "has" an ASI: the builders die too.

**Shot list for ch1.** Find ch2 and ch3 lines by text; the choruses have the same lines except where noted.

| time (ch1) | lyric | owner / image |
|---|---|---|
| 42.02–43.72 | *It's an easy call* | C. **Wide board**, low angle, dolly along it. The STATUS column cascades to EASY CALL row by row; the last lands on "call". |
| 44.06–45.81 | *(Easy, easy call)* | C. Macro on flaps riffling E-A-S-Y, heavy motion blur, a flash on each echo word. |
| 46.22–49.78 | *Don't have to see it coming to see the fall* | **E · `fall`.** A crystal tumbler of water sits at the very edge of a dark table, lit by one lamp. On "Don't" it tips; it falls in extreme slow motion past the camera. The HUD draws its arc: `IMPACT: CERTAIN · TIME: —`. On "fall" it's an inch from the floor, and we **cut before it lands**. That's the joke: you didn't need to see it. (In ch3 it lands on "fall" and shatters: the outcome you didn't need to see, finally shown. The user's note, 2026-10-29.) |
| 50.06–51.76 | *It's an easy call* | C. Board, overhead angle, STATUS cells slamming. |
| 52.34–53.87 | *(Easy, easy call)* | C. Echo macro. |
| 54.08–57.93 | *I can't tell you when, but I can tell you all* | C. On "when", the DEPARTS column riffles endlessly (**HARD CALL** `WHEN`). On "but I can tell you all", the DESTINATION cells riffle and land `EVERYONE` on "all". |
| 58.34–60.29 | *If anyone builds it, everyone dies* (1) | C. **The board goes monumental.** Its whole face riffles to spell `IF ANYONE / BUILDS IT / EVERYONE / DIES` in huge flaps, each word's cells landing on its sung start: IF, ANYONE, BUILDS IT, EVERYONE, DIES. Camera kicks, signal-red status lamps. Lyrics `quiet`. |
| 60.46–62.37 | *…* (2) | **E · `builders`.** The night side of the Earth from orbit. On "anyone", dozens of datacenter points ignite across every continent with tiny tags: `ANY LAB`, `ANY COUNTRY`, `ANY COMPANY`, `A GROUP ANYWHERE`. On "builds" one brighter core forms. On "everyone" a ring expands around the whole planet. |
| 62.50–64.37 (to 66.0) | *…* (3) | **E · `lightsOut`.** A wave of darkness sweeps the planet's city lights outward from the core. The last lights go out on "dies". The HUD says, soberly, `PROJECTION · IF BUILT` (it hasn't happened) and `EVERYONE · EVERYWHERE`. The planet is left dark with only the atmosphere's rim. |
| 66.02–70.10 | *Not a metaphor, not a scare, not a someday maybe-so* | C. Three rows riffle to `METAPHOR`, `SCARE`, `SOMEDAY MAYBE-SO`. Each takes a red **NO** strike on its word. Then a row lands `LITERAL`. |
| 69.84–72.37 | *It's an easy call* | C. Full board pull-back: every row EASY CALL, the header EASY CALL. |
| 73.26–74.48 (tag to 78.5) | *And I thought you should know* | C. Intimate. The hall darkens to a single lamp, and one row turns softly: `YOU SHOULD KNOW`. Over the instrumental tag the board recedes into dark and sand starts to blow across the frame: a hand-off to Kitty Hawk at 78.5. |

**ch2** has the same shots with fresh camera angles and new rows (e.g. `WHEN: FOG`), plus `builders` and `lightsOut` from new angles. It has no tag: its last word, "know" (≈ 138.0), runs straight into the bridge at 138.3.

**ch3 (final)** is everything at full power, until the turn:

| time | lyric | image |
|---|---|---|
| 181.60–197.49 | head, as before (E `fall` on "Don't have to…") | C. Biggest camera energy. The third fall **lands on "fall" and shatters** in slow motion (cracks, the base splits, pieces and chips skid out, the water crowns), then the cut on "It's an easy call". |
| 197.84–199.83 | *If anyone builds it, everyone dies* (1) | C. The monumental spell-out. |
| 200.16–201.85 | *…* (2) | **E · `lightsOut`.** |
| 201.96–203.9 | *But nobody's built it yet (not yet)* | **E · `notYet`.** The dark wave **reverses**: the lights come back on, continent by continent. HUD: `STATUS: NOT BUILT`. The PROJECTION label is struck through. |
| 203.98–207.56 | *We can still decide (decide)* | C. The SUPERINTELLIGENCE row's STATUS flips from EASY CALL to `NOT BUILT`. A new row slams in: `DECISION: STILL OURS`. |
| 209.40–211.83 | *It's an easy call* | C. The widest board shot: every cell riffles and lands. |
| 214.68–end | *And I thought you should know* | **E · `collapse`.** Every light in frame (board and planet) collapses into the single Cherenkov point from the intro, which holds into the outro. |

Lyrics: the display font (the default for chorus). `quiet` whenever the board is spelling the same words. Never let the lyric block sit over the board's active row; place it high or low for each shot.

## VERSE 2 · 78.52–96.48 · B · "Kitty Hawk"

Book:
- Wilbur Wright, 1901, fed up with their glider: man won't fly for a thousand years. They flew in 1903.
- People say two years when it's fifty, or fifty when it's two.
- The AI jumps (2012, 2016, 2020, 2022, 2024). In 2015 most experts said ChatGPT-level conversation was 30–50 years away.
- Things physics allows get built: flight, nuclear energy weapons, the crewed Moon rocket.

| time | lyric | image |
|---|---|---|
| 78.50–80.19 | *Nineteen-oh-one, Wilbur Wright* | Dusk on the Kill Devil Hills dunes: wind-blown sand, long shadows. The **1901 glider** (an engraved spruce-and-muslin biplane) sits nose-down in the sand after a bad hop. Date stamp: `1901 · KILL DEVIL HILLS, N.C.` No faces; at most a distant silhouette. |
| 80.50–82.23 | *Told his brother with a sigh* | A typed note or telegram strip ticks out word by word. |
| 82.42–86.10 | *"Man won't fly for a thousand years"* | The quote hangs in the dusk sky as big serif type. A HUD forecast gauge reads `FORECAST: 1000 YEARS`. |
| 86.50–88.22 | *Nineteen-oh-three, they're in the sky* | Cut: 17 Dec 1903, a cold bright morning. The **1903 Flyer** lifts off its launch rail (twin pushers turning, the camera tracking alongside). On "sky" the forecast is struck through and `2` is scrawled in: `ACTUAL: 2 YEARS`. `12 SECONDS · 120 FEET`. |
| 88.52–90.23 | *Nobody ever calls the when* | A receding wall of forecast cards, each struck and corrected: `FLIGHT: 1000 YRS → 2`, and `CHATGPT-LEVEL TALK (asked in 2015): 30–50 YRS → 7`. The AI milestones flash by on a timeline: `2012 IMAGES · 2016 GO · 2020 GPT-3 · 2022 CHATGPT · 2024 REASONING`. |
| 90.34–92.23 | *The when is fog, it always was* | The timeline runs on past 2025 into thick volumetric fog. **HARD CALL** `WHEN`. |
| 92.22–94.19 | *But if physics says it's possible* | Three blueprints slide in, each stamped `CALLED IN ADVANCE`: `FLIGHT 1903`, `NUCLEAR 1945`, `MOON 1969`. Then a fourth: a human brain, annotated `EXISTENCE PROOF · 1.4 KG` (thinking matter is physically possible). |
| 94.46–96.31 | *Somebody builds it. Somebody does.* | The fourth blueprint's lines extrude into 3D, a datacenter or chip assembling under construction light. It completes on "does". **EASY CALL** `SOMEBODY BUILDS IT`. |

Lyrics: serif, night theme; paper theme over blueprints.

## BRIDGE · 138.28–174.08 · D · "Once upon a time: the pop-up book of deep time"

Book: *Normality always ends.*
- The Oxygen Catastrophe, about 2.5 billion years ago: a new life form exhaled a toxic waste gas, oxygen, and most life died.
- Barren continents carpeted in plants and forests.
- Wheat and barley, then civilisation.
- Then: *Once upon a time, humanity was on the brink of creating superintelligence…*
- Each "once upon a time" comes faster.

**Hero:** a giant **pop-up storybook** in the dark. The pages are bone paper with engraved illustration, and they physically bend and turn. The pop-ups are layered paper cut-outs that rise and fold like a paper theatre. The page numbers are the **years ago**, and they shrink with every page: 2,500,000,000 → 470,000,000 → 10,000 → NOW. The acceleration is the point.

| time | lyric | image |
|---|---|---|
| 138.32–142.16 | *Once upon a time the air turned to poison* | The book opens (the cover is embossed `ONCE UPON A TIME`). Page 1 pops up: a primordial shore under a rust-orange sky, stromatolite domes and blue-green microbial mats. Oxygen bubbles glint up on "air". On "poison" the sky starts turning blue and the old dark mats shrivel. HUD: `2,500,000,000 YEARS AGO`, and the witty label `NEW WASTE GAS: O₂ · TOXIC`. |
| 141.84–144.52 | *And the world was never the same* | The sky finishes turning blue and the pop-up locks. Page stamp `①`. |
| ≈144.5–146.3 | music | Page turn: the pop-up folds flat as the page swings over. |
| 146.26–150.08 | *Once upon a time the stone turned to forest* | Page 2: a bare grey rock continent. On "forest" a wave of green carpets it (moss, ferns, then tall trees; space-colonization growth). `470,000,000 YEARS AGO`. |
| 149.76–152.44 | *And the world was never the same* | The forest thickens. `②`. A faster page turn. |
| 154.20–158.02 | *Once upon a time we planted the barley* | Page 3: a golden barley field in wind (instanced stalks with awns). On "barley" it rises, and a mud-brick village pops up behind. `10,000 YEARS AGO`. |
| 157.73–160.41 | *And the world was never the same* | The village grows into a city skyline pop-up in seconds. `③`. The fastest page turn. |
| 162.16–164.21 | *Once upon a time* | Page 4 is **blank**. `NOW`. |
| 166.26–170.67 | *Humanity was on the brink of building a mind smarter than itself.* | On the blank page a single point of light, a seed or chip, starts to unfold upward as a lattice of light. On "brink" the camera looks over the page's edge (the brink). On "smarter" the lattice rises **taller than the city pop-up** of the page before. On "itself" it stops, unfinished. |
| 170.7–174.1 | music | The book begins to close on it. Dark. |

Lyrics: paper theme, set like storybook text on the left page (3D type on the page is welcome; then the lyric layer goes `quiet`). The spoken line is serif, larger and centred.

## BREAKDOWN · 174.08–182.05 · A · "The ice city"

Book: *normality always ends*. It isn't necessarily for the worse; it often depends on how we act. Clinging to "nothing too bad will happen" doesn't help.

| time | lyric | image |
|---|---|---|
| 173.82–175.45 | *Normality always ends* | Void. A single ice cube floats, lit from within. Frozen inside is a tiny, perfect engraved city of ordinary life: houses, a school, streetlights, a Ferris wheel, seen through refracting ice. A drip falls. |
| 177.90–179.47 | *Normality always ends* | The ice comes down evenly through the town, and water runs. The Ferris wheel comes out of it and a streetlight flickers. |
| 179.64–181.72 | *(It always ends)* | The spire and the roofs come out; the last thin film of ice breaks up all over the town and is gone on "ends" (one even melt, no pause: the user's note of 2026-10-29). The city sits bare in a puddle and its lights hold (they don't die: the ending isn't written yet). Silence, then the final chorus slams in at 181.6. No labels on the town: everyone knows a school, a streetlight and a Ferris wheel. |

This is the verse 1 ice cube as a callback: the melt was an easy call. Lyrics: red whisper mono (the default for whisper).

## OUTRO · 217.98–227.21 · E · "Where there's life"

| time | lyric | image |
|---|---|---|
| 218.0–222.7 | music | The single point of light from ch3's `collapse` drifts. Pull back: it's the night side of the **Earth**, every city light on. |
| 222.72–223.5 | *Where there's life…* | The lights shimmer and the atmosphere glows. |
| 224.70–225.27 | *…there's hope.* | A thin dawn line crests the limb, barely warm. |
| 225.3–227.2 | end | Title card in the HUD: `EASY CALL · No. 01`, with `IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL` beneath. Fade. |

## The screenshot image for each section

- **intro:** the monumental split-flap board in a dark hall, its destination column slamming into place
- **v1:** the refractive ice cube plunging into steaming water; the WILL NOT WIN stamp
- **pre:** the engraved range with thousands of blue rivulets converging on one glowing sea
- **chorus:** the board spelling IF ANYONE BUILDS IT / EVERYONE DIES; the planet going dark
- **v2:** the 1903 Flyer lifting off as 1000 YEARS is struck to 2
- **bridge:** the pop-up page of stromatolites as its orange sky turns blue
- **break:** the frozen city inside a melting ice cube
- **outro:** the lit Earth with a hair of dawn

## Don'ts (from the brief)

- No robots, androids, red eyes or mushroom clouds.
- No real living people. The Wrights appear only as tiny silhouettes, if at all.
- Nothing from the 1930s passage.
- No real dates for *when* superintelligence arrives.
- Don't soften "everyone dies" into a metaphor, but keep it sober, not gory.

## As built (director's review notes)

What changed from the plan during review, and why. Each change was made for Clarity.

- **"You can." (intro):** the slams are framed so each easy row reads as a whole sentence, with FROM and DESTINATION both in frame, and the SUPERINTELLIGENCE row withheld in the same shot. Portrait travels along each row instead.
- **"It gets warm" (v1 D):** the water stays clear. The convergence is shown as a framed THERMAL VIEW beside the NAKED EYE half: blue meltwater sheets in amber settle into one even amber at 74 °C, matching the graph. Tinting the water made it read as tea.
- **The stamp (v1 H):** a lacquered bakelite and wood rubber stamp, with WILL NOT WIN readable on the block before it lands.
- **The map (pre):** a large engraved ROUTE MAP whose roads are the terrain's own rivers, stamped NOT REQUIRED on "map" before the wind takes it. pre2 uses the AI ROADMAP · WHEN: TBD version. pre1 is dawn and pre2 is night.
- **The mind (bridge):** the lattice fires as it grows. Branching signal cascades speed up past the city line on "smarter" and keep firing into unbuilt struts on "itself", so it reads as a brain wiring itself.
- **The fall (chorus):** a soft pool of light sits behind the tumbler so the glass refracts something. Without it the crystal read as a metal can.
- **Verdict chips** sit on clean wall or floor, never over board cells. HARD chips hold their label for 0.6 s before any re-flip, and the landing cascade completes within about 0.25 s of the word.

Shared runtime changes made for this film (available to every video):
- per-section `shutter`
- lyric lines styled by the section that owns them, with a clean hand-over across cuts
- the last line holds 2.2 s
- `grade.flashUnder`, a flash composited under the HUD
- non-finite HDR values sanitised before accumulation
- `callout(..., k)` label scale
- `frames.ts` clears stale stills and fails loudly
