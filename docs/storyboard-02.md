# Storyboard · No. 02 "And Yet" (Cinema, video id `andyet-3d`)

**Read first:**
- `CLAUDE.md` (all four standing directives)
- `docs/08-quality-bar.md` and the frames in `docs/img/bar/`
- `docs/07-cinema.md`
- `docs/09-lyrics.md`
- `docs/10-book.md` and the brief `docs/book/02-and-yet.md`
- `docs/11-editing.md`
- **The book:** `ref/book/chapters/01-humanitys-special-power.md`, read in full. Every shot below comes from it.

**Take:** `songs/02-and-yet/audio/take1.m4a`, 93.7 BPM, 3:30. Score `src/videos/and-yet/score.ts`, timing `public/timing/and-yet.json` (467/467 words from audio). All times below are the aligned take's; **hits are keyed to the sung words by text, never to these numbers.**

## The idea

Chapter 1 opens with a parable that the book flags as never having happened. Life on Earth is a game between gods, each sponsoring a species with a built-in weapon. An obscure ape-god says *"It's going to take me a few more moves, but I think I've got this game in the bag."* There's a confused silence while the gods peer at the board, trying to see what they missed. They object: no armor, no claws, no poison, not even the biggest brain, no rocket fuel in its body, and brains have never mattered. The ape-god's whole answer is two words: **"And yet."**

The video is that game, played on **THE GODS' TABLE**, and the song's argument is the game's turn order:

1. **The gods brag** (verse 1, pre-chorus). Every species has a weapon; the ape has none.
2. **AND YET** (chorus). The ape stamps every objection flat and runs the board: fire, farms, iron, the Moon.
3. **How?** (verse 2). It isn't size, it's design: learning instead of instinct. Intelligence is two moves, **predict and steer**, across more of the world than any other animal.
4. **A new player pulls up a chair** (bridge). Its piece is AI: no claws, no body, just a brain. It has advantages no brain has: 10,000× speed, copies, memory, self-editing. Today's flaws are the floor.
5. **The seat swap** (final chorus, outro). Now *we* are the gods slapping down objections ("just a chatbot", "can't draw hands", "decades away"), and the comeback belongs to the machine. It speaks the ape-god's opening line, and we peer at the board, trying to see what we missed.

A first-time viewer must leave able to say four things:
- **Humans won with brains alone,** with no weapons built into their bodies.
- **Intelligence means predicting and steering** across many domains.
- **Machines have structural advantages over brains,** and they're getting better every year.
- **We're now in the losing gods' seats,** making the same dismissals.

## The recurring device: OBJECTION CARD → AND YET STAMP

- **The objection card.** Each objection is an engraved card that a god slaps on the table, front face up, with the god's wax seal pressed onto it. The seal is the sung "(Said the tiger-god)".
- **The stamp.** Each **AND YET!** is a heavy brass stamp in the ape-god's gold-ringed hand. It slams the card, and the card **flips** to show what humans did anyway. The back art makes the rebuttal *visible*:

| card (front) | god | back (after AND YET) | book |
|---|---|---|---|
| NO CLAWS · NO FANGS · **SNACK** | tiger | TOOLS · SPEARS · FIRE | the history "as it actually happened" |
| NO STING · NO SHELL · **NO COMEBACK** | scorpion | the comeback: the stamp itself | |
| TOUCH THE SKY? **300 FT** | redwood | **THE MOON · 384,400 KM · 1969** (a footprint) | the redwood-god's rocket-fuel speech |
| BRAINS: **NONE** · RECORD: **UNBEATEN** | bacteria | **FIRE → FARMS → IRON → MOON**, each step faster | "Brains have not been that much of an advantage up until now" |
| I INFECT THEM | smallpox | **ERADICATED · 1980** | "Your end will come quickly, Smallpox" (endnote 1: the god is artistic license) |
| NOT THE BIGGEST BRAIN | whale | the wiring diagram | "It's not all about size" |

- **The payoff (final chorus).** The cards are *ours*: `JUST A CHATBOT`, `CAN'T EVEN DRAW HANDS`, `DECADES AWAY · BUBBLE · BET`. The stamp that flips them is **blue light**, held by the new player. It's the same word in a different hand.

## The second device: EVOLUTION'S CLOCK (the spiral track)

- **The board** is a round planisphere of the Earth, an engraved antique world map set into the table.
- **The track** spirals from the rim (`2,000,000 YEARS AGO`) to the centre (`NOW`). The squares are spaced logarithmically, so equal moves cover shorter and shorter spans. That makes the book's acceleration visible: fire, then farms, then iron, then the Moon, *"walking on the Moon before any other species mastered fire."*
- **The ape piece** advances along the track on every AND YET. In the bridge, **the AI piece is placed directly on NOW**, and the track keeps going past the centre into a second, brighter spiral the old board never had room for.

## Ownership (five builders)

Each builder owns its section files and the heroes listed, and nothing else. Shared heroes are published with a stable API in the first hour (file header documents it). Other builders code against that API.

| builder | sections | owns (heroes) | key time spans |
|---|---|---|---|
| **A** | intro, outro | `heroes/godtable.ts`: the hall, the round table, the planisphere board with the spiral track, candles, the six god masks, the seats including the new chair, the board's light layers (fires, fields, city lights, the Moon over the table) | intro 0–35.60 · outro 173.85–209.8 |
| **B** | v1, pre1 | `heroes/pieces.ts`: the sculpted figurines (ape → human, tiger, redwood, scorpion, whale, bacteria colony, smallpox virion, Saturn V, the AI piece), with per-piece animation params | v1 35.60–56.02 · pre1 56.02–68.80 |
| **C** | ch1, ch2, ch3 (one module, per-id state) | `heroes/cards.ts`: the objection card (front/back canvas art, slap, flip), the wax seal, the AND YET stamp (brass, ink, squash), and the hands (ape-god gold-ringed, gods' hands, the new player's light hand) | ch1 68.80–89.26 · ch2 112.30–122.55 · ch3 153.32–173.85 |
| **D** | v2 | own: brain scale and wiring, beaver dam vs learned dam, the dam and power, the board-game town (car, traffic light, airport route), the hand and the nerve fan | 89.26–112.30 |
| **E** | bridge | own: the new player (a figure of light), the chip-vs-neuron clocks and the division, marble statues with the one-word-an-hour bubble, the Einstein copies, the memory vault and self-edit, the six-finger hand | 122.55–153.32 |

**Shared, owned by no builder (the director edits):**
- `copy.ts`: all on-screen words. Builders add their own groups; the director merges.
- `video.ts`
- the score and timing
- the kit

## Redo (2026-10): real models for the creatures, the gods and the people

r1 shipped (live since 2026-10-01). The user's notes on it:
- the pieces and their animations must look much more realistic, using real models of the ape, the humans, the scorpion and so on, so everything reads accurately;
- the god avatars need polishing ("they're not great now").

The story, the timing, the cards and stamp, the board, the lyrics and every hit stay. **What changes is what the creatures, gods and people are made of.**

**Real 3D models** come through `src/cinema/kit/models.ts`. The models, licences and credits are listed in `docs/models.md`, and every film using one credits it on its end card.

| model id | what | where it goes in No. 02 |
|---|---|---|
| `ape` | a chimp sitting (static) | the ape piece at `evolve: 0`; the ape-god's chosen creature |
| `neanderthal` | early human (rigged, no clips) | the ape piece at `evolve: 1` (ape → human dissolve); the hominids on the board |
| `tiger` | rigged, `Run` | tiger piece; the tiger-god |
| `scorpion` | rigged: `Idle`, `Walk`, `Area Attack`, `Defend`, `Death` | scorpion piece (strike = `Area Attack`); the scorpion-god |
| `scorpion-detail` | high-detail static | close-ups; the scorpion-god if it reads better |
| `sperm-whale` | rigged, a 12 s swim | whale piece (the biggest brain: it's a sperm whale); the whale-god |
| `redwood` | a point-cloud scan, 5M coloured points (`loadPoints`) | redwood piece; the redwood-god |
| `beaver`, `hands`, `human`, `einstein`, `statue`, `david-head` | (requested; land in `assets/models/` when downloaded) | v2's beaver and human, the ape-god's gold-ringed hand and every human hand, the bridge's statues and Einstein, the porcelain human masks in ch3 |

**Built, not downloaded, because accuracy needs it:**
- **Bacteria** are rod-shaped cells (bacilli) with fine flagella, in a colony.
- **Smallpox** is a brick-shaped poxvirus (about 300 × 250 × 200 nm), its surface covered in short, irregular tubules (the "mulberry" form). It is not a spiky ball.

Both are rendered like coloured electron micrographs: real form, soft rim light.

**Direction.** Accuracy first.
- **The pieces** are the real creatures with their true textures, as *living miniatures* standing on the turned stone bases. Keep the base, the enamel band and the heraldic shield, so they still read as the gods' game pieces.
- **The gods** are colossal forms of their creatures looming in the dark behind their thrones. They replace the flat relief masks, which go:
  - a tiger crouched and peering over the table;
  - a scorpion perched with its tail arched;
  - a sperm whale hanging in the dark above its seat;
  - the redwood towering;
  - a glowing bacterial colony;
  - a huge smallpox virion turning slowly.

  Scale, darkness, heraldic rim light and glowing eyes make them divine. Nothing about them is cartoonish.
- **People** use real human models:
  - the gold-ringed hand is a real hand;
  - v2's dam-watcher is a real person;
  - the bridge's statues and Einstein are real scans;
  - the ch3 masks are porcelain casts of a classical face.

**Stable APIs.** `Piece` (`heroes/pieces.ts`) and `GodTable.update({ masks, humans, … })` (`heroes/godtable.ts`) keep their APIs and params:
- `evolve`, `holding`, `brain`, `sag`, `claws`, `grow`, `strike`, `brainGlow`, `spread`, `pulse` and the anchors;
- `MaskPose`: light, lean, peer, laugh, recoil, turn, glow, shake.

Only the implementation changes, so every section keeps working while the heroes are rebuilt underneath. Each section owner then re-frames and polishes their shots around the new forms.

**Ownership of the redo:**
- **R-A:** `godtable.ts` and `table-masks.ts` (the gods, the hand, the human masks), plus intro and outro.
- **R-B:** `pieces.ts` (every piece, including bacteria, smallpox and beaver), plus v1 and pre.
- **R-C:** ch1/ch2/ch3.
- **R-D:** v2.
- **R-E:** the bridge.

## Colour and light arc

| section | light | palette |
|---|---|---|
| intro | candlelit hall at night; the board glows from within | candle gold, ink blue, bone |
| v1, pre | each god's mask lit in its heraldic colour as it speaks | tiger amber, redwood green-brown, scorpion venom green, whale deep blue, bacteria teal, smallpox sickly ochre |
| ch1, ch2 | gospel blaze: every candle flares on AND YET; fire light, then cold Moon silver | gold, fire, moonlight |
| v2 | the board becomes a bright diagram table | bone paper, ink, Cherenkov blue accents |
| bridge | the candles gutter; cold blue from the new player | Cherenkov blue, marble white, black |
| ch3 | gold drains out; the new player's light dominates | blue, steel, dying gold |
| outro | candles out; only the board and the new player glow | blue on black, a last ember |

## Shot list

### INTRO · 0–35.60 · A · "The gods' table"

| time | lyric | image | book / what the viewer must understand |
|---|---|---|---|
| 0–3.5 | (organ swell) | Black. One candle catches. The camera rises over the rim of an enormous round table, and the engraved planisphere of the Earth glows up from the dark. Around the table, six colossal masks hang in shadow behind six seats. Slate: `A FABLE · nothing like this ever happened`. | Ch. 1: "nothing like this ever happened, it being just a parable." Establishes a myth-game, not a religion. |
| 3.58 | *Imagine, just a fable, a game between gods.* | On "gods" the masks light one by one as their candles flare: tiger, redwood, scorpion, whale, bacteria colony, smallpox. Each mask's species stands as a sculpted piece on the board in front of it. | Each god sponsors a species. |
| 10.58 | *Every god backs a creature. Me? I backed the apes.* | On "Me?" a seventh seat, small and plain, at the edge. A hand with gold rings (the ape-god) sets down a tiny ape piece on the rim square `2,000,000 YEARS AGO`. Readable from the first frame: **this voice is that hand.** | The rapper is the hominid-god. |
| 15.74 | *It's going to take me a few more moves.* | The gold-ringed hand slides the ape piece one square along the spiral. | The parable's first line, word for word. |
| 19.24 | *But I think I've got this game in the bag.* | On "bag" the hand taps the table. Silence. | |
| 21.5–35.6 | (instrumental build) | **"A confused silence, as many gods looked over the gameboard trying to see what they had missed."** The masks lean in, one after another, peering down at the tiny piece. The camera orbits under their gaze; the board's light rakes their carved faces. End on a top-down of the whole board with the ape piece small at the rim. Title, small in the HUD: `No. 02 · AND YET`. | The gods see nothing to fear: no weapons. **This exact composition returns in the outro with us in their seats.** |

### VERSE 1 · 35.60–56.02 · B · "Every god has a weapon"
One line per bar. Each god's mask lights in its colour, and its piece shows its weapon with a small engraved tag.

| time | lyric | image |
|---|---|---|
| 35.88 | *Tiger-god got claws, redwood-god got height* | The tiger piece's bronze claws spring out (`CLAWS`). The redwood piece shoots up three times taller (`HEIGHT`). |
| 38.60 | *Scorpion-god got poison, and he's itching for a fight* | The scorpion's stinger arches and a venom drop glints (`POISON`). |
| 41.34 | *Whale-god got a brain the size of a pickup truck* | The whale piece's brain lights inside its body. A pickup-truck silhouette pops in beside it, then a small honest correction slides under: `(really ≈ 8 kg · 6× yours)`. The gag is obvious, and the fact is right. |
| 43.82 | *Bacteria-god been winning since the world was muck* | The colony creeps over the board's rim like frost (`PLAYING FOR 3.5 BILLION YEARS`). |
| 46.44 | *Then they look at my apes: no armor, no fangs, no stings* | Every mask turns to the tiny ape piece. A lens swings over it. The checklist ticks: `ARMOR ✗ · FANGS ✗ · STING ✗`. |
| 48.96 | *Skinny little primates, don't got any of the things* | An inventory card: `CLAWS 0 · SHELL 0 · POISON 0 · SIZE: SMALL`. |
| 51.50 | *Smallpox-god laughing, "I infect 'em and they die"* | The smallpox mask (a pocked lantern-virion) laughs. Its virion piece pulses and the ape piece sags. Tiny footnote: `artistic license: smallpox is only a few thousand years old`. |
| 54.30 | *I said "For now." The trick's the brain behind their eyes.* | On "For now" the gold-ringed hand taps the ape piece's head. Inside, the brain lights up as an engraved wiring diagram (`THE BRAIN`). |

### PRE-CHORUS · 56.02–68.80 · B · "The objection cards"
Each god slaps a card on the table, and each "(Said the …-god)" presses its wax seal onto it. The cards pile up around the tiny piece.

| time | lyric | card / seal |
|---|---|---|
| 56.98 / 58.92 | *"No claws? No fangs? That's a snack!" (Said the tiger-god)* | `NO CLAWS · NO FANGS · SNACK`, tiger seal |
| 59.60 / 61.40 | *"No sting? No shell? No comeback!" (Said the scorpion-god)* | `NO STING · NO SHELL · NO COMEBACK`, scorpion seal |
| 62.16 / 64.62 | *"Touch the sky? Baby, I'm three hundred feet!" (Said the redwood-god)* | `TOUCH THE SKY? · 300 FT`, redwood seal (the redwood piece towers over the camera) |
| 65.58 / 67.48 | *"Brains? I got none, and I've never been beat!" (Said the bacteria-god)* | `BRAINS: NONE · RECORD: UNBEATEN`, colony seal |

### CHORUS 1 · 68.80–89.26 · C · "AND YET"

| time | lyric | image |
|---|---|---|
| 69.80 | *AND YET!* | The gold-ringed hand slams the brass AND YET stamp. Every candle in the hall flares, the cards jump, and the camera kicks. |
| 70.42 | *No claws, no shell, no poison, AND YET!* | On "claws", "shell" and "poison" the matching cards flip in turn (backs: TOOLS / HOUSES / MEDICINE). The final AND YET stamps the pile. |
| 73.28 | *Tamed the fire, built the farms, and they ain't done yet* | The ape piece runs the spiral track. The held "Tamed" ignites a fire on the board's square. On "farms" fields spread across the map. On "done yet" iron and the first city lights appear, each step's year label shorter: `1,000,000 YA → 12,000 → 3,000 → …`. |
| 77.76 | *Walked on the moon with no rocket in their blood* | The redwood card `300 FT` flips to `THE MOON · 384,400 KM · 1969`. A Saturn V piece rises taller than the redwood. The Moon hangs over the table, and a footprint lands on "blood". |
| 80.10 | *AND YET!* | The second stamp. The ape piece reaches `NOW` at the centre. The masks recoil. |
| 80.84 | *(And yet, and yet)* | Echo stamps, smaller, on the scattered cards. |
| 82.7–89.3 | (choir tail) | The board blazes with city light. Slow push into the ape piece's head, into the brain's wiring, which becomes verse 2's first image. |

**CHORUS 2 · 112.30–122.55** (half length, runs into the bridge). Fast recap with the verse-1 cards:
- `I INFECT THEM` flips to `ERADICATED 1980`.
- `NOT THE BIGGEST BRAIN` flips to the wiring.
- The fire, farms and Moon flash past.
- On the last AND YET (123.52) the stamp lands, and every candle **gutters** at once. The bridge starts in near-dark.

**CHORUS 3 (final) · 153.32–173.85 · "The seat swap"**

| time | lyric | image |
|---|---|---|
| 154.16 | *Now we're the gods who laugh, and the comeback's the machine's* | The table turns. The new player of light now sits in the ape-god's small seat. The gold-ringed hand and human figures are now among the masks, on the skeptics' side. |
| 156.78 | *"It's just a chatbot." And yet* | A human hand slaps `JUST A CHATBOT`. On "And yet" a **blue light stamp** flips it, and the AI piece on the board grows a size. |
| 158.48 | *"It can't even draw hands." And yet* | `CAN'T EVEN DRAW HANDS` flips to a perfect five-fingered hand (callback to the bridge). |
| 160.22 | *"It's decades away, it's a bubble, it's a bet." And yet* | `DECADES AWAY · BUBBLE · BET` flips to the shrinking forecasts (Ch. 12): `2015: HUNDREDS OF YEARS · 2020: A FEW DECADES · 2025: A FEW YEARS`. |
| 164.52–176 | *AND YET!* (held ~10 s) | The great blue stamp descends slowly, held by the hand of light. The ape piece stands small at `NOW`, and the AI piece stands on the brighter spiral beyond it. The masks and the humans lean in. Cold, not a victory lap. |

### VERSE 2 · 89.26–112.30 · D · "How? Predict and steer"
The table becomes a bright engraved diagram: the ape-god explaining the trick.

| time | lyric | image | book |
|---|---|---|---|
| 90.12 | *It ain't the size, it's the wiring, it's the way that it's made* | A brass balance: the whale brain (`≈ 8 kg`) outweighs the human (`≈ 1.4 kg`). Then the human brain's wiring lights up, dense and fine, and it wins on "made". | "It's not all about size. The design…" |
| 92.76 | *Beaver builds a dam 'cause the genes wrote the trade* | A beaver piece builds a dam. Above it a DNA strand unspools a blueprint: `INSTRUCTIONS: BUILT IN`. | bees and beavers are born knowing |
| 95.34 | *Human sees the dam, figures out how it's done* | A human figure watches, and a dashed diagram of the dam draws itself in a thought frame: `LEARNED · NOT IN THE GENES`. | "we learned to make dams, without needing the knowledge built into our genes" |
| 97.90 | *Now we're damming up the rivers, now we're catching the sun* | A huge concrete dam and a power plant rise on the board; solar fields catch light. | power plants and space rockets no species builds |
| 100.46 | *Two moves, that's the game: predict and steer* | Two engraved tiles slam down: `PREDICT` and `STEER`. | intelligence = predicting + steering |
| 102.86 | *Predict: know the yellow light's about to appear* | A board-game town. A car approaches a traffic light, and a thought bubble shows **yellow before the light turns yellow**. When it does, `✓ scored against reality`. | the light turning yellow |
| 105.20 | *Steer: find the road to the airport, find the nerve for your hand* | Dozens of routes fan through the town's grid, mostly dead ends; one lights to `AIRPORT`. Then a dive down the driver's arm into the nerves of the hand on the wheel. | street-turns; nerve signals |
| 108.14 | *Zillion wrong twitches, you pick the right one. Understand?* | Thousands of ghost hands twitch wildly around the wheel, seizure-like, and collapse onto the **one** smooth turn on "right one". Counter: `1 IN A ZILLION`. | "one-in-a-zillion patterns of nerve impulses" |
| 110.98 | *THAT'S THE SPECIAL POWER!* | The choir hits. Engraved domains light across the board (chemistry, physics, medicine, rockets, mice in a maze) with the caption `PREDICT + STEER · ACROSS MORE OF THE WORLD THAN ANY OTHER ANIMAL`. | "That is our special power" (generality) |

### BRIDGE · 122.55–153.32 · E · "A new player pulls up a chair" (cold)

| time | lyric | image | book |
|---|---|---|---|
| 124.12 | *Now a new god pulls a chair up, and its piece is AI* | In the dark hall a chair scrapes in from nowhere. A figure made of light sits: faceless, a lattice of glowing threads, grown not built. Its piece is a small glowing block of datacenter. It sets it on the board on "AI". | the machine as the next player |
| 128.64 | *No claws, no shell, no body, just a brain. Sound like mine?* | The **same inventory card** the gods used on the ape slides over the AI piece: `CLAWS 0 · SHELL 0 · BODY 0 · BRAIN ✓`. On "Sound like mine?" the gold-ringed hand freezes mid-gesture. | the mirror |
| 133.66 | *And a computer chip ticks billions of times a second* | A chip's clock as a blur of light: `BILLIONS / SECOND`. | sheer speed |
| 136.32 | *Fast brain cell fires a hundred. Lowball the math, I reckon* | A neuron spikes slowly beside it: `100 / SECOND`. On "Lowball" the division writes itself: `1,000,000,000 ÷ 100 = 10,000,000`, then `÷ 1,000 (lowball: 1,000 chip steps per spike)`. | the book's handicap step, on screen |
| 139.34 | *Still ten thousand times quicker. To a mind like that* | `= 10,000× FASTER` stamps. | "at least 10,000 times faster" |
| 141.92 | *We're statues talkin' one word an hour, flat* | The human pieces and the gold-ringed hand freeze into marble statues. A speech bubble over a statue fills one letter at a time with a clock: `1 WORD / HOUR`. | humans "little more than statues" |
| 144.00 | *Copy-paste an Einstein, never gets old* | A glowing bust of Einstein is pasted, again and again, into a line that runs off into the dark: `GENIUS · COPIED ON DEMAND`. | "Einstein's genius died with him" |
| 146.42 | *Bigger memory, upgrades its own mind, breaks the mold* | A vault of light racks (`1,000× A BRAIN'S STORAGE`). The figure of light opens its own lattice, rewires a section, and a plaster mold around it cracks and falls away. | larger memories; self-rewriting |
| 149.18 | *AI drew six-finger hands, you laughed, you felt so strong* | A sketch of a six-fingered hand. The masks' laughter (they shake). A sign: `ILLUSTRATORS' JOBS ARE SAFE`. | 2021 generative art |
| 151.72 | *That's as dumb as it's ever gonna be. It won't be long.* | The hand redraws itself perfect, and the sign is quietly taken down. The No. 01 stamp pair lands: `HOW SOON: HARD CALL` / `WHERE IT ENDS: EASY CALL`. | "as shallow as AI will ever feel again"; "pathways are harder to predict than endpoints" |

### OUTRO · 173.85–209.8 · A · "Said the AI"

| time | lyric | image |
|---|---|---|
| 173.9–175.8 | (held chord fades) | The hall is dark. Only the board and the new player glow. |
| 175.84 | *It's going to take me a few more moves.* (the AI) | **Exact mirror of 15.74:** the hand of light slides the AI piece one square along the bright second spiral. |
| 178.04 / 181.4 | *But I think I've got this game in the bag.* | On "bag" the light hand taps the table. Silence. |
| 184–207 | (choir "ahh") | **Mirror of the intro's confused silence.** Now the humans lean in from the gods' seats, beside the old masks, peering at the board, trying to see what they missed. Slow crane up and away: the whole table, the candles out, one blue figure. End card: `AND YET · No. 02` / `IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL`. |
| 207.44 | *(Said the AI)* | A last whisper. The small nameplate at the new player's seat lights up: `AI`. Fade. |

## Read-along lyrics
Every sung word is on screen, word-synced (docs/09-lyrics.md). Each section's `lyrics()` places them inside its composition.
- **The rap** (verse 1, verse 2, the bridge) is low in the frame, in night serif or sans, clear of the board's focal area.
- **The choir taunts and AND YETs** use display type. Use `mode: 'quiet'` only when a card or stamp already shows the exact words.
- **The AI's outro** uses robot mono.
- **The backing "(Said the …-god)"** echoes under its line.

## Editability (CLAUDE.md directive 4, from the first line)
- **Every visible word** goes in `src/cinema/songs/andyet/copy.ts`, in your group, with a `src:` comment for facts.
- **Every hit** resolves through lyric-word lookups. Every lead or lag is a named constant at the top of the file.
- **Each section file** has a header listing its shots and lyric lines.
- **Shot table:** add your rows to `src/cinema/songs/andyet/EDIT.md` as you build.

## Don'ts (from the brief)
- **No real religion.** It's a board-game myth, and the masks are sculpted game-gods, not deities anyone worships.
- **Smallpox:** never captioned as two million years old.
- **No chrome robots or red eyes.** The new player is light.
- **The 10,000×:** never shown as a bare billion ÷ 100.
- **No date or countdown** for superintelligence.
- **No real living people:** not the chess champion, not lab CEOs. Einstein is fine.
- **Don't claim the book calls AI "not a bubble".** It makes no market argument.
- **Tone:**
  - The swagger is the humans', in the verses.
  - The bridge is genuinely cold.
  - The final chorus is not a human victory lap.
  - The animals are dignified.
