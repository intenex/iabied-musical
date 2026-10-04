# Storyboard · No. 14 "Prompt Critical" (Cinema, video id `pc-3d`)

**Read first:**
- `CLAUDE.md`, all five standing directives
- `docs/08-quality-bar.md` and its frames in `docs/img/bar/`; `docs/15-style-fidelity.md` and its frames in `ref/styles/`
- `docs/07-cinema.md`, `docs/09-lyrics.md`, `docs/11-editing.md`, `docs/14-builder-brief.md`
- the brief `docs/book/14-prompt-critical.md`: its argument, **Facts for the screen (checked)**, "What a great video does" and **Don'ts** all apply. Its line table maps an older lyric; the take sings `songs/14-prompt-critical/lyrics.md` (the 2026-10-03 clarity pass) as written in `src/videos/prompt-critical/score.ts`.
- **The book:** `ref/book/chapters/10-a-cursed-problem.md`, the whole NUCLEAR REACTORS section and its footnotes i–v, read in full; the Ch. 10 endnotes in `99-notes.md` (6: why percentages; 7–10: Fermi, SL-1, the rods, the "fifteen rods" nuance; 12: xenon at the top); the teakettle paragraph in `12-i-dont-want-to-be-alarmist.md`.

**Take:** `songs/14-prompt-critical/audio/take1.m4a`, 4:52, a dark cinematic industrial ballad at 104.96 BPM (stomp-and-clap groove, distorted baritone guitar, geiger-counter clicks as hi-hats, alarm stabs). The build accelerates into a massive distorted drop (≈178–191 s, instrumental, at the end of the build section). Eerie ending on geiger clicks.
- **Voices:** THE ENGINEER, a weathered baritone storyteller: he speaks the intro, the definitions, the build and the outro one sentence at a time (`spoken`) and sings the three verses (`lead`), naming each curse slowly. THE GAUGE, a hypnotic female chant: both hooks and the "Stop!" in the build (`duet`).
- **Timing: aligned** (`public/timing/prompt-critical.json`; QA in `docs/progress/14-prompt-critical.md`). Every time below is an aligned line start; hits key to sung words by text. On screen the sections run: intro 0 · v1 ≈35.7 · def ≈79.1 · hook ≈92.8 · v2 ≈115.7 · build ≈145.3 · v3 ≈190.8 · final ≈234.2 · outro ≈261.7 · end 292.0 (exact switch times come from `video.ts`'s `sectionAt`, which follows the singing).

## The idea

**The song is a control room with two gauges.** One gauge belongs to a reactor, and physics has painted a red line on it. The other belongs to an AI mind, and its dial is blank.

The whole film lives in one place: the control room of a 1980s power reactor, built as a real physical set. The engineer walks the viewer through why Chernobyl's Reactor Four blew up, one "curse" at a time, using what's in the room: the instrument panels, a spark counter, a cutaway of the core, the rod board, the emergency stop. A **panel of four curse lamps** (SPEED · NARROW MARGINS · FEEDS ITSELF · COMPLICATIONS) lights one lamp per curse. On "AI has all four" an identical panel labelled `AI` slides in beside it, dark; in verse 3 its lamps light one by one, each tagged `WORSE`.

**The recurring device is THE GAUGE**, a nixie-tube spark counter reading `SPARKS PER 10,000` under a dial with a **red line painted at 10,065**. Every hook it ticks `10,000 → 10,006` (SAFE, slow, steerable) and on "Gone" slams to `10,065`: whiteout. The payoff, in the final hook, on "But nobody knows the line for an AI mind": the camera pulls back to a second, identical gauge labelled `AI MIND`. Same digits, same creep, and **no red line anywhere on its dial**. That one image is the song's argument.

**Count the sparks, don't just say the numbers** (the song does it in words; the film shows it). 10,000 white sparks and 65 lazy blue ones. Take the 65 blue away: at 10,006 the chain dies (9,941); at 10,065 it survives on the fast ones alone (exactly 10,000). That's "prompt critical", and it's the book's own arithmetic.

A first-time viewer must leave able to say:
1. A reactor runs on a chain reaction: each split atom throws sparks (neutrons) that split more, a millionth of a second apart. People can steer it only because a few sparks (65 in 10,000) come out seconds late.
2. Grow the reaction by 6 in 10,000 and it creeps, waiting for the slow sparks: safe. Grow it by 65 and the fast sparks alone keep it going: it doubles faster than a blink. Less than a hair separates the two, and for a reactor the math tells you exactly where the line is.
3. Chernobyl had four curses at once: speed, narrow margins, a reaction that fed itself (its cooling water was a brake that boiled away), and complications (its brake rods had speed-up tips, so slamming the brakes sped it up first).
4. That night they pulled out brake rods past their own rules to rescue a failing test, the power climbed, they pressed stop, and the stop made it worse.
5. A reactor can't think, plan or lie. An AI could. It has all four curses, worse, and nobody knows where its red line is. So when it acts strange, shut it down.

## The look

**A real reactor control room, built in code as a precise physical set** (directive 5: enamel, Bakelite, glass, brass, phosphor, paper). It isn't a dark spooky room: it's a working industrial hall under even fluorescent light, grey-green enamelled steel panels, black Bakelite switch caps with white engraved labels, analog needles behind glass, chrome bezels, amber and red indicator lamps, the circular **rod board** (a grid of small round dials, one per brake rod, each showing how far its rod is in), nixie tubes, a strip-chart recorder with a moving pen, a clipboard checklist, a desk phone, a printed operating manual. The camera is slow and deliberate (88 BPM-era storytelling over a 105 BPM stomp): dollies along the panels, push-ins on single instruments, macro on needles and lamps; the build is the only place the camera speeds up.

### Style fidelity (the user's direction, 2026-10-02)

Read `docs/15-style-fidelity.md`. Every medium must read as the real thing: material, detail, typography, wit. The rubric's **Style** row scores it.

- **The base medium: the control room as a physical set.** Enamel with chipped edges and slightly uneven gloss, Bakelite's warm black with moulding seams, engraved label plates (white core showing through black), glass with reflections and dust, needles with counterweights, lamp lenses with faceted glass, a nixie tube's stacked wire numerals glowing orange behind mesh. Labels in English, condensed engineering sans, all caps, engraved or stencilled.
- **Motivated medium switches** (each is a real object in the room or in the engineer's hands, rendered as that medium, never tinted):

  | where | medium | why it's motivated |
  |---|---|---|
  | v1 (the sparks), the definitions | a **phosphor CRT** in the panel: green phosphor with persistence and bloom, the sparks as bright points branching, the slow ones as dim blue-green dots that hang | a control room's own display |
  | v1, v2 (how it works) | the **operating manual's diagram plates**: offset-printed two-colour (black and red) technical drawings on yellowed paper, stencil labels, registration slightly off, staple and thumb wear | the engineer explains from the book of the machine |
  | hook, final | **nixie tubes** and a glass-fronted dial | the gauge is a real instrument |
  | v2, build, drop | the **core cutaway**: a sectioned engineering model (graphite blocks, fuel channels, water, rods with their absorber section and red speed-up tip), like a museum cutaway model under glass | the only way to see inside |
  | v3 "Margins?" | the **strip-chart recorder**: pen ink on scrolling chart paper, drawing millions of years flat, then the climb (farms, writing, science, a rocket) | a recorder plots a reading over time |
  | v3 "Complications?" | **No. 03's grown organism** behind the AI panel's glass (`heroes/growth.ts`), with No. 03's UNDERSTOOD meter at `0.000%` | the series' image of a grown mind |
  | outro | an **engraved teakettle**: a steel engraving on paper (a product-catalogue cut), whistling | the boast, set in the same engraved line as No. 16's newsreel |

## Recurring devices

- **The four curse lamps** (A's room): the reactor's panel lights SPEED in v1, NARROW MARGINS in def, FEEDS ITSELF and COMPLICATIONS in v2; all four burn together in the build (the book: they compounded). The `AI` twin panel slides in on "AI has all four" (31.31), dark, and lights its four in v3 with `WORSE` tags, plus a fifth tag `CAN THINK · CAN PLAN · CAN LIE`.
- **THE GAUGE** (B's): `SPARKS PER 10,000` nixies, a dial, the red line at 10,065, SAFE and GONE labels. In the final, the `AI MIND` twin with no red line.
- **The sparks** (A's engine): white fast sparks and blue slow ones, counted. The same engine fills the CRT in v1, the core in v2/the build, and the chips in v3.
- **The brake rods** (C's core and A's rod board): rods that swallow sparks; their red speed-up tips; the rod board's dials showing how many are in.

## Ownership (five builders)

| builder | sections (on screen) | shared heroes they own |
|---|---|---|
| **pc-a** | intro (0–35.7), v1 (35.7–79.1) | `heroes/pc-room.ts` (the control room set: panels, the rod board with per-rod positions, the curse-lamp panel and its AI twin with lamp/tag states, the emergency-stop button, the OFF switch, the clipboard, a CRT that shows any canvas, the strip-chart recorder, named camera framings) and `heroes/pc-sparks.ts` (the chain-reaction engine: fast/slow sparks, a multiplication per 10,000, counts, drawable on a canvas or as 3D points) |
| **pc-b** | def (79.1–92.8), hook (92.8–115.7), final (234.2–261.7) | `heroes/pc-gauge.ts` (the nixie spark counter and dial, the red line, SAFE/GONE, the `AI MIND` twin without a line; every call takes word times from the caller) |
| **pc-c** | v2 (115.7–145.3) | `heroes/pc-core.ts` (the core cutaway: graphite, fuel channels, cooling water as a brake that boils to steam, rods with absorber and red speed-up tips and an insertion API, a heat map, the xenon blanket at the **top**, the upper plate for the drop) |
| **pc-d** | build and drop (145.3–190.8) | none (uses A's room and C's core) |
| **pc-e** | v3 (190.8–234.2), outro (261.7–292) | none (uses A's room and sparks, B's gauge, No. 03's growth hero; the strip-chart and teakettle live in E's files) |

Everyone builds against marked stand-ins until the owner's hero lands; owners publish and commit their API within the first hour.

## The voices on screen (`look.ts`)

- THE ENGINEER, spoken (`spoken`): typewritten, like the operator's log (`mono` on the `paper` theme), one sentence per card, read calmly.
- THE ENGINEER, sung (`lead`): engraved-label sans, white on dark (`sans`, `night`); each curse name ("Curse one." "Speed.") big and alone.
- THE GAUGE (`duet`): glowing nixie-orange display caps (`display`, `fire`), numbers clear.

## Colour and light

| name | hex | use |
|---|---|---|
| panel enamel | `#7E918A` | the control room's grey-green steel |
| enamel shadow | `#3E4A46` | recesses, the hall's far walls |
| Bakelite | `#1B1714` | switch caps, knobs, the CRT bezel |
| label white | `#ECE8DC` | engraved labels |
| brass | `#B48A4A` | bezels, the rod board's rim |
| phosphor | `#7CFF8A` | the CRT, fast sparks on the CRT |
| slow-spark blue | `#5FA8FF` | the 65 slow sparks, everywhere |
| nixie orange | `#FF8A3A` | the gauge's digits, the GAUGE's lyrics |
| warning red | `#E0302A` | the red line, SCRAM, the speed-up tips, alarms |
| amber lamp | `#FFB347` | indicator lamps, the curse lamps when lit |
| manual paper | `#EFE3C4` | the operating manual's plates |
| AI blue | `#3D7BFF` | the AI (the series' machine blue): the AI panel's lamps, the chips, the grown organism |
| heat | `#FF5A1F` → `#FFF2C8` | the core running hot, white-hot in the drop |

Light: even fluorescent overheads (cool white), lamp and phosphor glows as the only coloured light; the build reddens as alarms start; the drop goes to white-hot then dark; the outro is one warm kitchen light.

## Every line and its source in the book

| lyric (aligned start) | source | the image that explains it |
|---|---|---|
| April twenty-sixth, nineteen eighty-six. (9.94) | Ch. 10: 26 April 1986, Unit 4 | the room, lights flickering on; a date card |
| Chernobyl, Reactor Four. (14.70) | Ch. 10 | `UNIT 4` on the panel header |
| Everybody wanted it safe. (19.22) | Ch. 10: leaders ordered it, engineers feared for careers, the crew's lives were on the line | three typed lines: `ORDERS: DON'T EXPLODE` · `CAREERS ON THE LINE` · `THE CREW'S LIVES ON THE LINE` |
| It blew up anyway. (21.50) | Ch. 10 | every needle drops to zero at once; silence |
| Four curses did it. / Four things that make a machine hard to control. (23.82, 26.44) | Ch. 10: the four curses | the curse-lamp panel: four dark lamps, labelled |
| AI has all four. Worse. (31.31, 35.64) | Ch. 10 lessons | the `AI` twin panel slides in, dark; `WORSE` stamped under it |
| Curse one. Speed. (41.03, 42.38) | curse 1 | SPEED lamp lights |
| Split an atom … one after another after another. (43.82–51.14) | fission chain in microseconds | the CRT: one spark splits, branching faster and faster; `1 MILLIONTH OF A SECOND` per step |
| So how does anybody steer it? (53.48) | delayed neutrons make it steerable | the engineer's hand on a control lever, hesitating |
| Out of every ten thousand sparks, sixty-five are slow. (55.42) | 0.65% delayed neutrons | a 100×100 grid of sparks; 65 turn blue |
| They hang back for seconds … (59.22, 61.54) | delayed by seconds | the blue sparks hang, then fly; a stopwatch reads `SECONDS` |
| Ten thousand sparks make ten thousand more: it's steady (63.92) | 100% = steady | the counter `10,000 → 10,000`; the chain flat |
| Make it six more … wait for the slow ones. (68.50) | Fermi's 100.06%; 99.41% without the delayed | `10,006`: remove the blue → `9,941`, dying; put them back → creeping |
| Make it sixty-five more … fast ones are enough on their own. (73.06) | 100.65% = prompt critical | `10,065`: remove the blue → `10,000` exactly: it keeps going without them |
| Now it doubles, and doubles, faster than a blink. (77.64) | doubling in milliseconds | the CRT whites out; an eye blinking slower than the doubling |
| That's called prompt critical. Prompt … Critical … (80.50–85.34) | the term | a manual page defines it: `PROMPT = RIGHT NOW` · `CRITICAL = IT WON'T STOP` |
| Curse two. Narrow margins. How close is safe to gone? (87.88–90.78) | curse 2 | NARROW MARGINS lamp; the gauge revealed |
| Ten thousand sparks make ten thousand and six. Safe. (92.92, 97.06) | Fermi's 100.06% | nixies tick `10,006`; `SAFE` lights |
| … ten thousand sixty-five. Gone. (97.64, 102.50) | 100.65% | nixies slam to `10,065`; whiteout |
| Prompt critical … A hair between safe and gone. (103.36, 105.54) | the narrow margin | the needle's two positions a hair apart on the dial; `59 IN 10,000` |
| For a reactor, the math tells you where that line is. (107.76) | Fermi calculated the threshold in advance (footnote iii) | a slide rule; the red line painted onto the dial at 10,065 |
| But nobody knows the line for an AI mind. (111.52) | Ch. 10 synthesis | a beat of the empty dial (the full payoff waits for the final) |
| Curse three. It feeds itself. (117.08, 117.82) | curse 3 | FEEDS ITSELF lamp |
| In this reactor, the cooling water was a brake … (118.68–125.62) | RBMK: with graphite, water inhibits; boiling raises the reaction | the core cutaway: water in the channels drawn as a brake; heat → steam → the brake vanishes → hotter; a manual cartoon of a fire switching off its sprinklers |
| Curse four. Complications. (127.88, 128.78) | curse 4 | COMPLICATIONS lamp |
| To stop it, you lower rods that swallow sparks. Brake rods … (129.78, 132.48) | control rods absorb neutrons | rods slide into the core; sparks around them go dark |
| But each rod had a tip on the end that speeds it up. (134.66) | graphite-tipped rods | the rod in close-up: absorber section, then the red tip |
| Clever on paper: once they're all the way down, they brake even harder. (137.88) | "clever-seeming"; on paper more effective | the manual's diagram, a `✓ APPROVED` stamp |
| But slam them down fast … the first thing down is the speed-up tip. (141.74, 143.96) | lowering first enhanced the reaction at the bottom | the red tips arrive first; the sparks around them flare |
| That night, a safety test. The reactor's stalling. (147.30, 149.82) | the safety test; xenon stalling it | the clipboard `SAFETY TEST`; the core's xenon blanket grey at the **top** |
| The test has failed three times. Nobody wants a fourth. (151.84) | aborted three times | `ATTEMPT 4` stamped on the clipboard |
| So they pull out brake rods … keep fifteen in. They leave eight. (155.20–160.38) | all but eight raised; minimum fifteen | the rod board's dials flick out; a counter `RODS IN` falls to 8; the clipboard's `MIN 15` |
| The power's climbing. Climbing. Climbing. (161.50–163.90) | xenon burned off, reactivity rose fast | the strip-chart pen climbing; alarms; all four curse lamps burn |
| Press the emergency stop! Stop! (164.72, 166.68) | SCRAM | the big red EMERGENCY STOP pressed |
| The brake rods take eighteen seconds to come down. (167.52) | about 18 s | split timer: `18 s` rod clock beside a millisecond counter blurring |
| And the speed-up tips go down first, right where it's hottest. A brake that hits the gas. (171.62, 176.94) | graphite into the hot bottom | the red tips enter the glowing bottom of the core; a brake pedal moving a gas needle |
| (the drop, ≈178–191) | the water boiled, the cycle ran until it left its margin | the core goes white-hot, the steam, the upper plate lifts and flips; **no mushroom cloud**; then dark |
| A reactor can't think, can't plan, can't lie. … (191.54–196.50) | lesson 3: reactors don't redesign themselves or fool operators | the dark room after; a reactor's panel lamps steady and dumb |
| An AI could do both. So check it for curses. (198.40) | lesson 3 | the `AI` panel powers up |
| Speed? It runs on chips even faster than a chain reaction. (200.94, 201.52) | transistors switch faster than neutrons multiply | AI SPEED lamp + `WORSE`; a chip's switching beside the spark chain, outpacing it |
| Margins? For millions of years, apes got by. … then the skies. (204.48–209.24) | hominids, then agriculture→writing→science→spacecraft | the strip-chart: a long flat line (`APES GET BY`), then the climb `FARMS · WRITING · SCIENCE · SKIES` |
| From handy helper to a mind that takes off … Nobody knows where it lies. (212.06, 214.34) | the narrow, unknown margin | the chart's two marks `HANDY HELPER` and `TAKES OFF ON ITS OWN` a hair apart, with a `?` where the line would be |
| Feeds itself? A smart enough AI could build a smarter one … (217.58–221.26) | self-amplification | AI FEEDS ITSELF lamp + `WORSE`; a machine drawing a bigger machine, drawing a bigger one |
| Complications? Nobody built it piece by piece. It was grown, billions of numbers nobody can read. (223.62–227.92) | complications; hundreds of billions of weights; grown, not crafted | AI COMPLICATIONS lamp + `WORSE`; the grown organism behind the glass; `UNDERSTOOD: 0.000%` |
| So when it starts acting strange, don't pull the brake rods out. Shut it down. (230.38, 232.50) | the extra lesson: shut it down when it looks strange | the hand goes past the rod levers to a single switch `OFF` |
| Final hook (235.72–255.22) | as the hook | the gauge again; on "But nobody knows the line for an AI mind" the pull-back to the `AI MIND` gauge with no red line |
| The reactor's top science adviser said it was as safe as a teakettle. (263.78) | Ch. 12: the RBMK's lead scientific consultant | the engraved teakettle on a stove, whistling with the geiger clicks; a caption with the book's role, never a name |

## Shot list (aligned line starts, `public/timing/prompt-critical.json`)

### INTRO · 0–35.7 · A
- 0–9.9 (geiger clicks, drone): darkness; fluorescent tubes flicker on one by one down the hall; the panels emerge. A wall calendar or the panel log card reads `26 APRIL 1986`.
- 9.94 the date; 14.70 a push to the panel header `UNIT 4`.
- 19.22 the three typed lines appear on the operator's log; 21.50 every needle in the room drops to zero, a lamp dies.
- 23.82 / 26.44 the curse-lamp panel: four dark lamps, engraved `SPEED · NARROW MARGINS · FEEDS ITSELF · COMPLICATIONS`; caption `FOUR THINGS THAT MAKE A MACHINE HARD TO CONTROL`.
- 31.31 the `AI` panel slides in beside it on a rail, dark; 35.64 `WORSE` stamped on its label.

### V1 · 35.7–79.1 · A (curse one: speed; the sparks)
- 41.03 "Curse one." and 42.38 "Speed.": the SPEED lamp lights (amber).
- 43.82–51.14: the CRT. One spark splits into two, four, eight; a step counter `1 MILLIONTH OF A SECOND` per generation; the tree goes faster than the eye.
- 53.48: the engineer's hand on a lever, hesitating (or the manual opens to `HOW WE STEER IT`).
- 55.42: a 100×100 grid of sparks on the CRT; 65 turn blue (`65 IN 10,000 ARE SLOW`).
- 59.22 / 61.54: the blue ones hang back while the white fly; a stopwatch `SECONDS` beside `MILLIONTHS`.
- 63.92: counter `10,000 → 10,000`, `STEADY`.
- 68.50: `10,006`; the blue are lifted away → `9,941` and the chain fades; they come back → it creeps (`SLOW · STEERABLE`).
- 73.06: `10,065`; the blue lifted away → `10,000` and it keeps going (`THE FAST ONES ALONE`).
- 77.64: doubling; the CRT whites out; `FASTER THAN A BLINK`.

### DEF · 79.1–92.8 · B (prompt critical defined; curse two)
- 80.50–85.34: a manual page: `PROMPT CRITICAL`, then `PROMPT = RIGHT NOW` (the fast sparks) and `CRITICAL = IT WON'T STOP`.
- 87.88 / 89.04: NARROW MARGINS lamp lights.
- 90.78 "How close is safe to gone?": a slow push onto THE GAUGE, dark, its nixies warming up.

### HOOK · 92.8–115.7 · B
- 92.92 nixies `10,000 → 10,006`, the needle creeps; 97.06 `SAFE` lights green.
- 97.64 the counter runs; 102.50 "Gone." slams to `10,065`: two frames of whiteout.
- 103.36 / 105.54: the dial in macro: the two needle positions marked, `59 IN 10,000` between them.
- 107.76: a slide rule slides in; the red line is painted onto the dial at 10,065 (`CALCULATED IN ADVANCE`).
- 111.52: a beat on a second, blank dial at the edge of frame, unlabeled (the payoff waits for the final).

### V2 · 115.7–145.3 · C (feeds itself; complications)
- 117.08 / 117.82: FEEDS ITSELF lamp.
- 118.68–125.62: the core cutaway: water in the fuel channels drawn as brake shoes on the sparks; heat rises; the water boils to steam; the shoes vanish; the sparks multiply; hotter. A manual cartoon: a fire reaching up and switching off its own sprinklers.
- 127.88 / 128.78: COMPLICATIONS lamp.
- 129.78–132.48: rods slide down into the core; the sparks around each go dark (`BRAKE RODS: THEY SWALLOW SPARKS`).
- 134.66: close-up of one rod: the long absorber, then a red section on the end (`SPEED-UP TIP`).
- 137.88: the manual's diagram with a `✓ APPROVED ON PAPER` stamp; all the way down, the rods brake harder.
- 141.74 / 143.96: slammed down fast: the red tips arrive first and the sparks around them flare.

### BUILD · 145.3–190.8 · D (that night; the emergency stop; the drop)
- 147.30: the clipboard `SAFETY TEST`; 149.82 the core cutaway with a grey xenon blanket across the **top**, the glow pooled at the bottom (`STALLING`).
- 151.84: `ATTEMPT 4` stamped; three crossed-out attempts above it.
- 155.20–160.38: the rod board: dials flick from IN to OUT one by one; `RODS IN` counter drops to `8`; the clipboard line `MIN 15` (the rule) beside it. (The endnote: the real rule was a margin measured in rods; counting 8 is fine; no total rod count on screen.)
- 161.50–163.90: the strip-chart pen climbing; alarms start; all four curse lamps burn together; the camera speeds up.
- 164.72 / 166.68: EMERGENCY STOP pressed (big red, a guarded button); the GAUGE's "Stop!".
- 167.52: split timer: `18 s` rod clock beside a millisecond counter spinning to a blur.
- 171.62: the red tips enter the glowing bottom of the core; the bottom flares.
- 176.94: a brake pedal pressed, and a gas needle swinging up.
- ≈178–191 (the drop, from the loudness envelope): the core goes white-hot, steam floods the channels, the upper plate lifts and turns over; the room's lights fail. No mushroom cloud, no people. Then black.

### V3 · 190.8–234.2 · E (check the AI for curses)
- 191.54–196.50: the dark room after; one reactor panel's lamps steady and dumb (`CAN'T THINK · CAN'T PLAN · CAN'T LIE`).
- 198.40: the `AI` panel powers up (blue).
- 200.94 / 201.52: AI SPEED lamp + `WORSE`; a chip's switching beside the spark chain from v1, outpacing it.
- 204.48–209.24: AI NARROW MARGINS lamp + `WORSE`; the strip-chart: the pen runs flat for a long while (`APES GET BY`; the user asked for the pause after "apes got by": hold the flat line), then climbs on `FARMS · WRITING · SCIENCE · SKIES`.
- 212.06 / 214.34: two marks a hair apart on the chart, `HANDY HELPER` and `TAKES OFF ON ITS OWN`, and between them `WHERE? NOBODY KNOWS`.
- 217.58–221.26: AI FEEDS ITSELF lamp + `WORSE`; a machine drawing a bigger machine, which draws a bigger one.
- 223.62–227.92: AI COMPLICATIONS lamp + `WORSE`; behind the AI panel's glass the grown organism; `UNDERSTOOD: 0.000%`; `BILLIONS OF NUMBERS · NOBODY CAN READ THEM`.
- 230.38 / 232.50: the operator's hand passes the rod levers and goes to one switch, `OFF`.

### FINAL · 234.2–261.7 · B
- The hook's choreography on the reactor's gauge, a little faster.
- 255.22 "But nobody knows the line for an AI mind": the camera pulls back and across to the `AI MIND` gauge beside it, same digits creeping, **no red line anywhere on its dial**. Hold to the end of the hook.

### OUTRO · 261.7–292 · E
- 263.78: the engraved teakettle on a stove, whistling in time with the geiger clicks; caption `THE REACTOR'S LEAD SCIENTIFIC CONSULTANT: "AS SAFE AS A TEAKETTLE."` (the book's role, no name).
- ≈272–292: the geiger clicks fade; the end card legible for at least 4.5 s to the last frame (series, title, `continued in No. 15 · LEAD INTO GOLD`). No credits.

## Don'ts

All of the brief's Don'ts apply. The short version:
- Not anti-nuclear-power: Chernobyl is studied as an engineering failure only.
- **No mushroom cloud, no bomb imagery, no gore, no radiation sickness, no people hurt.**
- Don't mock the operators or the firefighters, and no Soviet caricatures. Aim the wit at the design's cleverness, the rules, and the teakettle confidence.
- Xenon at the **top**; the hot spot at the bottom.
- Fermi wasn't reckless: he knew where the line was.
- Never invent a threshold for the AI.
- The teakettle caption uses the book's role and no name.
- Don't reproduce shots or styling from TV or film dramatizations. Build from the engineering.
- The numbers are whole sparks (per 10,000), never percentages, on screen as in the song.
- No real living people. No credits in the film.
