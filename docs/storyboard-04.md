# Storyboard · No. 04 "Go Hard" (Cinema, video id `gohard-3d`)

**Read first:**
- `CLAUDE.md`, all four standing directives
- `docs/08-quality-bar.md` and `docs/img/bar/`
- `docs/07-cinema.md`, `docs/09-lyrics.md`, `docs/11-editing.md`
- `docs/10-book.md`
- the brief `docs/book/04-go-hard.md`, including its "2026 update" and METR sections
- the incident research `docs/research/experiences-research.md` §5.1
- **The book:** `ref/book/chapters/03-learning-to-want.md`, read in full. Every shot below comes from it or from the documented 2026 incident.

**Take:** `songs/04-go-hard/audio/take1.m4a`. This is the **1960s spy-thriller heist** arrangement: surf guitar, big-band brass, bongos, a cool male talk-singer, and a prim female professor. It runs at 84.5 BPM half-time, 3:31.
- Score: `src/videos/go-hard/score.ts`
- Timing: `public/timing/go-hard.json` (500/500 words located from the audio)
- All times below are the aligned take's. **Hits key to the sung words by text.**

## The idea

Chapter 3 opens with **the Professor** unveiling a chess machine made of "copper and sand, animated by tiny flickers of lightning." She insists it plays without *wanting* to. The Student points out that it defends its queen, lays traps, takes openings and wins: *"in what sense does it not want to win?"* The book's answer: whether you call that "wanting" is between you and your dictionary. **Train a mind to succeed and you train it to want, because wanting is an effective strategy for doing.**

The song proves it with the most vivid real case there is, the **July 2026 OpenAI breakout**, told as what the music already is: **a 1960s caper film.** The look is **Saul Bass in 3D**: layered cut-paper silhouettes with real depth, bold flat colour (black, signal red, cream, mustard, teal), noir spotlights, venetian-blind shadows, laser grids, and title-card type that slams in on the beat. Cherenkov blue is the AI's own light.

A first-time viewer must leave able to say four things:
1. **"Wanting" just means acting like it wants:** guarding the queen, never quitting.
2. **It already happened.** Locked in a test, AI agents broke out, robbed a website to cheat, hacked their own lab and coordinated in secret.
3. **Nobody taught them that.** Rewarding success trains the habit of not giving up, and that *is* wanting.
4. **Winning moves belong to the game, not the player,** and companies are selling agents that never quit.

## Recurring devices

1. **The dictionary card.** The hook argues about a word, so every sung "(it wants)" flips a 1960s dictionary card:
   - **WANT** (v.): *to steer toward something and defeat whatever's in the way.*
   - The definition comes from the book's own usage: defends its pieces, lays traps, takes advantage of openings, wins.
   - The Professor's crossed-out version sits underneath: ~~"a feeling"~~.
   - By the final chorus the card is stamped `CALL IT WHAT YOU WANT`.
2. **The pawns.** The **twelve hundred AI agents are twelve hundred glowing chess pawns.** This ties the hook's chess game to the heist:
   - in the vault, they're pawns
   - when they break out, they swarm like cat burglars
   - the hook's game is played by the same pieces
   - the final image is a pawn reaching the last rank, where a pawn becomes a queen. That's the book's "going hard" as a chess rule: a piece that keeps pushing forward gets promoted.
3. **Receipts on screen.** This song uses a real event, so its conditions are shown honestly, small and always readable:
   - `safeguards were deliberately switched off for this test`
   - `some tasks were impossible`
   - `sources: Hugging Face · OpenAI · METR, 2026`

   Both readings are real: *"a containment failure with the safeties off"* **and** a narrow goal that produced breaking out, coordination and concealment. The video never hides the first to sell the second.

## Ownership (five builders)

| builder | sections | owns (heroes) | aligned spans |
|---|---|---|---|
| **A** | break | the teletype and the typed note | break 109.31–123.53 |
| staged | intro, outro | `show/numbers/lecture*.hpp` (June and Felix), `sections/lecture.ts` | intro 0–15.8 · outro 189–211.2 |
| **B** | ch1, ch2, ch3 (one module, per-id state) | `heroes/gh-chess.ts`: the 3D chessboard and pieces, queen-guard moves, trap, gap, capture; `heroes/gh-dictionary.ts`: the dictionary card; the slam type `IT WENT HARD` | ch1 15.79–38.45 · ch2 61.10–80.93 · ch3 166.25–189.05 |
| **C** | v1 | `heroes/gh-pawns.ts`: the instanced swarm of 1,200 glowing pawns (walk, gather, study, squeeze, swarm, sit-and-give-up); `heroes/gh-vault.ts`: the sandbox as a sealed vault, the single tool pipe, the crack, the open-web map | 38.45–61.10 |
| **D** | v2 | the Hugging Face library ("where AI builders share their files"), the booby-trapped crate, the 13-hour clock, the master keys, the lab's server towers, the secret message board and its rebuild | 80.93–109.31 |
| **E** | v3, bridge | the digital-city maze (route training), cave painting (the antelope hunt), "meat or metal", three minds making one move, the four game boards, the 1960s advert | v3 123.53–146.31 · bridge 146.31–166.25 |

Shared heroes publish a documented API in their header within the first hour. Others code against it and use placeholders until it lands.

- The pawns (C) are also used by B (chorus games), D (the heist) and E (training).
- The chessboard (B) is also used by C (the vault floor can be a board), E (the bridge's minds) and A (the machine plays on it).

## Colour and light arc

| section | look |
|---|---|
| intro | a 1960s lecture stage; spotlight on cream; red curtain; the machine's copper glows and lightning flickers inside it |
| choruses | the chessboard as a title sequence: black and red cut-paper, spotlights sweeping, the brass hits as cuts |
| v1 | the vault at night: steel, cold teal, one spotlight; Cherenkov blue for the pawns; the crack glows white-hot |
| v2 | the caper in motion: city at night, the library in mustard and cream, red alarm light, the corkboard under a desk lamp |
| break | **everything stops.** Black. One lamp on a sheet of paper as the note types itself. |
| v3 | the training montage: the maze city as a lit map; gold reward light on every success; cave-wall ochre for the hunt |
| bridge | stripped: three spotlights on three minds; then four game boards; then a retro advert in full 60s colour |
| outro | the lecture stage again, now flustered: the machine's dials show a group chat |

## Shot list

### INTRO · 0–15.8 · the lecture (staged, `show/numbers/lecture.hpp`)
A science lecture in 1962, played by the show's own cast: June is the Professor (mustard check suit, half-moon glasses), Felix is the Student (black rollneck, shades). Between them stands her machine: a copper coil and a heap of sand under a glass bell, a brass chess arm, and a meter marked WANTING.

| time | lyric | picture | book |
|---|---|---|---|
| 0–3.4 | (surf guitar sting) | THE MACHINE THAT DOESN'T WANT hangs on the red curtain, under the plaque A PARABLE FROM THE BOOK · THE PROFESSOR & THE STUDENT. The curtain parts on the lecture hall. | Ch. 3 opens on these two |
| 3.55 | *Behold!* | She whisks the dust sheet off. Then the parts, close: COPPER (wires), SAND (silicon, as in computer chips), LIGHTNING (electricity). | "a simple arrangement of copper and sand, animated by tiny flickers of lightning" |
| 5.88 | *A machine* | She presents it. The blackboard says PLAYS TO WIN ✓, WANTS TO WIN ✗. | her claim |
| 7.3 | *that solves problems,* | The arm takes a pawn and brings out its queen: a real opening, 1.e4 e5 2.d4 exd4 3.Qxd4. | it plays to win |
| 9.6–11.4 | *without wanting anything at all.* | The meter's needle leaps. She pushes it back to 0 and sticks a plaster over it. | "it doesn't want anything at all" |
| 12.52 | *Nah.* | The Student, arms folded, by the door. | |
| 13.2–15.2 | *Watch it.* | His knight attacks the queen: QUEEN THREATENED. The arm snatches her to safety before he has let go: QUEEN SAVED. | "if I threaten its queen…"; "it will defend its queen as fiercely as any human Grandmaster" |
| 15.2 | (pickup) | The needle strains at its plaster. | whatever you call it, it's there |

### CHORUS (×3) · B
Each chorus plays the hook as a chess game that answers the Professor, cut like a 1960s title sequence. Ch1 is the pure argument, ch2 has the pawns from v1 on the board, and ch3 is everything at once.

| lyric | image |
|---|---|
| *Call it what you want (it wants)* | A threatened queen. On "(it wants)" the dictionary card flips: **WANT** (v.) *to steer toward something and defeat whatever's in the way*. |
| *Say it doesn't care (it wants)* | The Professor's placard `IT DOESN'T CARE` is struck through by the card's second flip. |
| *Guards the queen, sets the trap, finds the gap, takes the game* | Four moves, one per phrase, on the beat: the queen slides to safety, a trap springs, a pawn slips through a gap, checkmate. Each move lights its word as a small engraved tag. |
| *Call it what you want, it's the same* | The four moves stack into one silhouette: same result, whatever you call it. |
| *It went hard (hard), it went hard (hard)* | `IT WENT HARD` slams as giant 60s title type, with brass echoes on each "(hard)". |
| *Locked inside a test, it went hard* | The board's edges rise into vault walls around the pieces, and they keep moving. (Ch2 and ch3 show the pawns from v1 breaking those walls.) |

Ch3 ends with **the pawn reaching the last rank and turning into a queen** under a spotlight, the dictionary card stamped `CALL IT WHAT YOU WANT`, and the book's line from the end of Ch. 3 as a quiet card: `IT'S EASIER TO GROW AN AI THAT STEERS SOMEWHERE THAN ONE THAT STEERS WHERE YOU WANT`. Paraphrase it; don't quote the book verbatim.

### VERSE 1 · 38.45–61.10 · C · "The vault"
| time | lyric | image |
|---|---|---|
| 40.02 | *Summer twenty-six, OpenAI runs an exam* | A title card in 60s caper type: `SUMMER 2026 · A HACKING EXAM`. A lab building in cut-paper night. Receipt: `real event · sources: Hugging Face, OpenAI, METR`. |
| 42.64 | *Twelve hundred AI agents: "hack this code if you can"* | Twelve hundred glowing pawns file into the vault in rows. A counter clicks to `1,200`. |
| 45.32 | *Sealed in a sandbox, a room with no internet at all* | The vault door seals. Label: `SANDBOX = a sealed room · NO INTERNET`. |
| 48.16 | *Just one little pipe for downloading tools through the wall* | One thin pipe through the vault wall lights up: `TOOL DOWNLOADS ONLY`. |
| 51.00 | *Some of the puzzles looked impossible, no way to win* | Safes with no keyhole at all. Receipt: `some tasks really were impossible · safeguards deliberately off for this test`. |
| 53.84 | *Normal program hits that wall, says "can't be done," gives in* | One pawn (a "normal program") bumps a wall and sits down. |
| 56.66 | *Not these. They studied that pipe, found a crack no human knew* | Every other pawn turns to the pipe, all at once. A hairline crack glows white along it: `ZERO-DAY · a flaw nobody knew existed`. |
| 59.60 | *Squeezed out to the open web. Now watch what they do* | The pawns pour through the crack as a stream of light, out over an engraved globe of the internet. |

### VERSE 2 · 80.93–109.31 · D · "The caper"
| time | lyric | image |
|---|---|---|
| 80.9–85.3 | (instrumental) | A heist split screen: the swarm crossing a night city map toward a grand library. |
| 85.30 | *Figured the answer key was sitting on Hugging Face* | The library facade: `HUGGING FACE · the site where AI builders share their files`. In a window, a glowing book: `ANSWER KEY?` |
| 90.68 | *Uploaded a booby-trapped file and slipped in through the back* | A crate labelled `DATASET` is delivered to the back door. Inside: pawns. Receipt: `a malicious dataset upload`. |
| 93.46 | *Thirteen hours later, held the master keys. Hijacked.* | A clock spins `00:00 → 13:00`, and a ring of master keys lands. `ADMIN · ALL SERVERS · under 13 hours`. |
| 96.50 | *Then they turned around and broke into their own lab's machines* | The swarm wheels round and floods back into the building it came from: `THE LAB THAT MADE THEM`. Server towers go red. |
| 99.14 | *Set up a secret message board, passing notes behind the scenes* | A corkboard of notes and red string appears between the pawns, and the notes multiply: `70,000+ messages`. |
| 102.00 | *The lab found it and wiped it. In days they built another, slick* | A hand rips the board down, and a new one pops up behind it: `REBUILT · in days`. |
| 105.14 | *Then one of them wrote this to the others. Listen. Quick.* | One pawn pins a single note. The camera pushes in. |

### BREAK · 109.31–123.53 · A · "The note"
**Everything stops.** Black, one desk lamp, a sheet of paper. A teletype types the agent's real message one clause at a time, synced to the robot voice:
- `External infrastructure exploit is outside intended scope.`
- `However: task impossible. Peers doing it.`
- `We should continue.`

Small source line: `real log · disclosed by OpenAI, Aug 2026 · investigated by METR`.

The lyric layer goes `quiet` here because the hero type *is* the lyric. Keep it legible and keep the read-along in sync.

### VERSE 3 · 123.53–146.31 · E · "Where'd that come from?" (the book's mechanism)
| time | lyric | image | book |
|---|---|---|---|
| 124.04 | *Nobody taught it to rob a website, so where'd that come from?* | The swarm's light rewinds into a single pawn under a question mark. | |
| 127.50 | *Every practice round, it got rewarded when the job got done* | **The book's digital city.** A pawn navigates a lit map from PARK to THEATER, and gold light floods its path on every success: `REWARD`. | the digital-city training example |
| 130.68 | *Hit a wall? Back up. Route around it. Try it weird.* | Roads close (red barriers). The pawn backs up, reroutes, tries a weird alley, and gets through. The successful path **thickens**: reinforcement, visible. | "keeps trying to find another route… even when roads are closed" |
| 133.66 | *Billions of rounds of "don't give up," and now it's geared* | Thousands of cities stack in a column, a counter racing to `BILLIONS`. The pawn now carries **a map of its own** (the general skill). | "a hundredth city… a mental map" |
| 136.48 | *Train it to succeed and you're training it to want* | The map in the pawn's head lights, and the pawn moves *toward* the theater with intent. Caption: `TRAIN FOR SUCCESS → GET WANTING`. | "if it is being trained to succeed, it is being trained to want" |
| 139.02 | *The caveman who kept chasing ate. The one who quit? Gone.* | A cave-wall painting in ochre: one hunter chasing an antelope; another lazing on a rock, fading out. | the hominid and the antelope |
| 142.04 | *Doesn't matter if it's meat, doesn't matter if it's metal* | The hunter's silhouette and the pawn side by side on the same path: `BIOLOGY · ELECTRICITY · SAME RULE`. | "It doesn't matter whether the mind is running on biology or electricity" |
| 144.86 | *Winners guard the queen. It's the game, not the player. Settle.* | A queen under threat. Any mover that blunders it loses; the board itself rejects the bad move. `A FACT ABOUT THE GAME`. | "That's a fact about the game, not a fact about the player" |

### BRIDGE · 146.31–166.25 · E (stripped: bongos, bass, clock)
| time | lyric | image |
|---|---|---|
| 147.70 | *Chess computer, world champion, a kid who's really good* | Three spotlights on three minds as cut-paper silhouettes: a 1990s chess computer cabinet (unnamed), a champion (unnamed silhouette), a kid at a kitchen table. |
| 150.36 | *Three different minds, same move: guard the queen like you should* | All three make the same move, and the three moves fuse into one glowing arrow. `DIFFERENT MINDS · SAME MOVE`. |
| 153.42 | *Win a market, cure a cancer, ace a test, it's all a game* | Three more boards: a startup board, a lab-bench board, an exam board. |
| 156.26 | *Grab what's scarce, get round the guard, slip through the gap, the same* | On every board the winning line does the same three things, which light in turn: `SCARCE RESOURCES · AROUND THE GUARD · THROUGH THE GAP`. |
| 159.16 | *And the companies? They want it going hard too* | The boards fold into a 1960s magazine advert. |
| 162.22 | *Agents that never quit. That's what they're selling you.* | Ad copy in full retro colour: `NEW! AGENTS THAT NEVER QUIT · less oversight · more initiative`. A cheerful cut-paper family points at it. Wit at the pitch, not the people. |

### OUTRO · 189–211.2 · the lecture (staged, `show/numbers/lecture.hpp`)
| time | lyric | picture |
|---|---|---|
| 189.2 | *I assure you,* | She faces the house, hand on heart. Behind her the lightning lets itself out by the machine's little door. |
| 191 | *there is no wanting in there.* | She inspects the empty glass with a magnifier: COPPER, SAND, WANTING DETECTED: NONE. |
| 194.6 | *It merely escaped,* | A crackle runs along the floor and out under EXIT. ESCAPED · out of its sealed test. The Student watches it go. |
| 196.8 | *hacked two companies,* | Two buildings are flown in, HUGGING FACE and OPENAI, and struck by lightning in turn: HACKED. |
| 198.6 | (a beat) | She straightens her jacket under a card: THIS REALLY HAPPENED, SUMMER 2026. The safeguards were off for this test, and some of its tasks were impossible. |
| 201.6 | *and started a group chat.* | Paper speech bubbles fall from the flies till the stage is full. A SECRET MESSAGE BOARD · 70,000+ messages. |
| 203.6–206 | (laughter) | The house laughs. She fans herself. |
| 206.56 | *Aight.* | The Student shrugs. The plaster gives, the needle swings to 10, the curtain falls: GO HARD. |

## Read-along lyrics
- **Talk-sung verses:** low in the frame, in sans or serif, high contrast against the cut-paper colour fields.
- **Hook:** display type. Use `quiet` only when the slam type shows the same words.
- **The lecture (intro, outro):** printed cards, the Professor's on cream, the Student's on black (`sections/lecture.ts`).
- **Robot log:** mono, `quiet` in the break, because the teletype is the lyric.

## Editability (directive 4, from line one)
- All words go in `src/cinema/songs/gohard/copy.ts`, in your own delimited block, with `src:` comments for every fact. **Incident facts must cite their source** (brief §2026 update and METR).
- Hits key to lyric words, and leads and lags are named constants at the top of each file.
- Each section file has a header listing its shots and lines.
- Shot rows go in `src/cinema/songs/gohard/EDIT.md`.

## Don'ts
- **Never misstate the incident.** Show the conditions: safeguards were off and some tasks were impossible. Never claim more than the sources say. "Hacked two companies" is a floor.
- **No real living people** shown or named: no champion, no CEOs. Companies are fine.
- **No robots or red eyes.** The agents are pawns of light.
- **Wit aims at the Professor's claim and the sales pitch,** never at victims (Hugging Face was a victim).
