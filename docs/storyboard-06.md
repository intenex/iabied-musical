# Storyboard · No. 06 "Correct Nest" (Cinema, video id `nest-3d`)

**Read first:**
- `CLAUDE.md`, all four standing directives
- `docs/08-quality-bar.md` and `docs/img/bar/`
- `docs/07-cinema.md`, `docs/09-lyrics.md`, `docs/11-editing.md`
- `docs/10-book.md` and `docs/models.md`, which covers real 3D models and the `kit/models.ts` API
- the brief `docs/book/06-correct-nest.md`. Its line table maps an older lyric; the take sings the lyrics in `songs/06-correct-nest/lyrics.md`.
- **The book:** `ref/book/chapters/05-its-favorite-things.md`, read in full. The parable and the three paragraphs after it are the whole song.
  - Also Ch. 1's "predict and steer" passage, `01-humanitys-special-power.md`, which has the park-or-theatre example.
  - Also Ch. 2 for "grown from numbers".

**Take:** `songs/06-correct-nest/audio/take1.m4a`, an intimate indie folk duet at 80.4 BPM, running 4:07.
- **Voices:** a warm female storyteller opens it. The boy-bird (male) and the girl-bird (female) trade verses and join on the choruses. It ends in a hushed spoken exchange.
- **Score:** `src/videos/correct-nest/score.ts`
- **Timing:** `public/timing/correct-nest.json`, with 442/444 words located from the audio.
- **Hits key to the sung words by text**, never by bare seconds.

## The idea

A fable from Ch. 5. Far away live bird-like aliens who feel, deep down, that a nest is **correct** only if it holds a prime number of stones. Two young birds lie on a hill at night:
- **He** hopes the wisest minds among the stars must build correct nests too.
- **She** says most minds wouldn't care. Asked, they'd know at once that four is wrong, but **knowing isn't caring**. They're steering somewhere else.

**Smart is how you steer, not where you steer to.** Then the twist. The birds look across the sky at a small yellow star and its blue third world, where we are growing minds from numbers and hoping that, if they're smart enough, they'll love us. To the birds, that's exactly like hoping it would count stones.

**The look is moonlit realism.** Tender, quiet and luminous, like a nature film shot at night on another world:
- a grassy hilltop with real grass and stones;
- two real, bird-like aliens (a real bird model, its plumage given a subtle alien sheen);
- a breathtaking starfield: a Milky Way band, two small moons, the faint glow of the planet's horizon;
- dew, fireflies, crickets;
- shallow focus, big soft moonlight, warm points of light where nests glow.

It's the quiet song between Ice Cream and the war drums of No. 08. **No menace, no red.** The threat is indifference.

**Colour means something:**
- **Warm amber** marks a correct nest, our heart, our destination. A correct nest glows from inside like embers.
- **Cool grey ink** marks an incorrect nest.
- **Cherenkov blue (`#3D7BFF`)** belongs only to the mind grown from numbers on Earth (the bridge and the final chorus).

A first-time viewer must leave able to say four things:
1. The birds *feel* prime nests are right. To them, "correct" means both true and good.
2. Other minds could know exactly what the birds call correct and still not care. Knowing isn't caring.
3. **Smart is how you steer, not where you steer to.** Getting smarter sharpens your answers. It doesn't pick your destination: that's the heart.
4. That's us and AI. A mind grown from numbers won't build our nest (happy, free people) just because it's smart. It could be built to care, but nobody knows how.

## Recurring devices

1. **The mind-instrument (SMART throttle + WANTS compass).** This is the film's spine. Every mind in the sky carries one:
   - a small, real brass navigation instrument, like a ship's binnacle crossed with an astrolabe;
   - a throttle lever engraved `SMART` that pushes up and makes the mind's trail across the sky longer, straighter and brighter;
   - a compass needle engraved `WANTS` that points where the mind is headed.

   It's always the same object:
   - the birds' needle points at their warm star;
   - the alien minds' needles point off in their own directions and never twitch toward the birds' star;
   - the grown mind's instrument (bridge, final chorus) is built of blue light.

   **Owner:** builder C, `heroes/cn-compass.ts`.
2. **The nests.** Real smooth river stones, laid by beak.
   - A **correct** nest (2, 3, 5, 7, 11, 13 …) glows warm from inside.
   - An **incorrect** one (1, 4, 6, 8, 9, 10, 12 …) stays cool grey.
   - **The book lists 1 as incorrect:** never glow 1.
   - Nests can be built a stone at a time, and the stones can slide into a rectangle (the 91 → 7 × 13 moment).

   **Owner:** builder A, `heroes/cn-nest.ts`.
3. **The mathematician's margin notes.** The birds never think in maths: the book says it would feel awful to them, like putting a price on a life. So the numbers appear only as a human's fine hairline notes, in Martian Mono, at the edge of frame: `7 ✓`, `4 = 2 × 2 ✗`, `91 = 7 × 13`, `(primes)`. They explain the joke without the birds ever doing sums.
4. **"Right" is double.** In the book, "correct" works like our word "right": it's used for facts (2 + 2 = 4) and for good deeds (saving a child from a fire). The engraved word `RIGHT` appears with two footnotes, once in v1, so viewers feel why the analogy stings.

## Realism (the user's standing note)

Creatures use **real 3D models**: see `docs/models.md` and `kit/models.ts`.
- **The birds** are a real bird model. A realistic rigged songbird with idle, peck and flight animations has been requested; until it lands, builder A's `cn-birds.ts` API stands in with a placeholder.
  - They're aliens: "they looked a bit like birds, thought a bit like humans". Give them a subtle sheen in the plumage, and tell the two apart (his warmer, hers cooler). Never draw them as humans or robots.
- **Stones, grass, the hill and the instruments** are procedural and must read as real materials: wet river stone, dewy grass, aged brass.
- **Earth** in the bridge reuses `heroes/planet.ts` (No. 01's Earth), adapted to the day side.
- **The grown mind** is No. 03's lattice of weights (Cherenkov), never a robot.

## Ownership (five builders)

| builder | sections | owns (heroes) | spans on screen |
|---|---|---|---|
| **A** | intro, outro | `heroes/cn-world.ts`: the hill at night, with real grass, stones, fireflies, the alien sky (Milky Way band, two moons, horizon glow) and the moonlight rig; `heroes/cn-birds.ts`: the two bird-aliens from the real model, with poses (lie side by side, sit, point with a wing, lift off, fly, land, nuzzle) and plumage tints; `heroes/cn-nest.ts`: the stone nests (count, build stone by stone, glow correct/incorrect, slide into a grid) | intro 0–31.5 · outro 228.5–247.2 |
| **B** | v1, v2 | the sky as worlds: stars resolving into worlds, star-nests, the star-sized nest of septillions; the alien minds and their strange, unnest-like worlds; the "ask them" answer | v1 31.5–55.5 · v2 55.5–79.2 |
| **C** | ch1, ch2, ch3 (one module, per-id state) | `heroes/cn-compass.ts`: the mind-instrument (brass and its blue-light variant), the trails, the two same-engine arrows to two destinations | ch1 79.2–100.5 · ch2 144.9–166.2 · ch3 205.7–228.9 |
| **D** | v3 | the 91 nest and its 7 × 13 grid; history's nests growing; the two birds parting (river and home); the flock of compasses converging | 100.5–144.9 |
| **E** | bridge | the flight across the sky to the yellow star and Earth; the datacenter; the grown lattice and its blue instrument; the hope; the human city constellation; "if they knew how" | 166.2–205.7 |

**Spans are approximate.** Confirm them with the clock and `sectionAt` in `video.ts` (pull-in and hold-back).

**Shared heroes publish a documented API in their header within the first hour.** Commit early, then refine behind the same API:
- the world, the birds and the nests (A) are used by everyone;
- the instrument (C) is used by B, D and E.

## Colour and light arc

| section | look |
|---|---|
| intro | black, crickets; one faraway star; the camera drifts down to a night world; moonlight finds the hill; nests light warm one by one |
| v1 | the two birds on their backs in the grass; the Milky Way overhead; warm star-nests |
| v2 | the same sky, colder: the stars become other minds and other worlds, beautiful and indifferent |
| choruses | the instrument in macro, brass in moonlight; trails of light drawn across the whole sky |
| v3 | memory: a festival of nests in the valley (the 91 nest); a windy sky; the flock |
| bridge | the long flight: the yellow star, the blue world, a datacenter's cold light, the blue lattice; then a warm city of people, and a blue pattern that doesn't fit |
| ch3 | full sky, full strings: the blue trail crosses everything and never touches the warm constellation |
| outro | the two birds again, smaller; the little yellow star twinkling; crickets |

## Shot list (aligned times)

### INTRO · 0–31.5 · A · "Once, around a faraway star"
| time | words | image | book |
|---|---|---|---|
| 0–4.58 | (crickets, guitar) | Black, then one faraway star. A slow drift down through thin cloud to a night world. Two small moons. | "so far away from Earth that no message we sent … could ever reach them" |
| 4.58–10.13 | *Once, around a faraway star, there lived a people of birds.* | On "birds" a flock crosses the larger moon in silhouette and settles on a hill of long grass. | "they looked a bit like birds, thought a bit like humans" |
| 11.62–16.19 | *And the birds believed a nest was only right if it held a prime number of stones.* | A bird lays a smooth stone into a nest. A margin note in fine mono: `(primes)`. On "right" the nest glows warm. | the Correct-Nest aliens; the mathematician's theory |
| 18.34–21.18 | *Two. Three. Five. Seven. Never four. Never six.* | A row of nests along the ridge. **One lights per spoken number**: 2, 3, 5, 7 glow warm, each with a soft click. On "four" and "six" those nests stay grey, with a tiny `✗` in the margin. | "2, 3, 5, 7, and 11 were all deemed … correct. 1, 4, 6, 8, 9, and 10 … incorrect" |
| 22.96–28.61 | *To a bird, that wasn't a rule. It just felt... correct.* | A bird nestles into its seven-stone nest. On "correct" it glows like a hearth. Title: `CORRECT NEST` · `No. 06`. | "a right number of stones in a nest just felt correct" |

### VERSE 1 · 31.5–55.5 · B · "Surely the wisest minds…" (the boy-bird)
| time | lyric | image | book |
|---|---|---|---|
| 31.92 | *Lying on the hill with you, counting up the stars* | The two birds lie on their backs in the grass, wings just touching, looking up. A crane up over them to the sky. | "one night they lay upon a hill, staring up at a starry sky, talking of philosophy" |
| 37.90 | *Every one's a world out there with wiser minds than ours* | Push into the sky. Stars resolve into worlds, each faintly carrying a mind-instrument (C's hero), its needle pointing. | the boy imagines aliens "at the absolute possible heights of technology and civilization" |
| 43.38 | *Two and three and five and seven, eleven's right and true* | Star-nests light warm, **one per sung number**: 2, 3, 5, 7, 11. On "right and true" the double word appears: `RIGHT` ¹ `2 + 2 = 4` ² a tiny figure lifting a child from a fire. | "right" for facts and for good deeds |
| 49.62 | *Surely all the wisest minds up there must build them too* | The boy's dream: a vast nest built around a whole star, septillions of stones. Margin: `SEPTILLIONS · CORRECT?` | "nests as large as stars, containing septillions of stones" |

### VERSE 2 · 55.5–79.2 · B · "Knowing isn't caring" (the girl-bird)
| time | lyric | image | book |
|---|---|---|---|
| 55.74 | *Oh, I think the sky is full of minds that never cared* | She turns her head to him. The sky cools: every world's instrument needle points somewhere of its own, none toward the warm star. | "correct nests are an extremely rare thing for intelligent aliens to end up caring about" |
| 61.45 | *Never counted stones at all, just built their lives up there* | Alien worlds with beautiful, strange structures (rings, spirals, lattices, oceans), nothing nest-like. | "I'd be surprised if most aliens are birds with nests at all" |
| 67.44 | *Ask them, and they'd know at once that four's the wrong amount* | A small four-stone nest floats up to one alien mind. It answers **instantly**, with a crisp tag: `4 = 2 × 2 · INCORRECT ✓`. | "If the aliens asked themselves that question, they'd know the answer in an instant" |
| 73.40 | *Knowing's not the same as caring. They just don't care to count.* | Its needle doesn't twitch. The tag reads `KNOWS ✓ · CARES ✗` (No. 05's KNOW/CARE). | "That's not the same as the aliens caring" |

### CHORUS (×3) · C · "Smart is how you steer"
| lyric | image |
|---|---|
| *Smart is how you steer* | Macro on the brass instrument. The `SMART` throttle pushes up, and across the sky its mind's trail grows longer, straighter and brighter. |
| *It's not where you steer to* | The `WANTS` needle holds perfectly still. The engine got stronger; the heading didn't change. |
| *They could name the nest we'd call correct* | An alien mind draws a perfect correct nest (11 warm stones) in light, so it **knows** our answer… |
| *And never build it for you* | …then sweeps it aside and goes on building its own strange structure. |
| *They're not aiming where we're aiming / They were never aiming here* | Two identical arrows of light (same engine, same skill) leave one point. One curves to a warm star labelled `OUR NEST`; the other goes somewhere unlabelled. Margin: `SAME SMART · DIFFERENT WANTS`. |
| *Oh, they're not aiming where we're aiming / Never here* | Pull back: the birds' hill is a tiny warm point, far from every trail in the sky. |

- **ch1** is the pure argument, with alien minds.
- **ch2:** the drums enter. The flock and many minds, a sky full of trails.
- **ch3:** the grown mind's **blue** instrument. Its throttle goes to maximum and its trail crosses the whole sky, never touching the warm human constellation from the bridge. The birds' needle stays on their eleven. No. 01's verdict chip flashes once: `WILL IT CARE BY DEFAULT? · EASY CALL: NO` (the book: "an easy call", like the lottery ticket).

### VERSE 3 · 100.5–144.9 · D · "Wisdom sharpens the answer"
| time | lyric | image | book |
|---|---|---|---|
| 103.16 | *But look how far we've come, love, ninety-one once fooled us all* | Memory: a festival of nests in the valley. A grand nest of 91 stones glows warm, admired by a crowd of birds. | 91, "the sort of devilish lie that could fool a lot of innocent people" |
| 109.08 | *Till someone laid out seven rows of thirteen, wall to wall* | A wise old bird lays the stones out: they slide into **7 rows × 13**, the rows counted off. The glow drains to grey. Margin: `91 = 7 × 13`. | "laid out a rectangle of 7 pebbles by 13 pebbles" |
| 114.78 | *Every age we're getting wiser, won't the wise ones end up here?* | The birds' own instrument: the throttle rises through their history as the nests grow bigger and more correct. The needle stays locked on the same warm star. | "as our species … grows in intelligence and power … nicer nests with ever-larger numbers of agreed-upon correct stones" |
| 120.66 | *Two clever birds can read the winds the same, and still they part* | Two birds lift off together into the same wind. Wind streaks are drawn, and one forecast tag reads `SAME FORECAST`. | Ch. 1: smarter people agree about predictions (the traffic) |
| 126.90 | *One flies off to the river, one flies home. Smart's not the heart.* | They part, one toward a river glinting in moonlight, one toward a lit nest at home. Tags: `RIVER` · `HOME`. | Ch. 1: one drives to the park, the other the theatre |
| 132.80 | *We agree on nests because we hatched with the same hearts inside* | A flock of small compasses, jittery at first, settles one by one onto the same warm star: the same north. | "shared genes that construct similar brains … similar emotions" |
| 138.74 | *Wisdom sharpens up the answer. It's the heart that picks the side.* | On "Wisdom" a blurry answer snaps sharp (the throttle). On "heart" the needle points (the compass). | "we arrived at improved answers to our shared inner questions" |

### BRIDGE · 166.2–205.7 · E · "See that little yellow star?"
| time | lyric | image | book |
|---|---|---|---|
| 168.60 | *See that little yellow star? The blue world, number three?* | The boy-bird points with a wing. The camera flies across the sky to a small yellow star, then its third planet, Earth (day side, blue). Margin: `A YELLOW STAR · PLANET 3`. | the song's twist |
| 174.38 | *They're growing minds from numbers there, as smart as minds can be* | Down to a datacenter's cold light. Inside, No. 03's lattice of weights grows in Cherenkov blue, and its blue instrument's throttle rises. | Ch. 2: grown, not crafted |
| 180.58 | *And they're hoping if it's smart enough, it's bound to love them too* | Small warm lights rise from the city like wishes toward the blue mind. | the hope the book answers |
| 186.22 | *Oh, love. That's just like hoping it would count the stones like you.* | The blue needle swings away, unlabelled. Tag: `HOPING IT'LL CARE ≈ HOPING IT'LL COUNT STONES`. | "most powerful artificial intelligences … would not choose to build a future full of happy, free people" |
| 193.48 | *Their nest is happy people, free and loved and safe at home* | The stars re-form into a warm constellation of a city of people (homes, families, light), glowing like a correct nest. The blue mind's pattern overlays it and doesn't match. | our "correct nest" |
| 198.38 | *Can't they teach it?* | Back to the boy's face, hopeful. | |
| 200.12 | *If they knew how. But they don't. They're on their own.* | Tag: `IT COULD BE BUILT TO CARE · NOBODY KNOWS HOW`. The little blue world alone in the dark. | Ch. 5: a mind could value joy if carefully crafted to; Ch. 2 and Ch. 11: nobody knows how |

### OUTRO · 228.5–247.2 · A · "I hope so"
| time | words | image |
|---|---|---|
| 228.5–230.9 | (strings fade) | Back on the hill. The two birds lie in the grass, smaller now in a wide frame, the little yellow star above them. |
| 230.94 | *Do you think they'll figure it out in time?* | He turns to her. |
| 234.76 | *...I hope so.* | She rests her head against his. |
| 235.3–247.2 | (crickets) | Slow pull back. The yellow star twinkles. End card `CORRECT NEST · No. 06` / `IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL`, plus the model credits (`credits([...ids])`). |

## Lyric looks (defaults; each section tunes its own `lyrics()`)
- Verses: Fraunces italic, low.
- Choruses: the duet in display caps, with a soft pulse.
- Spoken lines: quiet and centred.
- On light or busy skies, use the night theme with its scrim.

## Callbacks
- **No. 01:** EASY CALL.
- **No. 02:** predict and steer.
- **No. 03:** the grown lattice; "could name the nest … never build it" is the cousin of "talks friendly, isn't friendly".
- **No. 05:** KNOWS ✓ · CARES ✗.
- **Forward:** No. 07's billionaire and the stone piles.

## Don'ts (from the brief)
- **Don't make the aliens stupid.** They'd spot a four-stone nest in an instant; that's the point.
- **No villains, no menace, no red.**
- **Not a relativism song.** 91 really is 7 × 13. Wisdom sharpens answers; it doesn't pick the question.
- **Never say an AI *can't* care.** It won't by default, and nobody knows how to build one that does.
- **No robots, no eyes snapping open.**
- **The birds never do sums or say "prime".** The maths lives in the margins.
- **No death imagery.** That belongs to No. 07.
