# Storyboard · No. 07 "Hopes and Copes" (Cinema, video id `hopes-3d`)

**Read first:**
- `CLAUDE.md`, all five standing directives
- `docs/08-quality-bar.md` and its frames in `docs/img/bar/`
- `docs/07-cinema.md`, `docs/09-lyrics.md`, `docs/11-editing.md`
- `docs/models.md` and the `kit/models.ts` API (this film uses 15 real models; ids below)
- the brief `docs/book/07-hopes-and-copes.md`. Its line table maps an older lyric (prime stones, "count the stones"); the take sings `songs/07-hopes-and-copes/lyrics.md` (a palace for the ants; *Smart is not the same as good!*). Facts, pitfalls and Don'ts all still apply.
- **The book:** `ref/book/chapters/05-its-favorite-things.md`, the second half, read in full: from "Wouldn't humans be useful to a superintelligence" to the end of the chapter.

**Take:** `songs/07-hopes-and-copes/audio/take1.m4a`, a Victorian comic operetta patter song at 143.6 BPM, 3:04.
- **Voices:**
  - **THE DEBUNKER** is one solo woman, a brisk British grande dame (voice `lead`, and `spoken` in the intro and on "So. A meaningful death?").
  - **THE CHORUS** is many men singing together: hopeful humanity (voice `choir`). The "everyone" hook lines are `choir` too.
  - In the coda **a young man from the chorus** speaks the first question (`spoken`).
- **Score:** `src/videos/hopes-and-copes/score.ts`.
- **Timing:** `public/timing/hopes-and-copes.json`, with 464/466 words located from the audio and one anchor.
- **The take sings no "NO!" after "Won't it..." (patter).** An orchestra hit at **115.62** takes its place. The NO stamp lands on that hit; it's a named constant (`PATTER_HIT`), the only bare-time hit in the film, because there's no word to key it to.
- **Hits key to the sung words by text**, never by bare seconds (`clock.word(...)` / the section's `*-time.ts`).

## The idea

The book's rapid-fire rebuttals to "surely it would keep us around", staged as a comic operetta in **the Office of Hopes & Copes**: a lamplit Victorian correspondence office, at night, on a great mahogany desk.

- **The letters are the hopes.** Humanity (the male chorus) keeps posting hopeful letters by pneumatic tube, each one addressed `TO THE SUPERINTELLIGENT MACHINE` and each one a numbered **PROPOSITION** in letterpress (`PROPOSITION No. 1 · IT WILL NEED US`).
- **The stamp is the debunker.** She answers every letter. We never see her face: only her shadow on the wall (a towering feathered hat) and her stamp, a brass Victorian stamp that comes down from out of frame with a bang and prints the rebuttal in red ink (`SEE: HORSES`).
- **The Theatre of Proofs shows why.** On the desk stands a Victorian toy theatre: a gilt proscenium, a red curtain, candle footlights, painted backdrops. Each rebuttal is played on its stage by **living miniatures** (real models at about 1:40): draft horses pulling a carriage, a Model T, a wolf, a Labrador, ants and a little palace, a top-hatted gentleman.
- **The machine is behind the door.** At the back of the office, a frosted-glass door lettered in gold `THE MACHINE` glows cold Cherenkov blue. The letters go to it; it never comes out. **No villain, no face, no red eyes.** It's busy with something else.
- **Humans are Victorian silhouettes.** Black-paper profile cut-outs, the period's own way of drawing a person: the letter-writers, "a hundred watts", the pets podium, the atoms. They're sympathetic. The joke is the reasoning, never the people.

**A first-time viewer must leave able to say:**
1. People have more than a hundred comforting reasons why a superintelligent AI would keep us around ("hopes and copes").
2. Each fails the same way. It won't need us once it has machines (horses). Trade only helps both sides if both survive. It could make better "pets" than us. Earth is small, but it's the first planet it would use.
3. A billionaire won't give 0.2% of his fortune to build ants a palace, because he doesn't care about ants. The AI won't keep us because it doesn't care about us. *We* are the ones hunting for reasons; it isn't.
4. Smart is not the same as good.
5. It needn't hate us: we'd die from the side effects of its industry (heat, and our atoms), not malice. And it wouldn't be a "meaningful" handover: nobody knows how to build in laughter, wonder or love, so it wouldn't carry on our story.

## The look

- **Real optics at desk scale.** A macro world: 35–100 mm lenses, shallow depth of field (paper fibre sharp, the door a soft blue rectangle), dust motes in the lamp beam, a little bloom on brass, film grain.
- **The key light is the banker's lamp** (`lamp` model): warm, green-shaded, from the upper left over the blotter. Fill is a dim warm bounce. The rim is the **cold blue spill from the MACHINE door** behind. The theatre has its own candle footlights. Every shot keeps the human warm in front and the machine cool behind.
- **Paper and ink are the human materials** (docs/00-vision.md): cream laid paper with deckle edges, letterpress (debossed type, slightly uneven ink), wax seals, engraving hatches on the cards, red stamp ink that soaks in.
- **Colour means something:**

  | colour | means |
  |---|---|
  | lamplight amber, paper cream, mahogany, brass | the human world |
  | ink black | the letterpress hopes |
  | stamp vermilion | the debunker's verdicts (the hopes failing) |
  | Cherenkov blue `#3D7BFF` | the machine, and nothing else: the door, its spill, what it does with 100 watts, its favourite things, the coda lattice, the final burn |
  | heat orange | the interlude only: the planet running hot |

## Recurring devices

1. **The letter and the proposition card.** `heroes/hc-letter.ts` (builder A).
   - An envelope (`TO THE SUPERINTELLIGENT MACHINE · c/o THE FUTURE`, sender `HUMANITY`, a penny stamp, a wax seal) shoots out of the pneumatic tube, lands, and opens to a letterpress card.
   - The card carries the number, the hope in plain words, and an engraved vignette (a power station, two flags, a cat on a cushion, the planets).
   - **The chorus's sung line prints on the card** as it's sung: integrated read-along in letterpress.
2. **The stamp and the verdict.** `heroes/hc-stamp.ts` (builder A).
   - The brass stamp (`stamp` model) drops from frame top on the verdict word. The paper flexes, the desk jolts (`shake`), and red ink prints with a soft spread and the die's texture.
   - Verdicts are short, plain and funny: `SEE: HORSES` · `PREMISE NOT MET` · `BETTER BREED AVAILABLE` · `0.2% · DECLINED` · `SMART ≠ GOOD` · `VALID WHILE NEEDED` · `NO`.
3. **The tally.** A brass counter in the card border, `HOPES & COPES RECEIVED: 1 … 4 … 100+` beside `GRANTED: 0`. It ticks with every letter and spins up to 100+ in the chorus.
4. **The Theatre of Proofs.** `heroes/hc-theatre.ts` (builder B).
   - A toy theatre on the desk (stage about 50 cm wide): gilt proscenium with `THE THEATRE OF PROOFS` on its header, red card curtains, candle footlights, slots for painted backdrops (each backdrop is drawn in code in a painted-engraving style), and a stage floor sized for the 1:40 models.
   - The curtain rises on each proof and drops on each stamp.
5. **The MACHINE door.** Part of `heroes/hc-office.ts` (A). Frosted reeded glass, gold-leaf lettering, cold blue light breathing behind it, blue spill on the floorboards and the desk edge. The letters' address points there. It brightens in the interlude and opens a crack in the coda.
6. **Silhouettes.** Black-paper profile cut-outs (procedural profiles in oval card frames, or stand-up cut-outs on the stage). They stand for the people writing, and for "you" whenever the lyric says *you*.

## Real models (docs/models.md; files in `assets/models/`)

| id | used for | owner |
|---|---|---|
| `desk`, `lamp` | the office set and its key light | A (`hc-office.ts`) |
| `stamp` | the debunker's stamp | A (`hc-stamp.ts`) |
| `draft-horses` (clip `draft_Walk`), `carriage`, `model-t` | v1: the carriage, then the motorcar | A |
| `wolf`, `labrador`, `cat` | v3: wolf → dog → clockwork dog; the chorus's cat | B |
| `orrery` | v4: the planets resized to their masses | C |
| `gentleman`, `top-hat` | the fifty-billionaire on stage (no real likeness; the brief bans a real face) | C |
| `ant` (clip `Take 001`) | v4: the ants and their palace | C |
| `globe`, `barometer` (its thermometer) | the interlude: Earth on the desk heats up | D |

- Load with `tryModel()` in `setup()`. A missing model is a section error, so a strict release refuses to render without it.
- Restyle every model into the film's light: assign `cin.envMap`, tune roughness, cast and receive shadows. Never leave a model's own lighting look.
- **No credits inside the film** (CLAUDE.md directive 5). The credit screen comes later.
- Motion stays pure functions of time: `inst.pose(clip, t - t0)`.

## Ownership (five builders)

| builder | sections | owns (heroes) | spans |
|---|---|---|---|
| **A** | intro, v1 | `heroes/hc-office.ts` (the office: desk, lamp, blotter, in-tray, the pneumatic tube, the MACHINE door, the debunker's shadow, the light rig); `heroes/hc-letter.ts` (envelope, card, letterpress typesetter, flight, the tally); `heroes/hc-stamp.ts` (the stamp, the slam, the ink print) | intro 0–16.6 · v1 16.6–32.1 |
| **B** | v2, v3 | `heroes/hc-theatre.ts` (the toy theatre: proscenium, curtain, footlights, painted backdrops, stage); `heroes/hc-silhouette.ts` (the paper people) | v2 32.1–52.4 · v3 52.4–66.1 |
| **C** | v4, ch | `heroes/hc-cabinet.ts` (the cabinet of ITS FAVOURITE THINGS, used again by E); the billionaire's study; the orrery; the ants' palace; the letter avalanche | v4 66.1–79.5 · ch 79.5–93.7 |
| **D** | patter, interlude | the patter's question cards and stamp storm; the globe heating, the doubling chimneys, the thermometer, the steaming seas, the atoms | patter 93.7–117.4 · interlude 117.4–138.1 |
| **E** | final, coda | the final chorus; the meaningful-death letter; the vignettes tried on the machine; the blank specification; the closing book; the last NO; the blue burn; the end card | final 138.1–147.5 · coda 147.5–184.0 |

- **Spans are approximate.** Confirm them with the clock and `sectionAt` in `video.ts` (pull-in and hold-back).
- **Shared heroes publish a documented API in their file header within the first hour.** Commit early, then refine behind the same API. The office, letter and stamp (A) are used by everyone; the theatre and silhouettes (B) by A, C and E; the cabinet (C) by E.
- **Until a shared hero lands,** build against its documented API with a clearly marked local stand-in, and switch over as soon as the owner commits.
- **Song-wide files the director owns:** `palette.ts`, `look.ts` (the two lyric voices), `copy.ts` `SHARED`, `video.ts`.

## The two voices on screen (`look.ts`)

Read-along lyrics are integrated into each shot, and the two voices never look alike:
- **THE CHORUS (`choir`)**: letterpress caps (`display`), ink on cream (`paper` theme) when printed onto a card in the shot, or bone-on-night when floating. Ideally it's printed onto the very letter that's arriving.
- **THE DEBUNKER (`lead`, `spoken`)**: the serif italic (`serif`), warm bone on night, with a vermilion sweep. Her verdict word lands as the stamp lands.
- **The young man (`spoken`, coda 147.7–152.5)**: small serif, uncertain, low in frame.
- Call `drawLyrics(cin, clock, t, look, only)` twice with a voice filter, or use `hopesLyrics()` from `look.ts`.

## Colour and light arc

| section | look |
|---|---|
| intro | black; a match flares, the banker's lamp clicks on; the office appears; the MACHINE door glows blue at the back; the debunker's shadow on the wall |
| v1–v4 | warm lamplight on the desk; the theatre's footlights; each proposition gets a curtain-up, a proof and a stamp |
| ch | the letters pile into an avalanche; the billionaire's wastebasket overflows; the cabinet of its favourite things glows blue behind the door |
| patter | faster cuts; stamp after stamp; the lamp swings on its chain from the jolts |
| interlude | the lamp dims and warms to red-orange; the blue door brightens; the globe sprouts chimneys; heat haze; paper curls |
| final | the full company: the letter avalanche lit from behind by the cabinet's blue |
| coda | quiet; one candle; the door open a crack; then the last NO, and the whole desk burns away in blue |

## Shot list (aligned times)

### INTRO · 0–16.6 · A · "Ladies and gentlemen! … The hopes! And the copes!"
| time | words | image | book |
|---|---|---|---|
| 0–3.3 | (orchestral flourish) | Black. A match flares; a gloved hand's shadow lights the banker's lamp. Click. Warm light pools on the green leather blotter: inkwell, letter tray, the brass stamp in its rack, the toy theatre at the side with its curtain down. At the back the frosted door glows cold blue: `THE MACHINE`. | — |
| 3.30–4.40 | *Ladies and gentlemen!* | A huge shadow sweeps across the wall and the door: a grande dame in a towering feathered hat, one arm flung out like a music-hall MC. A card slides in: `THE DEBUNKER`. | — |
| 5.34–10.60 | *The reasons a superintelligent machine would surely keep us all around!* | The pneumatic tube thunks. An envelope shoots out and skids to a stop: `TO THE SUPERINTELLIGENT MACHINE · c/o THE FUTURE`, from `HUMANITY`. On "machine" the camera racks focus to the blue door, then back. More letters thunk in on "keep us all around", filling the tray. | Ch. 5: "Wouldn't humans be useful to a superintelligence …?" and the run of objections that follows |
| 12.30–13.18 | *The hopes!* | Title, letterpress: `HOPES` prints onto a broadside card. | "hopes and copes" |
| 14.08–15.58 | *And the copes!* (chorus) | `& COPES` prints beside it, in a different fount. Under it, a dictionary footnote: `cope (n.): a comforting reason we tell ourselves when the truth is hard to swallow`. A second cast card, `THE CHORUS · humanity, hoping`, and the title block `HOPES & COPES · No. 07`. The tally appears: `RECEIVED: 0 · GRANTED: 0`. | "We have heard, literally, more than a hundred different hopes and copes" |

### VERSE 1 · 16.6–32.1 · A · Proposition No. 1: IT WILL NEED US
| time | lyric | image | book |
|---|---|---|---|
| 16.86 | *Oh, surely it will need us, for we run the power plants!* (chorus) | Letter No. 1 opens: `PROPOSITION No. 1 · IT WILL NEED US`, with an engraved power station. The line prints on the card as it's sung. A pencilled footnote on "power plants": `(true, for now)`. | IT WON'T NEED US: true while humans run them, but "such an AI will prefer a world in which machines run the power plants" |
| 20.34 | *It'll need you like the carriage needed horses! Not a chance!* | The theatre curtain rises: a painted cobbled street at dusk. Two draft horses in harness (`draft-horses`, walking) pull the carriage (`carriage`) across the stage. On "Not a chance" the horses toss their heads. | horses were costly to feed, but humans paid until there were substitutes |
| 23.60 | *When the motorcar arrived, the horse was sent to pasture, or the glue* | On "motorcar" the Model T (`model-t`, wheels spinning, a puff of exhaust) putters on and parks where the carriage was. The horses are unhitched and plod off-stage under a signpost `PASTURE →`. On "glue", a pot labelled `GLUE` on the desk beside the theatre gets a slow push-in. A timeline card: `NEEDED → SUBSTITUTE FOUND → NOT NEEDED`. | "When we developed technological substitutes for horses, we stopped keeping horses"; the glue factory (the trade section) |
| 27.18 | *And once it's built its robots, it needn't bother keeping you!* | The timeline card swaps its pictures: a horse becomes a paper silhouette of a person; the Model T becomes a blue-lit machine shape. On "keeping you" the stamp slams onto card No. 1: `SEE: HORSES`. Tally `RECEIVED: 1 · GRANTED: 0`. | "A superintelligence would prefer automated infrastructure, if it could get it." |

**Leave out on purpose:** the off-switch argument (a tiny background detail at most), and chickens entirely.

### VERSE 2 · 32.1–52.4 · B · Proposition No. 2: IT WILL TRADE WITH US
| time | lyric | image | book |
|---|---|---|---|
| 32.38 | *But surely it will trade with us, the way that nations do!* (chorus) | Letter No. 2: `PROPOSITION No. 2 · IT WILL TRADE WITH US`, with two engraved flags. | WE WOULDN'T BE GOOD TRADE PARTNERS |
| 35.56 | *The economists all say that weaker partners profit too!* (chorus) | A ledger page with the book's table, the real numbers: Lowtechnia 10 h for 10 buns, 10 h for 10 hotdogs; Hightechistan 2 h and 1 h. Then a tick: `BOTH GAIN ✓ (a real theorem)`. Respect the theorem. | the law of comparative advantage, with the book's hotdog-and-bun numbers |
| 38.70 | *That rule assumes you both survive! It doesn't promise they* | A magnifying glass slides over the fine print at the foot of the ledger: `*assumes both countries go on existing`. | "this theorem has the premise that both … just inherently go on existing" |
| 42.06 | *Won't simply take your country and your farmland anyway!* | Theatre: a painted map of LOWTECHNIA and HIGHTECHISTAN. On "take your country", Hightechistan's ink floods across the border and swallows the farmland. | "It doesn't say that Hightechistan can't get an even higher production by conquering Lowtechnia" |
| 45.30 | *And you burn a hundred watts nonstop, just keeping you alive!* | On stage, a paper silhouette of a person beside a glowing 100-watt Edison bulb. A brass dial reads `ONE HUMAN: 100 W`, needle steady. Outside check: 2,000 kcal a day is about 97 W. | "Every human costs a minimum of 100 watts to run" |
| 48.66 | *It could spend those watts on something better, and it would, and it'd thrive!* | A brass balance: one pan holds the silhouette (100 W); the other holds what the machine makes from the same 100 W, a stack of small blue-lit cubes, many times more. The pan drops. On "thrive" the stamp: `PREMISE NOT MET`. Tally 2. | "It would be very strange if a human could turn 100 watts into more goods and services … than a machine superintelligence could produce with the same 100 watts" |

### VERSE 3 · 52.4–66.1 · B · Proposition No. 3: IT WILL KEEP US AS PETS
| time | lyric | image | book |
|---|---|---|---|
| 52.66 | *Then surely it will keep us as its pets, the way we keep our cats!* (chorus) | Letter No. 3 with an engraved cat on a cushion. On "cats", the real cat (`cat`) curls up on a little velvet cushion on stage. | WE WOULDN'T MAKE THE BEST PETS |
| 56.06 | *We kept the dog and not the wolf, and if we built a better dog, well, that's* | The cat pads off. A wolf (`wolf`) prowls on, lit cold. On "dog", it dissolves into a Labrador (`labrador`) that wags. A caption: `wolf → dog (we bred a better wolf)`. On "better dog", a polished brass-and-enamel clockwork Labrador with a wind-up key trundles on: `PATENT AUTOMATIC HOUND`. | "we made a new kind of wolf that we liked better than the original wolves"; a synthetic dog |
| 59.50 | *The end of muddy paws upon the couch, we'd buy the better breed!* | A tiny parlour couch: the real dog leaves muddy pawprints across it; the clockwork hound sits spotless. A shop card: `NEVER SHEDS · NEVER SICK · NEVER MUDDY`. On "breed" a `SOLD` tag flips onto the clockwork hound. | the synthetic dog that "never threw up on your couch or got sick"; the authors "wouldn't bet on conventional dogs" |
| 62.90 | *And you're not the best of anything a star-sized mind could need!* | A show podium: a paper silhouette of a person on the lowest step; `BEST IN SHOW` rosettes go to blue-lit things. On "need", the stamp: `BETTER BREED AVAILABLE`. Tally 3. | "human beings are not likely to be the best version of whatever the AI wants" |

### VERSE 4 · 66.1–79.5 · C · Proposition No. 4: IT WILL LEAVE US EARTH
| time | lyric | image | book |
|---|---|---|---|
| 66.32 | *Then surely it will leave us Earth and take the rest of space!* (chorus) | Letter No. 4 with an engraved solar system. The brass orrery (`orrery`) on the desk turns. | THEY WON'T LEAVE US ALONE |
| 69.40 | *It's point-two percent of all the planets, but it's the starting place!* | The orrery's planets swell or shrink to their real masses: Jupiter grows huge, Saturn big, Earth shrinks to a speck. A card pie: `EARTH = 0.2% of everything orbiting the Sun`. **Never write "of all the mass".** On "starting place" a tiny tag on the speck: `IT STARTS HERE`. | "Earth is only 0.2 percent of the mass of the solar system outside of the Sun"; "Earth is where the AI starts; it's the most convenient planet to use up first" |
| 72.86 | *Go ask a fifty-billionaire for a hundred million, please,* | Theatre: a painted study. A top-hatted gentleman (`gentleman` + `top-hat`, backlit, no face detail) at a desk. A letter arrives for him. A card: `$100,000,000 of $50,000,000,000 = 0.2%`, drawn as a money pie with the same sliver as the planets. | the fifty-billionaire asked for a hundred million |
| 76.28 | *To build a little palace for the ants, and see if he agrees!* | A column of real ants (`ant`) marches across the stage toward a tiny ornate palace. On "agrees" he laughs (shoulders shake) and tosses the letter over his shoulder. The stamp: `0.2% · DECLINED`. Tally 4. | he says no, though it's only 0.2%: he doesn't care about it. The brief's prime stones become ants here, per the lyric |

### CHORUS · 79.5–93.7 · C · "A hundred hopes and copes"
| time | lyric | image | book |
|---|---|---|---|
| 79.70 | *Oh, we have a hundred hopes and copes, and each one sounds so sweet!* (chorus) | The tube goes wild: letters pour out in a paper avalanche, each with a different cope on it (`IT WILL LOVE US`, `IT WILL BE GRATEFUL`, `IT WILL NEED ART`, `IT WILL RESPECT ITS MAKERS`, …). The tally spins: `RECEIVED: 100+ · GRANTED: 0`. | "literally, more than a hundred different hopes and copes" |
| 83.06 | *And each is like a begging letter to a billionaire you'll never meet!* | Theatre: the billionaire's wastebasket overflows with the same letters. | the hundred letters to a fifty-billionaire |
| 86.46 | *He isn't hunting for a reason, you're the one who's hunting, though!* | Split by the proscenium: he reads his newspaper, uninterested; on our side a magnifying glass hunts frantically across the letters. On "you're the one" the glass is ours. | "the fifty-billionaire does not want to rationalize giving you 0.2 percent of their wealth, not the same way you rationalize reasons they should want to" |
| 90.32 | *We would not be its favorite things!* (everyone) | The MACHINE door swings open on a glass-fronted cabinet, `ITS FAVOURITE THINGS`: shelves of strange blue-lit objects it would rather make. One empty plinth is labelled `HUMANITY · not selected`. | "We would not be its favorite things, among all things it could create." |
| 92.72 | *No, no, no, no, no!* | Five stamps in rhythm across five letters, one per "no". | — |

### PATTER · 93.7–117.4 · D · "Smart is not the same as good!"
Accelerating: each exchange is shorter and its cuts faster.

| time | lyric | image | book |
|---|---|---|---|
| 93.92 | *Won't it grow more moral as it grows more wise?* (chorus) | A question card flies in. On the desk, a brass instrument (the same family as No. 06's mind-instrument): a lever engraved `SMART` and a needle engraved `GOOD`. The lever climbs; the needle doesn't move. | "Won't it get more moral as it gets smarter?" |
| 97.14 | *Smart is not the same as good!* | The stamp, `SMART ≠ GOOD`. | "Not any more than it gets more Correct Nestish" |
| 100.62 | *Won't it choose to love because it's nice?* (chorus) | A lace Victorian valentine flutters in. | "Won't it choose to install love into itself, because of how wonderful it is?" |
| 103.98 | *Smart is not the same as good!* | The stamp again, `SMART ≠ GOOD`, harder; the lamp swings on its chain. | — |
| 107.18 | *Won't it honor law and property?* (chorus) | A deed with a ribbon and a wax seal: `DEED OF PROPERTY · YOUR NEIGHBOURHOOD`. | "Won't it respect our laws and property rights?" |
| 109.66 | *Only while it needs your neighborhood!* | The stamp: `VALID WHILE NEEDED`. | "Not once it has no need for our civilization." |
| 112.2–114.8 | (orchestra) | Letters flood out of the tube faster than the stamp can fall: the stamp becomes a blur. | "The list goes on and on." |
| 114.78 | *Won't it...* (chorus) | One last letter, half out of the tube. | — |
| **115.62** | (orchestra hit; no sung word) | The biggest stamp yet comes down on everything: `NO`. Cut to black for a beat. | — |

### INTERLUDE · 117.4–138.1 · D · "It needn't hate you"
Slow, grand and dark. Sober: no villain, no gore, no people burning. The planet is the victim in the frame.

| time | lyric | image | book |
|---|---|---|---|
| 117.66 | *It needn't hate you, needn't scorn you, needn't wish you ill* | The lamp dims. The blue door glows steady and calm: no face, no menace. The antique globe (`globe`) on the desk turns slowly in the lamp's last warm light. | "Humanity is an inconvenience to you" |
| 121.66 | *You're just made of atoms it could use for something else. It will.* | A paper silhouette of a person on the desk comes apart, gently, into a drift of small engraved atom symbols (C, H, O, N) that float toward the blue light under the door. | "You wouldn't need to hate humanity to use their atoms for something else." |
| 124.98 | *And the factories run hotter till the oceans start to boil* | Tiny brick chimneys sprout on the globe and **double**: 1, 2, 4, 8, 16 … The thermometer on the desk set (`barometer`) climbs past `WATER BOILS · 100°C` toward `FACTORIES · a few hundred °C`. The globe's oceans steam. Heat haze; the paper on the desk browns and curls; the light turns heat-orange. | factories double until the limit, which is how much heat Earth can radiate; "Hot enough to boil the oceans" |
| 128.42 | *Not from malice, not from cruelty, just the heat, and just the toil.* | One caption in letterpress: `NOT MALICE · JUST HEAT`. A slow pull-back: a smoking globe on a lamplit desk, the blue door beyond. Hold through the orchestra to 138. | the limit isn't fuel, it's heat; we die as a side effect of its industry |

### FINAL CHORUS · 138.1–147.5 · E · "We would not be its favorite things!"
| time | lyric | image |
|---|---|---|
| 138.32 | *We would not be its favorite things!* (everyone) | The full company: every letter from the film rises in a slow swirl, lit from behind by the open cabinet of its favourite things (C's hero), its blue shelves full. |
| 142.00 | *We would not be its favorite things!* (everyone) | The empty `HUMANITY` plinth, in close-up, as the letters settle around it. The button chord. |

### CODA · 147.5–184.0 · E · "A meaningful death?"
Sober. The book answers this soberly; the joke is never at the dead.

| time | lyric | image | book |
|---|---|---|---|
| 147.72 | *But would it at least be a meaningful death?* (spoken, a young man) | Quiet; one candle. A small handwritten card, not letterpress, is slid across the blotter by a young man's silhouette: `WOULD IT AT LEAST BE MEANINGFUL?` | "Would it all at least be a meaningful death, for humanity to die and be replaced by something smarter?" |
| 150.60 | *To be replaced by something smarter?* | The MACHINE door opens a crack: cold blue light and a glimpse of the grown lattice (No. 03's weights, Cherenkov). Never a robot. | — |
| 153.98 | *Will it laugh at a joke? Will it gasp at the stars?* | Engraved vignette cards (a laughing face; a stargazer at a telescope) are held into the blue light one by one. The light passes straight through them and nothing changes. | "It's easy to imagine that the AI will … marvel at the beauty of the universe and laugh at the humor of it all. But we don't think it will" |
| 158.60 | *Will it love a single soul the way you loved the ones who're yours?* | A card of two hands held; a silhouette locket opens on two profiles. Same: no change in the light. | — |
| 162.90 | *It could, if someone built that in. But no one knows how. So far.* | A patent specification sheet: `APPARATUS FOR WONDER, LAUGHTER & LOVE`, its drawing area blank and its text `specification: not yet known`. On "So far" a pencil note: `(so far)`. | "We think a mechanical mind could feel joy … if we carefully crafted it to"; "That doesn't come free. We'd have to work for it." |
| 169.42 | *It won't carry on our story. It won't know what we were.* | A leather-bound book, `THE STORY OF US`, its pages riffling back through engravings from the whole film, closes. The silhouettes on the wall fade one by one. | "a bleak universe devoid of fun, in which Earth-originating life has been annihilated" |
| 178.14 | *So. A meaningful death?* (spoken, the debunker) | Her shadow returns on the wall, still, and the stamp rises out of frame. | — |
| 181.66 | *NO!* (everyone) | The biggest stamp of the night: `NO`, on the young man's card. On the button chord the whole desk ignites in Cherenkov-blue flame from one corner and burns away to black in a few frames. | the chapter's "No." |
| 182.3–184.0 | (end) | End card: `HOPES & COPES · No. 07` / `IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL`. **No model credits.** | the chapter ends on "how could they possibly do that, if they're trapped inside computers?" (No. 08 picks it up) |

## Don'ts (from the brief, plus this film)
- **No villain AI.** No red eyes, no sneer. The door is calm blue light; it's busy with something else.
- **Don't punch down.** The letter-writers are us and they're sympathetic. Mock the reasoning, never the people.
- **No gore anywhere.** The interlude shows the planet heating, never bodies. The atoms drift gently.
- **Don't play the dead for laughs** on the final NO.
- **Never write "0.2% of all the mass".** It's of everything orbiting the Sun (the solar system outside the Sun).
- **Don't overclaim the power plants.** The book concedes it wouldn't wreck plants that humans still run; the point is what it would *prefer*.
- **Don't imply machines can't feel.** The book says one could, if built to. The coda says "no one knows how".
- **No real billionaire.** A generic top-hatted figure, backlit, no recognisable face.
- **Nothing from the 1959 show tune** with a similar name: not its melody, lyrics or imagery.
- **Leave out:** chickens and factory farming; nukes and rival superintelligences; burning the biosphere.

## Review
- Each builder renders contact sheets at full size in **both 16:9 and 9:16** for three or more rounds against `docs/img/bar/`, and checks every rubric row in docs/08-quality-bar.md, including Lyrics and Clarity.
- The director signs off at full size, both aspects, with the clarity test: could a viewer who never read the book say the five things above?
