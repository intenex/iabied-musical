# Storyboard · No. 09 "Could a Superintelligence Do That?" (Cinema, video id `quiz-3d`)

**Read first:**
- `CLAUDE.md`, all five standing directives
- `docs/08-quality-bar.md` and its frames in `docs/img/bar/`
- `docs/07-cinema.md`, `docs/09-lyrics.md`, `docs/11-editing.md`, `docs/14-builder-brief.md`
- the brief `docs/book/09-could-a-superintelligence-do-that.md`. Its line table maps an older draft of the lyric (with a second contestant, Mr. Oldhand, who is cut). The take sings `songs/09-could-a-superintelligence-do-that/lyrics.md` and `src/videos/could-a-superintelligence-do-that/score.ts`. Its facts, pitfalls and Don'ts all apply.
- **The book:** `ref/book/chapters/06-wed-lose.md`, read in full from "So we will pretend that nobody in the big boats is allowed to have magic sticks…" to the end, plus the chapter's footnotes i–ii and the Ch. 6 endnotes 6–10 in `99-notes.md`. No. 08's storyboard (`docs/storyboard-08.md`) covers the first half of the same chapter.

**Take:** `songs/09-could-a-superintelligence-do-that/audio/take1.m4a`: a 1960s TV game-show swing number (brassy big band, walking bass, vibraphone, organ stabs), about 176.5 BPM, 3:11. The bridge drops into a slow, spotlit half-time feel.
- **Voices:**
  - **THE HOSTESS** is a glamorous, brassy female lead (voice `lead`). She sings the questions, the reveals and the hook, and speaks the outro.
  - **MR. SOBERSKEPTIC** is a grumpy, pompous male baritone contestant (voice `duet`). He is always wrong.
  - **THE ANNOUNCER** is the big spoken voice of the intro (voice `spoken`).
  - **The backing singers** answer in the chorus ("Do that!", "Ding ding!", "Yes!", "Don't ask why!"), in the bridge ("A narrow little AI!", "Twenty twenty-four!"), and sing "Humans did that too!" and "Nature's just the floor!" (`choir` for those two). The audience's "Ooooh!" is a `backing` line.
- **Timing:** `public/timing/could-a-superintelligence-do-that.json`, with 417/418 words located from audio and three manual anchors. **Hits key to sung words by text** (a section's `*-time.ts` using the clock's word lookup, as No. 08 does), never bare seconds. The take ends with applause (184–188.5) and canned laughter (188.5–191).

## The idea

**The quiz show is the book's own device.** Ch. 6 really does stage its evidence as a quiz show called *Could a superintelligence do that?*, with a host and a contestant named Mr. Soberskeptic. Every answer is YES, and every YES is something **already done by humans, or already growing outside**. So we build that show: a live 1960s colour-TV quiz broadcast from **Studio Nine**.

- **The rule of the show is the book's rule.** The authors tie one hand behind their back: tonight, only tricks that human science already understands. No magic sticks (No. 08's whole argument), no unknown physics. Even so, every answer is YES. The film says this rule out loud in the intro, and pays it off in the outro: "every trick tonight is one that humans already know. Imagine the ones we don't!"
- **One device: THE FLOOR.** Every correct answer earns a **proof plaque**, a heavy brass plate engraved `ALREADY DONE BY:` and then who did it. Each plaque drops out of the dark and locks into a row of slots along the front edge of the stage, the apron, under a lit header: `THE FLOOR: ALREADY DONE`. Five plaques, five slots:
  1. `HUMANS · 2023` (the power light, v1)
  2. `HUMANS · 2015` (the memory-chip radio, v2)
  3. `A BLADE OF GRASS` (the self-copying factory, v3)
  4. `EVERY TREE` (wood spun from air, the bonus round)
  5. `A NARROW AI · 2018–22` (protein folding, the bridge)

  On "Nature's just the floor!" the camera tilts from the finished floor up into the studio's **fly tower, which has no ceiling**: rigging and chasing bulbs climbing forever into the dark. Far up, one faint sign: `THE CEILING: ONLY THE LAWS OF PHYSICS`. That is the book's point in one camera move: what nature and humans have already done is the *least* a superintelligence could do, and the only limit above it is physics. In the final chorus the whole set rides up on that floor.
- **The mapping is said out loud.** Each exhibit ends with a plain caption that says what it means for AI: "a superintelligence could do *at least* this, because people (or plants) already do". The chorus line "If the laws of physics let it, and it's smart enough to try" lights two conditions on the tote board (`PHYSICS ALLOWS IT ✓`, `SMART ENOUGH ✓`). "Would it? (Don't ask why!)" flips a `WOULD IT?` panel face down: `NOT TONIGHT'S QUESTION`. Capability and motive stay visibly separate.
- **The skeptic is likeable and always wrong.** His score never leaves 0. Every NO he gives is answered by a buzzer and a real, dated fact. The comedy is at our failure of imagination, never at him, and never glee about the outcome. The outro lands with a chill: next week's contestant is all of humanity, and the TV switches off.

**A first-time viewer must leave able to say:**
1. The book asks: could a superintelligence pull off the scary stuff? To be fair, it only allows tricks humans already understand.
2. Even then, the answer is always yes. People stole a phone's secret code just by filming a speaker's power light (2023). People made a computer with its radios, speakers and drives ripped out send radio signals from its memory chips (2015).
3. Self-copying solar factories already exist: a blade of grass; a single algae cell, too small to see, copies itself in hours. Trees build tons of wood mostly out of air, using sunlight.
4. In 2008 experts said predicting how proteins fold was hopeless. A narrow AI, AlphaFold, did it, and its makers won the 2024 Nobel Prize.
5. Whatever nature and people already do is the floor of what a smarter mind could do, not the ceiling. And every trick on the show is one *we* know; the real attack would use ones we don't.

## The look

**A 1960s colour-TV quiz show, built in 3D and shot like a film.** Everything can be modelled in code (directive 5): lacquer, brass, chrome, glass, sequins, bulbs, split-flap boards, molecular models. No downloaded models.

- **The set (Studio Nine):** a polished black stage floor that mirrors the lights; a turquoise-lacquer and gold proscenium; a huge atomic-age **starburst logo** whose letters are framed by chasing bulbs and spell the show's name, `COULD A SUPERINTELLIGENCE DO THAT?`; a shimmering sequin/tinsel curtain upstage; light-box signs (`YES`, `APPLAUSE`, `OOOH!`, `ON AIR`); a big **tote board** of split-flap rows for the question number and the conditions; an **exhibit plinth** centre stage, a turntable under a glass bell jar that rises through a trap in the floor; the contestant podium and the hostess's lectern; giant boxy 1960s studio TV cameras on pedestals with red tally lights (generic, no brand); a dark studio audience in the foreground, rows of backlit heads; a frosted scrim upstage where three backing singers stand in silhouette.
- **Real optics, real light:** warm tungsten spots in visible haze, bulbs that bloom into bokeh discs, the mirror floor doubling everything, 35–85 mm lenses, shallow focus with deliberate racks, motion blur on whips. Swing-band energy in the camera: cranes, whip pans and hard cuts on the brass stabs.
- **The people are 1960s stop-motion puppets, sculpted at the shoggoth level.** Think of a high-end stop-motion feature, not a toy:
  - **THE HOSTESS:** tall and elegant. A towering platinum beehive (sculpted, with comb grooves), cat-eye liner, red lips, a gold sequin gown (instanced sequins that catch every spot), long white opera gloves, a slim stick microphone, question cards in hand.
  - **MR. SOBERSKEPTIC:** stocky, square jaw, thick black horn-rimmed glasses (real lenses that catch the light), a neat comb-over, a brown tweed suit and a red bow tie. Arms crossed, chin up. Sober and pompous, never a clown.
  - Painted-resin faces with glossy eyes (cornea, iris, catchlight), eyelids that blink, and **replacement mouths**, as real stop-motion does: a few sculpted mouth shapes that swap on each sung syllable from the aligned word times, so the singer is always visibly the one singing. Fabric reads as fabric (felt, tweed, sequins). Hands have a thumb and four fingers: count them.
  - **Never simplistic.** The user rejected "simplistic" avatars on No. 02 and asked for shoggoth-level sophistication; the human figures there had to read as modern people. Here the puppets are deliberately stylised, but sculpted with care: real form, material, light and expression.
- **The exhibits are 1960s science-show models:** chrome, Bakelite, lacquered wood bases, brass name tags and glass domes. Modern objects (a phone, a speaker, a computer) sit under the glass like museum pieces. Molecules are period ball-and-stick models. Cells are sectional museum models. The future, meaning intelligence, shows up as Cherenkov blue light (the mind inside the computer, the AlphaFold ribbon).
- **Colour means something:**

  | colour | means |
  |---|---|
  | studio black `#07080C`, lacquer turquoise `#1E8C8A`, tangerine `#F26A2E`, cream `#F3E7CF` | the 1960s show itself |
  | showbiz gold `#E8B33A`, bulb warm `#FFD9A0` | the hostess, the bulbs, YES, every correct answer (DING) |
  | buzzer red `#E0242F` | WRONG: the buzzer, the skeptic's NO |
  | brass `#B98A3A` | the proof plaques and the FLOOR |
  | Cherenkov blue `#3D7BFF` | intelligence: the mind in the computer, the AlphaFold ribbon (the same machine blue as Nos. 03, 07, 08) |
  | phosphor green `#5DFF9A` | instruments: the oscilloscope, the camera viewfinder |
  | daylight `#FFF4D6`, grass green `#4E9A3A` | nature's factories (v3, bonus) |
  | newsprint `#E9E2D0`, sepia ink `#2A2018` | 2008 (the bridge's past) |

## Style fidelity (the user's direction, 2026-10-02)

Read `docs/15-style-fidelity.md` and look at its frames in `ref/styles/`. Every medium in this film must read as a real thing made in it: its material, its details, its type and its wit. The rubric's **Style** row scores it.
- **The show itself is period-true.** Atomic-age and Googie shapes; incandescent light boxes; letterpress-printed cards with ink squash and slight misregistration; condensed grotesque and brush-script type of the period; split-flaps with real flap wear; a test card in a period idiom (original, never a real network's).
- **The puppets are real stop-motion.** Painted resin with faint tool marks; felt and tweed with fibre; and, for the in-joke, the faint horizontal seam where a stop-motion replacement face meets the head.
- **Motivated medium switches**, where the story moves into an instrument, a document or the past. Each one is rendered as that medium, not tinted:

  | where | medium | why it's motivated, and its native wit |
  |---|---|---|
  | v1, the scope trace | a green-phosphor oscilloscope CRT: graticule, beam bloom, phosphor persistence trailing the trace | it's the instrument that "reads" the light |
  | v2, inside the sealed box | an X-ray / fluoroscope view of the sealed computer (inverted density, film grain, edge marks), showing the memory chips humming and the rings leaving | the box is sealed, so the only way to see in is an X-ray. A patient label in the medium's voice: `SEALED, C. · 1 COMPUTER · AP · DO NOT OPEN` |
  | v3, the skeptic's imagined factory | a blueprint: cyan ground, white line work, dimension lines, a title block | `HIS GUESS · 10 m · NEVER BUILT · NOT TO SCALE` |
  | v3, the algae cell | a 1960s textbook colour plate: lithograph halftone, plate number, serif caption | `PLATE 9 · A SOLAR FACTORY, ACTUAL SIZE: A FEW MICRONS` |
  | br1, 2008 | a halftone newspaper page: an invented masthead, a deadpan headline, justified columns, a halftone photo of the faceless panel, a ticker | e.g. `THE DAILY SKEPTIC`; headline `PROTEIN FOLDING: "NEVER"`; ticker `COMPUTERS "FAR TOO SLOW," SOURCES SAY` (invented paper; no real names, no byline) |
  | outro, the switch-off | a real CRT collapse: phosphor line, the dot's afterglow, scanlines | the broadcast ends |

## Recurring devices

1. **Studio Nine** (`heroes/qz-studio.ts`, builder A): the whole set and its light. A owns the layout and publishes it as named slots (`STUDIO.slots`: hostess lectern, contestant podium, exhibit plinth, plaque row, tote board, signs, cameras, audience rows, the backing singers' scrim). Every light bank, sign and bulb chase is a parameter, so each section can light the set its own way. It includes the exhibit plinth (rise, turn, dome open) and the endless fly tower above the stage.
2. **The puppets** (`heroes/qz-puppets.ts`, builder B): the hostess and the skeptic. Each one is posable (head turn, lean, arm poses, a few named gestures), blinks, and **lip-syncs from the timing**: `speak(line)` drives the replacement mouths from that line's word times. Props are attached to grip frames (cards, microphone) so a hand never passes through what it holds (`kit/contact.ts`). Motion uses `kit/motion.ts` (anticipation, overshoot, settle).
3. **The podium, the lectern and the verdicts** (`heroes/qz-podium.ts`, builder B):
   - the contestant podium with a split-flap nameplate (`MR. SOBERSKEPTIC`, which becomes `HUMANITY` in the outro; reuse `heroes/flapboard.ts` from No. 01), a score display stuck on 0 (blank in the outro), a big red buzzer with a lamp, and an answer light (`NO` / blank);
   - the hostess's lectern with its stack of numbered question cards;
   - **the verdict flash**: on "Buzz!" a full-frame red ✕ for 2–3 frames with a camera kick; on "Ding ding!" a gold ✓ and a bell flash. Every section uses the same one.
4. **The chorus kit** (`heroes/qz-chorus.ts`, builder A): the logo lighting word by word with the hook, the tote board's two conditions (`PHYSICS ALLOWS IT ✓` on "physics", `SMART ENOUGH ✓` on "smart"), the `YES` sign flaring on "(Yes!)", and the `WOULD IT?` panel flipping face down on "Would it?" to show `NOT TONIGHT'S QUESTION`. A designs it in ch1; E reuses it in ch2 and the final chorus.
5. **The proof plaques and the FLOOR** (`heroes/qz-plaques.ts`, builder E): the brass plaque, engraved `ALREADY DONE BY:` plus its line; its drop out of the dark (a fast fall, a slam into its slot with a puff of dust, a camera kick, a click of light along its engraving, the slot's lamp coming on); the five-slot row on the apron with the header `THE FLOOR: ALREADY DONE`. The row's state is a pure function of time (`plaquesDown(t)`), so every later shot shows the right number of plaques. Its position comes from A's `STUDIO.slots.floor`.
6. **Question cards:** "Question one/two/three!" and "Bonus round!" each flip the tote board's split-flap headline (`QUESTION 1`, …, `BONUS ROUND`) and put a numbered card in the hostess's hand.

**No downloaded models.** Everything is drawn and modelled in code.

## Ownership (five builders)

| builder | sections | shared heroes it owns |
|---|---|---|
| **A** `qz-a` | intro (0–21.0), ch1 (21.0–31.9) | `qz-studio.ts` (the set, lights, signs, logo, tote board, cameras, audience, scrim singers, exhibit plinth, fly tower; the layout authority), `qz-chorus.ts` (the chorus kit) |
| **B** `qz-b` | v1 (31.9–54.9) | `qz-puppets.ts` (the hostess and the skeptic), `qz-podium.ts` (podium, nameplate, score, buzzer, lectern, question cards, verdict flash) |
| **C** `qz-c` | v2 (54.9–74.9), v3 (85.9–106.2) | none (the computer, the radio rings, the factory, the grass and the algae cell live in its own `v2-*` / `v3-*` files) |
| **D** `qz-d` | bonus (106.2–122.1), br1 (122.1–138.2), br2 (138.2–151.9) | none (the tree and the molecules, the 2008 clipping, the protein chain and ribbon, the medal, the fly-tower tilt using A's tower) |
| **E** `qz-e` | ch2 (74.9–85.9), final (151.9–170.9), outro (170.9–191.6) | `qz-plaques.ts` (the proof plaques and the FLOOR row) |

The director owns `video.ts`, `palette.ts`, `look.ts`, the SHARED block of `copy.ts`, the score and timing. Section boundaries are in `video.ts`: each section starts just before its first sung word (a sung pickup pulls the next section in; a line that runs past the downbeat holds the earlier section). The times above are approximate; `sectionAt` decides.

**Everyone needs A's set and B's puppets from the start.** A and B publish crude but working APIs within their first hour and refine behind them; E publishes the plaque API within its first hour too (B lands the first plaque at 54.3 s). Until a hero lands, build against a clearly marked local stand-in.

## The voices on screen (`look.ts`)

- **THE HOSTESS** (`lead`): Fraunces italic in **showbiz gold** (`gold` theme). In the choruses her hook is set in display caps, still gold (`CHORUS` look), so the hook is big and the colour still says who sings it.
- **MR. SOBERSKEPTIC** (`duet`): the bold sans (Inter Tight) in cool cream (`night`), plain and blunt.
- **THE ANNOUNCER** (`spoken`): display caps in cream (`night`), slightly smaller: the voice of the network.
- **The backing singers** (`choir`): display caps in cream (`night`). Their bracketed answers (`backing`) use the small serif echo.
- Whenever a puppet sings, it is in frame where possible, lip-syncing. The read-along stays the main carrier of the words; the mouth and the colour say *who*.

## Colour and light arc

| section | light |
|---|---|
| intro | black; a test card; the ON AIR sign; the set lights up bank by bank; the YES sign bangs on and never goes off |
| ch1 | full showbiz: tungsten spots in haze, bulbs chasing on the swing, gold and turquoise |
| v1 | the exhibit spot (cool white) on the phone and speaker; the tiny green LED; phosphor-green scope; the buzzer's red |
| v2 | the gutted computer; the mind inside glows Cherenkov blue; radio rings ripple blue-white across the set |
| ch2 | as ch1, with two plaques glowing on the apron |
| v3 | the skeptic's imagined factory in sooty orange; then the back wall opens to **daylight** on a lawn: the first sun in the film |
| bonus | bonus-round lights (sirens, a spinning wheel), then sunlight through leaves; CO₂ models in the beams |
| br1 | the set goes dark: one spotlight, desaturated, 2008 newsprint |
| br2 | the protein snaps into Cherenkov-blue ribbons; a gold medal; then the tilt up the endless tower |
| final | everything at once: key change, the set rising on the floor, all bulbs |
| outro | house lights down to one spot; HUMANITY on the podium; the TV switches off to a dot |

## Shot list (aligned times)

Section ranges are approximate (see `video.ts`). Sung words in quotes carry their aligned start times.

### INTRO · 0–21.0 · A · "Live from Studio Nine…"

- **0–1.9:** a 1960s colour test card on a studio monitor (an original design: colour bars, rings, a big `9`; never a real network's card), `PLEASE STAND BY`. The band vamps.
- **"Live from Studio Nine,"** (1.96; "Nine" 3.28): the red `ON AIR` light box snaps on; a studio camera's tally light goes red; we push past the camera and the dark audience toward the stage.
- **"it's the quiz show where we ask if a superintelligent AI could really pull off the scary stuff,"** (4.04–9.4): the set lights up bank by bank on the band's hits. The logo spells itself out with its bulbs: `COULD A` … `SUPERINTELLIGENCE` lights on "superintelligent" (6.00) … `DO THAT?`. On "scary stuff" (8.64) the exhibit plinth rises out of its trap, empty, under its dome.
- **"and the answer is always YES!"** (9.98; "YES!" 11.98): the giant `YES` sign bangs on. It stays lit for the whole film (the brief: "a YES sign that's never switched off").
- **"Please welcome your hostess!"** (13.93; "hostess!" 15.40): a spotlight hits the sequin curtain; it parts; **THE HOSTESS** steps through in a blaze of sequins. `APPLAUSE` flashes from "hostess!" to 21.
- **The applause (16.3–21.0), two beats:**
  - **The house rule** (16.3–18.6): she holds up a card to camera: `TONIGHT'S RULE: ONLY TRICKS HUMANS ALREADY UNDERSTAND`, with a smaller line `NO MAGIC STICKS` (the book's own restriction, and a nod to No. 08).
  - **The contestant** (18.6–21.0): cut to **MR. SOBERSKEPTIC** at his podium, arms crossed. His split-flap nameplate flips into place, `MR. SOBERSKEPTIC`; his score reads `0`. Cast tags name both: `THE HOSTESS` and `THE SKEPTIC` (sub-lines `asks the questions` / `says it can't be done`).

### CH1 · 21.0–31.9 · A · the hook

- **"Could a superintelligence do that?"** (21.12): the hostess sings to camera, the logo behind her; its words light with her words: `COULD` (21.12), `A SUPERINTELLIGENCE` (21.40/21.50), `DO THAT?` (22.70). Her mouth is on the words.
- **"(Do that!)"** (23.16): the three backing singers punch the air behind their frosted scrim.
- **"Could a superintelligence do that?"** (23.82): a whip to the big crane wide: the whole set, bulbs chasing on the beat, the audience in the foreground.
- **"(Ding ding!)"** (25.82): the gold DING lamps flash on the tote board with a bell.
- **"If the laws of physics let it,"** (26.56; "physics" 27.20): the tote board flips its first row, `PHYSICS ALLOWS IT?` → `✓`.
- **"and it's smart enough to try"** (27.94; "smart" 28.24): second row, `SMART ENOUGH?` → `✓`.
- **"Could it?"** (29.54) **"(Yes!)"** (29.92): the `YES` sign flares white-hot; the audience's hands go up.
- **"Would it?"** (30.22) **"(Don't ask why!)"** (30.90): the `WOULD IT?` panel flips face down on its axle: `NOT TONIGHT'S QUESTION`. The hostess winks. (Why it would is another song's question: Nos. 06–07. Don't put song numbers in large type; a small `see songs 6–7` is fine.)

### V1 · 31.9–54.9 · B · question one: the power light

- **"Question one!"** (32.20): the tote board flips `QUESTION 1`; the hostess draws card 1; the exhibit rises.
- **"A phone is plugged into a speaker with a tiny power light"** (33.52): under the dome, on the turntable, a phone with a cable to a small desk speaker that has a tiny green power LED. Tags land on their words: `PHONE` (33.62), `SPEAKER` (34.94), `POWER LIGHT` (36.02). Then a macro of the LED itself: its die, reflector cup and epoxy lens.
- **"Film that light and nothing else:"** (37.62): the show's own studio camera rolls in on its pedestal and racks its lens turret onto the LED. Its viewfinder (a green phosphor inset) shows only the light.
- **"can you steal the phone's secret code tonight?"** (39.88): the phone's screen shows a padlock and `SECRET CODE: ••••••••`.
- **SKEPTIC "Pfft! Obviously not! A little light can't spill a code!"** (43.16; "light" 45.00): close on him, scoffing; his answer lamp lights `NO`.
- **"Buzz!"** (46.46): the verdict flash: a full-frame red ✕, the buzzer lamp, a camera kick. Score stays `0`.
- **"It flickers with the secret,"** (46.98; "flickers" 47.12): the scope trace on a studio monitor: the LED's brightness dips, tiny and fast, in step with the phone's work on its code. Caption: `THE LIGHT DIMS A TINY BIT WHEN THE PHONE WORKS WITH ITS CODE`.
- **"and some humans read it with a phone!"** (48.64; "phone!" 50.50): a phone camera on a little stand films the LED; under the trace, bits decode into the code (`SECRET CODE: 3F 9A C1 …` fills in). Tag: `REAL RESEARCHERS DID THIS · 2023`.
- **SKEPTIC "I thought this show stuck to the facts!"** (50.98): he protests, one finger raised.
- **"That's the fact! It's already known!"** (52.78; "known!" 54.32): plaque 1 drops and slams into its slot on "known!": `ALREADY DONE BY: HUMANS · 2023`. Caption: `SO A SUPERINTELLIGENCE COULD DO IT TOO`.

### V2 · 54.9–74.9 · C · question two: the gutted computer

- **"Question two!"** (55.10): `QUESTION 2`; card 2.
- **"Rip out the wifi, mics, the speakers, every drive"** (56.40): a computer on the turntable with its case off. On each word its part springs out and drops into a wire bin labelled `REMOVED`, each part with a tag: `WI-FI` (57.08), `MICROPHONES` (57.86) with `can be run backwards as speakers`, `SPEAKERS` (58.50), `DRIVES` (59.30) with `can be spun to make noise`. No hands; parts eject on springs.
- **"Can the mind inside still get a message out?"** (60.28; "mind" 60.58): inside the gutted case, the AI's mind: Cherenkov light pulsing in the chips. A small `HELLO?` looks for a way out.
- **SKEPTIC "Not a peep! It's sealed up tight!"** (62.82; "sealed" 64.04): the case slams shut; a `SEALED` band wraps it. His lamp: `NO`.
- **"Ding ding!"** (65.64): the gold ✓ verdict flash and bell. (He loses even on a question he could have guessed.)
- **"Work the memory chips just right, they hum a radio song!"** (66.86; "hum" 69.00): the memory chips light in a rhythm on the swing beat; concentric radio rings ripple out of the sealed case to a phone on a nearby stand (in the front row), whose screen receives `HELLO`. Caption: `READ THE MEMORY IN THE RIGHT RHYTHM AND IT GIVES OFF RADIO WAVES`. Keep the rings local: the book says *nearby* phones.
- **CHOIR "Humans did that too!"** (70.70): plaque 2 drops: `ALREADY DONE BY: HUMANS · 2015`.
- **"Ooooh!"** (72.86): the `OOOH!` sign lights; the audience silhouettes lean in.

### CH2 · 74.9–85.9 · E · the hook, with two plaques on the floor

The ch1 choreography through A's chorus kit, but the camera now works the apron: the two lit plaques in the foreground, three dark slots waiting. Vary the angles (low across the mirror floor, the backing singers' scrim, the skeptic squirming at his podium on "Could it? (Yes!)"). The `WOULD IT?` panel flips again.

### V3 · 85.9–106.2 · C · question three: the smallest factory

- **"Question three!"** (86.06): `QUESTION 3`; card 3.
- **"What's the smallest little factory that builds copies of itself from sunlight, air and soil?"** (87.06; "copies" 89.14): the tote board reads `SMALLEST SELF-COPYING FACTORY?`; three input lamps light on their words: `SUNLIGHT` (90.42), `AIR` (91.02), `SOIL` (91.52).
- **SKEPTIC "Self-copying machines? A fantasy! Ten meters wide at least, and years of toil!"** (91.98; "Ten" 94.30): his imagined answer rises on the plinth as a model: a big clanking industrial factory (kiln, smelter, conveyor, chimney smoke) with a `10 m` dimension line and a calendar riffling `YEARS?`. Tag it `HIS GUESS` (the book's skeptic said about a week; "years" is his lyric bluster, never shown as a fact).
- **"Look outside! A blade of grass!"** (96.90; "blade" 98.18): the studio's back wall rolls up like a hangar door to daylight and a lawn, the first sun in the film. One blade of grass under a big brass magnifier. Tag: `A SOLAR-POWERED FACTORY THAT BUILDS COPIES OF ITSELF`.
- **"One algae cell, too small to see, makes a copy in a few hours!"** (99.34; "copy" 102.26): into the lens, to a single algae cell as a sectional museum model: chloroplasts labelled `SOLAR PANELS`, ribosomes `ASSEMBLY LINES`, DNA `BLUEPRINT`. It divides in two on "copy". Tags: `A FEW MICRONS WIDE`, `A COPY IN HOURS`.
- **"Ooooh!"** (104.62): plaque 3 drops with the `OOOH!` sign: `ALREADY DONE BY: A BLADE OF GRASS`.

### BONUS · 106.2–122.1 · D · where does wood come from?

- **"Bonus round!"** (106.36): sirens, the bonus lights spin, `BONUS ROUND` on the tote board.
- **"A tree grows from a seed,"** (108.42): a seed on the plinth; a tree grows up through the set in time-lapse (generative branching, as No. 03's growth hero).
- **"so where'd the tons of wood come from?"** (110.80; "tons" 111.32): a big scale under the trunk swings to `TONS`; the tote board shows three answers face down.
- **SKEPTIC "The soil!"** (112.78) → buzzer ✕; **"The sunlight!"** (113.62) → buzzer ✕. The tote board flips `SOIL ✕` and `SUNLIGHT ✕` (sub-lines: `soil is mostly rock and minerals` / `light isn't made of stuff`).
- **"It's the air!"** (114.50; "air!" 114.96): ding ✓, `AIR ✓`.
- **"It spins the air to wood, a factory run on sun!"** (115.94; "wood" 117.16, "sun!" 120.08): CO₂ molecules (black carbon ball, two red oxygen balls) drift in the sunbeams into the leaves; the carbons are pulled off and stack into the trunk ring by ring while oxygen pairs float away. Tags: `CO₂ FROM THE AIR`, `THE CARBON STAYS`, `THE OXYGEN GOES`. A small honest note: `A TREE IS ABOUT HALF WATER; MOST OF THE REST IS CARBON FROM THE AIR`. Plaque 4 drops on "sun!": `ALREADY DONE BY: EVERY TREE`.

### BR1 · 122.1–138.2 · D · 2008: "Never!" (slow, spotlit)

- **121.6:** the set goes dark. One spotlight, haze, the band down to brushes.
- **"Back in two thousand eight, the experts swore,"** (122.36; "eight" 124.18; "experts" 125.24): in the spot, a panel desk with three faceless silhouette experts behind nameplates `EXPERT`, and a beige 2008 computer. Year tag `2008`. Faceless: no real people.
- **"Predict the shape a protein folds? Never!"** (127.32; "protein" 128.50; "Never!" 130.06): what folding means, for someone who's never heard of it: a protein is a long chain of beads that folds itself into one exact shape, and the shape decides what it does. The chain dangles and writhes. Caption: `WHAT SHAPE WILL IT FOLD INTO?` On "Never!" an invented 2008 newspaper clipping slaps down: `PROTEIN FOLDING: "NEVER"` (no real paper, no byline).
- **"That's a thousand years of lab work!"** (131.52; "thousand" 131.84): a counter riffles to `1,000 YEARS` over a bench of glassware (the book's figure: "a thousand years of experimentation").
- **"Far too hard for any computer, however clever!"** (133.92; "computer" 135.28): the 2008 computer grinds; its progress bar crawls `0.0001%`.

### BR2 · 138.2–151.9 · D · AlphaFold; nature's just the floor

- **"AlphaFold!"** (138.42): the chain snaps into its true folded shape: glowing Cherenkov-blue ribbons (spiral helices, flat arrow sheets). Tag `ALPHAFOLD · 2018–2022`.
- **"(A narrow little AI!)"** (139.82): a small badge: `A NARROW AI: IT ONLY DOES PROTEINS`. It is not a superintelligence.
- **"Nobel Prize!"** (141.34): a gold medal on a ribbon swings into the spot (a generic laurel medal engraved `NOBEL PRIZE IN CHEMISTRY`; no face, no real person).
- **"(Twenty twenty-four!)"** (142.58): `2024` engraved on it.
- **"If life can do it, folks, a mind can do it, and do more"** (143.92; "life" 144.12, "mind" 145.50, "more" 146.86): the camera pulls back across the evidence. Two cards side by side, the book's point that reality beat the prediction: `PREDICTED (2008): A SUPERINTELLIGENCE COULD FOLD A FEW HAND-PICKED EASY ONES` and `HAPPENED: A NARROW AI FOLDS ALMOST ALL OF THEM`. Plaque 5 drops on "more": `ALREADY DONE BY: A NARROW AI · 2018–22`.
- **CHOIR "Nature's just the floor!"** (148.28; "floor!" 149.56): the camera tilts down onto the finished floor, five lit plaques under `THE FLOOR: ALREADY DONE`, then cranes straight up the fly tower that has no ceiling, bulbs chasing upward forever. Far above: `THE CEILING: ONLY THE LAWS OF PHYSICS`.

### FINAL · 151.9–170.9 · E · key change: the set rises

- The whole set rides up on its five-plaque floor like an elevator stage, into the endless tower. The chorus choreography through A's kit, at full power: every bulb, all conditions ✓, YES white-hot.
- **"If the laws of physics let it, and it's smart enough to try"** (157.70; "try" held 160.0–162.6): the tote board's conditions flip, and the camera rises with the held note.
- **"Could it? (Yes!) Would it?"** (163.38–165.2): the YES sign; the `WOULD IT?` panel flips.
- **"(Don't ask why!)"** (166.13, "ask" 167.55, "why" 168.52, held to 170.6): a long crane back to the widest shot of the show.

### OUTRO · 170.9–191.6 · E · "Imagine the ones we don't"

- **"And remember, folks:"** (171.14): the house lights drop to one spot; the hostess, close and quiet, speaking to us.
- **"every trick tonight is one that humans already know."** (173.06; "humans" 174.90): a slow track along the five plaques, each lighting in turn; the intro's rule card returns: `TONIGHT'S RULE: ONLY TRICKS HUMANS ALREADY UNDERSTAND`.
- **"Imagine the ones we don't!"** (176.88; "don't!" 177.88): the camera turns past the edge of the set into the unlit studio: rows of empty plinths under dust sheets, each tagged `?`, fading into the dark. (The book: the real adversary hits where we understand reality least.)
- **"Join us next week, when our contestant is all of humanity!"** (178.74; "contestant" 180.96, "humanity!" 183.48): the contestant podium, empty now. Its split-flap nameplate riffles from `MR. SOBERSKEPTIC` to `HUMANITY`; the score display goes blank. The audience's silhouettes are lit as if they are the contestant.
- **184–188.5 (buzzer, applause):** the `APPLAUSE` sign flashes; the YES sign stays on.
- **188.5–191.6 (canned laughter):** the TV switches off: the picture collapses to a white line, then a dot, which fades. Black. No credits.

## Don'ts

- **No bioweapon content.** No vials, pathogens, DNA orders or anything instructional. The chapter's mail-order-DNA step is deliberately not in the song.
- **Not "the AI can do anything."** The show's premise is the opposite: only what physics allows and humans or nature have already shown.
- **No glee about the outcome.** The comedy is at our failure of imagination. The outro lands with a chill.
- **No real living people.** No faces or names for DeepMind's co-founder, the 2008 skeptics or the book's authors. The prediction stays faceless. The hostess and the skeptic are fictional puppets.
- **No brand logos.** Generic phones, speakers, computers and cameras; no network test card.
- **AlphaFold is not dangerous or superintelligent.** A *narrow* AI did it; that's the point.
- **Facts stay exact:** trees aren't 100% air (about half water); the skeptic's "years" is his bluster (the book's skeptic said about a week); the LED key theft took an hour of the phone using its key (fine as a small caption, never needed); radio reaches *nearby* phones.
- **Left out on purpose:** mail-order DNA and mixing vials, the bumblebee-fruit tree, Einstein and the satellite clocks, "a thousand years of thinking in a month", the guess that it wouldn't take a week.
