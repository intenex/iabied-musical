# Storyboard · No. 17 "Ladder in the Dark" (Cinema, video id `ladder-3d`)

**Read first:**
- `CLAUDE.md`, all five standing directives
- `docs/08-quality-bar.md` and its frames in `docs/img/bar/`; `docs/15-style-fidelity.md` and its frames in `ref/styles/2026-10-02-still-point/` (03 neon matters most here; 11 newspaper, 05 blueprint and 01 X-ray for the deadpan labels)
- `docs/07-cinema.md`, `docs/09-lyrics.md`, `docs/11-editing.md`, `docs/14-builder-brief.md`
- the brief `docs/book/17-ladder-in-the-dark.md`: its argument, **Facts for the screen (checked)**, "What a great video does" and **Don'ts** all apply. Its line table maps an older draft; the take sings `songs/17-ladder-in-the-dark/lyrics.md` as the score `src/videos/ladder-in-the-dark/score.ts` has it (the lyrics.md "Revision notes" list every change: "Every A.I. lab", "a smarter machine", "Boss says", "tame the blast", "Flip his eighty", "World leaders", "Is it two-fifty-seven thousand A.I. chips? Nobody can do that sum", "somebody gets rich", "one world lab", "Nobody alive knows how to tame the blast", "Easy to call / Hard to call").
- **The book:** `ref/book/chapters/12-i-dont-want-to-be-alarmist.md`, read in full (the ladder is its second-to-last section and the CERN passage its last; the earlier sections give the one-in-five executives, why labs rush, the "AI minefield" and the least-bad-project footnote; Midgley, Chernobyl and the Titanic are No. 16's), `13-shut-it-down.md` in full (it isn't one company or country being the most virtuous; North Korea and any billionaire with 100,000 GPUs; no military may climb; nothing magic about 100,000, nobody knows that 99,999 is okay; footnote vi: the book asks for nothing except that AI capabilities not be escalated further), the opening restatement of `14-where-theres-life-theres-hope.md` (East or West, benevolent or selfish, it doesn't matter), the Intro's "the ASI has an ASI" passage, and the Ch. 12 endnotes in `99-notes.md` (17: the one-in-five sources, two lab CEOs, roles only on screen; 20–24: how fast the guesses shrank; 25: the CERN proposal).

**Take:** `songs/17-ladder-in-the-dark/audio/take1.m4a`, 3:27.2, a menacing minimal hip-hop stomp at ≈76.96 BPM (the Style asked 78): a giant distorted kick and stomps, metal clanks, cash-register rings and coins, a cavernous choir drone. Landmarks in the music:
- 0–6.8: a drone swells out of silence; **6.8: the first giant stomp-clank**; then sparse ticks under the spoken intro; a low pad enters at 13.0; stomps at 19.3, 21.2, 22.6, 25.7 (coins), 27.8; a drum fill 30.7–31.6 into the hook.
- Each hook: the gang chant lands a held choral **"Climb"** on every downbeat. After **"(boom)" the voices stop dead** (hook 1: 52.4–52.8), a wordless choir note holds, and "Nobody knows" comes in ≈3 s after the boom (hook 1 54.34, hook 2 110.48, hook 3 175.90).
- The loop (131.1–137.3): "One more rung." four times on a two-beat repeat, sung as a chant.
- The outro: stomps once a bar under the speech; a great hit and swell at 189.25; **the beat stops completely for "Climb down." (190.72–192.4)**; at **192.45 the stomp returns with the full choir** for a 13 s coda that fades from 205.5 to 207.2.

- **Voices:** THE NARRATOR, one cold, commanding male voice, speaks the intro and the outro (`spoken`) and raps the verses and the bridge (`lead`). THE GANG CHANT sings the hook (`choir`), climbing in pitch each time; its echoes "(climb)" and "(boom)" are inside its lines.
- **Timing: aligned** (`public/timing/ladder-in-the-dark.json`, 409/409 words from the audio, 24 line starts anchored on the vocal stem: see `songs/17-ladder-in-the-dark/anchors.json`). Every time below is an aligned word or line start; hits key to sung words by text. On screen the sections run: intro 0 · hook1 ≈31.57 · v1 ≈56.52 · boss ≈68.66 · hook2 87.89 · v2 112.83 · loop ≈124.80 · bridge ≈137.22 · hook3 ≈153.18 · outro 178.27 · end 207.21 (exact switch times come from `video.ts`'s `sectionAt`, which follows the singing).

## The idea

**The song is one colossal neon sign at night: THE LADDER.** Above a sleeping city, on the rooftops, every AI company has bolted up a steel sign tower, and up each tower runs a ladder whose rungs are neon tubes. A rung lights only when someone reaches it. Beside every lit rung hang two signs: a gold **PAYOUT** sign with the exact price of that rung, and a red **TOP RUNG?** sign whose answer, `??`, is a pair of tubes that never quite light. Above the last lit rung there is only dark glass, rain and low cloud. Nobody can see where the ladder ends.

The climbers are animated neon figures, the kind of sign that waves or dives by switching tubes on and off: here each one climbs, one tube-pose per beat. They're faceless and lettered with their company's name, so they're anyone and no one. They climb because each rung pays five times more, because someone else will climb if they stop, and because each boss is sure his own hands are the safe ones. On **"(boom)"** every tube on every tower, and every window in the city, goes black at once. Then the lights come back, because it hasn't happened yet: we're looking at the warning, and it's still dark above.

The medium carries the argument. **Neon is how you sell things at night.** The money is lit to the dollar, loud, gold and chasing; the danger is a failing red tube nobody can make light, written underneath in the sober, honest medium of an **enamel warning plate** (porcelain enamel is how real ladders say DANGER). And until the very last line **the camera never looks down**: it climbs with the climbers, always level or up, into the dark. On **"Climb down."** the beat stops, the signs go dark, the climbers step down a rung, and for the first time the camera tilts down: below the rooftops, in thousands of warm windows, are the people the top rung would kill, who never climbed at all. That's what "everyone" means.

**The recurring device is THE RUNG PLATES** (B's hero): two signs beside every rung.
- **PAYOUT**, gold neon script over exact neon numerals: `$10,000,000,000` on rung 1, `$50,000,000,000` on rung 2, and so on, the number struck as it's sung, its border chasing.
- **TOP RUNG?**, red neon script, and under it `??`: two question-mark tubes that sputter, glow a dull pink, die, try again, forever.
- The whole trap is the contrast: the reward is computed to the dollar and lit up like a casino; the danger can't even get its tube to light. That's why everyone climbs.
- **The payoff, in hook 3:** every company and nation is on one world ladder; the payout signs have grown so long they wrap round the tower (`$156,250,000,000,000`: more than the whole world earns in a year), and every TOP RUNG? still reads `??`. In the outro the verdict signs light: `EASY CALL: IF WE KEEP CLIMBING, WE DON'T MAKE IT.` and `HARD CALL: WHEN?` (No. 01's sort), and the `WHEN?` sputters exactly like the `??`.

A first-time viewer must leave able to say:
1. The AI companies are climbing a ladder in the dark. Each rung up is a smarter AI and pays five times more: ten billion dollars, fifty, two-fifty, a trillion and a quarter. But one rung, the top one, kills everyone on Earth, and nobody can see or calculate which rung that is.
2. Each company climbs anyway: if it stops, someone else climbs; and its boss is sure he's the safe pair of hands. One boss is "80% sure" he can tame it, which means a one-in-five chance it kills everyone. Real AI company bosses say that number out loud.
3. Governments climb for the same reasons ("national security", "if we don't, they will"). No scientist can name the fatal rung ("257,000 chips?" nobody can do that sum). Surviving a rung doesn't get you out: you're back in the same dark, one rung higher.
4. Putting every nation on one ladder (one world lab) stops the race but not the climb. It doesn't matter who's in charge or whose flag is on the rung: nobody alive knows how to tame what's at the top.
5. It's easy to call that if we keep climbing we don't make it; when is the hard part. So: climb down. Stop building smarter AI (the rungs we've already climbed stay lit).

## The look

**Neon signs at night, built in code as the real thing** (directive 5: glass, gas, phosphor, steel, porcelain enamel, rain). Nothing is downloaded. The figures are neon outlines, so they never need faces.

The world: the flat rooftops of a dark mid-century city in the rain, water tanks, chimneys, parapets, and on them steel **sign towers** (open lattice, painted black, rust at the bolts) with service ladders and cage hoops. The ladders' rungs and the signs are neon. The sky is black: low cloud, lit faintly from below by the city's sodium glow, swallows every tower a few rungs above the last lit one. It always rains: drops streak in the lights (the shutter does it), the roofs and steel are wet and mirror every sign, and a light haze gives every tube its halo.

### Style fidelity (the user's direction, 2026-10-02)

Read `docs/15-style-fidelity.md` and look at `03-neon.jpg`. Every medium must read as the real thing: material, detail, typography, wit. The rubric's **Style** row scores it.

- **The base medium: neon signs** (A's `ld-neon.ts`, used by everyone). Its material signature:
  - *The tube:* hand-bent glass 10–15 mm thick, bends a little uneven, joints and seams; a **near-white core** and a saturated **halo** that bleeds into the haze (the bloom does the rest). Clear glass for the pure gases (**neon red-orange**, **argon blue**, which warms up over a second or two after it strikes), phosphor-coated glass for gold and white (milky white when unlit). Unlit tubes are visible only as glass catching other lights.
  - *The hardware:* a dark **electrode** sleeve at every tube end, **blockout** paint (black) on the tube where it jumps from one letter to the next, clear **standoffs** holding the tube off its backer, thin **GTO wire** running back to a **transformer** box (`DANGER HIGH VOLTAGE` stencilled, a red pilot lamp), and a painted steel **raceway** or backer, or open-face tubes on the tower's lattice.
  - *The behaviour:* a tube **strikes** with a stutter (two or three flickers in 0.1–0.3 s, then steady); a failing tube **flickers** (the `??`); signs **animate** by switching tubes in sequence (the climbers, a chaser border, the `×5` arrows), with no in-between frames; a **dead letter** or two in a sign. All of it is a pure function of time.
  - *The light it throws:* coloured light on the steel, the backers, the rain and the wet roofs, and long wet **reflections** below every sign.
- **Motivated media** (each is a real part of a neon night):

  | where | medium | why it's motivated |
  |---|---|---|
  | every warning, every caption that says how something maps to AI | **porcelain enamel plates** (D's): white enamel fired over iron, glossy, with sign-painter letters in black and red, chipped at the corners and bolt holes to black iron with rust bleeding down; lit by a caged work lamp | real ladders and towers carry enamel DANGER plates; the honest medium beside the loud one |
  | v2's "two-fifty-seven thousand chips?" | **Nixie tubes** (D's): a row of glass envelopes, the stacked number cathodes glowing orange behind a fine mesh, the unlit digits faintly visible behind the lit one | the neon age's own calculator display; "nobody can do that sum" |
  | the outro's coda | **lamplight in windows**: warm tungsten behind curtains and blinds, the people inside (E's) | the only light in the film that isn't for sale |

- **Medium-native typography:** neon **script** (a single-stroke monoline cursive, bent in tube: `Payout`, `Top rung?`, `Rich!`), neon **block caps** (single-stroke or outline-tube letters, e.g. the outlines of Big Shoulders traced as tube), **channel letters** for the big company names, sign-painter letters on enamel (Big Shoulders caps, black and red), Nixie numerals. No Martian Mono or Inter Tight anywhere on a sign. Every lettering path comes from the repo's own TrueType fonts (`heroes/blocktype.ts` parses their outlines) or is bent in code; nothing is downloaded.
- **Medium-native wit** (the signs are real-looking signs that make the point): the companies' signs (`AI CO.`, `AI INC.`, `AI LAB`, `AI CORP.`, `AI & SONS`, `AI LTD.`, `AI WORKS`, one with `OPEN 24 HRS` under it); the rung tags `SMARTER AI`; `PAYOUT` vs `TOP RUNG? ??`; `EVERY RUNG PAYS ×5` on a chaser arrow; the DANGER plate; the thought bubbles `BETTER ME THAN HIM` over every boss at once; the boss's badge on a rotating sign mount, `80% SURE I CAN TAME IT`, whose back reads `1 IN 5: IT KILLS EVERYONE`; `NATIONAL SECURITY` in stencilled neon; `THEY WILL!` pointing both ways; the Nixie `FATAL RUNG CALCULATOR`; `RICH!`; the world lab's ring `ONE WORLD LAB · EVERY NATION` and its shop signs `UNDER NEW MANAGEMENT` and `NOW HIRING: SOMEONE WHO KNOWS HOW TO TAME THE BLAST · APPLICANTS ALIVE: 0`; the verdict signs `EASY CALL` and `HARD CALL`.

## Recurring devices

- **THE RUNG PLATES** (B): above. On every rung in the intro (rung 1), the hooks (rungs 2–4, and past them on "nobody knows where the ladder ends"), v1, the loop, hook 3 (rungs 5–7) and the outro.
- **THE CAMERA RULE** (everyone): **until "Climb down." (190.72) the camera never looks down.** Its target is always level with the lens or above it, and the street below the rooftops is never seen. It climbs with the climbers; a rung is revealed only when it lights; above the last lit rung, dark glass and cloud. The first downward tilt in the film is E's, on "Climb down."
- **THE CLIMBERS** (C): animated neon figure signs, one per ladder, each in white tube with its company's name on its chest plate; faceless. Roles: the boss (a tie and lapels, the rotating badge), the world leaders (a sash and a medal, a flag pennant), the scientist (a lab coat and round glasses). Their climb is a two-pose tube switch on the beat; they can also stop, point, shrug, look side to side, and step **down** (the climb animation reversed, the outro only).
- **(boom) is a blackout** (B's API, E's in hook 3): on "(boom)" every tube on every tower and every window in the city goes out on the same frame; the black holds while the choir holds; a single `??` sputters in the black; on "Nobody knows" the lights come back. Never a fireball, never the top rung.
- **Each hook climbs further** (B, E): every ladder has the same price list, so the sung numbers always match the rung being lit. Hook 1: one company's climber, rungs 2–4, then the cloud. Hook 2: eight ladders in lockstep (the race), and on "nobody knows where the ladder ends" the climb goes past the book's four rungs to rung 5 (`$6,250,000,000,000`) and 6 (`$31,250,000,000,000`), under an enamel plate saying that's our arithmetic. Hook 3: the one world ladder, every company and nation on it, to rung 7 (`$156,250,000,000,000`: more than the whole world earns in a year). The grade gets a little hotter each time, as the chant climbs in pitch.
- **Same frame, one rung higher** (D): the loop's "Then we're right back here, same dark, same pitch" is the exact frame of hook 1's "In the dark" (44.66), built from B's published framing; only the PAYOUT number is higher.

## Ownership (five builders)

| builder | sections (on screen) | shared heroes they own |
|---|---|---|
| **ld-a** | intro (0–31.57), v1 (56.52–68.66) | `heroes/ld-neon.ts` (THE NEON KIT: tubes along any path with core and halo, gas colours lit and unlit, electrodes, blockout, standoffs, GTO wire, transformers, backers and raceways; neon lettering (script, block, outline) laid out with fit.ts; strike, flicker, chase, dead and step-animation as pure functions of time; the light a sign throws and its wet reflection) and `heroes/ld-night.ts` (THE NIGHT: the rooftops and their city blocks with window grids (lit state settable, for E), the steel sign towers and their cage ladders' steel, rain, wet surfaces, haze, the low cloud that swallows the towers, the work lamps, named framings, the camera rule as a helper) |
| **ld-b** | hook1 (31.57–56.52), hook2 (87.89–112.83) | `heroes/ld-ladder.ts` (THE LADDER: a sign tower's ladder whose rungs are tubes that strike in order; the RUNG PLATES (PAYOUT with exact numerals and a chasing border, TOP RUNG? with the sputtering `??`), the `SMARTER AI` tags and `$` marks, the `EVERY RUNG PAYS ×5` chaser, rung steps driven by word times, the `(boom)` blackout, a row of ladders in lockstep, and the merged **world ladder** (D's bridge, E's hook 3); published framings, including `dark` for D's loop) |
| **ld-c** | boss (68.66–87.89), v2 (112.83–124.80) | `heroes/ld-figures.ts` (THE CLIMBERS: animated neon figure signs by role (climber, boss, leader, scientist), poses (climb, stop, point, look, shrug, step down), the chest name plate, thought and speech bubbles, the boss's badge on a rotating double-sided mount) |
| **ld-d** | loop (124.80–137.22), bridge (137.22–153.18) | `heroes/ld-signs.ts` (THE SIGN SHOP: porcelain enamel plates with sign-painter text laid out with fit.ts, the companies' signs on their towers' feet, stylized fictional flags in neon, rotating double-sided sign mounts, bulb chaser borders, the Nixie-tube display) |
| **ld-e** | hook3 (153.18–178.27), outro (178.27–207.21) | none (uses everything; the verdict signs, the city's lit windows and the people in them, and the end card live in E's files) |

Why this split: each builder carries about 28–54 s of film, and every hero belongs to the builder who uses it first or most. A's intro comes first, so A owns the medium and the world everyone stands in. B's hooks are the recurring device, so B owns the ladder and its plates. C's verses are full of people, so C owns the figures. D's sections are short, so D also owns the sign shop (enamel, company signs, flags, Nixies) that A, C and E all need. E runs the payoff (hook 3) and the reveal (the outro), so the climb's last rung and the first look down are one builder's moves.

Owners publish and commit their API within the first hour, even if crude; everyone builds against marked stand-ins until then. The critical path is A's neon kit (everyone's look), B's ladder (A's intro at 13.8 s, everyone after), D's sign shop (A's intro at 6.8 s and 21.2 s) and C's figures (A's intro at 30.7 s, B's hooks).

## The voices on screen (`look.ts`)

- THE NARRATOR, spoken (`spoken`): **cream roman** (`roman` on `night`): Fraunces upright, calm and plain, the voice that sets the terms.
- THE NARRATOR, rapping (`lead`): **cold condensed caps** (`display` on `night`): Big Shoulders caps in cream on the night scrim, hard and commanding.
- THE GANG CHANT (`choir`): **gold condensed caps** (`display` on `gold`): the same letters in the money's gold, so the chant reads as the crowd and the payout at once.
- For the director (optional kit addition, the way No. 16 got its intertitle and sing-along grounds): a **`neon` lyric ground**, each word drawn as tube lettering on a dark wet backer, unsung words visible as unlit glass, each word striking with a quick stutter at its `t0` and its halo blooming through `cin.glow`; the rap in white tube, the chant in gold tube; and an **`enamel` ground** for the narrator's spoken lines (sign-painter caps on a cream enamel plate). Until they land, the themes above stand in; `look.ts` switches them and no section changes.
- One look (`CLIMB`) serves every section; a section places the line (place, x, align) so it sits in the composition: usually high in the black above the ladder, or low over the wet roof, never over a rung plate's numbers, a figure's bubble or an enamel plate's text.

## Colour and light

| name | hex | use |
|---|---|---|
| night | `#04050A` | the sky and the void |
| cloud | `#161A24` | the low cloud that swallows the towers, lit from below |
| city glow | `#2C2219` | the city's sodium glow on the cloud's underside (dim, warm) |
| wet steel | `#17191D` | the sign towers, the cage hoops, the backers (black paint, wet) |
| roof | `#0C0D11` | the wet rooftops |
| rust | `#6E3A1E` | the towers' bolts and the enamel plates' chips |
| rung blue | `#4A86FF` (core `#E6F0FF`) | the ladder: rails and rungs, `SMARTER AI` (argon blue: a smarter AI, the house's colour for intelligence) |
| payout gold | `#FFC23D` (core `#FFF4D6`) | the money: PAYOUT, `$`, coins, `×5`, `RICH!`, the chant's lyrics |
| danger red | `#FF3B2F` (core `#FFE2DA`) | danger and the unknown only: `TOP RUNG? ??`, `1 IN 5`, the DANGER plates' red, `WHEN?` |
| climber white | `#F4F0FF` | the climbers (bone white: the people at the controls) |
| flag violet / flag green | `#B07CFF` / `#4BE38F` | the nations' flags only |
| nixie orange | `#FF7A1E` | the Nixie calculator |
| enamel / enamel ink / enamel red | `#EEEAE0` / `#16171A` / `#C42A20` | the warning plates |
| unlit glass | `#8E97A6` | a clear tube when it's off |
| lamplight | `#FFD9A3` | the people's windows (the outro only; not the finale's dawn, which is No. 19's) |

Light:
- **The signs are the light.** Every lit tube throws its colour on the steel, the backers, the rain and the roofs; the haze gives each a halo; distant signs are soft bokeh discs. A caged **work lamp** (warm white, small) lights each enamel plate. The city's glow under the cloud is the only fill, very dim.
- **Above the last lit rung, nothing:** dark glass catching a little colour, then cloud. Never light the top.
- **"(boom)"** is total black, every source at once, including the city's windows.
- **The outro's coda** is the one warm scene: lamplight in windows, people, the dark tower above them unlit except its first rungs.

## Every line and its source in the book

| lyric (aligned start) | source (Ch. 12 unless noted) | the image that explains it |
|---|---|---|
| Picture every AI company on a ladder in the dark. (8.88) | "Imagine that every competing AI company is climbing a ladder in the dark" | a row of sign towers across the rainy rooftops, a company sign striking at each one's foot (`AI CO.`, `AI INC.`, `AI LAB`…), each tower's ladder of dark glass rungs rising into black cloud |
| Every rung up, a smarter AI. (13.78) | each rung is a step of AI escalation (the "AI escalation ladder") | the first rungs strike upward one per beat; a blue `SMARTER AI` tag beside each |
| Every rung, more money. (17.92) | every rung but the top pays five times as much; until the unknown point, AI is very valuable | a gold `$` lights beside each rung, more of them the higher the rung |
| And the top rung blows up the ladder, and everybody on Earth. (21.16) | "if anyone reaches the top rung, the ladder explodes and kills everyone" | the camera cranes up into the cloud; a work lamp clicks on over the **enamel DANGER plate**: `THE TOP RUNG EXPLODES. IT KILLS EVERYONE ON EARTH.` then `WHERE IS THE TOP RUNG? NOBODY KNOWS.` (held ≥ 2.5 s) |
| First rung: ten billion dollars. (26.64) | "10 billion" | rung 1 strikes; its PAYOUT sign strikes gold, `$10,000,000,000`, on "ten" (28.62); beside it TOP RUNG? `??` sputters |
| Climb (climb), fifty billion (31.69) | "50 billion" | the stomp: rung 2 strikes on "Climb", the climber steps up, `$50,000,000,000` on "fifty" (33.65) |
| Climb (climb), two-fifty billion (34.84) | "250 billion" | rung 3, `$250,000,000,000` on "two-fifty" (36.06) |
| Climb (climb), a trillion and a quarter (37.95) | "1.25 trillion dollars" | rung 4, `$1,250,000,000,000` on "trillion" (39.48): the sign is now wider than the ladder |
| Climb (climb), nobody knows where the ladder ends (41.07) | "Also, nobody knows where the ladder ends"; the four things nobody knows (when an AI could escape, when a superhuman AI researcher arrives, when an AI starts faking tests, the point of no return) | the climb goes on past dark glass rungs into the cloud; on "ends" (43.94) nothing but rain and black |
| In the dark, in the dark (44.66) | the darkness is ignorance of where the fatal point is | the climber alone in the pool of its own light; the cloud closes in a notch on each "dark" (45.00, 46.56) |
| Every rung pays five times more (47.80) | "five times as much money" at every rung but the top | the gold `EVERY RUNG PAYS ×5` chaser runs up the ladder, rung to rung |
| And the top one (boom) (50.15) | the top rung explodes and kills everyone, including people who never touched the ladder | the camera tilts up into the black; on "(boom)" (51.24) every tube on every tower and every window in the city goes out on one frame; black |
| Nobody knows which one's the top one (54.34) | nobody knows what the point of no return is, nor when it will come | the lights come back (it hasn't happened); rack along the ladder: every rung's `TOP RUNG? ??` identical, sputtering |
| Every AI lab is climbing, can't see a thing (56.64) | every competing company climbs; nobody can see the line | the forest of towers across the skyline, every climber in its own small pool of light, the same black above each |
| Hands on the rungs, hear the money ring (59.88) | no company wants to miss out on the money if a rung is safe | macro: a neon hand closes on a glowing rung; a gold `$` register sign rings on "ring" (61.78), coins chasing down its border |
| Each step up, a smarter machine, five times the pay (62.44) | each rung: a smarter AI, five times the money | a step up; `SMARTER AI` on "smarter" (63.26); the payout ×5 on "five times" (64.10) |
| One step's the last step. Which one? Can't say. (65.58) | the AI minefield: one more step, guessing each won't kill us, until one does | the camera looks up the ladder: identical dark rungs; the `??` signs sputter one after another up into the cloud on "Which one?" (67.22) |
| Boss says, "If I stop, somebody else climbs higher (68.78) | no single company can stop the field; if it stopped, someone else would climb | THE BOSS (a tie, lapels) halts on "stop," (69.90); the rivals on the neighbouring towers step up past him on "climbs higher" (71.10) |
| Better me up top than a worse one, a liar (71.90) | the footnote's executive who thinks his project is the least bad; the Intro's founders who fear the "wrong people" having ASI | a thought bubble over every boss on every tower lights at once with the same words, `BETTER ME THAN HIM`, each arrow pointing at a neighbour: everyone thinks it (the joke is the logic; "a liar" is the character's word, not the book's) |
| I'm eighty percent sure I can tame the blast (75.26) | the executive sure he has the best chance, "80 percent, say", of shaping the explosion | his round badge sign strikes gold on "eighty" (75.52): `80% SURE I CAN TAME IT` |
| So it's my duty to get there first, fast" (77.92) | "they'd think it's imperative they be the first to ascend!" | his climb doubles its tempo; three rungs strike under him by "fast" (80.82) |
| Flip his eighty: one in five, we're all through (81.96) | the arithmetic: 80% sure of taming it leaves a one-in-five chance of killing everyone (the book doesn't link the two numbers; the arithmetic does) | the badge spins on its rotating mount on "Flip" and comes round red: `1 IN 5: IT KILLS EVERYONE` (fully lit on "five", 83.18) |
| And real AI bosses say that number out loud. It's true. (84.24) | AI company executives say one in five that their AI kills literally everyone (endnote 17: two CEOs) | pull back: a red `"1 IN 5"` speech-bubble sign over several bosses' towers; an enamel caption: `SAID OUT LOUD BY REAL AI COMPANY BOSSES` (no names, no faces, no logos) |
| (hook 2, 87.92–112.80) | as hook 1 | eight ladders climbing in lockstep: the race. On "nobody knows where the ladder ends" (98.19) the climb passes the book's four rungs: `$6,250,000,000,000`, `$31,250,000,000,000`, under the plate `PAST RUNG 4: ×5 AGAIN (OUR ARITHMETIC; THE BOOK STOPS AT RUNG 4)`. Two "In the dark" lines (100.73, 102.28). No frame repeats hook 1 |
| World leaders climbing, "national security" (112.84) | public decision-makers face the same incentives; another rung may be vital for national security if other countries climb anyway | the company signs spin on their mounts and come round as stylized fictional flags; the climbers wear sashes and medals; `NATIONAL SECURITY` in stencilled neon on "national security" (114.20) |
| "If we don't, they will, can't let them get ahead of me" (115.80) | no leader wants their economy to fall behind while foreign labs race up; Ch. 13: if one country is allowed to climb, no other will hold back | two flag towers side by side; arrow signs pointing at each other read the same thing, `THEY WILL!` and `THEY WILL!`; on "get ahead" (117.88) both step up together |
| No scientist alive can name the fatal rung (118.82) | it would help if scientists could calculate the deadly rung; nobody can do that calculation for AI | a scientist figure (lab coat, round glasses) at the Nixie `FATAL RUNG CALCULATOR`, its tubes dark; he shrugs on "fatal" (120.58) |
| Is it two-fifty-seven thousand AI chips? Nobody can do that sum (121.40) | the book's made-up example, "exactly 257,000 GPUs"; Ch. 13: nothing magic about 100,000, nobody knows that 99,999 is okay, nobody knows how to calculate the fatal number | the Nixies show `257,000` on "two-fifty-seven thousand" (121.56) with the enamel `DANGER ABOVE ___ AI CHIPS?`; the digits won't hold: 100,000 · 99,999 · 8; on "sum" (124.68) they settle on `?` (a symbol cathode) |
| Maybe the next rung's fine and somebody gets rich (124.92) | maybe someone climbs one more rung and is rewarded with fame and riches, whoever takes it first | a rung strikes and nothing explodes: jackpot. The PAYOUT sign chases, gold coins cascade, `RICH!` flashes over one figure on "somebody" (126.42); "somebody", not everyone |
| Then we're right back here, same dark, same pitch (127.98) | "And then humanity would be back in the same position" | the exact frame of hook 1's "In the dark" (44.66): the same composition, light and rain; only the PAYOUT reads one rung higher, and the rung above is as dark as ever |
| One more rung. One more rung. (131.11, 134.22) | someone climbs another rung, and another, until the breakpoint | four identical cycles on the two-beat loop (131.11, 132.69, 134.22, 135.78): each "One" strikes a rung, the same camera move each time, only the number grows |
| Build one world lab, put every nation on the ladder (137.34) | a leading lab chief proposed a CERN-like international AI project (2025; endnote 25); with observers from every major power it would help a little, if AI development were banned everywhere else | the towers slide together across the rooftops and fuse into one colossal tower; at its foot a vast neon ring strikes, `ONE WORLD LAB · EVERY NATION`; every flag lights along its rungs on "nation" (139.32) |
| Still a ladder. Still the dark. Doesn't matter. (140.46) | it lets the world stop scrambling up the ladder, but if it keeps building more powerful AI it doesn't solve the problem | the race's chasers calm into one steady pace (an enamel plate: `ONE LAB: NO MORE RACE.`); crane up: still a ladder (140.86), still the dark (141.66); the plate's second line: `STILL CLIMBING.` |
| It doesn't matter who's in charge (143.10) | Ch. 12's last paragraph: it doesn't matter who's in charge; Ch. 14: benevolent or selfish, East or West | the world lab's shop sign strikes: `UNDER NEW MANAGEMENT`; flags flicker through its window |
| Nobody alive knows how to tame the blast (144.78) | the problem is out of humanity's league; nobody has the knowledge or skill to make a superintelligence do their bidding (Ch. 14); an alliance of nations in 1100 AD couldn't oversee building a nuclear plant | a neon `NOW HIRING` sign in the lab's window: `SOMEONE WHO KNOWS HOW TO TAME THE BLAST`, and its Nixie counter `APPLICANTS ALIVE: 0` |
| It doesn't matter whose flag is on the rung (146.96) | Ch. 13: not a matter of the most virtuous country racing ahead; no military may do it | locked off on the top lit rung and the black above: the flag sign on the rung spins through every flag, fastest on "flag" (148.20); the dark above doesn't change by a pixel |
| If anyone gets to the top, everybody's done (149.68) | the thesis; restated at the end of Ch. 12, in Ch. 13 and Ch. 14 | the camera cranes up the world ladder into the black: nothing on "done" (152.22) |
| (hook 3, 153.30–178.26) | as hook 1 | the one world ladder, every company and nation climbing it together, the payout signs so long they wrap round the tower; on "nobody knows where the ladder ends" (163.64) the climb passes rung 7, `$156,250,000,000,000` and its plate `MORE THAN THE WHOLE WORLD EARNS IN A YEAR`; "(boom)" (172.76) is black; on "Nobody knows" (175.90) every `??` on the world ladder sputters, rung after rung |
| Easy to call: if we keep climbing, we don't make it. (179.64) | "The easy call is that at some point, if people keep climbing this ladder, humanity will not survive" (No. 01's easy calls) | a big verdict sign strikes beside the ladder: `EASY CALL` in white, and under it `IF WE KEEP CLIMBING, WE DON'T MAKE IT.` on "if" (182.38) |
| Hard to call: when. (186.98) | "When is a hard call." | `HARD CALL` strikes, and under it `WHEN?` sputters on "when." (188.74) exactly like the `??` |
| Climb down. (190.72) | we need to back off and find another way to our dreams (Ch. 12's end, Ch. 14); the book asks only that AI capabilities not be escalated further (Ch. 13, footnote vi) | the beat stops: every sign above the first rungs goes dark with one thump, the climbers step **down** a rung, the first rungs (the AI we already have) stay softly lit; **for the first time the camera tilts down**: at 192.45, as the stomp and the choir return, below the rooftops thousands of warm windows, and people: everyone who never climbed |

## Shot list (aligned starts, `public/timing/ladder-in-the-dark.json`)

### INTRO · 0–31.57 · A
- 0–6.80 (the drone swells; no beat): black. Rain. A level lens on a wet rooftop at night; the only lights are a transformer's red pilot lamp and one sign's electrodes glowing dull orange as its tubes warm. Slow push along the parapet.
- 6.80 (the first giant stomp-clank): a breaker is thrown. Across the rooftops the companies' signs strike at the feet of a row of sign towers (D's company signs), each with its own stutter; the wet roofs explode with reflections. Above each sign, a tower's ladder of dark glass rungs into black cloud.
- 8.88 "Picture every AI company on a ladder in the dark.": a level glide along the row; 10.08 "company" the nearest sign fills the frame; 10.82 "ladder" tilt **up** the nearest ladder; 11.40 "dark." nothing above.
- 13.78 "Every rung up, a smarter AI.": the first rungs strike upward one per beat (B's ladder); 15.82 "smarter": the blue `SMARTER AI` tags.
- 17.92 "Every rung, more money.": 18.84 "more" the gold `$` marks, more `$` the higher.
- 21.16 "And the top rung blows up the ladder, and everybody on Earth.": crane up into the cloud past dark rungs; 22.02 "blows" a work lamp clicks on over the **DANGER plate** (D's enamel); 24.28 "everybody" its last line; held ≥ 2.5 s.
- 26.64 "First rung: ten billion dollars.": cut (never tilt down) to rung 1 at eye level: 27.00 "rung:" the rung strikes; 28.62 "ten" the PAYOUT sign strikes `$10,000,000,000`, its border chasing on "billion" (29.42); TOP RUNG? `??` sputters. 30.7–31.57 (the drum fill): the climber (C's) steps up onto rung 1.

### HOOK 1 · 31.57–56.52 · B (one company's ladder: rungs 2–4)
- 31.69 "Climb": rung 2 strikes on the stomp, the climber steps; 32.60 "(climb)" an echo strike on the next tower; 33.65 "fifty" `$50,000,000,000`.
- 34.84 rung 3 · 36.06 "two-fifty" `$250,000,000,000` · 37.95 rung 4 · 39.48 "trillion" `$1,250,000,000,000`.
- 41.07 "Climb": rung 5's tube strikes but its PAYOUT stays dark; 42.10 "nobody knows" the climb continues into dark glass; 43.94 "ends": cloud.
- 44.66 "In the dark, in the dark": the climber alone in its own light; 45.00 / 46.56 "dark" the cloud closes a notch. (Publish this framing: D's loop repeats it exactly.)
- 47.80 "Every rung pays five times more": the `×5` chaser, a rung per word; 49.70 "more".
- 50.15 "And the top one": tilt up into the black; **51.24 "(boom)": black on one frame** (every tube, every tower, every distant window). ≈52.8 a single red `??` sputters in the black as the choir holds.
- 54.34 "Nobody knows which one's the top one": the lights come back; rack along the `??` column, identical rung after rung; 55.90 "top" the highest lit rung's `??`.

### V1 · 56.52–68.66 · A (the forest of ladders)
- 56.64 "Every AI lab is climbing, can't see a thing": wide across the skyline, every tower with its climber in a small pool of light; 58.26 "see" a climber looks side to side (two poses).
- 59.88 "Hands on the rungs, hear the money ring": macro on a neon hand closing on a rung (the hand in front of the rung, never through it); 61.38 "money", 61.78 "ring": a gold `$` register sign rings, coins chasing down.
- 62.44 "Each step up, a smarter machine, five times the pay": a step; 63.26 "smarter" `SMARTER AI`; 64.10 "five times" ×5; 65.08 "pay".
- 65.58 "One step's the last step. Which one? Can't say.": look up the ladder; 67.22 "Which one?" the `??` signs sputter one after another up into the cloud; 68.36 "say." hold.

### BOSS · 68.66–87.89 · C (the 80% boss)
- 68.78 "Boss says,": THE BOSS on his tower (a tie, lapels, `AI CORP.` on his chest plate); 69.90 "stop," he halts; 70.18–71.56 "somebody else climbs higher" the rivals on both sides step past him.
- 71.90 "Better me up top than a worse one, a liar": `BETTER ME THAN HIM` bubbles light over every boss at once, arrows pointing at each other; 74.62 "liar".
- 75.26 "I'm eighty percent sure I can tame the blast": 75.52 "eighty" the badge strikes gold, `80% SURE I CAN TAME IT`.
- 77.92 "So it's my duty to get there first, fast": double-time climb; 80.82 "fast".
- 81.96 "Flip": the badge spins on its mount; 83.18 "five," the back fully lit: `1 IN 5: IT KILLS EVERYONE`; 83.92 "through".
- 84.24 "And real AI bosses say that number out loud. It's true.": pull back: red `"1 IN 5"` speech bubbles over several bosses; the enamel caption; 87.04 "true." hold to the cut.

### HOOK 2 · 87.89–112.83 · B (the race: eight ladders in lockstep)
- As hook 1, higher and wider: eight towers climbing together on every "Climb", their chasers racing; the camera starts each "Climb" a little higher in the frame. 98.19 "nobody knows where the ladder ends": past rung 4 to rung 5 `$6,250,000,000,000` and 6 `$31,250,000,000,000`, the enamel extrapolation plate; 100.09 "ends": cloud.
- 100.73 / 102.28 "In the dark, in the dark" ×2: a "dark" on each beat (101.13, 101.91, 102.71, 103.46): the cloud swallows one more tower's top on each.
- 103.90 ×5; 106.25 "And the top one"; **107.32 "(boom)": black**; the choir holds (≈107.5–110.4) over the sputtering `??`; 110.48 "Nobody knows which one's the top one". **No frame repeats hook 1:** new angles (from inside a cage hoop; across the eight towers; along the `??` row from the side).

### V2 · 112.83–124.80 · C (the world leaders; the sum nobody can do)
- 112.84 "World leaders climbing,": the company signs spin on their mounts and come round as flags (D's); the climbers wear sashes and medals; 114.20 "national security" in stencilled neon.
- 115.80 "If we don't, they will": two flag towers; `THEY WILL!` ↔ `THEY WILL!`; 117.88 "get ahead" both step up together.
- 118.82 "No scientist alive can name the fatal rung": the scientist at the Nixie `FATAL RUNG CALCULATOR` (D's Nixies), its tubes dark; 120.58 "fatal" he shrugs.
- 121.40 "Is it two-fifty-seven thousand AI chips?": 121.56 `257,000` on the Nixies under `DANGER ABOVE ___ AI CHIPS?`; 123.54 "Nobody can do that sum": 100,000 · 99,999 · 8; 124.68 "sum": `?`.

### LOOP · 124.80–137.22 · D (one more rung)
- 124.92 "Maybe the next rung's fine": a rung strikes and nothing explodes; 126.42 "somebody" `RICH!` over one figure; 127.44 "rich" jackpot: chasers, coins.
- 127.98 "Then we're right back here, same dark, same pitch": **hook 1's "In the dark" frame**, exactly (B's published framing), the PAYOUT one rung higher; 129.74 "dark," 130.70 "pitch".
- 131.11 / 132.69 / 134.22 / 135.78 "One more rung." ×4: four identical cycles, each a rung higher, the same move repeated like a sign's loop; 136.58 the last "rung."

### BRIDGE · 137.22–153.18 · D (one world lab)
- 137.34 "Build one world lab, put every nation on the ladder": the towers slide together and fuse into the world ladder (B's); 138.14 "lab," the vast neon ring strikes at its foot; 139.32 "nation" every flag along the rungs.
- 140.46 "Still a ladder. Still the dark. Doesn't matter.": the chasers calm (`ONE LAB: NO MORE RACE.`); crane up: 140.86 "ladder.", 141.66 "dark."; 142.04 the plate's second line `STILL CLIMBING.`
- 143.10 "It doesn't matter who's in charge": `UNDER NEW MANAGEMENT` strikes on "charge" (144.36).
- 144.78 "Nobody alive knows how to tame the blast": `NOW HIRING` / `SOMEONE WHO KNOWS HOW TO TAME THE BLAST` / `APPLICANTS ALIVE: 0` (the Nixie) on "tame" (146.28).
- 146.96 "It doesn't matter whose flag is on the rung": locked off: the top lit rung's flag sign spins through every flag, fastest on "flag" (148.20); the black above unchanged.
- 149.68 "If anyone gets to the top, everybody's done": crane up into the black; 152.22 "done".

### HOOK 3 · 153.18–178.27 · E (the world ladder: the payoff)
- The one world ladder, every company and every nation on it, climbing together; the payout signs wrap round the tower; the grade at its hottest. 153.30 / 156.41 / 159.54 / 162.64 "Climb"; 155.22 "fifty", 157.65 "two-fifty", 161.05 "trillion".
- 163.64 "nobody knows where the ladder ends": past rung 4 to 5, 6, 7: `$156,250,000,000,000` and `MORE THAN THE WHOLE WORLD EARNS IN A YEAR`; 165.52 "ends": cloud.
- 166.22 "In the dark"; 169.38 ×5; 171.70 "And the top one"; **172.76 "(boom)": black**; the choir holds over sputtering `??`s.
- 175.90 "Nobody knows which one's the top one": the lights return; the payoff frame: every PAYOUT readable to the dollar, every TOP RUNG? still `??`.

### OUTRO · 178.27–207.21 · E (climb down)
- 178.27: the world ladder in the rain, the stomp once a bar.
- 179.64 "Easy to call:": the verdict sign `EASY CALL` strikes; 182.38 "if we keep climbing, we don't make it." under it.
- 186.98 "Hard to call:": `HARD CALL`; 188.74 "when." `WHEN?` sputters like the `??`.
- 189.25 (the great hit and swell): hold.
- **190.72 "Climb down."**: the beat stops. One thump: every sign above the first rungs goes dark; on "down." (191.52) the climbers step down a rung; the first rungs stay softly lit. **The camera tilts down for the first time**, past the tower's foot and its transformer (its cables run down into the building: the chips that power the ladder, which No. 18 shuts down).
- 192.45 (the stomp and the full choir return): below the rooftops, the city: thousands of windows in warm lamplight, and in them people: a child doing homework, two people dancing in a kitchen, a nurse home from a night shift, an old man and his cat, a family at a late supper, a baby asleep. Nobody looks up. A slow descent past them.
- ≈201.5–207.21: the end card (`SHARED.endCard`), legible for at least 4.5 s to the last frame. No credits.

## Don'ts

All of the brief's Don'ts apply. The short version:
- **Never show the top rung or the explosion.** "(boom)" is a cut to black. No fireballs, no mushroom clouds, no countdowns, no dates.
- **The camera never looks down before "Climb down."** (190.72): level or up only, and the street is never seen.
- **The dollar figures are the book's illustration** ($10B, $50B, $250B, $1.25T), and rungs 5–7 are our arithmetic, labelled so on screen. Never present them as any real company's revenue, valuation or forecast.
- **No real living people, companies or countries.** Company signs are generic and fictional (`AI CO.`, `AI INC.`…); flags are stylized and fictional; no real logo, flag, head of state or lab leader; the CERN idea's proposer is never named or shown.
- **The climbers aren't cartoon villains**: no top hats, money bags or cigars. They're sincere, and the wit is aimed at the logic (everyone thinks "better me than him"; the badge's own arithmetic).
- **Numbers:** the 80% is the book's hypothetical boss; the one in five is attributed to real AI company bosses (roles only). **Never present an AI risk number as the authors' own** (they call disaster the strong default, not a percentage). 257,000, 100,000 and 99,999 are questions, never thresholds.
- **The world lab isn't a sneer at international cooperation.** It stops the race, which helps a little (the book's words); it doesn't stop the climb. No. 18's answer is international too: monitoring so that nobody climbs.
- **"Climb down" isn't smashing computers or banning all AI.** The first rungs stay lit; the ask is to stop escalating.
- **Nobody is hurt on screen.** The blackout is the whole "boom"; the people in the windows are never in peril in the frame.
- Left out on purpose: Midgley, Chernobyl and the Titanic (No. 16), the dream passage and the authors' own history, the experts' timeline debate (no dates on screen). The year-1100 alliance is carried by the `NOW HIRING` sign's "nobody alive" instead.
- No credits in the film.
