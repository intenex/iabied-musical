# Storyboard · No. 15 "Lead Into Gold" (Cinema, video id `gold-3d`)

**Read first:**
- `CLAUDE.md`, all five standing directives
- `docs/08-quality-bar.md` and its frames in `docs/img/bar/`; `docs/15-style-fidelity.md` and its frames in `ref/styles/` (18 illuminated manuscript, 16 pencil line, 15 watercolour, 05 blueprint and 11 newspaper matter most here)
- `docs/07-cinema.md`, `docs/09-lyrics.md`, `docs/11-editing.md`, `docs/14-builder-brief.md`
- the brief `docs/book/15-lead-into-gold.md`: its argument, **Facts for the screen (checked)**, "What a great video does" and **Don'ts** all apply. Its line table maps an older draft; the take sings `songs/15-lead-into-gold/lyrics.md` as written in `src/videos/lead-into-gold/score.ts`.
- **The book:** `ref/book/chapters/11-an-alchemy-not-a-science.md`, read in full (the parable, the level of game, the folk-theory passage, the rocket-four dialogue, superalignment, the closing), and the Ch. 11 endnotes in `99-notes.md` (9: rocket failure rates; 10–12: where "10 to 20 percent" came from; 16: the medieval alchemist who said lead is gold on the inside).

**Take:** `songs/15-lead-into-gold/audio/take1.m4a`, 3:47.6, a soaring Broadway duet at 148.9 BPM (piano, full strings, timpani, harpsichord flourishes, recorders and hand drums). The Style asked 116; the take runs faster, and every section lands on whole bars (8-bar chorus halves, a 16-bar second verse).
- **Voices:** THE SISTER (a fierce female mezzo) tells the story in speech (`spoken`: the intro, the bridge's narration) and sings her answers, every "There is no winner but Death", the frightened mother in the bridge, and the soft outro (`duet`). THE BROTHER (a bright young male tenor) sings the verses' boasts, the chorus's "If I don't go", today's AI bosses and the breezy engineer (`lead`). They never share a line until the last "There is no winner but Death" (`choir`).
- **Timing: aligned** (`public/timing/lead-into-gold.json`, 517/517 words from the audio, ten line starts anchored on the vocal stem). Every time below is an aligned line start; hits key to sung words by text. On screen the sections run: intro 0 · v1 ≈18.1 · ch1 ≈45.6 · death1 ≈58.6 · v2 ≈71.4 · ch2 ≈97.2 · death2 ≈110.1 · alch ≈123.1 · rocket ≈147.5 · final ≈173.6 · outro ≈196.3 · end 227.6 (exact switch times come from `video.ts`'s `sectionAt`, which follows the singing).

## The idea

**The song is a book that an alchemist would have loved: a hand-coloured engraved treatise from about 1617, with movable paper parts.** We read it on a desk by candle and window light. Its plates tell the parable (the King, the town, the brother, the sister), its movable parts do the arguing, and its last chapter, printed in the very same style, shows today's AI labs talking exactly like the alchemists.

**The recurring device is the brother's crucible with its two readouts.** Above the furnace sits a big hand-coloured **volvelle** (a paper dial on a thread pivot, a real device of 16th-century books) engraved `HOW GOLD IT LOOKS`, running GREY → BRASSY → A YELLOW SHEEN → CLOSE! → SO CLOSE. Beside it, a small plain paper wheel in a window, `PROTONS: 82 · GOLD HAS 79`.
- Every "I'm close!" turns the dial further. **The proton wheel never moves.** No heat, calamine or sulfur reaches the inside of an atom.
- In the bridge, each modern slogan turns the AI bosses' own dial (`HOW SAFE IT LOOKS`) toward SO CLOSE.
- **The payoff, in the outro:** on "Lead can turn to gold, with atom smashers", a fold-out page opens a vast engraved atom smasher with its bill of costs, and only there does the proton wheel click from 82 to 79. On "You were never close" the dial is turned over: its thread is tied to nothing. `THIS DIAL MEASURES COLOUR, NOT GOLD.` On "And neither are they" the AI bosses' dial is turned over too: the same loose thread.

**The King's rule is the stakes, carved on his decree:** whoever fails is hanged *with their whole hometown*, and the decree's border is the whole town, figure by figure: the sister, the washing-woman, her baby. That is the book's key distinction (a failure that kills people who never chose to play), and the bridge says the mapping out loud: today the town is everyone, and "the rocket is all of us."

A first-time viewer must leave able to say:
1. A King rewarded anyone who could turn lead into gold, but hanged anyone who tried and failed, along with their whole town. The brother thought he was close, because his lead looked more golden each time.
2. He went anyway, for good reasons (someone worse would go; the gold would feed and heal everyone), and his sister said no one wins this race except Death: stop everyone, him included.
3. Today's AI makers talk the same way: big wishes ("it'll love the truth", "it'll obey", "the AI will fix the AI"), not blueprints. A rocket engineer who answered a mother like that would be laughed out of the room, and the "10 or 20 percent" risk he quotes is huge for your children's rocket.
4. Lead can become gold, but only with atom smashers. The alchemists were never close; they only thought they were. Neither are the AI makers.

## The look

**A real early-modern book, built in code as a physical object** (directive 5: laid paper, copperplate ink, watercolour, thread, brass, candle and window light). The book lies open on an oak reading desk; the camera is a macro rig at book scale (35–100 mm, shallow focus, paper fibre sharp, the far page soft). It moves like a reader: slow glides across a spread, a lean in to a plate, a raking look along a page to see the plate mark's relief. Page turns are the transitions, timed to downbeats.

### Style fidelity (the user's direction, 2026-10-02)

Read `docs/15-style-fidelity.md`. Every medium must read as the real thing: material, detail, typography, wit. The rubric's **Style** row scores it.

- **The base medium: copperplate engraving, hand-coloured, on laid paper.**
  - *The engraving:* burin lines that swell and taper, parallel hatching that follows each form, cross-hatching in the shadows, stipple on faces and hands, bare paper for highlights. The **plate mark**: a bevelled rectangle pressed into the paper round every plate, with a faint wiped ink tone inside it. 3D objects (the furnace, the crucible, the town, the rocket) are modelled in 3D and drawn as engravings on the page's own paper (one print, as No. 14's outro kettle does: `src/cinema/songs/pc/sections/outro-kettle.ts`, `PAPER_GLSL`).
  - *The hand-colour:* transparent watercolour washes laid in by hand after printing, a little outside the lines, pooling darker at their edges, in a few period pigments: vermilion, verdigris green, ochre, azurite blue. A wash never hides the line under it.
  - *The paper:* laid paper with chain lines and laid lines visible in raking light, a deckled fore-edge, foxing spots, thumb soiling at the corners, the sewing and cords at the gutter, a little cockle.
  - *The type:* the book's own text in a roman letterpress (Fraunces upright: crisp serifs, ink squeeze at the edges), titles in spaced roman capitals with V for U in the headings only (`THE GOLDEN VVORKE`, `PLATE XIIII`), captions in italic, signatures and catchwords at the page foot, a historiated initial to open each chapter. Never the house font on the page.
  - *The movable parts* (real devices of 16th–17th-century books): **volvelles** (paper discs turning on a thread knotted through the page), **flaps** (paper glued along one edge, lifted to show what's under), **pull-tabs** (paper strips through slits that move a part), and **jointed paper figures** (cut out, hinged with thread or brass split pins, raised off the page on a paper fold). They move only the way paper moves: rotate on a pivot, hinge on a fold, slide in a slit, with real thickness, real shadows and a little curl.
- **Motivated medium switches** (each is still the same book, printed the same way, which is the joke):

  | where | medium | why it's motivated |
  |---|---|---|
  | intro, the King's decree | a **printed broadside** pasted on the town gate: big roman capitals, a woodcut royal arms, a red-ink rubric | a royal proclamation is a broadside |
  | the choruses' "There is no winner but Death" | a **dance-of-death woodcut** (bold black lines, cruder than the engravings): Death leading every racer | the period's own image for "Death takes everyone" |
  | bridge (alch, rocket) | the book's **second chapter, "OF THE NEW ALCHEMISTS"**, printed in the same engraving style but showing today: a keynote stage, slogans on banderoles, a rocket. Hand-coloured in **azurite blue** (the series' machine blue) instead of the parable's vermilion | the sister says it: "Listen to how they talk." Same medium, five hundred years apart |
  | outro, the payoff | a **fold-out plate** (a page larger than the book, folded in) of the atom smasher, and the back of the volvelle | the biggest fact needs the biggest page |

- **Medium-native wit and clarity:** the printer's own devices carry the explanations. A **manicule** (☞, the pointing hand printed in margins) and short **marginal notes** in italic say what each thing is and how it maps to AI (e.g. `☞ The King's rule: if one fails, the whole town dies.` / `☞ Today the town is everyone.`). An **errata slip** pasted in at the end corrects the book: `For "so close" read "never close".`

## Recurring devices

- **The crucible and its two readouts** (B's hero): the HOW GOLD IT LOOKS volvelle and the PROTONS window. Used in v1 (the brother's experiments), the choruses (the dial creeping on "I have to go first"), the bridge (the AI bosses' twin dial, HOW SAFE IT LOOKS) and the outro (the fold-out, the loose thread).
- **The banderoles:** every sung line is set on a speech scroll, the period's own way to show who says what. The brother's are inked in vermilion, the sister's in black, the last shared line in gold. The storyteller's spoken lines are the book's printed text.
- **The town** (A's): the decree's border of townsfolk, and the same figures recurring as the people who pay: the washing-woman and her baby in v1, the "town" the brother means to feed in the chorus, everyone in the rocket's windows in the bridge.
- **Death** (B's): the dance-of-death figure who wins every race.

## Ownership (five builders)

| builder | sections (on screen) | shared heroes they own |
|---|---|---|
| **gd-a** | intro (0–18.1), v1 (18.1–45.6) | `heroes/gd-book.ts` (THE BOOK: the desk, the open spread with real page curvature, page turns, the paper material with chain lines, plate marks, foxing and deckle, a `printPlate(canvas)` for flat engraved plates, an engraved-ink material for 3D meshes on the page's paper (`gd-ink`), hand-colour washes, the movable parts (volvelle, flap, pull-tab, raised fold), the candle and window light rig, named framings) and the town/decree set |
| **gd-b** | ch1 (45.6–58.6), death1 (58.6–71.4), ch2 (97.2–110.1), death2 (110.1–123.1) | `heroes/gd-crucible.ts` (THE CRUCIBLE: the furnace and crucible as 3D engravings, the HOW GOLD IT LOOKS volvelle with settable reading and labels, the PROTONS window wheel, the back of the dial with its loose thread, the AI bosses' twin dial HOW SAFE IT LOOKS) and Death (the dance-of-death figure) |
| **gd-c** | v2 (71.4–97.2) | `heroes/gd-figures.ts` (THE PAPER FIGURES: jointed engraved figures drawn in code: the brother, the sister, the King, the washing-woman with her baby, townsfolk, the elders, today's AI bosses, the mother, the engineer; posable arms and head on pins, raised off the page or flat, banderole anchors at the mouth) |
| **gd-d** | alch (123.1–147.5), rocket (147.5–173.6) | none (uses the book, the figures and the crucible's twin dial; the rocket lives in D's files) |
| **gd-e** | final (173.6–196.3), outro (196.3–227.6) | none (uses everything; the fold-out atom smasher and the end card live in E's files) |

Owners publish and commit their API within the first hour, even if crude; everyone builds against marked stand-ins until then.

## The voices on screen (`look.ts`)

- THE SISTER, spoken (`spoken`): the book's own printed text, roman letterpress on the page (`roman` font on a `paper` ground), one sentence at a time.
- THE BROTHER (`lead`): italic on a parchment banderole, vermilion ink.
- THE SISTER, sung (`duet`): italic on a banderole, black ink.
- Both (`choir`): italic on a banderole, gold ink.
- The banderole and the roman text are new lyric themes in `kit/lyrics.ts` (the director adds them before the builders start). A lyric always sits on its scroll or the page's text block, never floating over a plate.

## Colour and light

| name | hex | use |
|---|---|---|
| laid paper | `#EFE4C8` | the pages |
| foxing | `#C9A46A` | age spots, thumb soil, the deckle's shadow |
| engraving ink | `#1E1A16` | every line (warm black) |
| vermilion | `#D2462A` | the brother: his clothes' wash, his banderoles, the parable's accent |
| verdigris | `#4E8C77` | the town's roofs and gardens, the sister's dress |
| ochre | `#D6A940` | the yellow sheen, HOW GOLD IT LOOKS (a wash: never metal, never leaf) |
| azurite | `#3D6FB0` | the second chapter (the AI), the bosses' banderoles |
| gold leaf | `#C9A23C` | the King's seal and crown only, and the last shared banderole; never the crucible |
| bone | `#EDE7DA` | Death |
| oak | `#5A3B22` | the desk, the book's boards |

Light: a warm candle or oil lamp low at the left (the key, raking across the paper so chain lines and plate marks show), cool window light from the upper right (fill), deep warm shadows in the gutter. The bridge keeps the same desk but the window light grows (morning: five hundred years later). The outro is the candle alone, then out.

## Every line and its source in the book

| lyric (aligned start) | source (Ch. 11 unless noted) | the image that explains it |
|---|---|---|
| Long ago, a King made a promise. (1.26) | the opening parable | the book opens on its title page, `THE GOLDEN VVORKE`, then the plate of the King on his throne |
| Whoever turns lead into gold gets a fortune. (4.56) | the King's prize | the King's broadside on the town gate: `WHOSOEVER TURNETH LEAD INTO GOLD SHALL HAVE A FORTUNE` |
| But the King hates frauds. (7.98) | "wary of time-wasters" | the King's seal stamping the broadside's second clause |
| Whoever tries and fails, he hangs, and their whole hometown with them. (9.90) | failure means the alchemist and his whole hometown are executed | the broadside's border is the town, figure by figure; a marginal note `☞ The King's rule: if one fails, the whole town dies.` (no gallows bodies; the noose is a printed emblem at most) |
| Heat the lead with calamine, it's turning kind of brassy! (18.82) | lead heated with calamine looks brassy | the brother's furnace; the dial turns GREY → BRASSY; PROTONS 82 doesn't move |
| Boil it down with sulfur and there's yellow in the glassy! (22.10) | lead boiled with aged urine and sulfur gets a yellowish sheen | the dial turns to A YELLOW SHEEN; a small jar labelled `SULPHUR` (a second marked `AGED URINE` is a fair, light gag) |
| The King will give a fortune to the one who makes it gold (25.14) | the prize | the broadside's fortune, a purse of coins drawn as an emblem |
| I'm close! I'm so close! I can feel it in my bones! (28.34) | "I feel close" | the dial to CLOSE!; the proton wheel still 82, ringed by a marginal note `☞ The colour changes. The atom doesn't.` |
| And if you fail? / I won't fail! (31.94, 33.28) | the sister's question | the sister's figure turns to him; his banderole snaps |
| If you fail, he'll hang you, then he'll hang the whole town too! / Me, and the washing-woman, and her baby, and you! (34.12, 38.88) | the whole town is executed; the washing-woman and her child | a flap lifts on the town plate: behind it, the sister, the washing-woman with her baby, the neighbours, each named in italic as she sings them |
| If I don't go, then someone will! / Somebody worse, with half my skill! (45.88, 49.07) | others will swoop in, worse and more selfish; Ch. 12: if one company stopped, another would | rival alchemists pop up across the town plate on folds, each less able (a monkey in a cap is too much: keep them human, shabbier); `☞ Today: "If we don't build it, someone worse will."` |
| With the gold we'll feed the hungry, we'll cure every ill (52.04) | never starve again; the kingdom's best doctors; Ch. 12's dreams | a cornucopia emblem pouring bread and physicians' flasks over the town (the dream is good: draw it lovingly) |
| I have to go first! I have to go still! (55.45) | he should be the one to face the trial | the brother's figure packs his satchel; a page turns on the downbeat |
| There is no winner but Death (59.09, 62.30, 68.80) | "There is no winner of this competition except Death!" | the dance-of-death woodcut: Death leads a line of racers, each with his crucible, into one grave; whoever runs, Death wins |
| You don't know how, you only hope (65.56) | "you don't know how to turn lead into gold" | the brother's recipe book open on blank pages, a marginal `☞ No recipe. Only hope.` |
| Go before the elders, tell them lock the potions tight! / Stop every alchemist from trying, you included, tonight! (71.82, 74.80) | beg the elders to halt every alchemist, him included, and lock up the Aqua Regia ingredients | the elders' council plate; a chest of reagents with a padlock closing; `YOU INCLUDED` underlined in red ink; `☞ Today: stop every AI lab, your own included.` |
| The elders never agree on a thing! And think of the cost! (77.70) | the elders hardly ever agree; the inconvenience and expense | the elders' heads turning every way on a pull-tab; a ledger of costs |
| And think of the cost if you're wrong! Think of all that we'd have lost! (80.88) | the sister's reply (the lyric's own) | the scales: the ledger on one pan, the whole town on the other, which drops |
| Why are you so sure I'll fail? Name the reason that says I can't! (84.68) | "I know of no principle of alchemy that proves I can't" | a blank page headed `PRINCIPLES OF ALCHEMY` (empty: the field has none yet) |
| Why are you so sure you won't? You can't name the one that says you can! (91.12) | the burden belongs on the one who risks everyone (the lyric's retort, in the spirit of the rocket passage) | the same blank page, turned to face him; `☞ Whoever risks the town must show how it works.` |
| (ch2, death2: 97.44–120.31) | as ch1 and death1 | the chorus device again, later in the story: he's on the road to the capital; the dial creeps further; Death's line is longer |
| Five hundred years later, the alchemists aren't making gold. They're making minds. (123.44, 127.24) | Ch. 11: the AI labs are in the alchemy phase | a page turn to the second chapter, `OF THE NEW ALCHEMISTS, WHO MAKE NOT GOLD BUT MINDS`; the same engraving style, now showing a lab of server racks drawn like an alchemist's shelves |
| Listen to how they talk. (129.54) | the folk-theory passage | today's keynote stage, engraved; anonymous figures in academic gowns at lecterns (no names, faces or logos) |
| "We'll make it love the truth, and then it's bound to love us too!" (132.14) | a lab head's plan for a truth-seeking AI that would spare us because we're interesting | a banderole in azurite; the bosses' dial HOW SAFE IT LOOKS turns toward CLOSE; marginal `☞ Nobody knows how to put a wish inside an AI.` |
| "We'll design its every wish!" "It'll just obey!" (136.62, 138.50) | "we will engineer their desires"; "superintelligent and submissive" | two more banderoles; the dial turns again |
| "We'll get the AI to fix the AI for you!" (140.10) | superalignment: have AI solve alignment | a machine drawing a smaller machine's wiring with a quill, a cartoon of the circular plan; `☞ An AI smart enough to do it would be too dangerous to trust.` |
| Those aren't blueprints. Those are wishes. (144.46) | "high-minded philosophical ideals, not engineering designs" | the slogans' banderoles drop onto a wishing well; beside it, a real blueprint plate (a crisp dimensioned drawing) for contrast |
| My children are on that rocket! Tell me why it won't explode! (147.82) | the mother whose children are assigned to escape rocket four (she is an engineer herself) | a 17th-century rocket engraving (multi-stage, as period gunners drew them) on a pull-tab launch rail; the mother's figure with a slide rule and her list of questions |
| Relax! It won't! We didn't design it to! (152.00) | "Calm down… It won't explode. We didn't design it to explode." | the breezy engineer's figure, a smile and a wave; his banderole |
| Rockets blow up all the time when no one wants them to! Show me how you know! (155.18) | new rocket designs explode until they stop; a real engineer can list a dozen ways and the fixes | a tablet of real numbers: `A BRAND-NEW ROCKET: ABOUT 30 IN 100 BLOW UP · A PROVEN ROCKET: 6 TO 8 IN 100 · A ROCKET THAT CARRIES PEOPLE: ABOUT 1 IN 100` (endnote 9: nobody puts people on a brand-new design) |
| Can't know until we launch it! But the experts say the risk's just ten or twenty percent! (159.04) | "no way anyone could know until we launch"; "10 to 20 percent" | `10–20 IN 100` stamped beside the tablet, ten to twenty times the risk anyone accepts for a rocket with people aboard; marginal `☞ One of those experts actually thinks it's more than half.` |
| Ten or twenty percent?! (163.70) | the mother's horror | the mother's figure draws back; the number fills the frame |
| Only crazy people say it's more! (165.22) | "only crazy people think the risk is high" | the engineer's banderole; a fool's cap engraved over the tablet's edge |
| That's how they talk about the AI. And the rocket is all of us. (167.78, 170.70) | the dialogue is a parody of real public statements about AI; one careless company is enough | the rocket's portholes open (flaps): inside, everyone: the town, the washing-woman, the baby, the sister, and today's people too; `☞ Today the town is everyone.` |
| Final chorus (174.22–192.38) | as the chorus | the open spread split down the gutter: the brother's page in vermilion, the sister's in black, the PROTONS wheel at 82 exactly in the gutter, unmoved by either; on the shared last line (192.38) the two banderoles join in gold across the gutter |
| Lead can turn to gold, with atom smashers, at a cost far more than it's worth (197.20) | transmutation is possible with nuclear physics and more money than it's worth | a fold-out plate opens: an engraved atom smasher (a ring of magnets in a tunnel) with its bill of costs, `COST: MORE THAN ALL THE GOLD IT WILL EVER MAKE`; only here the proton wheel clicks 82 → 79 (`☞ Lead has 82 protons, gold 79. No fire can change that. An atom smasher can.`) |
| You didn't fail from one mistake (206.64) | not one technical mistake | the brother's recipe book, page after page of tries |
| You were never close / You only thought you were (210.78, 213.94) | "only their own ignorance and optimistic delusion let them think they were remotely near" | the volvelle turned over: its thread is tied to nothing; `THIS DIAL MEASURES COLOUR, NOT GOLD.` |
| And neither are they. (218.06) | "companies are still in the alchemy phase" | the second chapter's dial turned over: HOW SAFE IT LOOKS, its thread loose too; an errata slip pasted in: `For "so close" read "never close".`; the candle goes out; the end card |

## Shot list (aligned line starts, `public/timing/lead-into-gold.json`)

### INTRO · 0–18.1 · A
- 0–1.3 (harpsichord flourish): the closed book on the desk in candlelight; the cover opens.
- 1.26 the title page `THE GOLDEN VVORKE` (a historiated initial, the printer's device); 4.56 a page turn to the King's plate and his broadside on the town gate.
- 7.98 the seal stamps the second clause; 9.90 the camera travels the broadside's border of townsfolk; the marginal note lands on "town".
- ≈15–18 (strings): a glide across the town plate to the brother's window.

### V1 · 18.1–45.6 · A (the brother's experiments)
- 18.82 the furnace and crucible (B's hero); calamine in; the dial to BRASSY.
- 22.10 sulfur (the jars); the dial to A YELLOW SHEEN; the PROTONS window steady at 82.
- 25.14 the fortune emblem; 28.34 "I'm close!": the dial to CLOSE!, the manicule note on the proton wheel.
- 31.94 / 33.28: the sister's figure and the brother's, banderoles answering (C's figures).
- 34.12 / 38.88: the town plate's flap lifts: the sister, the washing-woman and her baby, the neighbours, named in italic as sung.

### CH1 · 45.6–58.6 · B ("If I don't go")
- 45.88 / 49.07: rival alchemists rise on folds across the town, each shabbier; the Ch. 12 margin note.
- 52.04: the cornucopia over the town.
- 55.45: the brother packs; the page turns on the downbeat.

### DEATH1 · 58.6–71.4 · B ("There is no winner but Death")
- The dance-of-death woodcut: Death leading the racers, every road to one grave; 65.56 the blank recipe book; 68.80 Death's procession again, longer.

### V2 · 71.4–97.2 · C (the elders; the burden of proof)
- 71.82 / 74.80: the elders' council; the reagent chest padlocked; `YOU INCLUDED` in red; the Ch. 13 margin note.
- 77.70: the elders' heads turning every way (pull-tab); the ledger.
- 80.88: the scales tip to the town.
- 84.68 / 91.12: the blank PRINCIPLES OF ALCHEMY page, turned on him; the margin note.

### CH2 · 97.2–110.1 and DEATH2 · 110.1–123.1 · B
- The chorus device again, later: the brother on the road to the capital (a route map plate), the dial creeping; Death's procession now includes the whole town. Vary the shots: the choruses must not repeat ch1's frames.

### ALCH · 123.1–147.5 · D (the new alchemists)
- 123.44: a page turn to the second chapter; morning light; 127.24 the server racks drawn as an alchemist's shelves.
- 129.54: the keynote stage; 132.14–140.10 the slogans on azurite banderoles, the HOW SAFE IT LOOKS dial turning; the AI-fixes-AI cartoon.
- 144.46: the slogans fall into the wishing well; the real blueprint beside it.

### ROCKET · 147.5–173.6 · D (rocket four)
- 147.82 the rocket on its rail, the mother with her questions; 152.00 the breezy engineer.
- 155.18 the tablet of real rocket numbers; 159.04 `10–20 IN 100`; 163.70 the mother draws back; 165.22 the fool's cap.
- 167.78 / 170.70: the portholes open on everyone; the margin note.

### FINAL · 173.6–196.3 · E
- The split spread: the brother's page and the sister's answer each other line by line; the PROTONS wheel in the gutter.
- 192.38: both banderoles join in gold across the gutter.

### OUTRO · 196.3–227.6 · E
- 197.20: the fold-out atom smasher, the bill of costs, the wheel 82 → 79.
- 206.64: the recipe book's pages riffle.
- 210.78 / 213.94: the volvelle turned over, the loose thread, the caption.
- 218.06: the AI chapter's dial turned over; the errata slip; the candle out.
- ≈222–227.6: the end card, legible for at least 4.5 s to the last frame (series, title, `continued in No. 16 · I DON'T WANT TO BE ALARMIST`). No credits.

## Don'ts

All of the brief's Don'ts apply. The short version:
- **No real living people**: no lab leaders' names, faces, logos or recognisable silhouettes. The bosses are anonymous figures in gowns.
- **The brother is brave, loving and sincere**, not a villain or a fool; the duet is between two people who love each other. Don't mock the dream of feeding and healing everyone.
- **Not anti-science or anti-ambition.** The line is crossed only when a failure kills people who didn't choose to play.
- **Don't say who the King is.** He's the terms of the challenge.
- **No gold ever appears in the crucible**, not even a flash. The sheen stays a wash of ochre.
- **The 10–20% is the engineer's (and the field's) hedged number, never the authors' estimate.**
- No hanging bodies, no gore: the King's threat is a printed emblem and words. Death is the period's allegorical skeleton, not a corpse.
- Left out on purpose: the princess, the superalignment team's departures, the four humours, the radium workers as anything but a brief respectful fact.
- Don't imply the book says alignment is impossible forever: the alchemists were nowhere near, not forbidden by nature.
- No credits in the film.
