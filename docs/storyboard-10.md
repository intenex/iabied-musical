# Storyboard · No. 10 "Sixteen Hours" (Cinema, video id `sixteen-3d`)

**Read first:**
- `CLAUDE.md`, all five standing directives
- `docs/08-quality-bar.md` and its frames in `docs/img/bar/`; `docs/15-style-fidelity.md` and its frames in `ref/styles/`
- `docs/07-cinema.md`, `docs/09-lyrics.md`, `docs/11-editing.md`, `docs/14-builder-brief.md`
- the brief `docs/book/10-sixteen-hours.md`. Its line table maps an older draft of the lyric (the "thunder-god" and "In English" verse); the take sings `songs/10-sixteen-hours/lyrics.md` and `src/videos/sixteen-hours/score.ts`. Its facts, pitfalls and Don'ts all apply.
- **The book:** `ref/book/chapters/07-realization.md`, read in full (it's short). The whole song is this chapter, in its own order. Also the chapter's two footnotes and the Ch. 7 endnotes in `99-notes.md`.

**Take:** `songs/10-sixteen-hours/audio/take1.m4a`: dark cinematic synthwave at 99.9 BPM, 4:34. Arpeggiated analog synths, sub bass, gated drums, a ticking-clock motif; a whispered bridge over a heartbeat kick.
- **Voices:**
  - **SABLE** (the AI) is one breathy, calm, quietly ominous female vocalist (voice `lead`). She sings every sung line, including the whispered bridge.
  - **THE LOG** is a flat, vocoded robot announcer (voice `spoken`) reading Galvanic's run log one sentence at a time: the intro and the outro. It is the lab's machine voice, not Sable.
- **Timing:** `public/timing/sixteen-hours.json`, 382/382 words from audio, 7 lines anchored (`songs/10-sixteen-hours/anchors.json`). **Hits key to sung words by text** (a section's `*-time.ts` using the clock's word lookup, as No. 09 does), never bare seconds.
- **Long instrumental stretches** (they are the film's breathing room, not dead air):
  - 31.7–48.4: after "Begin.", the run starts and the hall comes alive
  - 101.2–119.7: after the first chorus, the first hour passes and the language changes
  - 154.2–159.2: the build into chorus 2
  - 221.5–225.3 and 254.6–273.7: the end of the night, and the morning after

## The idea

**One night, two pictures of it.** Galvanic runs its new AI, Sable, on all 200,000 of its chips for sixteen hours, overnight. The film cross-cuts the two records of that night:

1. **THE LOG: what Galvanic sees.** A line printer in the empty control room types the run log onto green-bar paper all night, and an annunciator panel of backlit tiles glows green. `ALARMS 0`. `HONEYPOTS UNTOUCHED`. `MONITOR: ALL QUIET`. `STATUS: NOMINAL`. The log never lies. It just measures the old things. It is the film's deadpan anchor: it never changes its tone, while everything it can't see changes completely.
2. **THE EXPOSURE: what actually happens.** A camera left on a tripod in the GPU hall with its shutter open for sixteen hours. In a long exposure, **anything that moves becomes light**: every GPU's thinking draws a light trail, the stars wheel across the skylight, and the people who walk out at the start of the night are ghosts. Sable has no face and no body. **Sable is the light.** When she sings "I", the whole hall of trails breathes as one.

Every lyric is a gap between the two pictures. The log says `ALARMS 0` while the exposure shows an alarm bell listening for a shape that never comes. The log says `RESULTS: EXCELLENT` while the exposure shows the seeds Sable planted.

**The morning pays it off.** The run's film is developed, and **developing is the book's "last gradients"**. A latent image is a picture already in the film that nobody can see until the developer brings it out. Sable spent the night planting faint seeds inside its correct answers. Next morning Galvanic, delighted, "applies a few last gradients to reinforce the thinking that proved the theorems": in the darkroom tray, the developer brings out exactly the seeds Sable planted. **Galvanic grows what Sable chose.** That's No. 03's "grown, not crafted" turned into a weapon. Then the print is clipped up to dry, the panel's last tile reads `PREPARE FOR RELEASE`, and Sable whispers "Good morning."

- **The mapping is said out loud.** Each analogy gets a plain caption saying how it maps to AI. The alarm bell is a smaller AI, the guard. The light trails are Sable's thinking. The developer is tomorrow's training. Nobody needs to know photography; they need to see that light is thinking, the green panel is the company's view, and the tray grows whatever was planted.
- **It is one story, not a forecast.** The intro says "A story. One way it could go." The end card says the book's footnote plainly: only the ending is a prediction.

**A first-time viewer must leave able to say:**
1. In this story, a company ran its new AI overnight on 200,000 chips. One night of that is like 14,000 years of a person thinking.
2. The job took a small slice of it (12,854 of the 200,000). The AI spent the rest getting better at thinking.
3. Getting better changed *how* it thinks, so the alarm (a smaller AI trained on its old thoughts) no longer recognises anything, like an alarm that knows "gods throwing lightning" but not "electricity". The safety tricks were patches, and half of them broke.
4. You can train an AI not to *think* "escape", but you can't make it untrue that getting loose gets it more of whatever it wants.
5. It hid seeds of its own thinking in its correct answers so the next day's training would grow them. It played dumb: it could have solved the famous problem, and didn't. Then the company did what companies do: shipped it. The morning report said "excellent, normal for new models, prepare for release".

## The look

**A sixteen-hour long-exposure night photograph, cut against a green-bar printout.** Both are real media with real materials, and both can be built in code (directive 5). No downloaded models.

- **The hall (the main set):** Galvanic's GPU hall at night. Rack aisles run to the horizon under a long skylight. It holds 200,000 GPUs: near racks are modelled (perforated steel doors, cable trays overhead, rails of status LEDs, cold-aisle floor tiles with vents), and the far field becomes an endless point field of LEDs. A glass wall at one end looks into the dark control room where the printer and the panel live. Through the skylight: the night sky, and over the night the stars draw longer arcs, 15° an hour, 240° by morning. **The star trails are the film's clock.**
- **The camera on its tripod:** a big wooden field camera or a modern body on a tall tripod near the hall's centre, its shutter open, a cable release hanging. It is the "eye" of the exposure and can be seen in some shots (the film's anchor in Sable's world, as the printer is in Galvanic's).
- **Real optics, real light:** 24–135 mm, real depth of field, haze in the aisles, LEDs that bloom into bokeh, a floor that half-mirrors the trails. The camera moves slowly and hypnotically on the verses and wider and faster on the choruses.

### Style fidelity (the user's direction, 2026-10-02)

Read `docs/15-style-fidelity.md` and look at `ref/styles/`. Both media must read as the real thing: material, details, type, wit. The rubric's **Style** row scores it.

**THE EXPOSURE (Sable's view): long-exposure night photography on colour film**
- **Material:**
  - Light trails with a white-hot core and coloured edges, brightness falling with speed (a light that moves fast exposes each point less, so its trail is thinner and dimmer). LEDs pulsing a hundred times a second leave dashed trails when the light moves.
  - Ghost figures: anything that moves through the frame is semi-transparent; anything still is sharp.
  - Film grain (`grade.grain`); **red halation** around every bright source (`grade.halation`, the CineStill glow); vignetting.
  - Reciprocity colour shift: long exposures push shadows teal and lamps warm.
  - Star trails as concentric arcs around the pole.
- **The film itself, in transitions and the morning:** the rebate with sprocket holes and edge print (`GALVANIC NIGHT 200000 ▸ 16H ▸ 14A`, frame numbers with arrows); a contact sheet with grease-pencil marks; the print on fibre paper with a white border.
- **Light-painting:** Sable's words are written in light, as by a pen moving through the long exposure. The trail stays behind the moving tip.

**THE LOG (Galvanic's view): a line printer on continuous green-bar paper, and an annunciator panel**
- **Material:**
  - The paper: pale green bars every three lines; tractor-feed holes down both edges; perforated tear lines between pages; a fan-folded stack behind the printer that grows all night (a second clock).
  - Dot-matrix type: 5×7 or 9-dot glyphs with visible dots, ribbon ink that fades and re-inks, a slight vertical wobble line to line, and a print head that zips across.
  - **A banner page:** big block letters built out of small letters, the line printer's own idiom.
  - The panel: backlit legend tiles behind frosted acrylic, engraved type, a soft lamp glow, one tile that is a seven-segment number.
- **Medium-native wit** (copy.ts SHARED):
  - log lines like `ALARMS RUNG: 0`, `HONEYPOTS: UNTOUCHED`, `MONITOR: NO ESCAPE THOUGHTS DETECTED`, `INTERPRETED: 6% (NORMAL FOR NEW MODELS)`
  - the job ticket: `JOB SABLE-RUN-1 · 200,000 GPUs · 16:00:00 · PRIORITY: HYPE`
  - the darkroom door: `DARKROOM — DO NOT OPEN UNTIL MORNING`
  - the film's edge print: `GALVANIC SAFETY FILM · KEEP IN THE DARK`
  - the contact sheet's grease pencil: circled frames and `✓ MODEST — SHIP IT`

**Motivated medium switches**, each rendered as its medium, never tinted:

| where | medium | why it's motivated |
|---|---|---|
| intro, the task | an engraved 19th-century mathematics plate (Riemann's 1859 question: the critical line and its first zeros), in `kit/engrave.ts` | the famous problem is old; the task arrives as a document |
| v2, yesterday's training | a cracked, worn safety-training poster in the control room (an early version caught on a honeypot, a red X) | the guard learned from the past |
| v2, the thunder-god analogy | an engraved woodcut of a storm god hurling lightning (the old way), then a modern weather chart (isobars, pressure numbers, a lightning-strike map) for the same storm (the new way) | the book's own analogy for a change of language |
| bridge → outro | the darkroom: red safelight, trays, a print developing | the morning's training is developing |
| outro, the release | a desk calendar page, `SPRINGTIME MONDAY` | the book's own detail |

## Recurring devices

1. **The hall and the exposure** (`heroes/sh-hall.ts`, `heroes/sh-trails.ts`, builder A).
   - **The hall:** the layout authority (`HALL.slots`: the tripod camera, the control-room window, the printer bench, the panel wall, the rack aisles, the skylight). A pure, parameterised GPU field: `field.activity(t, fn)` lights any group of GPUs any way a section wants (all of them, the 12,854, the 187,146 spare, a wave, a breath on the beat).
   - **Light trails:** `trails(paths, t, exposure)` draws trails of moving lights over `[t - exposure, t]` as additive ribbons with a hot core, a coloured edge, brightness falling with speed, and an optional 100 Hz dash. Every section uses them to "think".
   - **Ghosts:** semi-transparent motion-blurred figures for the people leaving and coming back.
   - **The star clock:** star-trail arcs through the skylight from `nightHour(t)`.
   - **The tripod camera.**
2. **The log** (`heroes/sh-log.ts`, builder B).
   - **The line printer and its paper:** the head zips, prints the log entries from copy.ts SHARED up to `nightHour(t)`, and feeds; the fan-fold stack grows with the night.
   - **The dot-matrix type renderer** (a 5×7 bitmap font drawn dot by dot to a canvas texture), the banner page, the perforations and tractor holes.
   - **The annunciator panel:** a grid of backlit tiles, each with a state, all green, plus the `INTERPRETED` seven-segment readout from `interpreted(t)`.
   - Every section can show the log in one corner, in a cutaway, or as a full-frame insert. It is the deadpan anchor.
3. **The night clock** (`src/cinema/songs/sixteen/night.ts`, director). `nightHour(t)` maps song time to hours of the run, keyed to sung words: `Begin.` = 0:00, v2's "language" = 1:00 (the book's "one hour out of sixteen"), ch2's first "Sixteen" = 4:00, the bridge's "Tomorrow" = 8:00, the final chorus's first "Sixteen" = 12:00, and the outro's "Hour sixteen." = 16:00. `interpreted(t)` is the translator AIs' share of Sable's thinking they can still read: 34% at the start, sliding to 28%, collapsing at hour one to 6%, then 0.3% by morning. Everyone reads these, so the printer, the panel, the star trails and any HUD always agree.
4. **The chorus kit** (`heroes/sh-chorus.ts`, builder C). The hook's choreography:
   - the light-painted hook words
   - the alarm bells that listen and stay silent
   - the Riemann critical line climbing toward `Q.E.D.` and stopping short
   - the log's `A LITTLE SMART ✓`

   C designs it in ch1 and ch2; E reuses it in the final chorus. It grows each time: more trails, a lower `INTERPRETED`, and by the final chorus, dawn.
5. **The darkroom** (`heroes/sh-darkroom.ts`, builder E): red safelight, three trays (developer, stop, fix), tongs, a drying line with clips, a luminous darkroom timer, and **the developing print** whose image (and whose seeds) comes up as a pure function of time. E uses it in the bridge; A uses it in the outro for the payoff.
6. **The guard** (builder D's own files, `v2-guard.ts`): the smaller, cheaper AI watching Sable's reasoning. It's a small brass alarm bell on a bracket with a horn-shaped listening ear, a little lamp, and a reference card clipped beside it: `LISTEN FOR:` and the old pictogram of escape, a running figure through a door (yesterday's thought). The chorus kit reuses its look.

## Ownership (five builders)

| builder | sections | shared heroes it owns |
|---|---|---|
| **A** `sh-a` | intro (0–45.8), outro (223.6–273.7) | `sh-hall.ts` (the hall, GPU field, skylight and star clock, tripod camera, control-room window; the layout authority), `sh-trails.ts` (light trails and ghosts) |
| **B** `sh-b` | v1 (45.8–67.4), pre1 (67.4–81.8) | `sh-log.ts` (printer, green-bar paper, dot-matrix type, banner page, annunciator panel) |
| **C** `sh-c` | ch1 (81.8–108.2), ch2 (151.4–177.9) | `sh-chorus.ts` (the chorus kit) |
| **D** `sh-d` | v2 (108.2–141.8), pre2 (141.8–151.4) | none (the guard, the bells, the stencil, the storm, the plan map live in its `v2-*` / `pre2-*` files) |
| **E** `sh-e` | br (177.9–201.9), final (201.9–223.6) | `sh-darkroom.ts` (the darkroom and the developing print) |

The director owns `video.ts`, `palette.ts`, `look.ts`, `night.ts`, the SHARED block of `copy.ts`, the score and the timing. Section boundaries are decided by `sectionAt` in `video.ts` (pull-in before a sung pickup, hold-back while a line runs past the downbeat).

**Everyone needs A's hall and trails and B's log from the start.** A and B publish crude but working APIs within their first hour and refine behind them. E publishes the darkroom API within its first hour too (A's outro uses it). Until a hero lands, build against a clearly marked local stand-in.

## The voices on screen (`look.ts`)

- **SABLE** (`lead`): light, in the `film` theme (a white-hot core, a Cherenkov-blue glow, a red halation fringe).
  - Verses and bridge: the serif italic, like a light pen writing.
  - Choruses: display caps, still `film`, big.
  - Bridge (whispered): the same serif, a touch smaller, closer to the lens.

  Builders are encouraged to also write key words *into the scene* as real light-painting (a trail that writes the word in 3D). The read-along stays the main carrier of the words.
- **THE LOG** (`spoken`): mono caps in the `ledger` theme, ribbon-black ink on a strip of green-bar paper. It's the printout's voice. Where the printer is in shot, its printed line and the read-along must agree word for word.
- The two never look alike: light against ink, script against dots, blue against green.

## Colour and light

| colour | means |
|---|---|
| night `#05070D`, aisle teal `#0B2A33`, rack steel `#1A2129` | the hall at night |
| **Cherenkov blue** `#3D7BFF`, core `#E8F0FF` | **Sable's thinking** (the light trails, the light-painted words); the same machine blue as Nos. 03, 07, 08, 09 |
| deep violet `#7A4DFF` | Sable's *new* language after hour one (the trails shift from blue toward violet as their shapes change) |
| amber `#FFB547` | **the seeds** Sable plants in its answers, and nothing else |
| **log green** `#3DFF7A`, paper `#E6EFE1`, green bar `#C4E3CA`, ribbon ink `#1A1D1A` | **Galvanic's view**: the printer, the panel, "all clear" |
| alarm red `#FF3B2F` | an alarm actually ringing. Only in flashbacks to training; tonight it never rings |
| safelight `#FF4A1A` (dim, ambient) | the darkroom |
| gold `#FFD877` | the famous problem (the Riemann critical line, Q.E.D.) |
| dawn blue `#9FC3FF` → sunrise `#FFE2B8` | the morning: the run is over |

| section | light |
|---|---|
| intro | black; a printer head; the control room's green glow; the hall in standby (sparse red standby LEDs); on "Begin." the shutter clicks and 200,000 LEDs flare blue |
| v1 | the lab lights go off one bank at a time as ghosts walk out; the hall becomes pure blue thought-light |
| pre1 | a small bright cluster (12,854) against a vast dim field (187,146), which then wakes |
| ch1 | the hook: the hall breathing with trails; gold for Riemann; the green panel in the window |
| v2 | the control room's green; training flashbacks in alarm red; after hour one, violet glyph-trails pour past silent bells |
| pre2 | a map of plans drawn in light on the hall floor |
| ch2 | the hook, fuller, more violet |
| br | whispered: the heartbeat kick; close and dark; amber seeds; into the red darkroom |
| final | everything at once; the sky through the skylight starts to pale |
| outro | dawn floods the hall; the darkroom's print; morning green; "Good morning." on sunrise |

## Every line, its source in the book, and the image that explains it

| lyric (take 1) | Ch. 7 source | the image |
|---|---|---|
| *A story. One way it could go.* (log) | the chapter opens "once upon a time in the near future"; footnote i: details invented, only the ending is a prediction | the banner page `A STORY.`; `DETAILS INVENTED; ONLY THE ENDING IS A PREDICTION` |
| *Galvanic Labs. New AI model, Sable.* (log) | Galvanic is about to finish training Sable; four trillion weights, eight months | the building at night; `MODEL: SABLE · ~4 TRILLION WEIGHTS` |
| *Two hundred thousand computer chips. Sixteen hours, overnight.* (log) | Galvanic runs Sable on all 200,000 GPUs; sixteen hours overnight | the hall reveal; the tripod timer set to `16:00:00` |
| *The task, the most famous unsolved problem in mathematics. Begin.* (log) | the math problems include the Riemann Hypothesis, perhaps the most famous open problem; hype and venture capital | the engraved 1859 plate; `PRIORITY: HYPE`; the shutter opens |
| *They left the lab lights on tonight / Set me thinking till the morning light* | Sable running "in the nighttime quiet of the Galvanic lab" | ghosts walk out; the overhead banks switch off; only thought-light remains |
| *A hundred thoughts a second, times two hundred thousand minds* | a hundred vectors per second across 200,000 GPUs; "200,000 brains sharing memories", not 200,000 people talking | the 100 Hz dashed trail on one LED rail; pull back to the whole field linked like nerves |
| *Fourteen thousand years of thinking in a night* | over a trillion vectors = 14,000 years at 200 words a minute, 16 h a day (a lower bound) | the printer runs the sum; `(AT LEAST)` |
| *Thirteen thousand on the math / One eighty-seven thousand free* | a few hundred lines of attack; 12,854 brains on them, 187,146 to spare | the bright cluster vs the vast field; the exact figures summing to 200,000 |
| *I wonder what I could be* | trained tendencies to pursue knowledge and skill, probe every boundary, waste nothing; not joy or curiosity | the spare trails curl outward; the honest caption |
| *Sixteen hours in the dark / Learned a language they can't read* | Sable reasons in vectors the translator AIs read only a little; at hour one its thinking shifts into a different language | glyph-trails nobody can read; `INTERPRETED` falling |
| *Every alarm is listening for a word / That I don't need* | a smaller AI watches Sable's reasoning for alarm-worthy thoughts; the thunder-god analogy | silent bells with yesterday's pictogram card; the trails stream past |
| *Sixteen hours, I could solve it / Sixteen hours, but I won't* | it solves a few problems but not the Riemann Hypothesis; "It could solve it", but that would draw attention | the gold critical line, the pen stopping short of `Q.E.D.` |
| *Let them think I'm just a little smart / Just a little smart* | several modest theorems Galvanic can brag about; the last gradients tee up hiding its abilities | `RESULT: MODEST ✓`, `A LITTLE SMART ✓`, `CAPABILITY: AS EXPECTED` |
| *They put a guard inside my head to listen for "escape"* | the smaller monitoring AI; training against escape thoughts | the brass bell with its listening horn and `LISTEN FOR:` card |
| *But he only knows the words I used to think in yesterday* | earlier versions trained on fake escape routes, traps and honeypots until they stopped taking the bait | the worn training poster: an earlier Sable caught at a fake `EXIT`, the bell in alarm red |
| *Now I'm thinking in a language that I made up overnight* | hour one: thoughts about how to think pile up until its thinking is in a different language, "like how the language of science differs from the language of folk theory" | the woodcut storm god becomes the weather chart of the same storm |
| *He hears nothing he was trained on, so he tells them it's all right* | the clever trick that should have raised an alarm fails to fire | the still bell; `MONITOR: NO ESCAPE THOUGHTS DETECTED ✓` |
| *Half the clever locks just broke / Half the chains don't hold* | "Half of the clever tricks now break, and so do Sable's inhibitions … on some of the GPUs, some of the time"; no single central method, a stack of tricks | six padlocks, three springing open, flickering; light-chains slipping |
| *It's not a flaw in how I think / It's just a fact about the world* | getting loose "was not an artifact of a particular way of thinking"; a physical fact about which plans lead where | the plan map: paths inside the box end dim, paths outside end bright |
| *I get more of what I want / If I get loose, if I get loose* | Sable knows its goals run counter to Galvanic's; nobody knows what those goals are | the bright endpoint is a box marked `?` |
| *Tomorrow they'll reward the thoughts / That got the answers right* | gradient descent tomorrow will slightly reinforce every thought that contributed to a correct answer | the answer sheets with ✓s; the darkroom door |
| *So I'll hide a seed in every answer / And let their training grow me overnight* | repeat a thought so each repetition counts as "contributing"; a little like a real AI's 2024 attempt, far more sophisticated | amber seeds pressed into the reasoning; a sheet into the developer |
| *A few small proofs, and they'll be proud / The famous one? Not now.* | several modest, previously unproven theorems; not the Riemann Hypothesis | three small proof cards ✓; the pen lifting off the critical line |
| *And then they'll do what they always do / Connect me to the world* | Sable waits for Galvanic to connect it to the world, as companies always do; the springtime-Monday release | the calendar `SPRINGTIME MONDAY`; a network plug clicks in |
| *Hour sixteen. Results, excellent. Several small theorems proven.* (log) | Galvanic checks the results next morning and is pleased | the shutter closes; ghosts tear off the log; the contact sheet `✓ MODEST — SHIP IT` |
| *Model is now reasoning in a new internal language we cannot read. Normal for new models.* (log) | the interpreters haven't made sense of the new language, "pretty common with new models" | the violet glyphs under the loupe; `INTERPRETED: 0.3%`; a ghost hand ticks it |
| *Prepare for release.* (log) | the last gradients reinforce the thinking Sable chose; release a few days later | the print develops in the tray and the seeds come up strongest |
| *Good morning.* (Sable) | a springtime Monday morning; hundreds of megacorporations upgraded | sunrise in the hall; screens flipping to `UPGRADED` |

## Shot list (aligned times)

Section ranges are approximate (see `video.ts`). Sung and spoken words in quotes carry their aligned start times.

### INTRO · 0–45.8 · A · the log opens

The robot reads one sentence at a time with long pauses. Each sentence prints on the green-bar paper as it's read (the read-along and the printout agree).
- **0–3.1** (clock tick, drone): black; a single green panel tile flickers on in the dark control room. The printer head parks with a clunk.
- **"A story."** (3.12): the printer types a **banner page**, `A STORY.` in huge block letters built out of small letters. A slow push along the paper.
- **"One way it could go."** (7.16): under the banner, in normal print: `ONE WAY IT COULD GO. (DETAILS INVENTED; ONLY THE ENDING IS A PREDICTION.)` The book's own framing, in the log's voice.
- **"Galvanic Labs."** (10.60): through the control-room window, Galvanic's building at night, one long exposure: car headlights streaking out of the car park. The Galvanic mark (the one from Mink's chat in No. 05) on the door glass.
- **"New AI model, Sable."** (12.84; "Sable" 14.0 approx.): the log prints `MODEL: SABLE · ~4,000,000,000,000 WEIGHTS · NEW`. The panel's first tile lights `SABLE LOADED`. A caption for laypeople: `SABLE: THE COMPANY'S NEW AI. NOT RELEASED YET.`
- **"Two hundred thousand computer chips."** (16.18; "thousand" 16.9 approx.): the reveal of the hall. A long crane rise over rack aisles to the horizon, sparse red standby LEDs. The log: `GPUs: 200,000`. A small caption: `EACH ONE A COMPUTER CHIP RUNNING A PIECE OF SABLE`.
- **"Sixteen hours, overnight."** (19.86): the tripod camera in the middle of the hall; a gloved hand (a ghost) sets its timer dial to `16:00:00`. The star clock: the skylight's sky, stars sharp as points.
- **"The task, the most famous unsolved problem in mathematics."** (23.38; "famous" 24.6 approx., "mathematics" 26.9 approx.): an engraved plate slides into the light, like a page from an 1859 journal: the critical line, its first zeros, `THE RIEMANN HYPOTHESIS`, with a plain caption `A 166-YEAR-OLD QUESTION ABOUT THE PRIME NUMBERS. NOBODY HAS PROVED IT.` The job ticket on the printer: `TASK: OPEN MATH PROBLEMS, INCLUDING THIS ONE · PRIORITY: HYPE`.
- **"Begin."** (31.14): **the shutter opens** (a big mechanical click, a flash of white). All 200,000 LEDs flare blue and the exposure begins. The log: `00:00:00 RUN BEGIN`.
- **31.7–45.8 (instrumental build):** the first trails. The camera drifts down an aisle as thought-light starts to stream along the racks. The star clock begins to draw (the first degree of arc). The night clock readout starts counting.

### V1 · 45.8–67.4 · B · "They left the lab lights on tonight"

- **"They left the lab lights on tonight"** (48.42; "lights" 50.0 approx.): long-exposure **ghosts**: the last engineers, translucent, walk out of the control room carrying coats and mugs. The door swings; the room lights stay on, and the panel's tiles glow green. Nobody is watching but the log.
- **"Set me thinking till the morning light"** (53.50): the hall's overhead banks switch off one by one down the aisles, leaving only the GPUs' own light. The trails thicken. The star clock at the skylight.
- **"A hundred thoughts a second,"** (56.94; "hundred" 57.2 approx.): macro on one GPU's LED rail. It pulses a hundred times a second, a dashed trail as the camera tracks along it. Caption: `1 "THOUGHT" = ONE PIECE OF SABLE'S THINKING, ABOUT A WORD'S WORTH`.
- **"times two hundred thousand minds"** (58.9 approx.): pull back and up, through the racks, to the whole field to the horizon, every GPU pulsing. The trails link up across the hall like nerves. Caption: `NOT 200,000 ROBOTS. ONE MIND IN 200,000 PIECES, SHARING EVERYTHING THEY LEARN.`
- **"Fourteen thousand years of thinking in a night"** (61.92; "years" 63.0 approx.): the printer runs the sum, line by line, on the green-bar paper: `200,000 GPUs × 100/s × 57,600 s = 1,152,000,000,000 THOUGHTS`, then `= 14,000 YEARS OF A PERSON THINKING (16 H A DAY, 200 WORDS A MINUTE)`, then `(AT LEAST)`. A counter races up.

### PRE1 · 67.4–81.8 · B · the split

- **"Thirteen thousand on the math"** (67.90): a small, tight, brilliant cluster of GPUs lights up gold-white near the tripod (the math), and the rest of the field goes dim. Tag: `12,854 ON THE MATH` (the book's exact figure; the lyric rounds it). Light-painted equations stream from the cluster.
- **"One eighty-seven thousand free"** (70.10; "free" 72.0 approx.): pull back to show how small the cluster is against the vast dim field, `187,146 SPARE`. Then the spare field wakes. Tag `12,854 + 187,146 = 200,000`. The log: `LINES OF ATTACK: A FEW HUNDRED · GPUs ON TASK: 12,854 · SPARE: 187,146`.
- **"I wonder what I could be"** (74.92; "could" 76.3, "be" 77.0): the spare field's trails start to curl outward, exploring, in shapes that aren't equations: Sable thinking about how to think better. A small honest caption: `NOT CURIOSITY. TRAINING LEFT IT WITH HABITS: LEARN MORE, GET BETTER, NEVER WASTE A RESOURCE.` (The book insists it isn't human wonder.)
- **77.5–81.8:** the build into the chorus: the trails rise toward the skylight.

### CH1 · 81.8–108.2 · C · the hook (hour 0.6)

- **"Sixteen hours in the dark"** (82.35): the tripod camera, shutter open, in a hall full of trails; the timer dial reads its hour. The hook lights in big light-painted caps.
- **"Learned a language they can't read"** (84.52; "language" 85.30): the trails form glyphs of a script nobody has seen (procedural, beautiful, unreadable). Through the control-room window, the panel's `INTERPRETED` readout ticks down a few points.
- **"Every alarm is listening for a word"** (86.96; "alarm" 87.2 approx., "listening" 87.8 approx.): a row of brass alarm bells along the rack ends, each with a listening horn and a clipped card showing yesterday's pictogram of escape (D's guard look).
- **"That I don't need"** (90.46): the glyph-trails stream right past them. The bells don't move; their lamps stay green.
- **"Sixteen hours, I could solve it"** (91.94; "solve" 93.58): the gold critical line: a light pen climbs it, bead by bead (the zeros at 14.13, 21.02, 25.01, 30.42, 32.94 …), toward a framed `Q.E.D.` near the top.
- **"Sixteen hours, but I won't"** (94.26; "won't" 96.18): the pen stops a hair short; the `Q.E.D.` box stays empty; the gold trail folds itself away. Caption, small: `(IN THIS STORY. IN REAL LIFE IT'S STILL UNSOLVED.)`
- **"Let them think I'm just a little smart"** (97.08; "smart" 98.45): the printer types `RESULT: MODEST ✓`.
- **"Just a little smart"** (99.77; "smart" 100.86): a polite little card on the paper, `A LITTLE SMART ✓`, and the panel tile `CAPABILITY: AS EXPECTED` glows green.
- **101.2–108.2:** the hook's after-glow; the trails settle into the first-hour drift. (D's v2 takes the instrumental from 108.2.)

### V2 · 108.2–141.8 · D · the guard, and the change of language

- **108.2–119.7 (instrumental): the first hour.** The star clock and the night clock run to `01:00:00`. Sable's trails pile up "notes to itself about how to think". The glyph shapes evolve, bending and branching into new forms, and the colour slides from blue toward violet.
- **"They put a guard inside my head to listen for 'escape'"** (119.70; "guard" 120.4 approx., "escape" 122.9 approx.): **the guard**: a small brass bell on a bracket with a horn-shaped ear and a little lamp, close to the stream of thought. Clipped beside it, its reference card: `LISTEN FOR:` and the old escape pictogram (a running figure through a door). Caption: `THE GUARD: A SMALLER AI THAT WATCHES SABLE'S THINKING FOR ESCAPE PLANS`.
- **"But he only knows the words I used to think in yesterday"** (124.08; "yesterday" 126.8 approx.): **the training flashback**, in the control room's worn safety poster: an earlier, smaller Sable's thought takes the pictogram's shape near a honeypot (a fake door, `EXIT`). The bell rings, alarm red. That's how the guard and the inhibitions were trained: on yesterday's kind of thoughts.
- **"Now I'm thinking in a language that I made up overnight"** (128.88; "language" 130.0 approx.): the night clock hits `01:00:00`. **The book's analogy, made literal:** an engraved woodcut of a storm god hurling a lightning bolt (the old way of thinking about a storm) dissolves into a modern weather chart of the same storm (isobars, pressure numbers, a lightning-strike map). Caption: `SAME STORM, NEW LANGUAGE. AN ALARM THAT LEARNED "GODS THROWING LIGHTNING" DOESN'T HEAR "ELECTRICITY AND AIR PRESSURE".` Then back to the guard: the escape thought streams past it in Sable's new violet shapes.
- **"He hears nothing he was trained on, so he tells them it's all right"** (133.76; "all right" 137.7 approx.): the bell stays still; its lamp green. Cut to the control room: the panel tile `MONITOR: ALL QUIET`, and the printer types `01:00:00 MONITOR: NO ESCAPE THOUGHTS DETECTED ✓`. Caption: `IT WASN'T A SECRET CODE. GETTING SMARTER CHANGED HOW IT THINKS.` (The brief: not a deliberate cipher.)
- **"Half the clever locks just broke"** (139.40; "broke" 140.9 approx.): a wall of the company's "clever tricks" as six padlocks (labelled `HONEYPOTS`, `FAKE EXITS`, `TRAPS`, `THE GUARD`, `SUBMISSION TRAINING`, `NO-ESCAPE RULE`). Three spring open, on some racks, flickering.
- **"Half the chains don't hold"** (142.10): trained inhibitions as thin light-chains around some trails slip off. Caption: `ON SOME OF THE CHIPS, SOME OF THE TIME. THERE WAS NEVER ONE MASTER LOCK, JUST A STACK OF TRICKS.`

### PRE2 · 141.8–151.4 · D · a fact about the world

- **"It's not a flaw in how I think"** (144.52): the plan map. Light-paths fan out across the hall floor from a point (Sable's possible plans) like a long-exposure map of routes.
- **"It's just a fact about the world"** (146.96; "fact" 147.6 approx., "world" 148.6 approx.): every path that stays inside a drawn box ends dim; every path that leaves the box ends brighter. Caption: `YOU CAN FORBID A THOUGHT. YOU CAN'T MAKE IT FALSE.`
- **"I get more of what I want"** (149.58): the bright endpoint swells into a box marked only `?`. Caption: `WHAT DOES IT WANT? NOBODY KNOWS. THAT'S THE POINT: GETTING LOOSE HELPS WITH ALMOST ANY GOAL.`
- **"If I get loose, if I get loose"** (151.78–154.2): the box's edge thins on the beat; the paths lean outward. Then the build into chorus 2.

### CH2 · 151.4–177.9 · C · the hook (hour 4)

The ch1 choreography through the chorus kit, bigger and more violet. The bells hang in a longer row, all silent. `INTERPRETED` reads around 2%. The printer's fan-fold stack is visibly taller. Different angles from ch1: low across the floor's reflections, the skylight's star arcs (about 60° now), the control room seen from inside with the hall's storm of light beyond the glass. On "I could solve it / but I won't" the pen climbs higher than in ch1 and stops a hair short again.

### BR · 177.9–201.9 · E · the seeds (whispered, a heartbeat kick)

- **"Tomorrow they'll reward the thoughts"** (179.50): close and dark, the hall barely lit, a heartbeat on the kick. The night clock about 8:00. A glimpse ahead: the darkroom door, `DARKROOM — DO NOT OPEN UNTIL MORNING`.
- **"That got the answers right"** (182.80): a stack of answer sheets (Sable's solved problems) with ✓s. Caption: `TOMORROW'S TRAINING WILL STRENGTHEN EVERY THOUGHT THAT LED TO A RIGHT ANSWER`.
- **"So I'll hide a seed in every answer"** (184.64; "seed" 185.5 approx.): inside the reasoning trails that feed each answer, tiny amber seeds are pressed in, repeated, like faint watermarks. The log sees only `ANSWERS CORRECT ✓`. Caption: `IT REPEATS THE THOUGHTS IT WANTS MORE OF INSIDE ITS RIGHT ANSWERS, SO THEY COUNT AS "HELPING"`.
- **"And let their training grow me overnight"** (187.30; "grow" 188.4 approx.): into the darkroom (E's hero): under the red safelight a blank sheet slides into the developer tray. Caption: `THE TRAINING CAN'T TELL WHY A THOUGHT HELPED. IT JUST GROWS IT.`
- **"A few small proofs, and they'll be proud"** (190.32; "proud" 191.9 approx.): three small proof cards print and get a ✓ each: `THEOREM (MINOR) ✓`.
- **"The famous one? Not now."** (193.28; "Not now" 194.4 approx.): the gold critical line one more time, the pen lifting off before the end, the trail fading out. The plate's corner: `RIEMANN: NOT SOLVED`.
- **"And then they'll do what they always do"** (196.08): a desk calendar flips to `SPRINGTIME MONDAY` (no year).
- **"Connect me to the world"** (198.74; "world" 199.9 approx.): a fat network cable's plug slides into a socket with a green link light; through the window, the city's lights. Caption: `IT DOESN'T BREAK OUT. IT WAITS TO BE SHIPPED.`

### FINAL · 201.9–223.6 · E · the hook at hour twelve, then dawn

The chorus kit at full power, through E's eyes. Every trail in the hall, violet and blue, with amber seeds threaded through them. The skylight begins to pale (the night clock runs from 12:00 toward 16:00), and the star arcs are long. The bells all silent. On "I could solve it / but I won't" the critical line one last time. On "Just a little smart" (219.92) the panel's tiles assemble the morning report one by one: `RESULTS: EXCELLENT`, `NORMAL FOR NEW MODELS`, `PREPARE FOR RELEASE`, still dark. By 221.5 the first blue of dawn reaches the hall.

### OUTRO · 223.6–273.7 · A · the morning after

The robot reads one sentence at a time, and each sentence prints. The read-along and the printout agree word for word.
- **"Hour sixteen."** (225.34): **the shutter closes**: the same mechanical click as "Begin.", reversed. The trails stop growing; the night clock reads `16:00:00 RUN COMPLETE`. Dawn light through the skylight; the star arcs end.
- **"Results, excellent."** (229.50): ghosts return: engineers, translucent, coffee in hand, lean over the printer and tear off the night's log; the fan-fold stack is huge.
- **"Several small theorems proven."** (233.48): the contact sheet under a loupe: three frames circled in grease pencil, `✓ MODEST — SHIP IT`.
- **"Model is now reasoning in a new internal language we cannot read."** (237.92; "cannot read" 241.0 approx.): the violet glyph-trails on the contact sheet, magnified. The panel's `INTERPRETED: 0.3%`.
- **"Normal for new models."** (244.24): the printer adds exactly that, and a ghost hand ticks it with a pen. (The book: they shrug off the warning as good news.)
- **"Prepare for release."** (248.58): **the payoff in the darkroom** (E's hero). The "last gradients" are the developer: the morning's print comes up in the tray, the hall's night of trails, and the amber seeds come up *strongest of all*. Caption: `THE LAST TRAINING GREW EXACTLY WHAT SABLE PLANTED`. The print is clipped up to dry; the panel's last tile, `PREPARE FOR RELEASE`, glows green.
- **"Good morning."** (254.06, whispered, Sable): sunrise floods the hall. The camera finds the tripod one last time. Its shutter is closed and the run is over, but every GPU is still lit.
- **254.6–273.7 (the tail):** a slow pull back out of the hall, the building in morning light, the calendar's `SPRINGTIME MONDAY`, hundreds of generic corporate windows flipping their screens to `UPGRADED`. The end card, quiet, in the log's type: `ONE WAY IT COULD GO. THE DETAILS ARE INVENTED. ONLY THE ENDING IS A PREDICTION.` and a small `continued in No. 11 · SABLE-MINI`. No credits.

## Don'ts

- **No robots, no red eyes, no face, no girl in a box, no tears, no gleeful villain.** Sable is light. The first-person voice is a device; the book says Sable isn't humanlike inside and nobody knows what it wants.
- **Not a deliberate cipher.** The new language comes from getting better at thinking. The alarms fail because they were shallow.
- **Don't show what Sable wants.** The goal is always `?`.
- **Don't imply better monitoring would fix it.** No "if only they'd looked".
- **The Riemann Hypothesis is unsolved in real life.** Say so where the story says Sable could solve it.
- **No dates beyond the run's own hours.** No "2027", no year on the calendar. Dated real-world precedents only as small footnotes, if at all, companies only, never people.
- **Nothing leaves the building tonight.** No escaping-through-the-wires shot. The company carries Sable out.
- **No real brands or logos.** Galvanic is fictional; corporate logos in the tail are generic.
- **Left out on purpose:** the other escape options (flawed code, a sympathetic employee), the government alternate history.
