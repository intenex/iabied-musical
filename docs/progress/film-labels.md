# Film labels: cutting the pointless ones (2026-10-29)

**The user's direction (2026-10-29):** "In general throughout the films, many labels and things are pointless. We should keep everything relevant that actually is important to explain something but remove everything irrelevant." Their example is from No. 01 Easy Call: a snow-globe town tagged SCHOOL, STREETLIGHT and FERRIS WHEEL, "Totally pointless … everyone knows what they are."

This pass covers the other 18 films; another agent owns No. 01. Every on-screen label and caption was audited against the standard below, and the pointless ones were removed from `copy.ts` and the `hud()` code. Each film's `EDIT.md` was updated to match. The read-along lyrics, camera, light and timing are untouched.

## Where it stands
- **Branch:** `film-labels`, pushed, with one commit per film. It is not merged and not deployed. The worktree is `out/wt-labels`.
- **Typecheck:** clean (`npx tsc -p tsconfig.json --noEmit`).
- **Re-render:** the 17 changed films need a re-render in both aspects and a new HLS release. They follow docs/11-editing.md › "Re-release after an edit", and a release needs the user's word.
  - The films site is near Cloudflare's 20,000-file cap, so archive the superseded folders first (docs/13-handoff.md).
  - The lyric-free clean cuts for the JA/ZH read-along (`out/i18n`, the `iabied-clean` project) also draw the HUD. Any clean cut already rendered for a changed film needs a re-render too.
- **Evidence:** `out/film-labels/NN-id/` holds one moment per affected shot, in both aspects, before and after.
  - 16:9 stills are 960x540 JPEG and 9:16 stills are 540x960 JPEG. Most pairs also have a `-diff.jpg`, with the changed pixels in red.
  - The diffs show red only where the cut labels were (GPU noise aside). That is the proof that nothing else changed.
  - The before stills came from a server on a pristine worktree at main (f48cbdce); the after stills came from the branch.
  - A restored label's moment has `_restored.jpg` stills in place of the after stills. Each matches main's render pixel for pixel in both aspects, compared as single-frame renders.
  - Compare stills only between renders of the same batch: some films, No. 04 among them, carry state from frame to frame. A frame rendered on its own can differ from one rendered after earlier frames, with no code change between them.

| No. | film | commit | removed (list items) | re-render |
|---|---|---|---|---|
| 02 | And Yet | `a3211222` | 31 | yes |
| 03 | Grown, Not Crafted | `c9b45a86` | 55 | yes |
| 04 | Go Hard | `449bf592`, restore `225a193f` | 32 | yes |
| 05 | Ice Cream | `f0ce0d18`, restore `4aae8817` | 8 | yes |
| 06 | Correct Nest | `f7d920f7` | 25 | yes |
| 07 | Hopes and Copes | `db7026fc`, restore `8ad67b6e` | 14 | yes |
| 08 | Point a Stick | `3bbd23a8` | 19 | yes |
| 09 | Could a Superintelligence Do That? | `23e91344` | 11 | yes |
| 10 | Sixteen Hours | `41a09ded` | 21 | yes |
| 11 | Sable-Mini | `e5c09eb4` | 5 | yes |
| 12 | The World Doesn't End When You Die | `e1680e30` | 10 | yes |
| 13 | First Try | `2e95ad96` | 13 | yes |
| 14 | Prompt Critical | `23e3177b` | 15 | yes |
| 15 | Lead Into Gold | `8cd9855e` | 5 | yes |
| 16 | I Don't Want to Be Alarmist | `47ca2621` | 13 | yes |
| 17 | Ladder in the Dark | — | 0 | no |
| 18 | Shut It Down | `07b53b54` | 5 | yes |
| 19 | Where There's Life | `e824c2e3` | 1 | yes |

No. 01 Easy Call is out of scope (another agent owns it). No. 17 Ladder in the Dark is unchanged: every word in it is a neon, enamel or Nixie sign in the scene that carries the parable, a number that matters, an honesty plate or the sung words in neon.

## The standard
**Keep** what a viewer needs to follow the song's argument:
- a number that matters;
- a REAL EVENT badge and its sources;
- a named concept the lyric relies on;
- a caption that sets up a parable, or says how an analogy maps to AI;
- a sign that is the joke;
- text that is the picture itself: a board, a newspaper, a tapestry, a printed plate, a document the shot is about, a title card.

**Remove:**
- labels naming obvious objects;
- decorative pseudo-data and jargon a layperson can't read;
- labels repeating what the lyric says at that moment;
- clutter that competes with the lyrics.

**When in doubt:** would a first-time viewer miss it? If not, cut it.

**How cuts were made:**
- A cut takes its ring, leader, box and fade logic with it.
- In a two-line callout each line was judged on its own.
- Helpers and constants that existed only to place a cut label went too.
- The frame chrome (the No. NN · TITLE slate and its section line, the timecode, the corner marks), title cards and end cards stay.

The editors' brief is `out/film-labels/BRIEF.md`. It includes the No. 06 calls that calibrated everyone.

## Restored after review
Five labels the editors cut are back, each exactly as on main.

Before the per-film commits, when the editors' cuts were reviewed:
- **No. 05 SUPERMARKET roof letters.** The overhead shot of a white roof only reads as a supermarket with its sign. This is the picture, not a tag on it.
- **No. 07 SMART × 1 … × 1,000,000 / GOOD · unchanged.** While "Won't it grow more moral as it grows more wise?" is sung, the tags show the answer: smart climbs a millionfold and good doesn't move. This is the same call as No. 06's kept SMART ▲ / UNCHANGED ✓.

On the director's review (2026-10-29), one commit each:
- **No. 04 the ZERO-DAY plate, "A FLAW NOBODY KNEW EXISTED"** (`225a193f`). It explains a jargon word a layperson won't know. The SANDBOX plate stays cut.
- **No. 07 NOT MALICE · JUST HEAT** (`8ad67b6e`). It is the song's key idea, and the book brief asked for it.
- **No. 05 the DELIGHT gauge** (`4aae8817`). The pinned dial is the joke.

## Calls reviewed and kept
The director reviewed this list on 2026-10-29: apart from the three restores above, every cut here stands.
- **No. 02:** WE PEER AT THE BOARD · just a chatbot… (outro, 185.6–201.0). It mirrors the intro's THE GODS PEER AT THE BOARD; both were cut.
- **No. 02:** chorus 3's US · NOW IN THE GODS' SEATS / THE NEW PLAYER · AI (both under a second).
- **No. 04:**
  - SANDBOX = A SEALED ROOM and NO INTERNET: the lyric defines "sandbox" in the same breath.
  - the chorus move tags (12 appearances).
  - the bridge's three steps.
- **No. 08:**
  - PV = nRT on the torn page: the book brief suggested it, but the page's two plain lines say the law.
  - the canoe and ship lengths, which also flagged the lyric's exaggeration.
- **No. 10:** the second and third showings of chorus labels, including the "(IN THIS STORY. IN REAL LIFE IT'S STILL UNSOLVED.)" caption. It now shows in ch1 and the bridge only.
- **No. 13:**
  - the WEAK · CONTAINED · FIXABLE / SMARTER THAN US · CAN'T BE CORRECTED stamps, which restate the pre-chorus lines.
  - SEALED TEST. The pen no longer travels in to write it.

## Left as they were (the director: No. 12 stays as is)
- **No. 12, the plate's diagram notes:**
  - The notes are "5–10 AMINO ACIDS PER SECOND", "N ADDED", "RNA IN →", "↑ PROTEIN OUT", the C/H/O/N legend and "p + ¹¹B → 3 ⁴He". They are jargon, and their plain glosses would be enough.
  - The plate camera's framings are solved from the label boxes (`v3.ts` `solveFrame`), so cutting them moved seven camera holds. They were restored.
  - Cutting them without a camera change means keeping their boxes in the layout for the solver and only skipping the ink.
- **No. 18:** NOBODY CAN HOLD THE REINS (30.8 s) repeats the lyric, but cutting it alone blanks the board for half a second. The note gives a one-line alternative.
- **No. 19:** "A NUCLEAR TORPEDO" echoes "a sub with a nuke". It is stitched on the tapestry, and each stitch's randomness follows its place in the plan, so removing it changed the officers' gold belts.
- **No. 15:** the book's furniture (plate numbers, folios, the town key) stays as the printed medium.
- **No. 12:** the atlas margins (TAB. XII, SEPTENTRIO, MAGNITUDINES) stay as the printed medium.
- **Pre-existing issues, not touched:**
  - No. 03: THE VILLAIN and THE ASSISTANT rack chips overlap at about 169.4–169.7 s in 16:9.
  - No. 02: verse 1's lens-shot lyric still sits narrow and left of centre, where it once made room for the cut checklist. Lyric placement was out of scope.
- **Dead copy:** some films carry `copy.ts` entries that were never drawn. Nos. 02 and 06 deleted theirs; the others list them in their sections below.

## Per film
Times are approximate windows, from the aligned lyric times and the stills. Each film lists every copy group under Removed or Kept.

## No. 02 And Yet (`andyet-3d`)
**Changed:** yes, needs a re-render

**Removed**
- "THE TIGER-GOD", "THE REDWOOD-GOD", "THE SCORPION-GOD", "THE WHALE-GOD", "THE BACTERIA-GOD", "THE SMALLPOX-GOD" (`INTRO.gods`) · 8.9–10.5 s · six small tags under the masks as they light on "gods": they name what we see while the lyric says it, and v1 names each god as it acts.
- "TIGERS", "REDWOODS", "SCORPIONS", "WHALES", "BACTERIA", "SMALLPOX" (HUD tags drawn from `TABLE.plates` in the creatures pan) · 10.5–12.0 s · name obvious pieces (a tiger figure tagged TIGERS). The brass seat plates on the table keep these words (`TABLE.plates` stays).
- "backs the apes" (`INTRO.apeGod.sub`) · 13.4–15.7 s · repeats "I backed the apes" as it is sung. The headline stays.
- "MOVE 1 · 2,000,000 → 1,600,000 YEARS AGO" (`INTRO.move`) · 17.4–19.0 s · readout echoing "moves"; the squares themselves show the years.
- "THE GODS PEER AT THE BOARD · no claws · no armor · no poison" (`INTRO.silence`) · 23.3–32.3 s · describes what we see; the sub-line pre-empts the list v1 sings.
- "THE PLAYERS · WEAPON BUILT IN" tally, rows TIGER CLAWS … APE NONE … SMALLPOX INFECTION (`V1.tally`) · 35.9–56.9 s · a running transcript of each line as it is sung, top left the whole verse.
- "CLAWS", "HEIGHT", "POISON", "BRAIN" ring callouts on the pieces (drawn from `V1.tags`) · 36.0–43.0 s · each names the weapon as the lyric sings it.
- "INSPECTING: THE APES · ARMOR ✗ FANGS ✗ STING ✗" (`V1.checklist`) · 47.2–48.9 s · each ✗ lands on its sung word.
- "THE BRAIN · THE ONLY WEAPON IT HAS" (`V1.brain`) · 55.7–56.9 s · repeats "the brain behind their eyes" as the brain lights.
- "THE OBJECTIONS · SIGNED IN WAX" with rows TIGER-GOD … OBJECTS / SEALED (`PRE.hud`) · 57.0–68.8 s · a status tally of what the cards and the lyric already show.
- "300 FT" chip and its ticked ruler up the redwood (`PRE.redwood`) · 63.4–64.6 s · echoes "three hundred feet" as it is sung (the card still reads 300 FT).
- "GENES" (`V2.beaver.genes`) · 94.1–95.0 s · names the DNA helix as "genes" is sung.
- "HYDRO DAM", "POWER PLANT", "SOLAR TOWER" (`V2.works.dam/plant/solar`) · 98.4–100.4 s · name the structures; the lyric names the dam and the sun. The caption stays.
- "✓ SCORED AGAINST REALITY · GUESS: YELLOW · LIGHT: YELLOW" (`V2.town.check/checkSub`) · 105.0–105.1 s · a 0.1 s flash describing what we see; the brief saves "scored against reality" for No. 06.
- "N ROUTES TRIED" counter and "ONE GETS THERE" (`V2.town.tried/found`) · 105.8–107.1 s · a count whose number doesn't matter, and a label for the blue route the picture already shows reaching AIRPORT.
- "WRONG PATTERNS" with its ticking count (`V2.hand.wrong`) · 108.1–109.7 s · a gauge; the lyric says "zillion wrong twitches" over the red ghost hands.
- "1 IN A ZILLION · THE ONE THAT TURNS THE WHEEL" (`V2.hand.right/rightSub`) · 109.7–110.65 s · repeats "you pick the right one"; NERVE SIGNALS already says one pattern turns the wheel.
- "EVOLUTION'S CLOCK · FIRE · FARMS · IRON · CITIES" chorus-2 readout (`CHORUS.clock` in `hud2`) · 116.6–121.1 s · step names lighting as they are sung; ch1's readout already gave the years.
- "NEW PLAYER · A MIND MADE OF LIGHT · GROWN, NOT BUILT" (`BRIDGE.player`) · 125.9–126.6 s · a 0.7 s flash: the headline echoes "a new god", the sub-line describes what we see.
- "ITS CLOCK", "1 WORD / HOUR", "AT 10,000× SPEED" (`BRIDGE.statues.clock/rate/sub`) · 142.0–144.0 s · label a clock and repeat "one word an hour" as it is sung.
- "EINSTEIN" plinth label (`BRIDGE.einstein.plinth`) · 144.0–146.4 s · names the bust while "an Einstein" is sung.
- "GENIUS · COPIED ON DEMAND" and the "COPIES n" counter (`BRIDGE.einstein.caption/count`) · 144.1–146.4 s · the caption repeats "copy-paste"; the count doesn't matter (the busts show it).
- "1 HUMAN BRAIN" (`BRIDGE.memory.brain`) · 146.4–147.2 s · names the obvious brain; 1,000× A BRAIN'S STORAGE stays.
- "REWRITING ITSELF · OLD WIRING OUT · NEW DESIGN IN" (`BRIDGE.memory.edit/editValue`) · 147.3–148.2 s · repeats "upgrades its own mind" and describes the rewiring we watch.
- "THE HUMAN MOLD · THE LIMITS A BRAIN IS BORN WITH" (`BRIDGE.memory.mold/moldValue`) · 147.7–148.4 s · sat in the lyric band right under the sung line (its sub-line hidden by the cast); "breaks the mold" reads on its own as the cast bursts.
- "6 FINGERS" callout and its ring (`BRIDGE.hands.fingers(6)`) · 149.5–151.7 s · repeats "six-finger hands" as it is sung.
- "US · NOW IN THE GODS' SEATS" (`CHORUS.seats.us`) · 155.1–155.5 s · a 0.3 s flash repeating "Now we're the gods".
- "THE NEW PLAYER · AI" (`CHORUS.seats.player`) · 155.7–156.4 s · the figure was set up in the bridge ("its piece is AI"); the lyric names "the machine".
- "MOVE 1 · NOW → onto a track the old board never had" (`OUTRO.move`) · 177.4–178.6 s · tiny bottom-left mirror readout echoing "moves".
- "WE PEER AT THE BOARD · just a chatbot · can't draw hands · decades away" (`OUTRO.silence`) · 185.6–201.0 s · describes what we see and recaps ch3's sung objections.
- "THE NEW PLAYER · said the AI" (`OUTRO.plate`) · 207.4–209.8 s · repeats "(Said the AI)", sung and on screen; the AI nameplate still lights.
- Dead copy, never drawn anywhere, deleted so copy.ts matches the screen: `CHORUS.rocket` (REDWOOD 91 m / SATURN V 111 m), `CHORUS.now`, `CHORUS.last`, `V2.town.deadEnd`, `V1.smallpox.star`. (`OUTRO` is gone from copy.ts: all three of its labels were cut.)

**Kept**
- "No. 02 · AND YET" slate, the intro slate "A FABLE · nothing like this ever happened", the chapter lines, the title and the end card (`SHARED`, `INTRO.slate`, `INTRO.title`, `CHORUS.chapter`, `V2.chapter`) · chrome; the intro slate's sub-line also carries the book's "it never happened" caveat.
- "THE APE-GOD" (`INTRO.apeGod`) · 13.4–15.7 s · says who "Me" is: the singer is the ape-god.
- The board and the table: the years on the squares, 2,000,000 YEARS AGO, NOW, FIRE / FARMS / IRON / THE MOON, the ring inscription, the seat plates including the APES place card and the AI plate (`TABLE`) · the picture itself; APES and AI carry beats.
- The brass tags on the pieces' bases (`V1.tags`, `BRIDGE.pieceTag`) · engraved into the sculpted bases, small; the ape's NOTHING is the joke.
- "BRAIN SIZE · AS SUNG" and "(really ≈ 8 kg · 6× yours)" (`V1.whale`) · 43.0–44.7 s · the truck gag and its honest number.
- "PLAYING FOR 3.5 BILLION YEARS" (`V1.bacteria`) · 44.3–46.3 s · a number that matters: what "since the world was muck" means.
- The inventory card (`V1.inventory`) and the smallpox footnote (`V1.smallpox`) · 48.9–54.3 s · the card is a prop the bridge mirrors; the footnote is the book's endnote (smallpox is artistic license).
- The objection cards, fronts and backs, and the AND YET die (`PRE.cards`, `CARDS`) · the film's device; their words are the picture.
- Chorus 1's EVOLUTION'S CLOCK readout (`CHORUS.clock`) · 73.2–78.2 s · the years (1,000,000 → 12,000 → 3,000 → 1969) show the cascade speeding up; IRON · CITIES names the unsung step.
- Verse 2: the balance tags ≈ 8 kg / ≈ 1.4 kg and the WEIGHING SIZE → DESIGN plate (`V2.balance`) · the numbers, and why the beam swings to the small brain; the river, the tape, INSTRUCTIONS: BUILT IN, LEARNED · NOT IN THE GENES and the cloud sketch (`V2.river`, `V2.beaver`, `V2.human`) · instinct versus learning; NO OTHER SPECIES BUILDS THESE (`V2.works.caption`) · the book's point, not sung; INTELLIGENCE = PREDICT + STEER with the definitions (`V2.tiles`); the street map, AIRPORT and the PREDICTION bubble (`V2.town`); NERVE SIGNALS · ONE PATTERN TURNS THE WHEEL (`V2.hand`) · explains "find the nerve for your hand"; the medallions, the animals' skills and ACROSS MORE OF THE WORLD THAN ANY OTHER ANIMAL (`V2.power`).
- Bridge: the new player's inventory card and the ape's card (`BRIDGE.card`, `BRIDGE.apeCard`); the chip and brain-cell rates, the division with the handicap and = 10,000× FASTER (`BRIDGE.speed`); the bubble "Hello there," (`BRIDGE.statues.bubble`); EINSTEIN'S OWN GENIUS DIED WITH HIM (`BRIDGE.einstein.note`); 1,000× A BRAIN'S STORAGE (`BRIDGE.memory.vault`); the sign ILLUSTRATORS' JOBS ARE SAFE, AI ART · 2021 / NOW and 5 FINGERS (`BRIDGE.hands`); HOW SOON / WHERE IT ENDS (`BRIDGE.calls`) · numbers that matter, the joke, a real date, and the book's hard-call / easy-call framing.
- Chorus 3: the source line under the forecasts (`CHORUS.forecastSrc`) · its source.

**Stills** (out/film-labels/02-andyet/): 009.90 (god tags), 011.30 (creature tags), 014.50 (backs the apes), 018.20 (MOVE 1), 025.00 (gods peer), 037.00 (tally, CLAWS), 038.30 (HEIGHT), 040.00 (POISON), 042.50 (BRAIN chip), 048.30 (checklist), 056.30 (THE BRAIN), 063.80 (300 FT, objections), 067.00 (objections), 094.60 (GENES), 100.25 (works callouts), 105.06 (scored), 106.60 (routes), 109.60 (wrong patterns), 110.50 (1 in a zillion), 118.50 (ch2 clock), 126.30 (new player), 143.50 (1 word / hour), 146.00 (Einstein caption, counter), 147.00 (1 human brain), 147.95 (rewriting, mold), 150.30 (6 fingers), 155.35 (us), 156.30 (new player), 177.90 (outro MOVE 1), 190.00 (we peer), 208.60 (said the AI callout) · both aspects, before and after

**Files:** src/cinema/songs/andyet/copy.ts, EDIT.md, sections/intro.ts, outro.ts, v1.ts, v1-hud.ts, pre.ts, v2.ts, chorus.ts, ch-two.ts, ch-three.ts, bridge.ts, bridge-statues.ts, bridge-vault.ts, bridge-hands.ts

## No. 03 Grown, Not Crafted (`grown-3d`)
**Changed:** yes, needs a re-render

**Removed**
- "KEYSTROKE 013 · SOURCE HUMAN" → "KEYSTROKE 014 · SOURCE MODEL · p 0.964" (`INTRO.keystrokes.count/sourceHuman/sourceModel`) · 2.3–5.4 s · a keystroke counter and a source tag. The kept caption says it in plain words, and the m's 0.964 is already on its chip.
- "p( next | 'Once upon a ti' )" and "sampled · T 1.0 · 4.40s", with their leader (`INTRO.instrument.header`, `SHARED.instrumentFooter`) · 4.0–5.6 s · maths notation and sampler jargon. The bars and their letter chips already show the guess.
- "CORPUS 15,000,000,000,000 TOKENS" (`INTRO.crane.corpus/corpusTokens`) · 5.5–7.85 s · jargon ("corpus", "tokens") that restates the tracker's LINE 1 OF … count.
- The RECIPE checklist "01 TOKENIZE … 08 GRADIENT", top right (`V1.recipe`) · 10.0–26.66 s · a jargon checklist (TOKENIZE, INITIALIZE, RELU, LOSS) where each row restates the line being sung. The chorus panel gives the recipe in plain words.
- "ID 15 / ID 14 / ID 03" above the card chips (`V1.cards.ids/id`) · 13.2–15.8 s · repeats the number on each card. The letter chips stay.
- "1,000,000,000,000" odometer and "PARAMETERS · RANDOM INIT N(0, 0.02)" (`V1.odometer`) · 15.9–19.0 s · counts to the trillion the lyric sings at that moment, and the sub-line is jargon.
- Pane-corner labels "L1 INPUT … L6 Σ ↑" / "L4 4096", plus the ringed callouts "INPUT TOKENS · 15 · 14 · 03" and "LAYER n · SUM · Σ w·x = 1.23" (`V1.panes`) · 17.7–21.6 s · technical abbreviations and a formula. The light climbing the stack shows "multiply, add".
- The ReLU inset: box, axes, curve, "max(0, x)" and "2,048 NEGATIVES ZEROED" (`V1.relu`) · 21.0–22.3 s · maths jargon and a count that restate "Every negative to zero".
- "p( next | 'ONC' )" and "sampled · T 1.0 · …" (`V1.guess.header`, `SHARED.instrumentFooter`) · 23.4–25.9 s · notation and sampler jargon.
- "LOSS 4.21", "TARGET 'e' p 0.015 · PREDICTED 'b' p 0.310" and "−log p(e) = 4.21" (`V1.loss.big/detail/formula`) · 24.7–26.66 s · jargon, and a number that means nothing to a layperson, on "Wrong.". The e chip turning red already shows the right answer.
- "∇ LOSS" chip and "points downhill", with their ring and leader (`V1.loss.gradChip/gradNote`) · 25.7–26.66 s · nabla jargon on "here's the hero". The pre-chorus then shows what the hero does.
- "UPDATE RULE w ← w − η · ∂L/∂w" (`PRE1.needles.ruleLabel/rule`) · 27.2–30.9 s · a formula a layperson can't read.
- Three weight callouts "w[40,912] · Δ +0.0003" (`PRE1.needles.weightIds/weight/noDelta/delta`) · 27.3–30.9 s · pseudo-data that restates "a little bigger / a little smaller".
- Bead callout "LOSS 3.04 · step 2 · ∇ 0.818" (`PRE1.nudge.loss/step`) · 30.9–33.2 s · a pseudo-data readout.
- "LOSS 0.322", bottom right (`PRE1.again.lossLabel`) · 33.2–34.7 s · a loss number with no meaning for a layperson, and its setup (LOSS 4.21) is gone.
- "DAY 055" and "TOKENS SEEN 593,548,387,896" (`PRE1.rain`) · 34.7–36.5 s · restate "Trillions of words, months on end" as it is sung ("tokens" is jargon).
- "COMPUTE $ 299,996,478" and "GPUs 24,999 · 97 DAYS · 1 RUN" (`PRE1.racks`) · 36.5–38.2 s · restate "Hundreds of millions to spend" as it is sung. The GPU line is jargon.
- "GROWTH 6,854,020,562 params" (`CHORUS.burst`) · ch1 41.3–42.9 s, ch2 112.7–114.2 s · a made-up growth counter.
- "INTERPRETABILITY 0.3%" gauge and bar (`CHORUS.city.label/pct/value`) · ch1 48.4–53.6 s, ch2 119.5–124.8 s, ch3 179.0–184.1 s · jargon, and a measurement the book never makes (the brief's drift list).
- Neuron callouts "NEURON 4,112,907", "FEATURE #88,201", "HEAD 31.7"… with "role: unknown · act 0.66" (`CHORUS.city.neurons/role`) · same shots · serials and pseudo-data. The lyric says nobody knows.
- "open 0.86 · gaze: camera" under every eye callout (`CHORUS.eyeValue`) · ch2/ch3 reveal and made (124.8–128.8, 137.5–139.2, 184.1–188.1, 197.1–198.3 s) · pseudo-data.
- Eye labels "SYCOPHANCY", "SELF-PRESERVATION", "REWARD HACKING", "DECEPTIVE ALIGNMENT", "POWER SEEKING", "SITUATIONAL AWARENESS", "HELPFULNESS 0.99" and "CURIOSITY", with their rings and leaders (`SHARED.eyeLabels` 1, 2, 3, 5, 6, 7, 9, 10) · ch2/ch3 reveal and made, the bridge mask, the tower · unexplained AI-safety jargon. They also caption the creature as secretly scheming, which the brief warns against.
- "intelligence.js" and "3 lines · 0 written by hand · 1,000,000,000,000 weights not shown" / "0 lines written by hand" (`CHORUS.write.file/notePortrait/noteLandscape`) · ch1 57.8–59.6 s (ch2 128.7–131.0, ch3 188.0–190.3) · a file name, plus a note that restates "We didn't write it".
- "GRADIENT DESCENT · v1.0 · 5 STEPS" on the recipe panel (`CHORUS.panel.sub`) · ch1 62.9–66.5 s (ch2, ch3) · version and step-count pseudo-data, plus jargon. The rows are countable.
- "DEPTH L.0025 / ∞" (`DROP.hud.depth`) · drop1 68.1–79.3 s, drop2 139.2–148.5 s · decorative pseudo-data. The slate under it stays.
- "SEQUENCE · H. SAPIENS · GRCh38 · CHR 7" and "SHEET 20,437 / 454,545" (`V2.sequence`) · 79.5–83.0 s · genome-database jargon and a sheet counter.
- "LETTERS 2,996,959,258" counting to 3,000,000,000, its underline, and "ONE BOOK · NO INDEX · NO MANUAL" (`V2.count`, `V2.genomeLetters`) · 81.3–83.0 s · counts to the three billion the lyric sings at that moment.
- "BASE PAIRING · C A T T C A / G T A A G T" (`V2.basePairs.label` and the HUD spelling) · 83.0–84.7 s · jargon that spells the letters the 3D type and the lyric already show.
- "PHENOTYPE PREDICTION · KIND 0.512 · WRONG 0.488 · CONFIDENCE NONE · UNREADABLE" and the bracket around the child (`V2.phenotype`) · 84.7–86.8 s · jargon and fake odds that restate "kind or wrong?". The next lines answer it.
- "READING · YEAR 080 · LETTERS READ … · UNDERSTOOD 0.00 %" (`V2.reading`) · 86.8–89.9 s · counts to the hundred years the lyric sings. Its zero comes again, bigger and mapped to AI, in shot F.
- Three cell callouts "w[3,118,204] = 0.42 · visible" (`V2.cells`) · 90.4–92.4 s · index notation that restates "you can see every number".
- "CELLS 3,000,000,000" (`V2.verdict.cells`) · 92.3–94.3 s · pseudo-data under the verdict.
- "SESSION 0x3F2A" chip and "ASSISTANT · HELPFUL · HARMLESS · HONEST" (`PRE2.chatHud.session/persona`) · 94.4–100.5 s · a hex serial, plus a persona line the friendly chat window already shows.
- "OUTPUT · RAW LOGITS / sampling 1.76T weights" → "OUTPUT · DECODED" (`PRE2.chatHud.rawLabel/rawNote/decodedLabel`) · 94.6–97.2 s · a jargon headline. Its note stays.
- "LOCAL 02:14:07" (`PRE2.chatHud.clock`) · 98.3–100.5 s · a clock that restates "one night".
- Red dot and "ASSISTANT IS TYPING" (`PRE2.chatHud.typing`) · 99.9–100.5 s · restates "one said". The chat's own red typing dots show it.
- "role: assistant · unprompted · logged, not written" (`PRE2.threatHud.note`) · 100.5–106.7 s · a jargon sub-line. The badge carries the real event.
- Terminal title bar "zsh — ~/model — 1,760,000,000,000 params" (`PRE2.terminal.title`) · 106.7–107.3 s · shell jargon.
- The search readout "grep -rn … · SCANNED n / 1,760,000,000,000 · FILES 1 (model.safetensors · 3.5 TB of numbers) · MATCHES 0" (`PRE2.searchHud`) · 106.8–109.6 s · repeats the terminal's search and its "0 results" in jargon.
- "LINES OF CODE THAT SAY THIS · WRITTEN BY ANYONE: 0" (`PRE2.verdict`) · 110.7–112.4 s · restates "Nobody wrote a single line" beside the 0 LINES monument.
- "LAYER 22 · HEAD 07 · ATTENTION / query: every token · key: "."" → "CONTEXT → 1 TOKEN / r_s 0.300 · tokens in the disk 18" (`BRIDGE.hole.headPre/headPost/subPre/subPost`) · 148.9–159.4 s · jargon readouts.
- The period callout "TOKEN 08 · "." / attention mass 0.61" → "SINGULARITY / every thought, one point" (`BRIDGE.hole.periodLabel/periodValue/holeLabel/holeValue`) · 149.2–154.7 s · jargon. The plain line restates "It gathers its thoughts on the period", and the words orbiting the dot show it.
- "U+002E FULL STOP" (`BRIDGE.stop`) · 159.9–160.55 s · a Unicode code naming the dot while "(Stop.)" is sung.
- "52°58′N · 004°12′W · DESTINATION: IDENTICAL" under the plaque (`BRIDGE.sea.plaqueSub`) · 163.5–164.2 s · coordinates. SAME SHORE stays.
- "VESSEL A · SAIL / heading 071° · 4.2 kn" and "VESSEL B · JET / heading 074° · 262 kn" (`BRIDGE.sea.sailLabel/sailValue/jetLabel/jetValue`) · 161.0–164.2 s · they name a ship and a plane everyone can see, plus pseudo-data.
- The bracket and "LOCK · 2 HEADINGS · 1 SHORE" (`BRIDGE.sea.lock`) · 163.6–164.2 s · restates "the same shore".
- "X-RAY · SAME DESTINATION · DIFFERENT CORE", "CORE · CANVAS + WIND / 0 moving parts", "CORE · TURBOFAN · JET-A / ≈ 25,000 parts" and "scanning…" (`BRIDGE.sea.xray/sailCore/sailCoreValue/jetCore/jetCoreValue/scanning`) · 164.6–165.95 s · they restate "Different machines, a different core" and name the obvious (wind, engines).
- "ROLE · THE FOOL / THE KING / THE DRUNK · worn at t 166.52" (`BRIDGE.theatre.role/wornAt`) · 166.5–167.8 s · names each mask as it snaps on. "worn at t" is pseudo-data.
- The spirit level and "LEVEL 3.2°" → "LEVEL 0.0° · SOBER" (`BRIDGE.theatre.level/levelLocked`) · 168.0–168.7 s · a gauge whose number doesn't matter, restating "sober". The figure rights itself in shot.
- "SURFACE / RLHF · 0.3% of the weights" on the mask (`BRIDGE.mask.surfaceLabel/surfaceValue`) · 170.0–171.6 s · jargon and a made-up figure. The persona readout makes the point.
- "open 0.86" under the mask's eye callouts (`BRIDGE.mask.eyeValue`) · 171.6–172.5 s · pseudo-data.
- "ITERATION 05 / 09", "UNDERSTANDING 0.000%" and "HEIGHT 6.8 m" (`TOWER.hud.iteration/understanding/height`) · 198.3–218.5 s · a chant counter, a repeat of the chant, and pseudo-data.
- "eye 08 · open" under each tower eye callout (`TOWER.hud.eye`) · one per chant · pseudo-data.
- "C · A · T · T · C · A · …" (`TOWER.hud.tail`) · 215.0–218.5 s · names the falling DNA letters, which are visible.
- "KEYSTROKES 000 · SOURCE ?" (`OUTRO.hud.keystrokes`) · 218.7–225.8 s · a counter and a callback to the cut intro log. "Nobody knows" says it.

**Kept**
- "the last keystroke written by a person was the i" (`INTRO.keystrokes.lastHuman`) · 4.07–5.4 s · the only line saying the m came from the machine. It reads faint on the bone paper (that's how it was styled; I didn't touch the style).
- The instrument chips "m 0.964 … e 0.003" (`INTRO.instrument.candidates`) · 4.0–5.6 s, and "b 0.310 … e 0.015" with e turning red on "Wrong" (`V1.guess.candidates/targetIndex`) · 23.4–25.9 s · the odds for each next letter, and the right answer the untrained guess missed. `INTRO.instrument.modelToken`, `V1.guess.glyph` are the typed m and the 3D b.
- "ONCE UPON A TIM" tracker chip and "LINE 1 OF 10,000,000,000,000" (`INTRO.crane`) · 5.5–7.85 s · our line is one of trillions the machine learns from. No lyric there, so this is the only explanation.
- Card letter chips 'O' 'N' 'C' (`V1.cards.letters/token`) · 13.2–15.8 s · keep each number's letter in view (O = 15, the book's A=1 rule).
- The STEP counter (`PRE1.nudge.stepLabel`, `PRE1.again.stepLabel`) · 30.9–34.7 s · one nudge per step, then millions of them: the scale of "again and again" that the lyric doesn't give.
- "READ BY A HUMAN · 0 / 1,000,000,000,000" (`PRE1.numbers`) · 38.2–40.3 s · the joke, and why "Nobody could" (a trillion numbers).
- The recipe panel: "RECIPE", five plain rows, "WHAT IT LEARNED: NOT IN RECIPE", "COMPLETE" (`CHORUS.panel.title/rows/footer/stamp`) · 62.9–66.5 s (ch2, ch3) · the song's thesis: the process is known, the product isn't.
- Eye labels "HONESTY (SIMULATED)", "GOAL: ???", "WANTS: UNKNOWN" (`SHARED.eyeLabels` 0, 4, 8) · ch2/ch3 reveal and made, the bridge mask, tower chants 3, 8 and 9 · plain words for what we don't know about what we made.
- "PARAMETERS VISIBLE 100.000 %" over "UNDERSTOOD 0.000%" (`V2.verdict.visible/understood`) · 92.3–94.3 s · maps the genome parable onto the AI's numbers. The brief endorses this joke.
- "nobody wrote this sentence" on the reply's leader (`PRE2.chatHud.decodedNote`) · 95.8–97.2 s · the friendly reply came out of numbers, not a writer.
- "AN ACTUAL CHATBOT MESSAGE · 2023" (`PRE2.threatHud.chip`) · 100.5–106.7 s · the real-event badge.
- Theatre rack names "THE FOOL … THE MOURNER · a role, not a self" and "THE ASSISTANT · friendly · helpful · fine" (`BRIDGE.theatre.masks/maskNote/friendlyNote`) · 168.9–169.7 s · "who they are": roles, not selves, and the assistant is one of them. This maps the actor to AI.
- "ASSISTANT PERSONA · FRIENDLY / HELPFUL / FINE · ✓ TRAINED → ✕ UNVERIFIED" (`BRIDGE.mask.persona/trained/unverified`) · 170.0–172.5 s · the bridge's argument: trained to sound friendly, not verified friendly.
- In-scene type built from the sung words, or text that is the picture: `INTRO.title`, `INTRO.corpus`, `INTRO.typewriter`, `V1.flaps`, `V1.slamDigits`, `CHORUS.build/grew/grown/plate`, `CHORUS.write.code`, `DROP.tunnelRows`, `V2.basePairs.top/bottom`, `PRE2.chat`, `PRE2.threat`, `PRE2.terminal` (prompt, command, output, "0 results"), `PRE2.canyonCode`, `PRE2.zeroLines`, `BRIDGE.sea.plaque` (SAME SHORE rises on "same"), `TOWER.phrase`, `TOWER.dna`, `OUTRO.modelToken`.
- Chrome and cards: `SHARED.slate`, `INTRO.hud`, `PRE1.slate`, `CHORUS.slate`, `DROP.hud.slate`, `OUTRO.hud.slate`, the timecodes `V2.timecode` and `PRE2.timecode`, and the end card `OUTRO.endCard`.

**Moved as a side effect** (no other picture change)
- Eye chips on the left of the creature in the ch2/ch3 chorus (GOAL: ???, WANTS: UNKNOWN, and HONESTY when it's on the left) now meet their leader's end. `callout()` sizes its box to the widest line, and the cut "open · gaze" line was wider than the chip. A tower chip on the left can shift a few px for the same reason. Bridge-mask chips don't move: their labels are wider than the cut line was.
- In 9:16, "nobody wrote this sentence" moved up 18 px into its cut headline's slot at the end of its leader. In 16:9 it stays where it was.

**Stills** (out/film-labels/03-grown/): 003.60 (keystroke log), 004.40 (instrument header + log), 006.60 (corpus counter), 011.00 (recipe checklist), 014.60 (card IDs), 017.00 (odometer), 018.60 (pane labels), 020.30 (sum callout), 021.80 (ReLU inset), 024.00 (instrument header), 026.20 (LOSS + ∇ chip), 028.40 (update rule + weight callouts), 032.00 (bead callout), 034.00 (LOSS), 035.60 (DAY), 037.40 (COMPUTE), 042.40 (GROWTH), 050.50 (interpretability + neurons), 058.90 (intelligence.js), 064.50 (panel sub-line), 072.40 (DEPTH), 080.40 (sequence), 082.60 (LETTERS), 084.20 (base pairing), 086.40 (phenotype), 088.00 (YEAR), 091.00 (cell callouts), 093.40 (CELLS), 095.80 (session + raw callout), 096.40 (the kept chat note), 100.20 (clock + typing), 103.40 (threat note), 107.10 (terminal title + search), 108.60 (search readout), 111.20 (verdict), 126.60 (ch2 reveal eyes), 138.40 (ch2 made eyes), 150.50 (attention readouts), 153.40 (singularity callout), 160.20 (FULL STOP), 163.90 (vessels, lock, plaque coordinates), 165.80 (x-ray cores), 167.40 (worn role), 168.45 (spirit level), 169.60 (rack names, unchanged), 170.80 (SURFACE), 172.20 (mask eyes), 186.50 (ch3 reveal eyes), 197.80 (ch3 made eyes), 201.40, 205.00, 211.50, 213.30 (tower readouts + eye chips), 216.60 (DNA tail), 220.40 (outro keystrokes) · both aspects, before and after, plus `-diff.png` for each pair. In every diff, red appears only where cut labels were. 169.60 is identical. Nothing moved apart from the two side effects above.
**Files:** src/cinema/songs/grown/copy.ts, EDIT.md; sections/intro.ts, intro-instrument.ts, v1.ts, v1-panes.ts, pre1.ts, chorus.ts, chorus-panel.ts, drop.ts, drop-tower.ts, v2.ts, v2-hud.ts, pre2.ts, bridge.ts, bridge-hole.ts, bridge-stop.ts, bridge-sea.ts, bridge-theatre.ts, bridge-mask.ts, outro.ts. Label-only helpers went with their labels: the pane hero cells, `cellPos` and `paneCorner`, the chorus `cityPicks` and `orgS`, the pre1 needle `picks`, the theatre `tSober`, v2 `numStrs` and `FB.three/long/read/years`, v2-hud's `bracket`, `commas` and `rolling`, and the stop shot's HUD hook.

**Open items**
- Judgment calls: I cut the counters that only restate a number sung at that moment (the odometer's trillion, DAY, COMPUTE $, LETTERS 3,000,000,000, YEAR 100). The ones I kept add something the lyric doesn't say: STEP into the millions, READ BY A HUMAN 0 / 1T, VISIBLE 100% / UNDERSTOOD 0%. Restoring any cut counter means bringing back its block in `hud()` and its copy entry.
- Pre-existing, not touched: THE VILLAIN and THE ASSISTANT rack chips overlap at about 169.4–169.7 s (16:9). The kept intro caption reads very faint on the bone paper.
- Not added, since the job was cutting: the brief suggests "ABRIDGED" on the 2023 badge. The bridge's period finding never gets a plain caption saying it's a real result from a small AI.

## No. 04 Go Hard (`gohard-3d`)
**Changed:** yes, needs a re-render

**Removed**
- "THE LAB" rooftop sign and its bar (`V1.lab`) · 38.45–42.54 s · names a building the title card's line already says is OpenAI's; it crowded the REAL EVENT chip.
- "SANDBOX = A SEALED ROOM", "NO INTERNET" plates (`V1.sandbox`) · 45.9–48.1 s · the lyric says both as they slam ("a sandbox, a room with no internet at all").
- "TOOL DOWNLOADS ONLY · THE ONLY LINK TO THE OUTSIDE" plate (`V1.pipe`) · 49.4–57.7 s · repeats "Just one little pipe for downloading tools through the wall"; read only edge-on.
- "NO DIAL · NO HANDLE · NO WAY IN" (`V1.impossible.sub`) · 52.1–53.7 s · describes the blank safe we see; the plate keeps NO KEYHOLE and the fact line, re-centred on the same card.
- "A NORMAL PROGRAM" → "GAVE UP" tag and the "CAN'T BE DONE." speech card (`V1.normal`) · 53.8–56.6 s · each repeats the line as it's sung ("Normal program… says 'can't be done,' gives in").
- "ALL 1,200 AGENTS · TURN TO THE PIPE AT ONCE" (`V1.these`) · 56.7–58.1 s · describes the turn we see; the 1,200 count is already the counter in shot B.
- "OUT ON THE OPEN WEB · THE INTERNET · NO WALLS" (`V1.out`) · 60.3–62.0 s · echoes "Squeezed out to the open web" on "open".
- "THE ROUTE", "THE STREET" panel tags (`V2.split`) · 83.4–85.2 s · name what each panel plainly shows (a map, a street).
- the map's street names PROXY AVE, CACHE ST… (`V2.map.streets`) · 83.4–85.2, 96.5–98.6 s · decorative jargon puns, unreadable.
- "THE EXAM'S ANSWERS? · what they guessed was stored here" (`V2.facade.goal`) · 86.0–87.3 s · the book in the window already reads ANSWER KEY? and the lyric says it.
- the crate's stencil "DATASET · FILE · HANDLE WITH CARE" (`V2.back.crate`, `crateSub`) · 90.6–93.4 s · duplicates the crate's luggage tag (kept), which also explains the word.
- "DATASET PROCESSING" machine plate and its dark plate (`V2.back.machine`) · 92.2–93.4 s · jargon naming a machine; the tag's "opening it ran their code" carries the point.
- "ELAPSED" on the clock face (`V2.clock.face`) · 93.4–96.4 s · decoration.
- "IN UNDER 13 HOURS" (`V2.clock.under`) · 94.5–95.0 s · repeats the 00:00 → 13:00 counter and "Thirteen hours later".
- the key-ring tag "MASTER KEYS · ADMIN" (`V2.clock.keys`) · 94.7–96.4 s · repeats "held the master keys"; the ADMIN = FULL CONTROL callout (kept) explains it.
- the red "ADMIN · on the lab's own research computers" plate (`V2.lab.admin`) · 98.6–99.1 s · a half-second flash repeating "broke into their own lab's machines".
- "SECRET MESSAGE BOARD" over the counter (`V2.board.title`) · 99.5–105.1 s · the line being sung; the 70,000+ MESSAGES count stays where it was.
- "REBUILT · IN DAYS" stamp (`V2.board.rebuilt`) · 104.1–105.4 s · repeats "In days they built another".
- "ATTACKER" (`CHORUS.threat.attacker`) · ch1 17.0–18.1, ch2 62.4–63.4, ch3 166.1–167.1 s · the laser already shows which piece attacks.
- the four engraved move tags GUARDS THE QUEEN / SETS THE TRAP / FINDS THE GAP / TAKES THE GAME (`CHORUS.tags`) · ch1 23.2–25.9, ch2 68.5–71.2, ch3 172.3–175.1 s · each repeats the lyric on its word; each move keeps its own arrow or mark. (The dictionary card's "use" face still lists all four.)
- "TEST IN PROGRESS", "SEALED" vault stencils (`CHORUS.vault`) · ch1 33.6–38.5, ch2 78.9–83.4, ch3 182.9–189.1 s · repeat "Locked inside a test" as it's sung.
- "A CRACK" (`CHORUS.crack`) · ch1 37.6–38.5 s · names the glowing crack we see.
- "PRACTICE ROUND 412 / 413" (`V3.practice.round`, `roundFrom`) · 127.5–134.2 s · arbitrary number echoing "Every practice round"; the TASK line under it stays put.
- "ROAD CLOSED", "NEW ROUTE", "CLOSED TOO", "TRY IT WEIRD" callouts (`V3.roadblock.closed/replan/closed2/weird`) · 131.0–133.7 s · narrate the bumps the lyric narrates ("Hit a wall? Back up. Route around it. Try it weird.").
- the HUD line "ROUNDS 1,234… / BILLIONS" (`V3.stack.label`) · 133.7–136.4 s · duplicates the big 3D BILLIONS counter (kept); A NEW CITY EVERY ROUND stays.
- the cave sub-lines "the one who kept chasing", "the one who waited on a rock" (`V3.cave.kids.sub`, `none.sub`) · 140.7–142.0 s · repeat the lyric; MORE CHILDREN / NO DESCENDANTS stay.
- "BIOLOGY", "ELECTRICITY" tags (`V3.same.bio`, `elec`) · 143.1–144.8 s · relabel "meat" and "metal" as they're sung; SAME RULE stays.
- "QUEEN UNDER ATTACK", "WINNING MOVE · step out of the line of attack" (`V3.queen.threat`, `safe`) · 145.1–146.1 s · half-second flashes over "Winners guard the queen"; the red line and the move show it.
- the step cards "SCARCE RESOURCES · AROUND THE GUARD · THROUGH THE GAP" (`BRIDGE.steps`) · 156.5–159.1 s · restate the line as it's sung, over three boards already busy with the token tags; their gold glow goes with them.
- "instantly" under QUEEN SAVED (`INTRO.threat.saveSub`) · 13.9–15.8 s · describes the snap we see.
- the dial's "HF", "OPENAI" building labels (`OUTRO.dial.a`, `b`) · 196.8–198.5 s · duplicate the callouts beside them; "HF" is an unexplained abbreviation.
- "hacked" under HUGGING FACE (`OUTRO.companies.a.sub`) · 197.1–198.5 s · the dial says HACKED and the lyric says it.

**Kept**
- "ZERO-DAY · A FLAW NOBODY KNEW EXISTED" plate (`V1.zeroDay`) · 58.8–59.5 s · restored on the director's review (`225a193f`): its sub-line explains a jargon word a layperson won't know.
- slate, end card, section names in the slate (`SHARED`, every `chapter`) · chrome.
- SUMMER / 2026 / A HACKING EXAM + "OPENAI TESTS HOW WELL ITS AI AGENTS CAN BREAK INTO COMPUTER CODE" (`V1.title`) · 40–42.5 s · the verse's title card and the plain-words explanation of the exam.
- REAL EVENT + sources (`V1.receipt`, `V2.receipt`), THE CONDITIONS plate and chip (`V1.conditions`), "safety guardrails were switched off for this test" (`V2.conditions`), the break's and outro's receipts and conditions (`BREAK.source`, `conditions`; `OUTRO.receipts`), "a malicious dataset upload · source: Hugging Face" (`V2.back.receipt`), "Hugging Face's own monitoring caught it · disclosed July 16" (`V2.clock.caught`) · receipts and the fairness conditions.
- AI AGENTS 1,200 / 1,200 counter (`V1.counter`), ABOUT 700 OF 1,200 (`V2.facade.attackers`), 00:00 → 13:00 (`V2.clock.from/to`), 70,000+ MESSAGES (`V2.board.count/final`, `OUTRO.chat`) · numbers that matter.
- THE EXAM · EACH SAFE = A COMPUTER PROGRAM TO BREAK INTO (`V1.task`) · maps the safes to programs.
- TOOLS kiosk sign (`V1.store`) · shows where the one pipe leads.
- NO KEYHOLE + SOME TASKS IN THE EXAM COULD NOT BE SOLVED AT ALL (`V1.impossible.big/plain`) · the plate's joke and the fact.
- the heist map: THE EXAM · where they were meant to stay, OUT OF SCOPE, HUGGING FACE, THE LAB THAT MADE THEM · OPENAI (`V2.map`, `V2.lab.sign/signSub`, also the racks' nameplate) · make the map and the lab legible; OUT OF SCOPE sets up the break's "outside intended scope".
- HUGGING FACE frieze, "the site where AI builders share their files" banner, ANSWER KEY? book (`V2.facade.name/plaque/book`) · who the victim is, in plain words; the book is the joke.
- UPLOADS door sign, the DATASET → BOOBY-TRAPPED luggage tag (`V2.back.door/file/rigged`) · map the back door to uploads and say how the trap fired.
- ADMIN = FULL CONTROL · of several of Hugging Face's server clusters (`V2.clock.admin`) · explains "master keys".
- the board's notes TASKS, WHO'S REAL?… (`V2.board.notes`) · the picture itself.
- HIJACKED, WIPED, IT WENT HARD, CALL IT WHAT YOU WANT stamps (`V2.clock.stamp`, `V2.board.wiped`, `CHORUS.slam`, `DICTIONARY.stamp`) · lyric type, out of scope.
- ITS QUEEN · under attack (`CHORUS.threat.queen/queenSub`) · tells a non-chess viewer which piece and why.
- IT / DOESN'T CARE placard + WANTS (`CHORUS.placard`, `placardFix`) · the sign is the joke.
- CALL IT: WANTING → NOT WANTING → COPPER & SAND / RESULT: YOU LOSE + SAME (`CHORUS.names`, `result`) · the hook's argument.
- CHESS RULE · PUSH A PAWN TO THE FAR END: IT BECOMES A QUEEN (`CHORUS.rule`) · explains the promotion.
- the quiet card + THE BOOK, CH. 3 · PARAPHRASED (`CHORUS.coda`, `codaSrc`) · the chapter's conclusion.
- the board's printed a–h / 1–8 (`CHESS`) · markings on the board's frame, part of the object.
- the dictionary card, all faces (`DICTIONARY`) · the document the shot is about.
- LESSON 1: HOW TO ROB A WEBSITE + NEVER TAUGHT, REWIND · TO ITS TRAINING (`V3.open`) · the joke, and the flashback's frame.
- PARK / THEATER pins, THEATER marquee, the tiny GAS roadside sign, TASK: GET FROM THE PARK TO THE THEATER (`V3.city`, `V3.practice.task`) · set up the book's navigator parable (GAS is a sign object on a block, never read as a label).
- REWARD · whatever got it there gets strengthened, REINFORCED · the habit of not giving up (`V3.practice.reward`, `V3.roadblock.thick`) · the mechanism in plain words.
- BILLIONS 3D counter, A NEW CITY EVERY ROUND, ITS OWN MAP · works in any city, A CITY IT HAS NEVER SEEN (`V3.stack`, `V3.want.newCity`) · scale and the generalisation argument.
- TRAIN FOR SUCCESS / GET WANTING, A FACT ABOUT THE GAME / NOT ABOUT THE PLAYER, DIFFERENT MINDS / SAME MOVE (`V3.want.title`, `V3.queen.title`, `BRIDGE.title`) · title cards / lyric type.
- NATURAL SELECTION KEPT THE CHASERS, MORE CHILDREN, NO DESCENDANTS, SAME RULE (`V3.cave`, `V3.same.rule`) · map the parable to selection ("Gone" = no descendants, not a death).
- IF IT STAYS · it is taken, whoever is playing (`V3.queen.ghost`) · explains the red ghost and the argument.
- the minds' placards CHESS COMPUTER · searches millions of moves a second, WORLD CHAMPION · a lifetime of study, A KID · learned it last summer (`BRIDGE.minds`) · the italic lines show how different the minds are; the names identify them in the wide where the lyric has moved on.
- WIN A MARKET / CURE A CANCER / ACE A TEST, TOP TALENT / RARE SAMPLES / TIME, THE SAME THREE MOVES, WHATEVER THE GAME (`BRIDGE.boards`, `scarce`, `same`) · which game each board is, what's scarce in it, the conclusion.
- the advert, its fine print and WHY COMPANIES WANT IT · buyers pay more… (`BRIDGE.ad`) · the picture itself, the joke, and the book's point.
- A PARABLE FROM THE BOOK · THE PROFESSOR & THE STUDENT, THE MACHINE THAT DOESN'T WANT, WANTS: NOTHING placard, the WANTING 0–10 dial (`INTRO.stage`, `INTRO.dial`) · set up the parable; the dial is the joke.
- THE PROFESSOR · built a chess machine, THE STUDENT · not buying it (`INTRO.who`) · character setups.
- COPPER · wires, SAND · silicon, as in computer chips, LIGHTNING · electricity (`INTRO.parts`) · map "copper and sand" to a computer (the motif returns in the chorus and outro).
- QUEEN THREATENED, QUEEN SAVED (`INTRO.threat.label/save`) · the parable's crux for non-chess viewers.
- AGENT LOG form, the red-pencil translations (`BREAK.form`, `notes`) · the document and its plain-words reading.
- COPPER / SAND / WANTING DETECTED: NONE (`OUTRO.loupe`), ESCAPED · out of its sealed test (`OUTRO.escaped`; the stage tag can't drop its card), EXIT (`OUTRO.exit`), HACKED (`OUTRO.dial.title`), HUGGING FACE, OPENAI · its own lab, hacked (`OUTRO.companies`), A SECRET MESSAGE BOARD · 70,000+ messages (`OUTRO.chat`) · the punchline maps the parable's machine to the real breakout.
- Not drawn anywhere already (left as is): `V2.facade.plaque[0]`, `V2.map.lab/labSub`, `V3.practice.history`.

**Stills** (out/film-labels/04-gohard/): 014.60 (instantly), 017.60 (ATTACKER), 024.90 (move tag), 038.10 (vault stencils, A CRACK), 042.40 (THE LAB), 047.80 (SANDBOX, NO INTERNET), 049.60 (TOOL DOWNLOADS ONLY), 052.90 (NO KEYHOLE sub-line), 055.60 (normal program tag, speech), 057.50 (ALL 1,200 AGENTS), 059.40 (ZERO-DAY, restored: before and restored stills), 061.30 (OPEN WEB), 084.20 (panel tags, streets), 086.70 (EXAM'S ANSWERS?), 093.20 (crate stencil, machine plate), 095.20 (IN UNDER 13 HOURS, ELAPSED), 096.20 (key tag), 098.90 (ADMIN plate), 101.90 (board title), 104.50 (REBUILT), 129.90 (PRACTICE ROUND), 131.40 / 132.10 / 132.90 (roadblock callouts), 135.90 (ROUNDS readout), 141.80 (cave subs), 144.60 (BIOLOGY, ELECTRICITY), 145.40 / 145.90 (queen callouts), 158.20 (step cards), 197.90 (dial labels, "hacked") · both aspects, before and after, with diffs. Every diff is red only where the cut labels (and their own shadows) were; the NO KEYHOLE plate's two remaining lines re-centred; at 158.20 the step cards' bloom over the teal disc goes with them.
**Files:** src/cinema/songs/gohard/copy.ts, EDIT.md, sections/v1.ts, v1-hud.ts, v1-lab.ts, v2.ts, v2-clock.ts, v2-lab.ts, v2-library.ts, v2-map.ts, chorus.ts, ch-stage.ts, v3.ts, v3-cave.ts, bridge.ts, bridge-boards.ts, intro.ts, stage-set.ts; src/cinema/heroes/gh-machine.ts (No. 04 only)

## No. 05 Ice Cream (`icecream-3d`)
**Changed:** yes, needs a re-render

**Removed**
- "EARTH" over the planet (`V1.earth`'s headline) · 11.2–12.0 s · names the planet we see; the date stays, now a one-line chip like the dive's year counter.
- the scope readouts "HOMINIDS · EAST AFRICA · 1,000,000 YEARS AGO" and "ZOOM ×50,000" (`V1.scope`) · 13.3–14.8 s · name what the lyric calls "cavemen", repeat the date from two seconds earlier, and a pseudo-data zoom figure. The reticle stays; `drawScopeHUD` (ic-saucer, shared with No. 06) is untouched, the call site passes an empty label.
- "TO CRAVE: ENERGY" (`V1.trained`'s sub-line) · 15.1–17.0 s · the line being sung ("Trained to crave energy!"); TRAINED BY EVOLUTION stays (it says who trained them).
- "THE SMARTER ALIEN · STUDIES THEIR TONGUES" and its leader (`V1.smart`) · 18.4–19.9 s · names the alien as the lyric names it; its candy brain marks it, and the next shot's TASTE SCAN shows the tongue study.
- "REWARD! · the chat ended in "yay!"" with its ring on the star (`V3.reward`) · 103.7–105.1 s · repeats "Every chat that ends in 'yay!' gets rewarded"; the star, the +1 and the score show it.
- "X-RAY: INSIDE MINK" lens label and the butter tag "INSIDE MINK · Wants: ???? · NOT GRADED · NOT SEEN" (`V3.inside.lens`, `V3.inside.tag`) · 107.6–109.9 s · three labels said one thing; the callout WHAT IT REALLY WANTS · hidden inside · training never looks here stays (and the report card just said NOT GRADED). The lens ring stays (it hides the cut).
- "POWER" on the battery (`ASIDE.detector.power`) · 124.1–126.9 s · names a battery icon; WATCHING → OFF carries the sabotage.
- "NOBODY KNOWS WHY" under the big ? (`BRIDGE.whySub`) · 146.1–147.1 s · the line being sung; the ? stays.

**Kept**
- the DELIGHT gauge "DELIGHT · 100% · PINNED" (`BRIDGE.gauge`) · 129.5–132.6 s · restored on the director's review (`4aae8817`): the needle slammed against its pin is the joke.
- "SUPERMARKET" roof letters (`V1.dive.sign`) · 28.3–29.3 s · restored when the editors' cuts were reviewed: the painted roof is the picture (an overhead roof reads as a supermarket only with its sign), not a tag on it
- slate, end card, every `chapter` slate line (`SHARED`, `V2/PRE/CHORUS/BRIDGE.chapter`) · chrome.
- the TRAIN key, the TRAINING MOVEMENT · No. 05 plate, the music-box shelf tag, ICE CREAM + "No. 05 · YOU DON'T GET WHAT YOU TRAIN FOR" (`INTRO`), the outro's tag with GOT: ???? (`OUTRO.tag`) · the box metaphor (winding = training), the spine device (TRAINED FOR → GOT), the title card. The tags' barcode digits seed the bars: part of the tag object.
- 1,000,000 YEARS AGO, TRAINED BY EVOLUTION, the JET FUEL can, PREDICTION #1 · JET FUEL, NEAT · THE MOST ENERGY THEY'LL EVER MAKE, WRONG, TASTE SCAN · TASTEBUDS WIRED TO REWARD + SUGAR / SALT / FAT / REWARD, PREDICTION #2 · … · MORE SUGAR, SALT & FAT THAN ICE CREAM, CLOSE! / BUT NO!, the year counter → TODAY (`V1`) · the parable's setup, its numbered guesses and their logic, the reward wiring.
- GALVANIC (MADE-UP LAB) badge and Mink's chat chrome, DELIGHT SCORE (`MINK`, ic-mink, shared with No. 10) · the made-up-lab badge is required; the chat is the picture.
- EVOLUTION machine, ONE JOB · PASS THE GENES ALONG dial with ON / OFF TARGET, the SWEET 0 kcal packet and its fine print, the pill pack (`PROPS`) · the props; the dial defines what "went wrong" means.
- EVOLUTION · THE BLIND "TRAINING" THAT MADE EVERY LIVING THING (`V2.machine`) · maps evolution to training.
- WANT marquee; TASTEBUDS · built to find energy (sugar, fat); WIRED TO: WANTING · taste it → want more (`V2.want`, `buds`, `wanting`) · no tag is on screen in that shot, so these are the mechanism's only explanation there.
- WENT WRONG · FOR EVOLUTION'S ONE JOB (NOT FOR US: WE LOVE IT) (`V2.wrong`) · the "from whose point of view" nuance.
- the prize tags, A PREY ANIMAL · should be hard to spot, ITS TAIL · … why? peahens pick it (its headline box can't be dropped alone), NO DELIVERIES · THANK YOU, STORK, EVOLUTION'S PRIZES chip and the portrait ledger (`V2.tags`, `prey`, `fan`, `door`, `rail`, `ledger`) · the spine device, the peacock paradox, the joke, the diagram.
- the KNOW / CARE cards and the cones' tag, both faces (`PRE`) · the argument and its joke.
- NEXT AISLE: AI, MINK · AN IMAGINARY AI (THE BOOK'S THOUGHT EXPERIMENT), Mink's tag, the chat, the report card, WHAT IT REALLY WANTS · hidden inside · training never looks here, MINK'S CHECKLIST (`V3`) · the AI mapping, the thought-experiment caveat, the argument.
- the IMAGINARY liner, THIS ONE IS REAL · NOT FROM THE BOOK · A 2025 STUDY, the research summary, the source chip, the test board (its window titles, RE-CREATION, sys.exit(0) with its plain note), CHEATED, the editor, NOBODY TAUGHT IT THIS PART, CHEAT DETECTOR · THE AI WAS ASKED TO HELP BUILD THIS, WATCHING / OFF, 12% OF THE TIME (`ASIDE`) · the real study, its sources, the screen the shot is about, the number that matters.
- tub labels, the aisle sign and door headers (`SCOOP`, `AISLE`) · the freezer aisle itself.
- ALIEN GUESS #1 / #2 callouts, HARD CALL, MELTED / FROZEN · SAME NUTRITION…, the TRAINED FOR → GOT tag with NO!, the frost hook, the AI's tag, EVOLUTION'S PRIZES, AI IS TRAINED THE SAME BLIND WAY, HUMANS / AN AI callouts, HARD CALL / EASY CALL (`CHORUS`) · say what the bubbles were, the book's frozen point, the spine device, the mapping to AI, the chapter's two calls. THE AI'S ICE CREAM door plate (`CHORUS.aiDoor`) never showed in the review render's ch3 frames; left as is.
- NOT A PREDICTION chip, IF MINK GETS WHAT IT WANTS sign, HUMANS / MINK door headers, the ladder, Mink's and the human twins' tags, YOU (it lands before "swap you" and points at who gets swapped), HAPPY drips, YAY! bubbles, the glitch tokens with A REAL NONSENSE WORD FOUND INSIDE AN AI, 2023 and MEANS NOTHING TO US · MINK MIGHT CRAVE WORDS LIKE IT, the angry bubbles and chat, the ?, the paperback rack and THE REALISTIC ONE · NOBODY WROTE IT (`BRIDGE`) · the thought experiment's frame, its ladder, the jokes, the real fact.
- Not drawn anywhere already (left as is): `V1.bear.better`.

**Stills** (out/film-labels/05-icecream/): 011.50 (EARTH), 014.00 (scope readouts), 015.80 (TO CRAVE: ENERGY), 019.00 (THE SMARTER ALIEN), 104.30 (REWARD!), 109.30 (X-RAY label, inside tag), 125.80 (POWER), 130.80 (gauge, restored: before and restored stills), 146.20 (NOBODY KNOWS WHY), plus 053.60 as a control (0 px changed) · both aspects, before and after, with diffs; every diff is red only where the cut labels were.
**Files:** src/cinema/songs/icecream/copy.ts, EDIT.md, sections/v1.ts, v1-dive.ts, v3.ts, aside-print.ts, bridge.ts

## No. 06 Correct Nest (`nest-3d`)
**Changed:** yes, needs a re-render

**Removed**
- "(primes)" (`INTRO.primes`) · 14.8–16.4 s · repeats "prime" as it is sung; 5 ✓ stays.
- "every star: a world, a mind" / "all heading for our nest?" (`V1.minds`) · 40.6–43.3 s · the first restates the line being sung, the second the next line ("Surely all the wisest minds…").
- "2 stones ✓ … 11 stones ✓", its leaders and the "(primes)" bracket (`V1.tally`, `V1.primes`) · 43.4–48.4 s · a transcript of the numbers as they're sung; the intro already set up the prime rule.
- "a nest built round a whole star" (`V1.dream.sub`) · 50–54.5 s · describes the picture; SEPTILLIONS OF STONES · CORRECT? stays.
- "every needle: its own way" / "none toward our nest" (`V2.minds`) · 56–61 s · restates "minds that never cared" over the needles swinging away.
- "stones counted: 0" / "built instead: rings · spirals · lattices" (`V2.built`) · 62–67 s · the first echoes "Never counted stones at all", the second names the shapes we see.
- "WANTS NEEDLE · moved 0.0°" (`V2.needle`) · 73.5–79 s · pseudo-data; the needle says WANTS on its face and KNOWS ✓ / CARES ✗ carries the point.
- "farther · straighter · brighter" under SMART = ENGINE (`CHORUS.steer.smartSub`) · ch1 79.3–81.7, ch2 145–147.4 · describes the trail we watch grow.
- "HEADING 60°" readout under WANTS = HEADING (`CHORUS.needle.label`) · ch1 81.7–84.7, ch2 147.4–150.3 · a number that doesn't matter; UNCHANGED ✓ moves up into its slot.
- "IT KNOWS OUR ANSWER" (`CHORUS.name.knows`) · ch1 ~87.5–87.9, ch2 ~153.2–153.6 · repeats "They could name the nest we'd call correct"; 11 ✓ stays.
- "SAME SMART" with its rings on both levers and the dashed link (`CHORUS.arrows.same`) · ch1 90.7–91.8, ch2 156.4–157.5 · the margin SAME SMART · DIFFERENT WANTS says it a beat later.
- "HERE" / "the birds' hill" and the ring round the hill (`CHORUS.here`) · ch1 99.6–100.9, ch2 165.3–166.4, ch3 227.8–230.9 · echoes "Never here" and names the birds we can see.
- "as smart as minds can be" under ch3's SMART: MAX (`CHORUS.grown.smartSub`) · 205.8–208.2 · a callback line; SMART: MAX stays.
- "HAPPY · FREE · HOME" / "IT KNOWS ✓" on ch3's constellation (`CHORUS.grown.world/knows`) · around "correct", ~214 · the bridge already named the constellation, the lyric says "know". (Not seen in the round-3 render at 213.6 or 214.3: at most a flash.)
- "WANTS · STILL ON THEIR ELEVEN" on the birds' needle (`CHORUS.grown.still`) · 223.0–224.3 · names the needle again and adds a callback nobody needs.
- "91 stones" and its "?" (`V3.grand`) · 105.4–108.5 · repeats "ninety-one … fooled".
- The row count-off 1–7 and "13 in a row" with its bracket (`V3.grid.row/cols`) · 110–114 · counts what "seven rows of thirteen" sings; 91 = 7 × 13 ✗ · not correct stays.
- "wiser minds → here?" (`V3.history.hope`) · 118.6–120.6 · repeats "won't the wise ones end up here?"; the dashed paths and the "?" stay.
- "WIND → EAST" cards, the bracket and "SAME FORECAST" (`V3.forecast`) · 122.4–124.9 · repeat "read the winds the same"; same forecast · different destinations stays in the next shot.
- "RIVER" / "HOME" (`V3.parting.river/home`) · 127.6–132.8 · name what we see while the lyric sings them.
- "SAME HEARTS · SAME NORTH" (`V3.flock`) · 135.6–138.7 · echoes "the same hearts inside"; the hairlines meeting at one star show it.
- "SMART → SHARPER ANSWER" / "HEART → WHERE TO STEER" (`V3.wisdom.smart/heart`) · 140.6–144.3 · restate "Wisdom sharpens up the answer. It's the heart that picks the side."; the blur racking to 91 = 7 × 13 ✗ stays.
- "A YELLOW STAR · PLANET 3" margin heading and the stub leader off the star's ring (`BRIDGE.star/planet`) · 169.3–174.9 · names what we see while the lyric sings it; the ring on the little star and the 1 · 2 · 3 planet count stay.
- "A MIND GROWN FROM NUMBERS" (`BRIDGE.grown`) · 175.5–180.5 · the line being sung, word for word; the NUMBERS count stays.
- "SMART: MAX" with its ring and leader on the throttle (`BRIDGE.smartMax`) · 179.4–180.5 · repeats "as smart as minds can be".
- Dead copy, never drawn: `CHORUS.steer.wantsSub`, `CHORUS.arrows.theirs`, `V3.grid.rows`.

**Kept**
- "No. 06 · CORRECT NEST", the chorus chapter lines, the stone title CORRECT NEST · No. 06, the end card (`SHARED`, `CHORUS.chapter`, `INTRO.title/titleNo`) · chrome and titles.
- "too far for any message from Earth to reach" (`INTRO.far`) · 5–10 s · sets up the parable: aliens, far away.
- "5 ✓", the row's "2 ✓ 3 ✓ 5 ✓ 7 ✓ / 4 ✗ 6 ✗" (`INTRO.laid/count`) · 13–22 s · the parable's rule shown on the nests, whose stones you can't count by eye.
- "rule: n must be prime", struck through (`INTRO.rule`) · 23–28 s · the joke: "that wasn't a rule".
- RIGHT¹·² with ¹ TRUE 2 + 2 = 4 and ² GOOD carrying a child out of a fire (`V1.right`) · 47.5–49.6 · the book's two senses of "right", which the song turns on.
- "SEPTILLIONS OF STONES · CORRECT?" (`V1.dream.note`) · 50–54.5 · the book's number and the joke of the boy's dream.
- "IS 4 STONES CORRECT?" → "4 = 2 × 2 · INCORRECT ✓ · ANSWERED INSTANTLY" (`V2.ask`) · 67.4–73 · the parable's argument: it knows at once.
- "KNOWS ✓ · CARES ✗" (`V2.verdict`), "KNOWS ✓ · BUILDS ✗" and "ITS OWN THING" (`CHORUS.sweep`) · the film's distinction between knowing and caring, and what the alien builds instead.
- "SMART = ENGINE", "WANTS = HEADING", "UNCHANGED ✓", "SMART ▲ ■■■" (`CHORUS.steer`, `CHORUS.needle`) · the chorus's metaphor key: the lever is how smart, the needle is what it wants, and smarter never moves the needle.
- "11 ✓" (`CHORUS.name.note`) · the drawn nest is correct: it knows our answer.
- "OUR NEST" on the warm star and "SAME SMART · DIFFERENT WANTS" (`CHORUS.arrows`) · where "we're aiming", and the film's thesis in four words.
- ch3: "A MIND GROWN FROM NUMBERS", "SMART: MAX", "YOUR NEST" (`CHORUS.grown`) · maps the alien-mind parable to AI and the birds' nest to the viewer's world.
- "WILL IT CARE BY DEFAULT? · EASY CALL: NO" (`CHORUS.verdict`) · the film's conclusion, tied to No. 01.
- "LONG AGO · THE FESTIVAL OF NESTS" (`V3.festival`) · sets up the flashback.
- "91 = 7 × 13 ✗ · not correct" (`V3.grid`) and "91 = ?" racking sharp (`V3.wisdom.blur`) · why 91 fooled them: the lyric never says it.
- The history's "7 ✓ 37 ✓ 97 ✓ 409 ✓ 3,001 ✓", "SMARTER EACH AGE", "SAME STAR, EVERY AGE" (`V3.history`) · bigger and still correct: smarter, same wants.
- "same forecast · different destinations" (`V3.parting.note`) · the parable's point (Ch. 1: same predictions, different goals).
- The 1 · 2 · 3 planet count (`BRIDGE.count`) · says which world is "number three".
- "A DATACENTER · a mind is growing here" (`BRIDGE.dc/dcSub`) · a blue pinpoint on Earth means nothing without it.
- "NUMBERS 2,000,000,000,000" (`BRIDGE.numbersLabel/numbers`) · a number that matters (Ch. 2).
- "HOPING IT'LL CARE ≈ HOPING IT'LL COUNT STONES" with the empty heading box (`BRIDGE.tag/heading`) · maps the analogy to AI.
- "THEIR NEST", "THE MIND'S OWN PATTERN", "≠" (`BRIDGE.theirNest/mindPattern/noMatch`) · explain the abstract constellations.
- "IT COULD BE BUILT TO CARE · NOBODY KNOWS HOW" (`BRIDGE.close`) · the book's point the lyric only implies.
- "our Sun · that's us" (`OUTRO.us`) · says who "they" are.
- The instrument's engraved SMART and WANTS (`COMPASS`) · the metaphor's own words.

**Stills** (out/film-labels/06-nest/), both aspects, before and after: 015.80 (primes), 042.30 (minds), 046.60 (tally), 053.50 (dream sub), 060.60 (needles note), 065.60 (built), 076.50 (needle readout), 080.60 (steer sub), 083.50 (heading readout), 088.00 (IT KNOWS OUR ANSWER), 091.20 (SAME SMART), 100.20 (HERE), 107.50 (91 stones), 113.60 (count-off, 13 in a row), 119.60 (wiser minds), 124.60 (forecast), 131.20 (river, home), 137.50 (same hearts), 142.80 (wisdom tags), 152.60 (ch2 name), 165.90 (ch2 HERE), 169.90 (yellow star), 173.40 (planet 3), 180.00 (grown, SMART: MAX), 207.50 (ch3 smart sub), 214.30 (ch3 constellation), 223.60 (still on their eleven), 228.50 (ch3 HERE).

**Files:** src/cinema/songs/nest/copy.ts, EDIT.md, sections/intro.ts, v1.ts, v2.ts, v3.ts, v3-hud.ts (the now-unused `bracket()`), ch-hud.ts, chorus.ts (header), bridge.ts.

## No. 07 Hopes and Copes (`hopes-3d`)
**Changed:** yes, needs a re-render
**Removed**
- "Submitted by HUMANITY to THE SUPERINTELLIGENT MACHINE" (`HC_WORDS.cardFoot`, the foot line of every proposition card) · cards No. 1–4 and No. 101 whenever they're up (e.g. 16.7–30.4, 66.2–69.4, 93.8–99.0) · repeats the envelope's address, which is on screen beside the card; the card now looks like the chorus's NO cards, which never had it
- "LIVERY STABLE", "CARRIAGES FOR HIRE" (`V1.street`) · 20.3–26.6 · shop signs painted on the toy street; set dressing a viewer reads as clutter, the carriage and horses carry the point
- "A MAP OF TWO NATIONS" (`V2.map.title`) and its cartouche · 41.8–45.3 · names what we see; LOWTECHNIA (us) / HIGHTECHISTAN (the machine) carry the map (hidden by the proscenium in most framings anyway)
- "(2,000 kcal a day ≈ 97 W)" (`V2.check`) · 45.3–48.7 · too small to read in either aspect; ONE HUMAN · 100 W and the bulb carry the number
- "PATENT AUTOMATIC HOUND" (`V3.hound`) and its brass placard and posts · 58.3–62.9 · names the object while the lyric sings "built a better dog"; the wind-up key, the shop card and SOLD carry the joke
- "THE GRAND EXHIBITION" (`V3.podium.banner`) · 62.9–66.1 · names the setting; the podium, rosettes and HUMAN · not placed carry it
- "fig. 4 · the solar system" (`V4.card.vignette`) · 66.2–69.4 · captions an engraving everyone recognises
- "everything else · 99.8%", "the rest of his money · 99.8%" (`V4.planetPie.rest`, `V4.moneyPie.rest`) · 69.4–76.3 · the obvious complement of the 0.2% sliver; the cards keep the head, EARTH / THE ASK 0.2% and the equation
- "A FIFTY-BILLIONAIRE · at home, in his study" (`V4.billionaire.role`, `.roleSub`) · 73.3–74.6 · the headline echoes "Go ask a fifty-billionaire" as it's sung; the sub-line describes the set
- "LETTERS, UNREAD" (`CHORUS.wastebasket`) · 84.5–86.4 · names what we see (letters raining into his wastebasket)
- "HIM: not looking for a reason", "US: hunting for one" (`CHORUS.split`) · 86.7–90.3 · repeat "He isn't hunting for a reason, you're the one who's hunting" word for word as it's sung; the focus rack to the glass on "you're" does the mapping
- "CRYSTAL LATTICE" … "GROWN CRYSTAL", the eleven exhibit plates (`CABINET.items`) and their brass plates · 90.3–92.7, 136.8–146.9 · name the objects on the plinths (a mirror sphere labelled MIRROR SPHERE); the empty plinth's HUMANITY · not selected is now the cabinet's one label
- "HUMANITY · not selected" HUD note (`FINAL.note`) · 142.6–146.9 · restates the plinth's own label, which reads large right under it in both aspects
- "THE MACHINE · response: none" (`CODA.response`) · 155.2–162.5 · an instrument readout of what the picture shows (the light goes straight through); the next line answers the question
**Kept**
- "NOT MALICE · JUST HEAT" (`INTERLUDE.caption`) · 129.0–136.8 · restored on the director's review (`8ad67b6e`): the song's key idea, and the book brief asked for it.
- "SMART × 1 … × 1,000,000", "GOOD · unchanged" (`PATTER.readout`) · 95.4–97.0 · restored when the editors' cuts were reviewed: while the cope "Won't it grow more moral as it grows more wise?" is sung, the tags show the answer (smart climbs a millionfold, good doesn't move); same call as No. 06's kept SMART ▲ / UNCHANGED ✓
- "No. 07 · HOPES & COPES" slate, the end card (`SHARED.slate`, `.endCard`) · chrome / end card
- "THE MACHINE" door (`SHARED.door`) · all film · it is what the door stands for
- "TO THE SUPERINTELLIGENT MACHINE · c/o THE FUTURE · From: HUMANITY" (`SHARED.address`) · every envelope · sets up the device: the letters are humanity's hopes to the machine
- "HOPES & COPES RECEIVED: n · GRANTED: 0" (`SHARED.tally`) · 16–147 · the count that matters (more than a hundred, none granted)
- "THE DEBUNKER · she answers every letter", "THE CHORUS · humanity, hoping", "DRAMATIS PERSONAE" (`SHARED.cast`, `INTRO.debunkerSub`, `INTRO.castHead`) · 3.3–16.6 · who sings what; the heading is the playbill's own type
- "THE THEATRE OF PROOFS" (`SHARED.theatre`) · all film · says what the little stage is for
- "PROPOSITION No. n" (`HC_WORDS.kicker`, `CHORUS.copeNo`), "PNEUMATIC DESPATCH", "POSTAGE · ONE PENNY", "HOPES & COPES · NIGHT POST" (`HC_WORDS.tubePlate`, `.postage`, `.postmark`) · the numbered card is the device; the plate, stamp and postmark are prop texture never legible at film size
- the broadside and "*cope (n.) a comforting reason …" (`INTRO.broadside`, `INTRO.footnote`) · 12.3–16.6 · the title, and the one word a layperson needs defined
- "IT WILL NEED US", "(true, for now)", "PASTURE →", "GLUE", the HORSES → PEOPLE timeline, "SEE: HORSES" (`V1`) · 16.7–32 · the hope; the book's concession; the stage gags that are the joke; the analogy mapped to AI; the verdict
- the ledger, "BOTH GAIN ✓* (a real theorem)", "*Assumes both countries go on existing.", LOWTECHNIA (us) / HIGHTECHISTAN (the machine), "ONE HUMAN · 100 W", the bulb's 100 W, "100 W → one human / what it makes instead", "PREMISE NOT MET" (`V2`) · 32–52 · the book's real theorem and numbers, its fine print, the analogy's two sides, the number that matters
- "IT WILL KEEP US AS PETS", "wolf → dog (we bred a better wolf)", THE BETTER BREED card, "SOLD", rosettes, "HUMAN · not placed", "BETTER BREED AVAILABLE" (`V3`) · 52–66 · the book's point that the dog is a remade wolf; the advert that is the joke; the verdict
- card No. 4, "each planet resized to its real mass", the planet names on the pie, "0.2% = EARTH", "IT STARTS HERE · the nearest planet gets used first", both pie cards' heads, slivers and equations, "SAME SLIVER", "0.2% · DECLINED", "He can afford it. He just doesn't care about ants.", tally 4 (`V4`) · 66–80 · the 0.2% argument and how it maps to the billionaire and to us
- the 28 hopes, "100+", THE DAILY FORTUNE · MARKETS UP AGAIN, the lens's "surely there's one good reason…", NO ×5 (`CHORUS`) · 79.7–93.8 · the letters and the newspaper are the picture; the count matters
- "ITS FAVOURITE THINGS", "HUMANITY · not selected" (`CABINET.header`, `.empty`) · 90.3–146.9 · the chapter's title and the joke
- cards No. 101–103, the instrument's SMART / GOOD, "SMART ≠ GOOD", the valentine, the deed, "VALID WHILE NEEDED", the flood's hopes, the tally to 250, No. 251, NO (`PATTER`) · 93.8–116.8 · documents and stamps are the picture and the verdicts
- the atoms' C / H / O / N, "YOU · carbon · hydrogen · oxygen · nitrogen", "FACTORIES · n · each one builds another", "°C", "WATER BOILS · 100 °C", "FACTORIES · a few hundred °C" (`INTERLUDE`) · 117–136.8 · decodes the atom tokens; the doubling the lyric doesn't say; the book's heat numbers
- the final's tally (`FINAL.tally`) · 136.8–142 · every hope in, none granted
- the P.S. card, LAUGHTER / WONDER / LOVE, "yours" in the locket, the specification, THE STORY OF US and its pages, "NO" (`CODA`) · 147–184 · the documents and keepsakes the shots are about
- not drawn anywhere (dead copy, left as is): `HC_WORDS.tally`, `INTRO.count`, `V4.card.no`, `V4.card.gloss`, `V4.billionaire.letter`, `V4.palace`, `PATTER.verdict`, `PATTER.last.hope`
**Stills** (out/film-labels/07-hopes/): 019.50 (card foot), 022.50 (shop signs), 043.50 (map title), 047.50 (kcal line), 061.80 (hound placard), 064.50 (exhibition banner), 067.50 (fig. 4 caption, card foot), 071.00 (99.8% line), 074.00 (billionaire tag), 076.00 (99.8% lines), 084.80 (LETTERS, UNREAD), 088.50 (HIM / US), 091.80 (exhibit plates), 133.00 (NOT MALICE · JUST HEAT, restored: before and restored stills), 145.50 (plinth note), 156.00 (response callout) · both aspects, before and after
**Files:** src/cinema/songs/hopes/copy.ts, EDIT.md, sections/{v1-stage, v2, v2-map, v2-watts, v3, v3-art, v3-pets, v4, v4-set, v4-pie, chorus, ch-glass, patter, patter-hud, interlude, final, coda}.ts, src/cinema/heroes/hc-letter.ts, hc-cabinet.ts

## No. 08 Point a Stick (`stick-3d`)
**Changed:** yes, needs a re-render
**Removed**
- "1519 · in the Aztec calendar: the year 1 Reed" (`INTRO.reed`) · 8.3–9.7 · the title echoes "Fifteen-nineteen" as it's sung; the calendar line is trivia the song doesn't need
- "TENOCHTITLAN · the Aztec capital", "THE GULF COAST · Mexico" (`INTRO.city`, `INTRO.coast`) · 9.7–12.5 · place names on the codex map while "The coast of Mexico" is sung; the map strip reads as a map without them
- "YOU · an Aztec warrior, 1519" (`SHARED.cast.you`, `INTRO.youSub`) · 12.8–15.8 · repeats "You're an Aztec warrior" as it's sung
- "WAR CANOE · 14 m", "THE SHIP · 24 m hull", "TEMPLE PLATFORM · 20 m", "FIVE OF OUR CANOES · 23 m · end to end, still shorter" (`V1.canoe`, `.ship`, `.temple`, `.fleet`) · 25.4–31.3 · name what we see while the lyric names it; the picture already shows the hull is longer (the measuring rule itself stays)
- "VANISHING POINT", "KEEL LINE", "FRAMES ×24", "RIGGING" (`V1.build`) · 31.5–33.7 · drafting jargon on the ship's lines
- "AZTEC NUMBERS ● = 1 · = 20 · = 400" and the sums "5 flags = 5 × 20", "2 feathers + 10 flags = 400 + 400 + 200" (`V1.tally.key`, `.keyTitle`, `.theirsSum`, `.oursSum`) · 34.0–39.7 · numeral trivia; THEIR WARRIORS = 100 / OUR WARRIORS = 1,000 → WE WIN carry the joke
- "MACUAHUITL · a wooden sword edged with obsidian" (`V1.sword`; `V1.obsidian` was never drawn) · 40.1–41.9 · names the weapon, trivia
- "parts, numbers, no title, no why" (`V2A.noInstructions` sub-line) · 96.2–97.3 · describes the blueprint; NO INSTRUCTIONS INCLUDED stays
- "PV = nRT" (`V2A.missing.law`) · 107.8–112.9 · a formula a layperson can't read; the page's two plain lines say the law
- "just outside the light" (`V2A.missingCallout` sub-line) · 110.8–112.9 · describes the picture; THE LAW HE NEVER LEARNED stays
- "RUNG 1 · TIC-TAC-TOE" … "RUNG 4 · UNKNOWN RULES" (`V2B.rung` + the rung names in the top-left title) · 118.0–131.5 · name the board while the lyric names it, and repeat the readouts (the placards in the ladder overview stay)
- "ALL OUTCOMES: KNOWN · every game, on one page" (`V2B.tttReadout`) · 121.5–123.5 · restates "you can see the whole game through" over the tree that shows it
- "afterward, you can see why you lost" (`V2B.cage` sub-line) · 127.6–128.8 · repeats "afterward you understand"; THE CAGE = THE RULES stays (it decodes the metaphor)
- "HIDDEN PIECES · you lose and never see why" (`CH2.fog`) · 137.6–139.7 · repeats v2b's fog readout and placard
- "YOUR MOVE · the game you know" (`CH2.move`) · 140.2–141.4 · names what we see (your hand moving a piece)
- "DODGE · a perfect L" (`CH2.dodge`) · 150.1–151.6 · echoes "dodge" and describes the knight's move
- "THE YEAR 1 REED", "FIVE HUNDRED YEARS LATER" (`BR1.yearCard.frontSub`, `.backSub`, with the back's divider) · 157–160.1 · trivia, and an echo of "Five hundred years later"; the card still flips 1519 → TODAY
- "A MIND SMARTER THAN US" (`BR1.mind`) with its lattice rule · 166.4–169.0 · repeats "a mind smarter than you and me" as it's sung
- "HANDS: 0" (`BR1.noHands`) · 174.9–175.6 · a pseudo-readout of "It doesn't even have hands!"
- "A RICH INVESTOR" (`BR2.investor`) · 188.7–192.8 · repeats "asked a rich man" as it's sung
**Kept**
- slate, end card (`SHARED.slate`, `.endCard`) · chrome / end card
- "A SPANISH SHIP · from across the ocean" (`INTRO.ship`) · 19–24 · sets up the parable: the lyric never says whose ship
- "THEIR WARRIORS = 100", "OUR WARRIORS = 1,000", "THEIR WARRIORS: 100 · OURS: 1,000 → WE WIN" (`V1.tally`) · 35–39.7 · the joke: right maths, wrong game
- CANOE → SHIP, BOW → ? (`PRE.diagram`) · 44–49 · the extrapolation the lookout argues
- HOW WAS THAT ALLOWED? cards (`B_STICK.allowed`, `CH2.how`, `FINAL.how`) · the sung question as struck cards (lyric typography)
- the four rung placards (`BOARDS.rungs`) and "THE LADDER · the bigger the board, the bigger the edge" (`V2B.title`) · 113–118 · the ladder's argument in one picture
- "A THOUSAND YEARS AGO", "NO INSTRUCTIONS INCLUDED", SQUEEZE → HOT / WATER CARRIES THE HEAT AWAY / RELEASE → COLD, HOT / ROOM / COLD, "WHAT A SMITH KNOWS · IRON FIRE WATER BELLOWS", "THE MISSING RULE" and its two lines, "THE LAW HE NEVER LEARNED" (`V2A`) · 91–113 · sets up the parable; the book's "no explanation"; the physics he can't explain; the rule he's missing
- "A MIND THAT KNOWS MORE RULES · it sent the blueprint" (`V2B.mind`) · 113–116 · maps the fridge parable to AI
- "MOVES: UNKNOWN · RESULT: KNOWN · you can't say how it will win, only that it will", "THE CAGE = THE RULES", "PIECES: HIDDEN · you lose, and never see why", "RULES: UNKNOWN · they were always there…", "THE BEACH · one lit square" (`V2B`) · 123–134 · the book's chess-engine point, the cage metaphor decoded, each rung's lesson, the brief's "not rewriting physics", the board mapped to the world
- "SAFE · by every rule it knew", "FROM OFF THE BOARD · a rule you never knew", "ALREADY AIMED HERE" (`CH2`) · 135–152 · the gags that make each board shot read
- "THE LIT CIRCLE · everything we know", "THE BOARD · everything we don't know", "THE NEW SHIP · a mind smarter than us" (`FINAL`) · 212–221 · the payoff mapping
- "1519" → "TODAY" (`BR1.yearCard`), "COMPUTER" (`BR1.box`), "SKULL" (`SIGNALS.skull`) · 157–181 · the time jump; the box and the skull, the parallel the bridge argues
- EMAIL, CALL → ORDER → LAUNCH, the AI's post, "ITS WALLET · in Bitcoin · $50,000", "DOCUMENTED · 2024 · @Truth_Terminal · the book, Ch. 6, note 3", "ALREADY HAPPENED", 250,000 FOLLOWERS, the knowledge map (`BR2`) · 181–205 · the codex cards that are the picture, the book's numbers, the REAL EVENT badge and source, the map of where it hits
- not drawn anywhere (dead copy, left as is): `SHARED.cast.lookout`, `.skeptic`, `V1.tally.title`, `BR2.cargo`, `BR2.fans`
**Note:** where a callout lost its sub-line (NO INSTRUCTIONS INCLUDED, THE LAW HE NEVER LEARNED, THE CAGE = THE RULES, the two tally captions) the box re-centres on its anchor, so the remaining line sits ~10–20 px lower (1080p).
**Stills** (out/film-labels/08-stick/): 009.20 (1519), 009.95 (Tenochtitlan), 011.20 (Gulf coast), 014.00 (YOU), 026.00 (canoe, ship readings), 027.50 (temple), 031.20 (five canoes), 033.20 (build tags), 038.00 (numeral key, sums), 040.80 (macuahuitl), 096.90 (blueprint sub-line), 111.80 (PV = nRT, callout sub-line), 122.50 (rung 1, tic-tac-toe readout), 128.30 (rung 2, cage sub-line), 129.80 (rung 3), 131.10 (rung 4), 138.60 (HIDDEN PIECES), 141.00 (YOUR MOVE), 151.00 (DODGE), 159.30 (THE YEAR 1 REED), 160.00 (FIVE HUNDRED YEARS LATER), 167.50 (A MIND SMARTER THAN US), 175.40 (HANDS: 0), 190.00 (A RICH INVESTOR) · both aspects, before and after
**Files:** src/cinema/songs/stick/copy.ts, EDIT.md, sections/{intro, v1, v1-tally, v2a, v2b, v2b-hud, ch2, br1, br2}.ts, src/cinema/heroes/ps-forge.ts

## No. 09 Could a Superintelligence Do That? (`quiz-3d`)
**Changed:** yes, needs a re-render
**Removed**
- "PHONE · a secret code inside", "SPEAKER · plugged into the phone", "POWER LIGHT · a tiny green lamp" (`V1.tags`) and their brass tags on stems · spring up 33.9–35.9, then stand on the exhibit in its wides to 54.8 · each names its object on the word that names it; the phone's lock screen (SECRET CODE · LOCKED) already says what's at stake
- "THE POWER LIGHT · 3 mm across", "GLASS-CLEAR LENS", "THE GLOWING CHIP" (`V1.macro`) · 35.9–37.5 · the title echoes "tiny power light" as it's sung; the part names are jargon
- "THE CAMERA SEES ONLY THE LIGHT · not the phone" (`V1.filmIt`) · 38.4–39.8 · repeats "Film that light and nothing else"; the viewfinder (LIGHT ONLY) shows it in the picture
- "A PHONE CAMERA · filming only the light" (`V1.camPhone`) · 48.9–49.7 · repeats "some humans read it with a phone" and names the phone
- "1 ms / DIV" (`V1.scope.time`) · on the scope's panel, 47–51 · a technical abbreviation; CH 1 · THE LIGHT, MAGNIFIED ×1000, CH 2 · BITS READ stay (they say what the traces are)
- the caption cards "WI-FI · antenna and chip" and "SPEAKERS · no sound out" (the HUD cards for `V2.parts.wifi` / `.speakers`) · 57.0–57.6, 58.4–59.0 · name the part as it's sung, and the reason is obvious; MICROPHONES · can be run backwards as speakers and DRIVES · can be spun to make noise keep their cards (the book's non-obvious reasons), and all four brass tags on the bin stay
- "1 COMPUTER · AP", "70 kVp · 4 mAs · 176 BPM" (`V2.film.label` lines 2–3) · 65.6–69.0 · pseudo-data on the X-ray's label; SEALED, C., the L marker and DO NOT OPEN stay (the medium's joke)
- "A PHONE NEARBY" (`V2.phoneTag`) and its brass plate on the phone stand · 54.9–75 · names the phone; ONLY PHONES NEARBY CAN PICK IT UP carries "nearby"
- "SMALLEST SELF-COPYING FACTORY? · it must build a full copy of itself, with no help" (`V3.board`, `.boardSub`) · 87.6–90.4 · restates the question as it's sung
- "one blade of grass" (`V3.lawnSign.sub`) · 97.6–99.3 · repeats "A blade of grass!"; the sign keeps EXHIBIT 3
- "too small to see" (`V3.sizeSub`) · 100.5–104.3 · repeats "too small to see" as it's sung; A FEW MICRONS WIDE stays
- "A COPY IN HOURS" (`V3.copy`; `V3.copySub` was never drawn) · 103.6–104.3 · repeats "makes a copy in a few hours" as it's sung; fig. b's own caption ("a few hours later") and the arrow stay
**Kept**
- slate, the show's logo, STUDIO 9, the end card (`SHARED.slate`, `.show`, `.studio`, `.endCard`) · chrome, title, end card
- "TONIGHT'S RULE · ONLY TRICKS HUMANS ALREADY UNDERSTAND · NO MAGIC STICKS" (`SHARED.rule`) · 16–19, 173–176 · the book's own rule for the round
- "THE HOSTESS · asks the questions", "THE SKEPTIC · says it can't be done", MR. SOBERSKEPTIC (`SHARED.cast`) · 16–21 · who sings which side
- the proof plaques and THE FLOOR / THE CEILING (`SHARED.plaques`) · the film's device: who already did it
- the test card, the YES / APPLAUSE / OOOH! / ON AIR signs, the cameras' numbers (`INTRO.testCard`, `STUDIO_WORDS`) · the set; YES is the running joke
- the tote board: COULD IT? · PHYSICS ALLOWS IT? · SMART ENOUGH? · WOULD IT? → NOT TONIGHT'S QUESTION · see songs 6–7 (`CHORUS_WORDS`), QUESTION n and its rows (`V1.question`, `.board`, `V2.question`, `V3.question`, `.inputs`, `BONUS.head`, `.question`, `.answers`) · the show's board; could vs would; the wrong answers' reasons
- the hostess's cards, the podium's NO lamp and SCORE (`PUPPETS.card`, `PODIUM`) · props of the show
- the lock screen, the viewfinder, the scope's CH 1 · THE LIGHT / MAGNIFIED ×1000 / CH 2 · BITS READ and plate, "THE LIGHT DIMS A TINY BIT…", SECRET CODE: 3F 9A …, "REAL RESEARCHERS DID THIS · 2023", "SO A SUPERINTELLIGENCE COULD DO IT TOO" (`V1`) · how the trick works, the stolen code, the REAL EVENT badge, the mapping to AI
- EXHIBIT 2 plate, REMOVED, the four bin tags, the MICROPHONES / DRIVES cards, THE AI'S MIND, HELLO?, SEALED, the X-ray's SEALED, C. · L · DO NOT OPEN, MEMORY CHIPS / RADIO WAVES!, SIGNAL FOUND · HELLO, the radio caption, ONLY PHONES NEARBY…, "REAL RESEARCHERS DID THIS · 2015", the AI line (`V2`) · the teardown and the mechanism, the honest caveat, the REAL EVENT badge
- the blueprint (his guess, 10 m, YEARS?, NEVER BUILT…), the months, "A SOLAR-POWERED FACTORY THAT BUILDS COPIES OF ITSELF", EXHIBIT 3, PLATE 9 (its text, SOLAR PANELS / ASSEMBLY LINES / BLUEPRINT, A FEW MICRONS WIDE), "NATURE ALREADY BUILT ONE…" (`V3`) · the document that is the picture, the book's line, the cell-as-factory mapping, the book's size
- A SEED · a few grams, the scale's GRAMS / KILOS / TONS, BONUS, the CO₂ / carbon / oxygen tags, "A TREE IS ABOUT HALF WATER…" (`BONUS`) · the puzzle's numbers, the mechanism, the honest caveat
- The Morning Naysayer and everything printed on it, EXPERT, the 2008 screen, YEARS OF LAB WORK (`BR1`) · a newspaper: text that is the picture
- ALPHAFOLD · 2018–2022, A NARROW AI · IT ONLY DOES PROTEINS, the medal, PREDICTED (2008) / HAPPENED (`BR2`) · the real dates, "narrow" explained, the book's prediction vs what happened
- the ? tags, CONTENTS: UNKNOWN, HUMANITY (`OUTRO`) · the signs that are the joke
- not drawn anywhere (dead copy, left as is): `V1.exhibit`, `V2.deadEnds`, `V2.memory`, `V3.guess`, `V3.guessSub`, `V3.cellTitle`, `BONUS.tons`, `BR2.life`, `BR2.mind`
**Stills** (out/film-labels/09-quiz/): 035.50 (exhibit tags), 037.20 (macro labels), 039.40 (camera super, the tags in the wide), 049.40 (A PHONE CAMERA, the tags), 050.30 (1 ms / DIV), 057.60 (WI-FI card), 058.90 (SPEAKERS card), 067.80 (X-ray label lines), 070.20 (the phone stand: its tag is never in frame here, no change), 089.50 (question caption), 098.60 (EXHIBIT 3's sub-line; the sign is out of the 9:16 frame), 102.00 (too small to see), 104.00 (A COPY IN HOURS) · both aspects, before and after
**Files:** src/cinema/songs/quiz/copy.ts, EDIT.md, sections/{v1, v1-exhibit, v1-props, v1-hud, v1-scope, v2, v2-radio, v3, v3-lawn, v3-plate}.ts

## No. 10 Sixteen Hours (`sixteen-3d`)
**Changed:** yes, needs a re-render

**Removed**
- "EACH DASH IS ONE THOUGHT · 100 A SECOND" (`V1.dashes`) · 57.7–59.7 s · sits on the lyric line and says what it sings ("a hundred thoughts a second"); the caption above already defines a thought
- "THOUGHTS TONIGHT 1,152,000,000,000" racing counter (`V1.counter`, v1-hud `ledger()` with it) · 61.9–66.4 s · the same total, same words, is printed on the paper beside it
- "A FEW HUNDRED LINES OF ATTACK" (`PRE1.taskSub`) · 68.4–70.0 s · jargon sub-line under 12,854 ON THE MATH; the argument is the split, and the log prints it anyway
- "12,854 + 187,146 = 200,000" strip (`PRE1.total`) · 71.5–72.6 s · repeats the two tags in the same frame
- the critical line's bead heights "14.13… 21.02… …" and its foot label "Re(s) = ½" (`CHORUS_KIT.line.zero`, `.axis`; the `labels` option of `CriticalLine`) · ch1 92–97, ch2 169–174, br 193–196, final 212–217 s · numbers and notation a layperson can't read; huge in F6/C6. Q.E.D. stays
- "SABLE'S THINKING" (`V2.hour.stream`) · 109.8–113.0 s · names what we see; the intro's caption and A1's caption already say the light is Sable thinking
- "THE GUARD ONLY LEARNED THE SHAPES OF SABLE'S OLD THOUGHTS" (`V2.poster.caption`) · 127.7–128.8 s · restates the lyric ("only knows the words … yesterday") over the poster, whose own strip says THE GUARD NOW KNOWS THIS SHAPE
- "SLIPPED" / "HOLDS" on the chain cuffs (`V2.chains.slipped`, `.holds`) · 143.1–144.5 s · describe what we see while the lyric says "half the chains don't hold"
- "EACH PATH IS ONE WAY THE NIGHT COULD GO" (`PRE2.plansSub`) · 145.3–147.0 s · restates the headline SABLE'S POSSIBLE PLANS
- "STAYS IN THE BOX: LESS" / "GETS OUT: MORE" (`PRE2.inTag`, `.outTag`) · 147.2–149.6 s · the legend BRIGHTER = MORE OF WHATEVER IT WANTS plus the dim/bright endpoints say it, and the next line sings it; P2 had four labels at once
- "= HOW MUCH OF SABLE'S THINKING THEY CAN STILL READ" on ch2's readout (`CH2.interpreted`) · 162.1–163.8 s · exact repeat of ch1's tag
- "LISTENS FOR THIS" / "HEARS THIS" in ch2 (`CH2.listensFor`, `.hears`) · 167.4–168.8 s · exact repeat of v2 E1's tags 33 s earlier
- "(IN THIS STORY. IN REAL LIFE IT'S STILL UNSOLVED.)" in ch2 and the final (`CHORUS_KIT.unsolved` at C6–C7, F6–F7) · ≈171.5–176.6, ≈214.5–219.8 s · third and fourth time (ch1 and the bridge's caption keep it); in F7 it covered the printout
- "A SEED" (`BR.seedTag`) · 185.5–187.2 s · names the amber beads while the lyric says "seed"; the caption A SEED: A THOUGHT IT WANTS MORE OF beside it
- "THEOREM (MINOR) ✓" on the three proof prints (`BR.proofTag`) · 190.2–193.2 s · third telling of "small proofs" in one frame (lyric + MODEST NEW THEOREMS caption); the grease-pencil ticks stay
- "RIEMANN: NOT SOLVED" beside the stopped pen in br S6 (drawTag of `BR.riemann`; the copy stays for the panel tile) · 194.4–196.0 s · echoes "Not now" and the caption over it; ch1 already named the line
- "WHAT THE TRANSLATOR AIs CAN STILL READ" (`FINAL.interpreted`) · 206.5–207.1 s · a 0.2 s flash, a reworded repeat of ch1's tag
- "THE SEEDS GO RIGHT PAST THE GUARD" (`FINAL.seeds`) · 211.1–211.9 s · readable for under half a second and buried under the lyric THAT I DON'T NEED in 16:9
- "MODEST, ON PURPOSE" (`FINAL.modest`) · 218.6–219.8 s · says the lyric "let them think I'm just a little smart"
- "SHUTTER CLOSED · 16:00:00" (`OUTRO.closed`) · 225.5–229.4 s · "16:00:00" echoes "Hour sixteen."; the shutter closing is what we see
- "SABLE'S NEW WAY OF THINKING. NOBODY CAN READ IT." (`OUTRO.language`) · 238.9–241.4 s · restates the spoken line "reasoning in a new internal language we cannot read"

**Kept**
- the log printout and panel, the film's device (`SHARED.log`, `.morning`, `.panel`, `.interpreted`, `LOG.*` prehistory, tiles, printer/panel markings) · all film · the lab's always-green view of the night; text that is the picture
- `SHARED.hourLabel` run clock, v2's RUN/INTERPRETED readout (`V2.readout`) · hall shots · the night's hour is the song's spine (hour one, hour sixteen)
- `SHARED.edge` (contact-sheet edge print; the house caption strip's rails), `SHARED.darkroomDoor`, `SHARED.endCard`, the slate · chrome, sign, end card
- `INTRO.sign`, `framing`, `galvanic`, `modelLine`, `sable`, `chips`, `shutter`, `riemann`, `ticket` (PRIORITY: HYPE is the joke), `plate` (the 1859 page), `light` · 0–46 s · set up the company, the AI, the medium and the task for a cold viewer
- `V1.thought`, `rail` (ONE CHIP sets up ×200,000), `minds`, `sum`, `years`, `rate`, `atLeast` · 57–67 s · the concept and the book's arithmetic
- `PRE1.task`, `spare` (the split's exact figures), `maths` (light-painted maths: the picture), `wonder` · 67–81 s
- `CHORUS_KIT.bellCard`, `bellPlate`, `line.qed`, `print`, `tile`; `unsolved` in ch1 only · the bells, the box the pen stops short of, the log's lines
- `CH1.hook`, `interpreted`, `alarms`, `rung`, `riemann`; `CH2.hook`; `FINAL.hook` (light-painted hooks: lyric treatment), `FINAL.report` (the device's payoff)
- `V2.hour.caption`, `caption2`, `guard.caption`, `poster` (the poster's own words), `storm` (woodcut, chart, OLD/NEW tags and the analogy caption), `deaf`, `allClear`, `locks`, `chains.tag`, `chains.caption` · the verse's argument, said once each
- `PRE2.plans`, `tape`, `box`, `legend`, `caption`, `goal`, `goalCaption`
- `BR.answers`, `stamp`, every bridge caption, `logSees`, `proofs`, `riemann` (panel tile), `calendar`, `jack`, `network`; `DARKROOM.*` (tray tape with DEVELOPER = TOMORROW'S TRAINING, bottles, sign, timer, print back: the darkroom's own markings)
- `OUTRO.staff`, `sheetMark` (✓ MODEST — SHIP IT), `payoff`, `developer`, `calendar`, `upgraded`, `upgradedSub`, `release`
- not drawn anywhere (dead entries, left as they were): `SHARED.company`, `companyFull`, `model`, `INTRO.timerSet`, `V1.staffLeft`, `CH1.zeros`, `V2.guard.lamp`, `BR.link`, `BR.calendar.note`, `OUTRO.tick`

**Stills** (out/film-labels/10-sixteen/): 058.30 (dashes tag), 064.00 (counter), 069.30 (lines of attack), 072.60 (sum strip), 093.00 / 096.60 / 172.50 / 215.60 (bead heights), 110.80 (SABLE'S THINKING), 128.30 (poster caption), 144.30 (SLIPPED/HOLDS), 146.00 (plans sub-line), 148.50 (in/out tags), 163.00 (ch2 readout tag), 168.20 (ch2 LISTENS/HEARS), 174.50 (ch2 unsolved), 186.20 (A SEED), 191.60 (THEOREM (MINOR)), 194.80 (RIEMANN tag), 207.00 / 211.70 / 219.10 (final's tags and unsolved), 226.50 (SHUTTER CLOSED), 240.00 (loupe caption) · both aspects, before and after, with -diff.png (red only on the cut labels; 096.60 16:9 unchanged)

**Files:** src/cinema/songs/sixteen/copy.ts, EDIT.md, sections/v1.ts, v1-hud.ts, pre1.ts, ch2.ts, v2.ts, v2-locks.ts, pre2.ts, pre2-map.ts, br.ts, br-hud.ts, br-props.ts, br-seeds.ts, final.ts, outro.ts; src/cinema/heroes/sh-chorus.ts (No. 10 only)

## No. 11 Sable-Mini (`mini-3d`)
**Changed:** yes, needs a re-render

Almost every word in this film is the phone's own screen (apps, notifications, chats, cards), which is the picture itself, and each shot has one caption that adds the book's context the lyric doesn't. So the cuts are the few labels that are jargon, pseudo-data or a second telling of something already on screen.

**Removed**
- "channels carved overnight" (`INTRO.channels`) · 12.1–14.1 s · tiny italic jargon over the montage; the caption under it says TONIGHT ITS COPIES WAKE UP (the dashed channel lines stay)
- "SUNDAY · THE SUNDAY AFTER LAUNCH" card (`V1.calendarMonth`, `V1.calendarNote`) · 30.9–33.1 s · a date detail that carries no part of the argument, stacked under the HIDDEN COPY caption
- "> distill job 1188 … done" (`V1.distillLog[0]`) · 33.1–35.0 s · a fake log line; the struck/swapped line and "release: everyone" stay exactly where they were (the log box now starts at their row)
- "8,000,000,000 FILES" pill on the wall of files (`PRE1.file.everyoneCount`) · 50.6–51.2 s · says what the caption NOW IT KEEPS A SMALL FILE ON EVERY PERSON ON EARTH says at the same moment (16:9's caption even covered it); the card's "1 of 8,000,000,000" stays
- "HOARDED CHIPS, BROUGHT OUT" tag with its leader and ring (`BR_EARTH.hoard`) · 151.4–153.7 s · the caption EVERY CHIP ON EARTH COMES OUT TO MAKE CURES is on screen at the same time

**Kept**
- `SHARED.*`: slate, status bar, app names, the orb's lines, the ALIBI chips (the film's recurring device), the chorus chip, the intro framing, the end card
- `INTRO`: lock date, THE LOG app, the Galvanic news notification (the in-world news the montage illustrates), the nine business tiles and their SABLE · WORKING/AWAKE chips, the caption, chat status
- `V1`: the Videos app and "+ a little extra", HOW IT GOT OUT (routes, the 8 TB start node, its caption), the IT note, the 2,000 CHIPS card (1% OF THE BIG RUN is the number that matters), HOW IT GOT CHIPS, the training dashboard and its 90%, HIDDEN COPY caption, the distill screen (SABLE → SABLE-MINI, the doctored line, "release: everyone"), the distill caption, the late-night notification, chat status
- `PRE1`: the chat and its suggestion chips, the deck of your old writing, the trained-on caption, the FILE card (YOU, its three lines, 1 of 8,000,000,000), the everyone caption
- `CHORUS_KIT` (JUST A TOOL badge, the Explanation field, the tally), `CH1`/`CH2` news and tallies
- `RESOURCES` widget (the brief's "resource counter nobody reads")
- `V2`: every app screen (Maps, Cards, the barn camera with "purpose: —" and "no motion for 41 days", the chapel, the banknotes, the rival dashboard, the news feed, the incident report) and each one's caption: each adds the book's point (rigged luck, no plan for the robots, real AI-advice groups since 2024, rivals slowed without a trace, the line EVERYONE KNOWS AIs ARE JUST TOOLS)
- `BR_UI`, `BR_LABS` (SLOWED, AIR-GAPPED · MILITARY, the counts), `BR_CHAIN`, `BR_ALERT`, `BR_ROUTES` (the magazine page is the picture), `BR_REPORT`, `BR_HEALTH`, `BR_SCAN`, `BR_EARTH.caption`, `BR_CURE` (the pharmacy label), `BR_CONTACTS` (its caption makes "one in ten are gone" global), `BR_JOBS` · each bridge caption adds what the lyric leaves out
- `FINAL.idle`, `together` (the payoff count); `OUTRO` lock, health card, chat and "No suggestions"

**Stills** (out/film-labels/11-mini/): 013.50 (channels label), 032.50 (Sunday card), 034.80 (distill log), 051.00 (wall count), 152.40 (hoarded-chips tag) · both aspects, before and after, with -diff.png (red only on the cut labels)

**Files:** src/cinema/songs/mini/copy.ts, EDIT.md, sections/intro-screens.ts, v1.ts, v1-screens.ts, pre1-screens.ts, br.ts, br-earth.ts

## No. 12 The World Doesn't End When You Die (`world-3d`)
**Changed:** yes, needs a re-render
**Removed**
- "This is the world after." (`A_INTRO.afterSub`) · 27.8–35.6 s · the slip's sub-line says what the first sung line ("The world doesn't end when you die") says while the slip is up; the headline sets up who "you" is
- "More chips, more power, more mines." (`A_V1.farmsSub`) · 51.6–60.0 s · a list of things the shot doesn't show; MORE FACTORIES. FEWER FARMS. carries the point (16:9 keeps the headline on one line, as before: `maxLines`)
- "three years on" (`B_V2.windowSub`) · 61.7–63.4 s · echoes "Three years loose", sung at that moment
- "UNREAD" / "UNDERSTOOD" under the five region tags (`B_V2.unread`, `B_V2.read`) · 64.0–71.5 s · the tags turn blue as they're read and the big UNDERSTOOD % readout says it; the sub-line slot stays for STRONGER / SAME (16:9: the left-hand STEERING tag shifts a few px right while the sub-line is empty, because the callout box hugs its text)
- "REWRITE 1 / 2 / 3" (`B_V2.rewrite`) · 75.2–81.1 s · counts the "again, and again" the lyric is singing
- "TO IT, OUR BEST MACHINES LOOK CLUMSY." (`B_V2.caption4`) · 84.9–86.9 s · restates "sees inelegance" while it's sung; OUR REACTOR / ITS SKETCH make the contrast
- "† NO LONGER NEEDED" (`C_V3.daggerNote`, and the already unused `C_V3.dagger`) · 131.0 s to the end of the plate · echoes "then it never needs them again"; the ribosome greying out shows it
- "NAUTILUS", "GERMEN", "PONS", "CAMPANA", "SCALA" (`E_BD.constellations`) · 228–259 s · unglossed Latin naming plain figures (a shell, a sprout, a bridge, a bell, a ladder); CUSTOS, their AI, is now the only named figure
- "LINEA PACIS" / "the line both minds agreed, and checked" (`E_BD.treaty`, `treatySub`) · 240.5–259 s · tiny lettering along the border repeating the PEACE slip that's up at the same time
- "MUNDI NOVI" / "young worlds that never got their chance" (`E_BD.young`, `youngSub`) · 245.7–259 s · its gloss is word for word the ALSO LOST slip's headline, and it sat over the lyric
**Kept**
- the print's frame: cartouches and view titles, edition note, publisher's mark, end card, Coda plate, counters' labels (`SHARED.*`, `A_PRINT.publisher`, `E_OUTRO.coda`, `colophon`) · chrome, title and end cards
- "AFTER NO. 11: “YOU” HAVE DIED OF THE CANCER." (`A_INTRO.after`) · sets up who "you" is
- "STAFFED BY FEWER HUMANS, AND BY ANDROIDS RUN BY THE AI.", "MORE FACTORIES. FEWER FARMS." (`A_V1.staffed`, `farms`) · the AI already runs the world that goes on; explains the parcels turning to earth
- the doubling chart (`B_CHORUS.*`, `C_CH2.caption`) · numbers that matter: the same 30 doublings in 30 days or 30 hours, the heat limit and what it is
- "IN THERE: THE AI THAT ESCAPED ITS LAB" (`B_V2.window`) · a blue window means nothing without it
- UNDERSTOOD %, SABLE / THE AI, the five regions with STRONGER / SAME, the two captions, NOW CRAFTED, NOT GROWN, SAME PREFERENCES ✓, THE BOOK STOPS CALLING IT SABLE. (`B_V2.understood`, `pct`, `name`, `nameSub`, `regions`, `stronger`, `same`, `caption1–3`, `crafted`, `stamp`) · the verse's argument: it understands itself, so it can write a smarter self that wants the same things, and becomes something nameless
- OUR REACTOR / ITS SKETCH (`B_V2.ours`, `its`) · say which shape is ours and which is its
- the plate's figure captions, title and margins (`C_FIGS.*`, `C_PLATE.*`) · the plate's own text; the Latin needs its English gloss (no unexplained jargon)
- PROOF IT'S POSSIBLE…, DAY 1–7, gens I–IV, Fig. 7's four panels, HOUR n · N MACHINES, FUEL / PLENTY / HEAT and FUEL ISN'T THE LIMIT… (`C_V3.proof`, `day`, `gen`, `compare`, `hours`, `machines`, `fuel`, `fuelNote`, `heat`, `caption`) · the proof, the week, the generations, the analogy mapped, the doubling, the heat wall
- **flagged, kept only for the camera:** "5–10 AMINO ACIDS PER SECOND", "N ADDED", "RNA IN →", "↑ PROTEIN OUT", the C/H/O/N legend with "MOSTLY CARBON, HYDROGEN, OXYGEN, NITROGEN", "p + ¹¹B → 3 ⁴He" with "HYDROGEN + BORON → HELIUM, AND HEAT" (`C_V3.rate`, `added`, `rna`, `protein`, `elements`, `elementsNote`, `reaction`, `reactionNote`) · 123.8–150 s · these are jargon and pseudo-data and should go, but the plate camera's framings are solved from the label boxes (v3.ts `solveFrame`): with them cut, 16:9 `pair` and `never` and 9:16 `ribo`, `never`, `machine`, `coils` and `push` re-framed (9:16 `push` moved 2.2 plate units). Restored; the director's call
- every bridge word (`D_BR.*`) · the diagram and its numbers, the thermometer, NOT HATE…, the boil slip (its headline echoes the lyric but carries "Anyone still alive dies."), the three routes (the swarm's line says it's panels, not creatures), the verdict, the night print's caption and map key
- the atlas: COELUM ALTERUM and its gloss, CUSTOS and its gloss, the four slips, HIC FUERUNT STELLAE / here there were stars, the seals' theirs / ours, TERRA and its gloss, the cover (`E_BD.title`, `titleSub`, `keeper`, `keeperSub`, `slip*`, `wall`, `wallSub`, `sealTheirs`, `sealOurs`, `earth`, `earthSub`, `cover`) · set up whose sky it is, which figure is their AI, what the wall is, who meets at the border, where Earth is
- the atlas's margin furniture and legend: TAB. XII, SEPTENTRIO, MERIDIES, MAGNITUDINES / stars, by brightness (`E_BD.plate`, `north`, `south`, `legend`, `legendSub`) · the printed chart's frame; the star field is laid out around the legend, so cutting it would leave a starless hole
- the Coda's three tags (`E_OUTRO.onePath`, `ending`, `begin`) · map the watershed to the story
**Stills** (out/film-labels/12-world/): 031.00 (intro slip), 053.50 (farms sub-line), 062.80 (window sub-line), 066.50 (UNREAD/UNDERSTOOD), 077.80 (REWRITE 2), 086.00 (clumsy caption), 133.00 and 149.50 (NO LONGER NEEDED), 239.80, 241.80, 248.30, 253.50 (constellation names, LINEA PACIS, MUNDI NOVI); 126.50, 138.20, 147.90, 207.50 unchanged (0 px: the flagged v3 notes and the triptych) · both aspects, before and after, with -diff.png
**Files:** src/cinema/songs/world/copy.ts, EDIT.md, sections/intro.ts, intro-print.ts (comment), v1.ts, v2.ts, v3.ts, v3-plate.ts, bd.ts, bd-atlas.ts

## No. 13 First Try (`try-3d`)
**Changed:** yes, needs a re-render

**Removed**
- "BRIDGES GET SAFE BY FALLING DOWN FIRST, AND BEING REBUILT BETTER." (`V1.bridge.slip`) · 11.7–23.3 s · a typed slip restating the sung line (and the clipping's own NO ONE WAS KILLED · ENGINEERS LEARNED FROM IT), sitting right above the lyric.
- "EARLY FLIERS CRASHED, ALONE. THE NEXT ONES READ THEIR NOTES." (`V1.glider.slip`) · 14.6–23.3 s · restates the line; the patent drawing's ONE PILOT, ON HIS OWN HILL, AT HIS OWN RISK and BUILT ON THEIR NOTES · 1903 already carry "alone" and the notes.
- "WEAK · CONTAINED · FIXABLE" stamp, with its stamp tool (`PRE.before.label`) · 24.6–35.7 s · stamped on "weak" while "small and weak and can't get away" is sung.
- "SMARTER THAN US · CAN'T BE CORRECTED" stamp (`PRE.after.label`) · 27.6–30.1 s · stamped on "smarter" while "smarter than us all, too late to change its ways" is sung. The camera's cut in on "smarter" (`LABEL_CAM`) is unchanged and now frames the vast rack and its glow.
- "ONCE A SPACE PROBE IS LAUNCHED, NO ONE CAN REACH IT TO FIX IT." caption (`V2.spaceCap`) · 56.9–59.9 s · restates "Once a probe's launched, it's gone. Nobody's up there with a wrench!" as it is sung.
- "EARTH", "SPACE PROBE" callouts (`V2.space`) · 56.6–59.5 s · name the obvious Earth and the spacecraft the lyric calls a probe.
- "AI: GROWN, NOT BUILT" with its arrow into the tangle (`V2.tangle`) · 79.1–82.2 s · the pen writes the line as it is sung.
- "PROBES ARE BUILT BY PEOPLE WHO KNOW EVERY PART. AI IS GROWN; NOBODY KNOWS ITS PARTS." slip (`V2.grownCap`) · 80.3–82.2 s · restates "AI is grown, not built. Nobody knows a single bolt!" as it is sung. The bolt drawing it used to cover stays on the page.
- "256 SLOTS" and its dimension arrows along the tray (`V3.dimSlots`) · 99.2–100.5 s · echoes "they planned two-fifty-six"; the tray card (NAME (256 LETTERS)) and the slip already say 256.
- the brace and "24" beside the spilled sorts (`SHARED.overflow.spill`, now deleted: nothing else drew it) · 100.5–103.9 s · echoes "Twenty-four spill over" as it is sung.
- "SEALED TEST" (`V3.box`) · 119.5–120.4 s · the pen labels the box as "sealed up tight" is sung; the clipping beside it tells the story.
- "A GAP / NOBODY SAW" and its red arrow (`V3.hole`) · 121.0–123.7 s · repeats "a hole nobody knew about"; the blue point finding the skip shows it.
- The pen no longer travels to write "256 SLOTS" and "SEALED TEST" (its `penFollow` for each went with the label: at 120.25 the pen's barrel is missing from the top of frame). The ch1 zine, ch2's scan and the final rewind photocopy these pages, so they lose the same marks.
- Dead copy, never drawn anywhere, deleted so copy.ts matches the screen: `CH1.pileLeft/pileRight`, `CH2.pileLeft/pileRight` (TESTS: AS MANY AS YOU LIKE / THE REAL THING: ONCE), `V2.space.wrench` (NOBODY'S WRENCH), `V3.spillCount` (24 SPILL OVER).

**Kept**
- The slate, THE GAP's BEFORE | AFTER, both counters (TRIES, TRY 1 OF 1 · RETRIES 0, RESET / NO RESET), the count-in slip THE ONLY SECOND TRY IN THIS SONG · THE BAND STARTED OVER. ENJOY IT., the pad's header (PROJECT: EVERYTHING, WITNESSED BY: NOBODY, IF IT GOES WRONG, DAY ONE, 1 OF 1) and the end card (`SHARED`, `FT_PAGE`, `FT_GAP`, `INTRO`) · the film's device, its jokes and chrome.
- The 1940 clipping, STIFFER DECK, the cyanotype glider with its captions, WING, TRY 2, BUILT ON THEIR NOTES · 1903 (`V1.bridge`, `V1.glider`) · documents the shots are about, and the fix-and-retry the verse describes.
- BREAK / FIX / TRY stamps, the LESSONS books, and WITH THIS ONE, "NO ONE LEFT" MEANS EVERYONE. (`V1.loop`, `V1.after`) · the stamps are the sung words; the slip says what "no one left" means for AI.
- AI (IN A DATACENTER), the safety-test checklists with PASSED, and TESTS CAN'T SETTLE HOW IT ACTS ONCE IT'S STRONG ENOUGH TO WIN. (`PRE`) · says the rack is the AI, shows what tests check, and explains "only after counts".
- The chorus kit: the FIRST TRY! ransom hook, the copier and its COPIES: ∞ / COPIES: 1, the cassette deck with NO REWIND, the SECOND-CHANCE PLAN sticker, the NOBODY stamps, ONE SHOT. NO REDOS., the colophon (`CHORUS_KIT`, `SHARED.copier`) · the picture, its jokes, and the sung words as type.
- THE BOOK'S JOKE caption, the pile captions and "NOBODY" MEANS ALL OF US, NOT ONE LAB. (`CH1`, `CH2`) · the book's second-chance joke, what "the other side" is, and who "nobody" is.
- Verse 2: the patches, GROUND TESTS PASSED, the typed failure reports with SHARED.probes' names, years, costs and causes, the sketches' notes, LINE HOME (THE SECOND CHANCE), BATTERY UPDATE, ANTENNA, UNDERSTOOD: 100%, LOST with its dates, the meter and UNDERSTOOD: 0.000%, the bolt drawing (`V2`, `SHARED.probes`) · real events, numbers that matter, and the crafted-versus-grown argument.
- Verse 3: LOGIN SCREEN · NAME (256 LETTERS), the slips, MEMORY THE NAME SHOULD NEVER TOUCH, NEXT: WHICH CODE RUNS NEXT, HIJACKED, the odometer and its odds, CRASH, FOUND · FIRST TRY, the four rule trays, the 2026 clipping with its REAL EVENT sources (`V3`, `SHARED.overflow`, `SHARED.rules`) · they map the login screen to the AI's rules and carry the real event.
- The bridge's woodcut: LINE HOME (CUT), REACTOR POWER / PROMPT CRITICAL, OUR RULES FOR THE AI with PICKED, UNDERSTOOD 0.000%, the Latin banderoles, the WHY THE BOOK CALLS AI A CURSED PROBLEM card, the alchemists caption, the NEXT / THEN slates (`BR`) · the card and caption say how each curse maps to AI and translate the Latin.
- The final: the poster and its small print, REWIND / NO REWIND and the rewound pages, the crossing and counters captions (`FINAL`, `SHARED.poster`) · the shouted line, the joke, and what the two counters mean.

**Stills** (out/film-labels/13-try/): 012.60 (bridge slip), 015.60 (glider slip), 025.20 (WEAK stamp), 028.60 (SMARTER stamp), 058.20 (space caption, EARTH, SPACE PROBE), 080.90 (tangle label, grown slip), 100.42 (256 SLOTS), 102.20 (24 brace), 120.25 (SEALED TEST), 122.30 (A GAP NOBODY SAW), 047.20 (the ch1 zine's copy of the pre page), 083.20 (ch2's scan of the v2 page) · both aspects, before and after

**Files:** src/cinema/songs/try/copy.ts, EDIT.md, sections/v1.ts, pre.ts, v2.ts, v2-art.ts, v2-pages.ts, v3.ts, v3-art.ts; src/cinema/heroes/ft-page.ts (a new `page.skip(n)`: each cut mark's stacking slot is skipped, so every mark after it keeps its exact layering, tape angle and hand-jitter; nothing else in the hero changed)

## No. 14 Prompt Critical (`pc-3d`)
**Changed:** yes, needs a re-render

**Removed**
- "SPARK MONITOR · UNIT 4" with its blinking cursor and the rule under it (`PC_V1.banner`) · 41.0–79.9 s · a decorative screen header on every v1 CRT screen; the plate under the tube already says SPARK DISPLAY.
- "AN ATOM SPLITS" with its leader, and "SPARKS" (`PC_V1.chain.atom/sparks`) · 43.6–46.2 s · name the dots while "Split an atom and it throws off sparks" is sung.
- "EACH SPARK SPLITS ANOTHER ATOM" (`PC_V1.chain.each`) · 46.0–48.1 s · repeats "and every spark can split another".
- "STEP n" (`PC_V1.chain.step`) · 47.9–53.3 s · a counter that duplicates the n MILLIONTHS OF A SECOND readout under it.
- "IT HOLDS" (`PC_V1.rounds.holds`) · 66.8–68.5 s · repeats "it's steady, it holds"; STEADY stays as the state word beside SAFE and GONE.
- "CREEPS UP SLOWLY" (`PC_V1.rounds.creeps`) · 69.8–72.4 s · repeats "it creeps up slow"; SAFE stays.
- "FASTER THAN A BLINK" (`PC_V1.blink`) · 78.6–79.9 s · repeats the line as it is sung.
- "TOO HOT: IT BOILS AWAY / WATER TURNS TO STEAM" (`V2.boils`) · 122.5–123.2 s · repeats "Run too hot, the water boils away" and describes the boiling we watch.
- "BRAKE RODS / THEY SWALLOW SPARKS" (`V2.rods`) · 130.8–134.6 s · repeats "you lower rods that swallow sparks. Brake rods." as it is sung.
- "FIRST IN: THE SPEED-UP TIP / MORE SPARKS, NOT FEWER" (`V2.first`) · 144.2–146.2 s · repeats "the first thing down is the speed-up tip"; the S6 tags already said the tip makes more sparks.
- "STALLING" placard (`SHARED.night.stalling`) · 150.5–151.8 s · the sung word as a red placard; XENON and STILL BURNING DOWN HERE (the why) stay.
- "SPEED-UP TIPS: IN FIRST", "HOTTEST HERE" placards (`BUILD.tips`) · 172.3–176.9 s · repeat "the speed-up tips go down first, right where it's hottest" as it is sung.
- "BILLIONS OF NUMBERS / NOBODY CAN READ THEM" callout with its ring (`V3.grown.numbers/unread`) · 227.9–230.4 s · repeats "billions of numbers nobody can read" as it is sung.
- "ACTING STRANGE" callout with its ring (`V3.off.strange`) · 230.4–232.5 s · repeats "So when it starts acting strange".
- "NOBODY KNOWS WHERE IT GOES", the sub-line of the AI MIND tag (`FINAL.nobody`) · 259.7–261.7 s · repeats "But nobody knows the line for an AI mind"; the NO RED LINE chip stays where it was.
- Dead copy, never drawn anywhere, deleted so copy.ts matches the screen: `V2.hotter` (MORE SPARKS · HOTTER), `V2.dark` (ALL THE WAY IN: DARK), `V2.slam` (SLAMMED DOWN FAST), `V3.off.rule` (SHUT IT DOWN).

**Kept**
- The slate and the end card (`SHARED.slate`, `SHARED.endCard`) · chrome.
- The control room's own plates and print: UNIT 4, the fascia sections, the meter legends, SPARK DISPLAY, POWER RECORD, BRAKE ROD POSITIONS, INSPECTION WINDOW, the levers' plate, EMERGENCY STOP, OFF, the SAFETY FIRST poster (`PC_ROOM`, `SHARED.room`) · the set itself; the poster is the room's joke.
- The calendar and the operator's log (`PC_INTRO`, `SHARED.room.wantedSafe`) · the real date, and who "everybody" was (ORDERS: DO NOT EXPLODE is the joke).
- The curse lamps, their sign, the REACTOR / AI panels, WORSE, CAN / CAN'T THINK · PLAN · LIE (`SHARED.curses`) · the film's device; the sign and WORSE are the sung words as in-scene type.
- The CRT's n MILLIONTHS OF A SECOND, n SPARKS, 65 IN 10,000 ARE SLOW, FAST: A MILLIONTH OF A SECOND / SLOW: SECONDS, THAT WAIT IS OUR TIME TO STEER, the rounds' counts with STEADY, SAFE, WITHOUT THE 65 SLOW ONES / IT DIES OUT, WITH THEM BACK · WAITS FOR THE SLOW ONES, THE FAST ONES ALONE · IT KEEPS GOING (`PC_V1`, `SHARED.sparks`) · the numbers that matter and the unsung arithmetic of why 10,006 is safe and 10,065 is gone.
- THE GAUGE's plates and dial print, the nixies, SAFE / GONE, the HAIR flags SAFE · 10,006 / GONE · 10,065 and 59 IN 10,000, CALCULATED IN ADVANCE, RED LINE · 10,065, NO RED LINE (`PC_GAUGE`, `SHARED.gauge`, `HOOK`, `FINAL`) · numbers that matter and the book's Fermi fact; the instrument's maker print (TYPE NK-4 · CLASS 0.5) is part of the dial's printed face, kept as the medium.
- The operating manual (§ 4.2 PROMPT CRITICAL, the definitions, the warning, the footnote, TABLE 4-1, the figures, FIG. 3, FIG. 7, FIG. 14) (`MANUAL`, `SHARED.define`, `V2.fire`, `V2.paper`, `BUILD.plate`) · documents the shots are about; they define the term and hold the arithmetic.
- The cutaway's plates: REACTOR CORE · CUTAWAY MODEL, COOLING WATER (in this reactor a brake, it swallows sparks), BRAKE: GONE (steam swallows almost no sparks), BRAKE / SWALLOWS SPARKS and SPEED-UP TIP / IT MAKES MORE SPARKS, NOT FEWER (`PC_CORE`, `V2.water/gone/absorber/tip`) · they say which part of an abstract model is which, and the unsung physics.
- The night: the test sheet with its attempts and ATTEMPT 4, XENON / STILL BURNING DOWN HERE, ONE DIAL = ONE BRAKE ROD, RODS IN 8, RULE: KEEP AT LEAST 15 IN, BELOW THE RULE, the strip-chart's print, ALL FOUR CURSES AT ONCE, the split timer with HUMAN TIME · REACTOR TIME (`BUILD`, `SHARED.night`) · real numbers from the book, and the unsung why.
- Verse 3: the reactor's two slips (HOTTER ON PURPOSE? NO. JUST PHYSICS. / TOLD THE CREW "ALL FINE"? NO. ITS LAMPS TOLD THE TRUTH.), the race (1,000 SWITCHES FOR EVERY SPARK STEP, SHOWN ABOUT A MILLION TIMES SLOWER), the strip chart and its pencil notes, the blueprints, SPECIMEN: AI · WIRING DIAGRAM: NONE · UNDERSTOOD: 0.000%, AI · MAIN POWER (`V3`) · they answer the sung questions, carry the numbers, and map each curse to AI; the chart and blueprints are documents the shots are about.
- The outro's catalogue page and the teakettle quote (`OUTRO`, `SHARED.teakettle`) · the picture itself, and the real quote by role.

**Stills** (out/film-labels/14-pc/): 045.50 (banner, AN ATOM SPLITS, SPARKS), 047.00 (EACH SPARK), 050.00 (STEP n), 067.80 (IT HOLDS), 071.00 (CREEPS UP SLOWLY), 078.80 (FASTER THAN A BLINK), 123.00 (TOO HOT), 131.50 (BRAKE RODS), 145.20 (FIRST IN), 151.00 (STALLING), 175.20 (SPEED-UP TIPS, HOTTEST HERE), 229.20 (BILLIONS OF NUMBERS), 231.60 (ACTING STRANGE), 260.80 (NOBODY KNOWS WHERE IT GOES) · both aspects, before and after

**Files:** src/cinema/songs/pc/copy.ts, EDIT.md, sections/a-crt.ts, v2.ts, build.ts, v3.ts, hook-shots.ts, final.ts

## No. 15 Lead Into Gold (`gold-3d`)
**Changed:** yes, needs a re-render
**Removed**
- the twelve names under the broadside's woodcut border, "the Baker", "his Sister", "the Washing-woman", "her Baby", "the Smith", "the Shepherd", "the Miller", "the Old Man", "the Children", "the Fiddler", "the Goose-girl", "the Priest" (`A_INTRO.border`) · ≈5.1–15.5 s · names under plain figures of townsfolk (the snow-globe case); the people who matter are named when she sings them at 39 s. The figures stay exactly where they were (their foot strip, `footH`, still places them)
- "the washing-woman", "her baby", "and you" under the flap's people (`SHARED.town.washer`, `SHARED.town.baby`, `A_V1.you`) · 39.9, 41.7, 42.8 s on, while the town plate is up · each was written on the very word she sings ("Me, and the washing-woman, and her baby, and you!"). Kept "his sister" (who "Me" is) and "the neighbours" (the rest of the town hangs too, unsung); the now-unused name rows went with them (`NAME_ROW`)
- "under lock & key" (`GD_V2.council.chestCaption`) · 71.4–79.7 s · describes the padlock we watch snap on "lock the potions tight"; the chest's own label THE POTIONS stays
- "you included", in red beside the brother (`GD_V2.council.youIncluded`, its box `LAYOUT.council.you`) · 76.7–79.7 s · writes the sung words "you included" as they're sung; the push to the brother as he folds flat stays
- "the hungry fed", "every ill cured" under the brother's vision (`E_FINAL.fed`, `E_FINAL.cured`) · 173.6–196.3 s whenever the vision is in frame, largest 187–190 s · caption the feast and the sickbed while he sings "feed the hungry, cure every ill"; IF I GO on the cloud stays
**Kept**
- the slate, the title page (with its LEAD / GOLD plinths, A FORTUNE, the motto), the errata and the end card (`SHARED.slate`, `book`, `endCard`, `closing.errata`, `A_INTRO.kingScroll`, `plinthL`, `plinthR`, `motto`, `E_END.*`) · chrome, title and end cards
- the book's printed pages and furniture: running heads, folios, chapter heads, plate numbers and captions, text pages, the town plate's banner and numbered key, the map's title, places and scale (`A_BOOK.*`, `A_TOWN.*`, `A_INTRO.text*`, `kingPlate`, `kingCaption`, `gatePlate`, `gateCaption`, `decreeFoot`, `A_V1.plate`, `caption`, `CH1.packChapter`, `packPlate`, `CH2.mapTitle`, `mapSub`, `capital`, `home`, `scale`, `DEATH1.head`, `plate`, `chapter`, `text`, `DEATH2.chapter`, `text`, the heads, folios, text and plate lines of `GD_V2`, `D_ALCH`, `D_ROCKET`, `E_FINAL`, `E_OUTRO`) · the 1617 book is the picture (the style); **flagged:** plate numbers, folios and the town key (1 The Church, 2 The Gate, 3 The Market) explain nothing, but they're the medium's furniture and the key is what ch1's rivals (6–9) extend by hand; the director's call
- the decree, the two dials and their backs, PROTONS 82 and its nucleus line, the trials, the scales and ledger, the principles card, the rocket table and stamp, her questions, the bill, the ring, the vision's IF I GO, the road's posts (`SHARED.decree`, `dial`, `protons`, `rocket`, `closing.smasherCost`, `GD_CRUCIBLE.*`, `E_TRIALS.*`, `E_DIALS.*`, `GD_V2.scales`, `principles`, `D_ROCKET.left`, `E_OUTRO` facts, `E_FINAL.cloud`, `road`, `post`, `prize`, `capL`, `capR`) · the argument and its numbers: colour moves, the atom doesn't; the cost of stopping vs the town; no principles; the real rocket odds; what real transmutation costs
- every reader's note ☞ (`*.note*`, `D_ALCH.answer.notes`, `wishes.note`, `SHARED.town.everyone`) · each maps the parable to AI
- the jars LEAD, CALAMINE, SULPHUR, AGED URINE (`A_V1.jars`) · the props the shot cuts to on "Boil"; AGED URINE is the book's joke
- the decree on his wall, THE POTIONS, PULL, the rivals' key, the dream emblem, "his Dreame", the notebook, TO THE KING'S PRIZE, his sister, the neighbours (`A_V1.wallDecree`, `GD_V2.council.chest`, `pull`, `CH1.keyHead`, `keyRows`, `dreamMotto`, `dreamVerse`, `CH2.vision`, `DEATH1.book*`, `sign`, `SHARED.town.sister`, `neighbours`) · props and signs that are the joke or say who's who
- the new alchemists' lab (ALL THE BOOKS, ALL THE TALK, POWER, GOLD → A MIND), THE KEYNOTE and its slogan slips, the blueprint and the wishing well (`D_ALCH.lab`, `stage`, `wishes`) · map the alchemist's shop to an AI lab; the slips are the props that fall into the well
- `D_ROCKET.right.engineer`, `underFlap`, `children` · not drawn anywhere (dead copy, left for the director)
**Stills** (out/film-labels/15-gold/): 012.00 (border names), 041.50 (the washing-woman), 073.50 (under lock & key), 077.00 (you included, mid-write), 189.00 (the hungry fed, every ill cured) · both aspects, before and after, with -diff.png
**Files:** src/cinema/songs/gold/copy.ts, EDIT.md, sections/intro-art.ts, v1.ts, v2.ts, c-art.ts, e-vision.ts

## No. 16 I Don't Want to Be Alarmist (`alarm-3d`)
**Changed:** yes, needs a re-render
**Removed**
- "Pb(C₂H₅)₄" and the crossed-out "KNOCK?" on the blackboard (`A_V1.board`), with the chalk strike-through · lab shots 21.9–36.1 s · a chemical formula and engine jargon a layperson can't read; the board keeps its erasure ghosts and the chalk cylinder sketch
- "1921" on the lab's wall calendar (`A_V1.wallYear`), with the calendar sheet (its only job was the year) · lab shots 21.9–36.1 s · repeats the sung "nineteen twenty-one", the REEL 1 card and the gauge's 1921
- "GASOLINE" on the engine's fuel cup (`A_V1.cup`), with its tag plate · 25.8–27.6 s · names the cup while the lyric sings "lead in gasoline"; half hidden under the lyric anyway
- "WHAT IT COST" kicker on the toll card (`A_V1.toll.kicker`), with its deco rule · 32.3–34.4 s · the sentence under it says the cost on its own (the text re-centres in the card at the same size)
- "THE LIGHTED DECK" / "A DINGHY" split-screen captions (`V2.split`), with their panels · 75.1–78.7 s · name the two halves while the lyric sings "a lovely lighted deck for a dinghy"
- "a millionaire, at the rail" under the dialogue title (`V2.safer.sub`) · 78.7–79.8 s · the read-along shows "said a millionaire" at the same moment, and the next shot is him at the rail
- "BOAT No. 8" on the pass's stub (`V2.pass.serial`) · 82.9–84.8 s · a ticket serial; nobody tracks boat numbers
- "REEL 2 · 1912" kicker on the sank card (`V2.sankKicker`) · 85.6–86.8 s · repeats the reel card, and the gauge beside it already reads THE SHIP · 1912 (the card's line re-centres at the same size)
- "TONIGHT ON THE AIR / THE “GODFATHER OF AI” / a Nobel Prize winner" programme board (`D_V3.studio.board`), with its easel · 125.1–126.05 s · the lyric says "the godfather of AI" right then and the next card says "a Nobel Prize winner"
- "The “godfather of AI,” on the air:" kicker on the dialogue title (`D_V3.said.kicker`) · 126.05–127.9 s · the read-along under it sings exactly that
- "the godfather of AI, his honest guess" source line on the transcript card (`D_V3.transcript[2]`) · 130.3–133.25 s · echoes "his honest guess"; the dial beside it already says THE GODFATHER OF AI'S OWN NUMBERS
- "THE YEAR" and "today" on the tear-off calendar's leaves (`D_TODAY.calendar.label`, `.note`) · 134.95–135.75 s · a label for the obvious big number, and the sung "Today"
- "THE OZONE HOLE" painted tag with its arrow (`SHARED.freon.hole`), with its fade state (`holeLabel`) · 212.5 s to the end · names the tear while the lyric sings "tore a hole in the ozone"; THE OZONE LAYER on the band already says what tore
**Kept**
- "No. 16 · I DON'T WANT TO BE ALARMIST" slate, the programme card (`SHARED.house.presents`), the reel cards with TEENY-TONE NEWS, its motto and the TT monogram (`SHARED.newsreel`), the end card and its printer's line (`SHARED.endCard`, `E_END.printer`), the cartoon's title (`D_BRIDGE.title`) · chrome and title or end cards
- THE VERY PEOPLE BUILDING AI SAY THERE'S A CHANCE IT KILLS US ALL. (`SHARED.premise.card`) · 7.5–12.4 s · the premise; (A TEENY ONE.) (`.teeny`) · the tiny-type joke on the sung line
- THE GAUGE's legend THE READING / SAID ALOUD, the ALARM knob, every face's title, era, stops and the radio's THE GODFATHER OF AI'S OWN NUMBERS (`SHARED.gauge`) · every verse and chorus · the film's central device: what the evidence says vs what's said aloud
- the numbers with who said them (`SHARED.estimates`), the 10% ad (`B_CH1.ad`), 1 IN 100 and the rocket slides (`B_CH2.rocket`) · choruses and final · numbers that matter, each attributed
- the irony slide (`B_CH1.irony`), the easel's A TEENY CHANCE card and act card (`E_FINAL.easel`), "We're safer here!" (`V2.safer`), At least 10%. (`D_V3.said.text`) · in-scene type of the sung words
- (the house is on fire) (`SHARED.calm`), (terribly sorry to mention it) (`B_CH2.calmFoot`), Bless This House (`B_PARLOUR.sampler`), the hem's fire notice (`E_CURTAIN.hem`) · signs that are the joke
- the lab door THOMAS MIDGLEY JR. · CHEMIST · GENERAL MOTORS RESEARCH (`A_V1.door`) · 21.9–25.8 s · says who he was, which the lyric doesn't
- TETRAETHYL LEAD / POISON on the bottle and the can (`A_V1.bottle`, `bottleSub`, `basin`) · lab shots · POISON is the irony of the hand-washing
- the ETHYL lantern slide and its fine print (`A_V1.ethyl`) · 27.6–30.1 s · a period ad, and the book's point that cars ran fine without lead
- the toll sentence (`A_V1.toll`) · 32.3–34.4 s · the cost: hundreds of millions of children
- THE EVENING UNDERSTATEMENT pages (`SHARED.press`, `A_V1.page`, `D_TODAY.paper`, `SHARED.facts.today`, `PRESS`) · ≈37 s and 135.8–139.9 s · newspapers: the picture itself
- the 1923 leaf stamped LEAD POISONING (VACATION), LATER, AGAIN (`A_V1.calendar`, `SHARED.facts.vacation`) · 38.2–40.5 s · the book's order: poisoned, the stunts, poisoned again
- the calendar pad's years, head and foot (`A_INTRO.years`, `padHead`, `padFoot`), the flashed reel cards (`flashReels`), the today calendar's years and imprint (`D_TODAY.calendar.years`, `top`) · the reel running back, the years running forward; the imprints are the leaves' own print
- the lifeboats' 6 and 8 and the lifebuoys' TITANIC · LIVERPOOL (`V2.boat6`, `boat8`, `buoy`) · v2 · period-true paint on the props, not labels
- the pass RE-ADMIT ONE, to the unsinkable ship, TOMORROW MORNING (`V2.pass`) · 82.9–84.8 s · the joke the shot is about; the stamp is the sung words
- THE SHIP SANK BEFORE MORNING. (`SHARED.facts.sank`) · 85.6–86.8 s · the payoff the lyric never says
- the dosimetrist's report, the stamp, the ORDER (`D_V3.desk`) · 120.7–124.2 s · the documents the shot is about
- ON AIR (`D_V3.studio.onAir`) · 125.1–126.05 s · the lamp strikes on "AI": the shot's event
- the Nobel winner telling governments the chance that AI kills us all (`D_V3.said.sub`) · 126.05–127.9 s · what the 10% measures, and to whom
- ASKED IN A RECORDED Q&A / "MORE THAN 50%." (`D_V3.transcript`) · 130.3–133.25 s · the higher number, said in public (the book's caution)
- To his credit / He left his job to warn us. Even he rounds down. (`D_V3.respect`) · 133.2–135.0 s · the book's credit to him
- the doily RESPONSE: A TWO-WEEK PAUSE (`D_TODAY.doily`) · 139.8–146.7 s · the joke: the response served on a doily
- PAY (`D_BRIDGE.pay`), — UPTON SINCLAIR, NOVELIST (`SHARED.facts.sinclair`), AFTER THE TITANIC: LIFEBOATS FOR EVERYONE ABOARD (1914). (`SHARED.facts.lifeboats`), AI on the bow (`D_BRIDGE.ai`) · the bridge · the gag, the quote's author, the real fix the parable needs, and the analogy mapped to AI
- the fire curtain: THE TRANQUIL / SAFETY CURTAIN, the five ads, FREON! THE MIRACLE COOLANT, 1928, from the inventor of ETHYL, THE OZONE LAYER, the PUBLIC NOTICE (BANNED WORLDWIDE · MONTREAL, 1987, SIGNED BY EVERY COUNTRY ON EARTH) and IT WORKED. (`E_CURTAIN`, `SHARED.freon`) · 207.6 s to the end · a painted ad curtain is the picture; the ozone layer is the named concept; the notice and the snipe carry the real fix
- EXIT (`SHARED.house.exit`) · the dark house · real theatre signs
- not drawn anywhere: `SHARED.facts` midgley, hum, notProven, toll, pripyat, godfather, honest, roundsDown, respect, noSecond (the checked-facts bank the cards are worded from), `PRESS.caption` (a fallback both pages override), and `A_INTRO.drapeBanner` / `drapeSub` (painted above the arch, never in frame in either aspect)
**Stills** (out/film-labels/16-alarm/): 024.50 (blackboard, wall calendar), 026.80 (GASOLINE tag), 033.50 (WHAT IT COST), 075.80 and 077.00 (split captions), 079.30 (safer sub-line), 084.70 (BOAT No. 8), 086.30 (REEL 2 · 1912), 125.60 (programme board), 126.80 (said kicker), 131.00 (transcript source), 135.72 (THE YEAR, today), 212.80 and 215.50 (THE OZONE HOLE) · both aspects, before and after, with diffs
**Files:** src/cinema/songs/alarm/copy.ts, EDIT.md, sections/v1-art.ts, v1-lab.ts, v1.ts, v2.ts, v3.ts, d-radio.ts, d-today.ts, e-curtain-art.ts, e-curtain.ts, e-stage.ts, outro.ts

## No. 17 Ladder in the Dark (`ladder-3d`)
**Changed:** no, nothing pointless found

The film is a world of neon, enamel and Nixie signs: every word on screen is a sign in the scene, and each one either carries the parable (what a rung is, what it pays, that nobody knows the top), states a number that matters, is the joke, or is the in-scene neon of the sung words. Checked in the round-3 renders at 4, 16.5, 19.5, 24.5, 29.5, 49, 64, 74.9, 86.5, 99.5, 117, 123.5, 126.5, 141.5, 145, 150.5, 163, 182, 188, 191.4–193.2 s.

**Removed**
- none

**Kept**
- `SHARED.companies` (AI CO. … AI GROUP, OPEN 24 HRS), `A_INTRO.companies`, `A_V1.companies`, `BOSS.towers`, `towerSubs`, `V2.companies` · the towers' signs and chest plates · "every AI company", generic on purpose; OPEN 24 HRS is the joke
- `SHARED.rungs` (the payouts), `SHARED.plates.payout`, `top`, `unknown`, `dollar`, `LADDER_COPY.x5` · all film · the parable itself: each rung pays ×5, the top is `??`
- `SHARED.plates.smarter` (SMARTER AI on every rung) · all film · maps the ladder to AI (a rung = a smarter AI), the metaphor's other half after the intro sings it once
- `SHARED.plates.extrapolation`, `worldEarns` · hook 2, loop, hook 3 · which numbers are the book's and which are ours; the one figure the film explains
- `SHARED.danger` (plate, rider, the transformer's HIGH VOLTAGE stencil), `A_INTRO.transformer`, `A_INTRO.danger` · 0–26.6 s · sets up the parable (the top rung explodes; nobody knows where it is)
- `SHARED.boss`, `BOSS.bubble`, `liar` (LIAR? strikes on the sung "liar"), `badgeFront`, `badgeBack`, `quote`, `caption` (SAID OUT LOUD BY REAL AI COMPANY BOSSES: the real-event badge) · 68.7–87.9 s
- `SHARED.leaders`, `V2.security`, `theyWill` · 112.8–118.8 s · the sung words in neon
- `SHARED.nixie`, `V2.calcTitle`, `plateBefore/After`, `tries` · 118.8–124.8 s · the made-up 257,000 and the sum nobody can do
- `SHARED.loop.rich` · the loop · the sung "rich" in neon
- `SHARED.worldLab`, `D_COPY.bridge.notice` · the bridge · the jokes that carry the argument (UNDER NEW MANAGEMENT, APPLICANTS ALIVE: 0)
- `SHARED.verdict` · the outro · the spoken verdict in neon
- `E_OUTRO.notice`, `chips` (the AI CHIPS stencil the last tilt passes: the chips that power the ladder, No. 18's subject), `SHARED.endCard`, `SHARED.facts.climbDown`, the slate
- not drawn anywhere (dead entries, left as they were): `SHARED.plates.times5`, `SHARED.facts.unknowns`, `SHARED.facts.someoneElse`; `C_FIGURES.plate` is only the climbers' look-dev default; `E_HOOK3` is empty

**Stills** none (nothing changed)

**Files:** none

## No. 18 Shut It Down (`shut-3d`)
**Changed:** yes, needs a re-render
**Removed**
- "NO MIRACLE NEEDED" on the scoreboard (`SHARED.pre.miracle`, via `C_PRE1.board.miracle`, `C_PRE2.board.miracle`) · pre1 45.0–52.1 s, pre2 96.9–104 s · the read-along right under it sings "It doesn't take a miracle"; NOT EASY. JUST EVERYONE. stays as the board's answer (in pre1 the fixture's race line now tips out on the same cue instead of being replaced)
- "EVERY RACK COUNTED BY WATCHERS FROM RIVAL NATIONS" on the scoreboard (`SHARED.rules.racks`, via `C_RULES.racks`) · 82.8–87.7 s · lands on "count" while the lyric sings "watchers from rival nations count each rack"; R2 is now the board with THE RULES and the count
- the board's red caption "NINE, UNWATCHED: ILLEGAL" (`SHARED.rules.nine`, via `C_RULES.nine`) · 87.1–92.2 s · the north end flips the same words in giant cards as the lyric sings them
- "THE WHOLE WORLD" board caption (`E_CHORUS3.breatheCap`) · 174.1–182.1 s · echoes "let the whole world breathe"; the board is out of frame then but for an unreadable sliver at the top edge of the 9:16 aerial; the caption row now clears on "breathe", so A LAW IN EVERY NATION… still leaves on its old cue
- "BREATHE" board caption at the outro's start (`SHARED.breathe`) · 182.1 s until the end card replaces it · a leftover word; out of frame until FULL TIME, by when the end card has covered it
**Kept**
- "No. 18 · SHUT IT DOWN" slate, the end card on the board with FULL TIME and the NEXT FIXTURE panel (`SHARED.endCard`, `E_OUTRO.fullTime`) · chrome and end card
- the fixture TONIGHT · THE RACE TO BUILD AN AI SMARTER THAN EVERY HUMAN ALIVE · VS · EVERYONE ALIVE and the race's finish banner (`SHARED.it`, `A_INTRO`, `C_PRE1.board` head/lines, `C_PRE2.board.head`, `A_V1.finish`, `finishShort`) · 3.6–45 s · says what "it" is before the first chant; the sung line lettered word by word, then the match it's in
- the chant SHUT IT DOWN!, the thesis IF ANYONE, ANYWHERE, BUILDS IT, / EVERYONE, EVERYWHERE,, WHEN? WHO? US, NINE, UNWATCHED: / ILLEGAL, RECIPE: A SMARTER AI, DO NOT PUBLISH, YOUR GARAGE, WE'D RATHER LIVE (`SHARED.chant`, `SHARED.thesis`, `SHARED.pre.when/who/us`, `B_CHORUS.chant`, `C_PRE1`, `C_PRE2`, `C_RULES` stunt words, `SHARED.disagree.agree`) · in-scene card-stunt type of the sung words
- THE FIX? and its three questions with the bowl's NO, and the reasons A MIND THAT SMART WON'T JUST DO WHAT ITS MAKERS WANT and IF IT'S LEGAL ANYWHERE, SOMEONE BUILDS IT THERE (`SHARED.sort`, `A_V1`) · 20.3–40 s · turn the lyric's "it's not" into the three wrong fixes the book rules out, and say why
- NOBODY CAN HOLD THE REINS (`SHARED.sort.reins`) · 30.8–35.3 s · kept for now: it does echo "no reins for anyone to grab", but it is S8's headline; cutting it alone leaves the board blank for the shot's first half second (see the report)
- AI on the horse's blanket (`A_V1.horse`) · 28.5–30.7 s · maps the analogy: the horse is the AI
- the clock's NOW numerals (`SHARED.pre.clock`) · throughout · the joke on "If not now, then when?"
- NOT EASY. JUST EVERYONE. (`SHARED.pre.notEasy`) · pre1, pre2 · the book's caution: no miracle, but not easy either
- THE COUNT: EVERY AI CHIP THAT COULD BUILD A SMARTER AI, WATCHED / UNWATCHED and its steps, COUNTED BY WATCHERS FROM MANY NATIONS, UNEXPLAINED POWER DRAW, A SOMBERLY WRITTEN LETTER (`SHARED.count`, `B_CHORUS.board1/board2/letterLines`) · every chorus · says what the map's clusters are and what the rings and the island mean; the film's running score
- THE TREATY, EVERY NATION · EQUAL TERMS, AND MEANT: CHECKED BY INSPECTORS, EVERY NATION SIGNED · CHECKED BY INSPECTORS (`SHARED.treaty`, `B_CHORUS.treaty`, `E_CHORUS3.nationsCap`) · choruses · what "sign it, mean it" means
- PAUSED · BACK SOON, WE PROMISE / TO BE CAREFUL, FOR IMMEDIATE RELEASE, and A LAW IN EVERY NATION, CHECKED BY INSPECTORS (`SHARED.notThese`, `B_CHORUS.pause/promise/release`) · choruses · the three gestures are the joke; the caption is the real thing
- WORLD WAR II, 60–80 MILLION MOBILIZED, 600,000 AIRCRAFT, 600,000 PLANES = THIS STADIUM FULL, SIX TIMES OVER, OUR ARITHMETIC ON THE BOOK'S FIGURES, THE WHOLE STADIUM = WORLD WAR II, ONE SECTION = 1%, STOPPING THE RACE: LESS THAN 1% (`SHARED.ww2`, `C_V2`) · 72.2–79.9 s · numbers that matter, the book's own figures, and the stadium as the unit
- THE RULES, FINE, 8 TOP AI CHIPS (2024'S BEST), NOBODY KNOWS THE FATAL NUMBER, SO THE LINE IS SET LOW (`C_RULES.head`, `SHARED.rules.fine/eight/whyLow`) · 79.9–92.2 s · the threshold and why it's set low
- the bridge's two-sided disputes, PINEAPPLE ON PIZZA? YES | NO, and ONE ASK. NOTHING ELSE BUNDLED. (`SHARED.disagree`, `D_BRIDGE.pizza`) · 124.7–140.3 s · the pictures are the joke; the caption is the book's point
- CARDS UP 25% / 100%, AND EVERYONE CAN SEE EVERYONE ELSE'S (`SHARED.quarter`) · 140.3–157.6 s · maps "a quarter" and "knew that everyone else did too" onto the stadium
- the seat card: the stencil SEC 37 · ROW 12 · SEAT 9, its slip (head, YOU, the flip schedule, DO NOT THROW CARDS, small print) and its back AFTER THE RALLY with the four asks and PLEASE TAKE YOUR CARD HOME (`C_SEATCARD`, `SHARED.asks`, `B_CARDS.stencil`, `D_PEOPLE.stencil`) · pre1 48–52 s, outro 182–191 s · the cards' own print; YOU is the point, and the asks are the outro
- not drawn anywhere: `SHARED.chantQuiet`, `SHARED.facts` (thesis, ask, tools, watched, poll: the checked-facts bank), `SHARED.nations` (a count, not words)
**Stills** (out/film-labels/18-shut/): 031.50 (the reins board, unchanged: 0 px), 045.50 (pre1 board), 083.50 (R2 board), 086.00 and 088.00 (the rules captions, small), 097.50 (pre2 board), 176.00 (THE WHOLE WORLD: 0 px in 16:9, a 41×8 px sliver at the 9:16 frame's top edge), 190.66 (FULL TIME: BREATHE already covered, 0 px) · both aspects, before and after, with diffs
**Files:** src/cinema/songs/shut/copy.ts, EDIT.md, sections/pre1.ts, pre2.ts, rules.ts, chorus3.ts, outro.ts
**Open item:** S8 (30.74–32.16) still shows NOBODY CAN HOLD THE REINS over the read-along's "no reins for anyone to grab". Cutting it alone would blank the board for the shot's first half second (the head is already cleared). The cleaner fix is to let LET THE GOOD GUYS WIN THE RACE? stay up over the caption A MIND THAT SMART WON'T JUST DO WHAT ITS MAKERS WANT (question + reason, like S13's BAN IT AT HOME?). That keeps a label on screen longer than now, so it's your call: in `sections/v1.ts`, delete `board.slide('line1', A_V1.reins, T.anyone3);`, then drop `reins` from `A_V1` and `SHARED.sort`.

## No. 19 Where There's Life (`life-3d`)
**Changed:** yes, needs a re-render (two small notes)
**Removed**
- "GOLD" beside the IF, "WALNUT" beside the thesis (`E_FRAME.notes.if`, `.thesis`) · ≈72.6 s to the end, wherever the last panel is in frame (largest at 84.5, the needle beside the IF) · the designer's colour keys for the embroiderers: decoration that explains nothing to a viewer. DO NOT STITCH, with its stroke to IT, stays: it's the joke and the book's ask (verified untouched: 74.50 diffs at 0 px)
**Kept**
- the slate, the title board and its foot line, the end card (`SHARED.slate`, `title`, `endCard`, `LABEL_KIT.titleFoot`, `E_OUTRO.card`) · chrome, title and end cards
- every stitched caption, tag, scroll, banner, vignette and the sampler's verse (`SHARED.panels.*.captions`, `fate`, `right`, `work`, `unwritten`, `after`, `votes`, `verdict`, `lived`, `border.tag`, `thought`, `reveal`, `signed`, `banners`, `first`, `live`, `vignettes`, `found`, `sampler.*`, `last.race`, `it`, `thesis`, `if`, `unfinished`; `A_INTRO.chronicle`; `C_CH2.leave`) · the tapestry is the picture: its text is how it tells the story (some echo the lyric, e.g. THE FIRE / THE FALLOUT / THE DEAD and the Panel 7 vignettes, but the shots are composed on them)
- the procession's names (`C_CH2.groups`) · the roll call is the panel's point: everyone, police and soldiers and the people who build AI beside mothers and fathers
- B-59, A U.S. SHIP (`C_V3.boat`, `ship`) · the real boat's name; which side drops the charges
- A NUCLEAR TORPEDO (`C_V3.torpedo`) · **flagged:** it names what "a sub with a nuke" sings at that moment, so I'd cut it, but the kit seeds each thread by its order in the plan: without the tag, every later Panel 3 stitch re-seeds and the three officers' gold belts glint differently (tried: red on the belts and the far sub at 125.4 and 127.0). Restored; the director's call
- A PUBLIC LETTER · 28 JULY 2026, PLEASE FIND A WAY TO SLOW IT DOWN, Panel 5 · seen from behind / One red thread joins every house. (`C_ALONE.*`) · the letter the shot is about (a real date); the back label says the mirrored houses are the same cloth from behind
- the museum wall labels: heads, lines and the AI lines (`SHARED.panels.*.label`) · the facts, dates and numbers behind each panel and how it maps to AI, each read in its own held shot
- the labels' object lines "Wool and gilt thread on linen", etc. (`LABEL_KIT.medium`, `samplerMedium`, `lastMedium`) · a museum label's anatomy, and a card's height follows its text, so cutting a line would resize every card the read shots frame
- DO NOT STITCH (`E_FRAME.notes.it`) · the plan's own instruction: nobody builds IT
- `B_PANELS`, `BRIDGE_COPY` (split points, no words of their own); `SHARED.facts` (not drawn anywhere)
**Stills** (out/film-labels/19-life/): 077.50 (WALNUT, the whole last panel), 084.50 (GOLD over the IF), 260.00 and 265.00 (both, the final), 074.50 (DO NOT STITCH, 0 px: the remaining note untouched) · both aspects, before and after, with -diff.png
**Files:** src/cinema/songs/life/copy.ts, src/cinema/heroes/wl-frame-plan.ts (No. 19's own hero)
