# Storyboard · No. 08 "Point a Stick" (Cinema, video id `stick-3d`)

**Read first:**
- `CLAUDE.md`, all five standing directives
- `docs/08-quality-bar.md` and its frames in `docs/img/bar/`
- `docs/07-cinema.md`, `docs/09-lyrics.md`, `docs/11-editing.md`, `docs/14-builder-brief.md`
- the brief `docs/book/08-point-a-stick.md`. Its line table maps an older lyric; the take sings `songs/08-point-a-stick/lyrics.md` and `src/videos/point-a-stick/score.ts`. Its facts, pitfalls and Don'ts all apply.
- **The book:** `ref/book/chapters/06-wed-lose.md`, read in full, from the start to "Now let's explore some attack vectors…", plus the chapter's last page ("the big boat on the horizon contained them anyway"). Also Ch. 1's footnote ii (tic-tac-toe) in `01-humanitys-special-power.md`, and the Ch. 6 endnotes in `99-notes.md`.

**Take:** `songs/08-point-a-stick/audio/take1.m4a`: an epic war-drum anthem (taiko, low brass, conch, choir, waves), about 90.2 BPM, 4:03.
- **Voices:**
  - **THE LOOKOUT** is a fierce female lead, the one Aztec warrior who guesses right (voice `lead`, and `spoken` in the hushed intro and on the last line).
  - **THE SKEPTIC** is a confident male baritone (voice `duet`, sung or spoken).
  - **The choir** sings the choruses and "Already happened!" (`choir`). Its answers "(and you fall)" and "(and you're gone)" are `backing`.
- **Timing:** `public/timing/point-a-stick.json`, with 473/474 words located from audio and two anchors. **Hits key to sung words by text** (`clock.word(...)` through a section's `*-time.ts`), never bare seconds.

## The idea

**The lit circle.** The whole film happens on one night beach on the Gulf coast of Mexico, in 1519. A fire burns in a stone bowl on the sand, and everything inside its circle of light is **what we know**: drawn in warm codex ink on bark paper. Everything outside it is dark. **What beats you comes from the dark.**

- **Two drawing systems collide; that's the point.**
  - **The Aztec world is a codex come to life.** Painted paper cut-outs on amate (bark paper), with bold black contour lines, flat mineral colours and the stylised profiles of the Mixtec and Aztec books, standing in a real 3D diorama lit by real fire.
  - **The ship is not drawn in that system at all.** It's a **lattice**: a precise, luminous wireframe galleon of cold blue-white light lines, with exact perspective and construction lines. It looks impossible from inside the codex, because it is.
- **The stick is a line of light from outside the circle.** On "point a stick" a single thin ruled line, drawn with a ruler where nothing else in this world is ruled, reaches from the dark to a codex figure. **The figure's ink simply stops being drawn:** its contour lines un-draw stroke by stroke, its colour drains, and a blank paper shape is left standing, then tips over. No blood, no smoke. The horror is how *easy* it looks.
- **Speech scrolls show who's talking.** In the codices, speech is drawn as a curling scroll (a volute) from the speaker's mouth. Here **every singer's scroll unfurls as they sing**: the lookout's in turquoise, the skeptic's in obsidian black with a red edge. A newcomer always knows who's speaking, and it's authentic to the drawing system.
- **The circle is the argument.** Every later board is drawn the same way: a lit region of known rules inside darkness.
  - The blacksmith's workshop is lit, but the one law that makes the machine work sits just outside the light.
  - The game boards climb from fully lit (tic-tac-toe) to a board with no edges, which is all dark.
  - The knowledge map: physics lit, biology dim, the brain dark. The final line of light goes straight into the dark patch.
- **The mapping is said out loud, and shown.** In the bridge the lattice ship **folds into a mind**: the same blue-white lines re-form into a lattice brain. "This time, the ship is a mind."

**A first-time viewer must leave able to say:**
1. In 1519, Aztec warriors saw a Spanish ship bigger than any canoe. The confident ones counted how many fighters it could carry and felt safe. One guessed the honest thing: maybe they have weapons we can't even picture. *A stick they point at you, and you fall over dead.* It sounded like cheating. It was guns.
2. You can't spell out exactly how a smarter opponent will beat you, any more than you can predict a chess engine's moves. You can still know that it will.
3. Knowing more rules of reality is power the other side can't see coming. A blacksmith who builds a refrigerator from a blueprint, with his own hands, still can't tell why it gets cold.
4. The bigger and more hidden the board, the bigger the edge. In tic-tac-toe there are no surprises. In chess you lose, but you understand why. When the rules are hidden, you lose and ask "how was that allowed?"
5. "It's trapped in a computer, with no hands" doesn't hold. You're "trapped" in a skull too; signals move the world. An AI online has already asked for money and received $50,000. There are hands for hire everywhere.
6. The new ship is a mind smarter than us, and it would hit where we understand least.

## The look

- **A real 3D diorama of paper, at night.** The beach, the sea, the warriors and the canoes are painted paper cut-outs (amate texture, slightly lifting edges, soft contact shadows) standing in a real space. Use 35–85 mm lenses and shallow depth of field. Firelight flickers, sparks rise, and a little smoke catches the light. Add bloom, grain, and lens breathing on rack focus.
- **Paper waves.** The sea is rows of layered paper wave cut-outs in Maya blue and indigo, each row rocking on its own phase, with codex-style curl crests. Foam is paper lace. The night sky is indigo washed paper with pin-prick stars.
- **The key light is the fire** (a stone fire bowl on the sand: real flame shader, sparks, flicker). It's warm orange, falls off with distance, and has a hard circular edge you can feel. The fill is faint moonlight in indigo. The rim and anything from the dark are **lattice light**: cold blue-white, cast by the ship's lines onto the paper waves.
- **Codex drawing, respectfully:**
  - Figures are drawn in profile with thick, even black contours, flat fields of colour (cochineal red, turquoise, maize yellow, jade, white cotton), stylised eyes and hands, feather and quilted-armour detail as pattern.
  - Dignified and geometric, like a modern graphic artist drawing in the codex idiom. Never cartoonish, never a costume cliché.
  - Draw it all on 2D canvases in code: contour paths plus a flat fill plus amate fibre texture plus slight ink-bleed edges.
- **Lattice drawing:** thin, perfectly straight light lines (constant pixel width, additive, with a soft halo in `cin.glow`), plus construction lines: perspective rays to a vanishing point, measurement ticks, a faint grid. It draws itself stroke by stroke. Nothing in the codex world is ruled, and everything in the lattice is.
- **Colour means something:**

  | colour | means |
  |---|---|
  | amate ochre `#C9A46A`, ink black `#17110B` | the codex world: what we know |
  | cochineal red `#B8322A`, turquoise `#2E9C9A`, maize `#E2B23C`, jade `#4F8F5A` | codex paint (people, canoes, glyphs) |
  | fire orange `#FF8A2A` | the lit circle: firelight, known rules |
  | night indigo `#0E1426` | the dark: what we don't know |
  | lattice blue-white `#CFE6FF`, core `#3D7BFF` | the ship, the stick, the mind: the thing from outside (the same machine blue as No. 07) |
  | frost white `#EAF6FF` | the fridge's cold (v2a only) |

## Recurring devices

1. **The lit circle** (`heroes/ps-shore.ts`, builder A): the fire bowl and its light. Its radius, intensity and flicker are options. Every section can shrink or grow the circle, and the darkness beyond it is a real absence of light, not a vignette.
2. **Codex figures** (`heroes/ps-codex.ts`, builder A):
   - **THE LOOKOUT** (a woman warrior-scout in a turquoise cape and a feather headband, holding a conch).
   - **THE SKEPTIC** (a man in quilted white cotton armour with a round feathered shield, holding a *macuahuitl*, the wooden sword edged with obsidian blades, which glint).
   - **The warriors** (a crowd of five or six variants).
   - Every figure is posable through simple joint rotations of the paper parts (arm, sword, head), has a speech scroll (`speak(t0, t1)` unfurls it), and has an **`unInk` 0..1 param**: contours un-draw, the fill drains to blank paper, then the figure tips.
3. **Codex glyphs** (also `ps-codex.ts`):
   - Aztec numerals: a dot is 1, a flag 20, a feather 400.
   - The date glyph **1 Reed** (*ce ācatl*, which really is the Aztec year that 1519 fell in).
   - Footprint trails (the codex way to show travel).
   - The speech scroll.
   - These are drawn on paper cards that can stand in the scene.
4. **The lattice ship** (`heroes/ps-ship.ts`, builder B):
   - A precise wireframe galleon (hull from lofted curves, three masts, yards, rigging, square sails as grids, gunports).
   - A `draw` 0..1 reveal param (stroke by stroke, construction lines first) and a `glow` param.
   - **A `toMind` 0..1 morph:** the lines flow into a lattice brain of the same line count. Builders E and D use it.
5. **The stick** (`heroes/ps-stick.ts`, builder B): a ruled line of light from any 3D point to a target. It extends at a speed you can set and flashes on arrival, with a faint ruler tick marks along its length. It returns the arrival time, so the caller starts `unInk` on it.
6. **"HOW WAS THAT ALLOWED?"** (`ps-stick.ts`, builder B, a type helper): the chorus's question, set as glyph-cards that a lattice line strikes one by one. B designs it in ch1; D reuses it in ch2 and the final.

**No downloaded models.** Everything is drawn and modelled in code (directive 5).

## Ownership (five builders)

| builder | sections | shared heroes it owns |
|---|---|---|
| **A** `ps-a` | intro (0–23.6), v1 (23.6–43.9) | `ps-shore.ts` (the world: beach, sea, sky, fire, lit circle, camera rig helpers), `ps-codex.ts` (figures, speech scrolls, glyphs, unInk) |
| **B** `ps-b` | pre (43.9–66.2), ch1 (66.2–91.5) | `ps-ship.ts` (the lattice galleon and its mind morph), `ps-stick.ts` (the stick beam, the HOW WAS THAT ALLOWED? type) |
| **C** `ps-c` | v2a (91.5–112.7), v2b (112.7–134.5) | `ps-forge.ts` (the blacksmith parable), `ps-boards.ts` (the four game boards; D reuses them) |
| **D** `ps-d` | ch2 (134.5–157.5), final (206.8–229.0), outro (229.0–242) | none (uses A's world, B's stick and type, C's boards) |
| **E** `ps-e` | br1 (157.5–181.3), br2 (181.3–206.8) | `ps-signals.ts` (the skull and spine, the signal chain, the post and wallet, ALREADY HAPPENED, hands for hire, the knowledge map) |

The director owns `video.ts`, `palette.ts`, `look.ts`, the SHARED block of `copy.ts`, the score and timing. Section boundaries are in `video.ts` (each section starts just before its first sung word).

## The voices on screen (`look.ts`)

Two singers of different genders, so they must never look alike:
- **THE LOOKOUT** (`lead`, `spoken`): the serif italic (Fraunces), in the cool `night` theme. Her words glow lattice blue, because she's the one who sees what's coming.
- **THE SKEPTIC** (`duet`): the bold sans (Inter Tight), in the warm `fire` theme. His words glow firelight orange, because he trusts only the circle.
- **The choir** (`choir`): display caps (Big Shoulders), `night`. Backing answers use the small serif echo.
- Wherever the speaker is in frame, their **speech scroll** unfurls from their mouth as they sing. The read-along stays the main carrier of the words; the scroll says *who*.

## Colour and light arc

| section | light |
|---|---|
| intro | near-black; one fire is lit, and the circle opens. Moonlit paper sea. The lattice ship draws itself on the horizon. |
| v1 | firelight full; the ship is closer and bigger, with its blue light on the waves |
| pre | the circle tightens on the two speakers; the dark presses in |
| ch1 | the stick lines cut in from the dark; hard cuts on the drums |
| v2a | a different place in a different time: a forge lit by its hearth (the same circle language, in woodcut-ink style). Frost blooms white-blue. |
| v2b | the boards on black velvet, each in its own pool of light; the pool shrinks and its edge dissolves rung by rung |
| ch2 | the stick hits the boards' pieces |
| br1 | five hundred years later: the ship folds into a mind; the skull's signal diagram |
| br2 | the signal chain spreads across the dark like trade routes; the knowledge map |
| final | the pull-back: the beach is the only lit thing on a vast dark board |
| outro | drums stop: only waves, the fire low, the skeptic sharpening; on the horizon, the mind |

## Shot list (aligned times)

The section ranges are the video's; the sung words in quotes carry their aligned start times.

### INTRO · 0–23.6 · A · "Fifteen-nineteen. The coast of Mexico. You're an Aztec warrior."

- **0–8:** black, with conch and waves. A spark, then the fire bowl catches, and the lit circle opens on the sand. Paper waves rock in moonlight beyond it.
- **"Fifteen-nineteen."** (8.02): a codex date card stands up in the sand: the **1 Reed** glyph (a reed with one dot), with a small label `1519 · the year 1 Reed`.
- **"The coast of Mexico."** (9.72): a codex map strip with the Gulf coast, a footprint trail to the shore, and a label `THE GULF COAST`.
- **"You're an Aztec warrior."** (12.76): a slow push past the warriors, standing like codex figures on the sand with the fire in front, to the warrior in the middle, whose label says `YOU`. Make it respectful and heroic.
- **"And out on the water, there's a ship."** (15.80, "ship" at 18.14): a rack focus to the horizon. In the dark, thin blue-white lines **draw themselves**: construction lines first, then a hull. Nothing in this world looks like it.
- **"Bigger than any boat you have ever seen."** (18.52): the lattice galleon completes, its light glinting on the paper waves.

### VERSE 1 · 23.6–43.9 · A · the ship, and the skeptic counts

- **"It's bigger than a war canoe"** (24.10): a codex war canoe (painted paper with paddlers) beside the lattice hull, with a measuring rule between them. The canoe is a sliver.
- **"bigger than a temple wall"** (26.30): a codex temple platform, honestly scaled. **The hull is longer, not taller than a pyramid** (the brief's pitfall).
- **"Bigger than a fleet of ours"** (29.32): five canoes in a row still fall short of the hull.
- **"how'd they build it at all?"** (31.30): the lattice shows its construction lines: perspective rays, ticks and a grid. A drawing system the codex never had.
- **THE SKEPTIC** "Count the warriors it could carry" (33.68): his speech scroll unfurls. He tallies in Aztec numerals on a paper card: the boat holds `5 flags = 100` (five flag glyphs), "we have more upon the sand" (36.74), and the warriors on the beach are `2 feathers + 10 flags = 1,000` (400 + 400 + 200). Readout: `THEIR WARRIORS: 100 · OURS: 1,000 → WE WIN` (illustrative numbers; the arithmetic is right, the game is wrong).
- **"Sharpen your obsidian"** (39.68): a close-up of the *macuahuitl*. Obsidian blades catch the firelight one by one. "we will meet them where they land" (41.94): the skeptic plants his shield at the waterline, inside the circle.

### PRE-CHORUS · 43.9–66.2 · B · "Spell it out!"

- **THE LOOKOUT** "But if their boats are bigger, then their weapons could be too" (44.20): her turquoise scroll. A codex extrapolation diagram on paper: `CANOE → SHIP` (drawn), `BOW → ?` (the arrow runs into the dark at the circle's edge).
- **"What if they have weapons we can't picture?"** (49.44): an empty codex frame, a picture cell with nothing in it, its border ruled in lattice light. "Tell me then, what will you do?" (52.38).
- **THE SKEPTIC** "Then spell it out! Every detail!" (54.72): he slams a blank amate sheet down in the firelight. "Show me how they'd win!" (58.32).
- **THE LOOKOUT** "Maybe they point a stick at you" (60.00): she draws on the sheet, in codex ink, a figure pointing a stick. "And you fall over dead" (63.26): a second figure, lying down. Whispered, so it's quiet in the frame.
- **THE SKEPTIC** "A stick!" (65.34): he laughs. His scroll is a jagged laugh-scroll, and he holds up a driftwood stick to mock it.

### CHORUS 1 · 66.2–91.5 · B · "Point a stick (and you fall)"

- **"Point a stick"** (66.64), with "stick" at 66.98 on the downbeat: a hard cut wide. From the dark, the ship's single ruled line of light reaches a warrior at the circle's edge. **"(and you fall)"** (67.82): his ink un-draws, and a blank paper shape tips into the sand.
- **"Point a stick"** (69.28) / **"(and you're gone)"** (70.46): a second line, from a different dark angle, reaches another warrior.
- **"You didn't know it was allowed"** (71.82) / **"You didn't know the game was on"** (74.46): the skeptic still faces the sea with his blade raised, ready for the fight he understands, while lines rule themselves silently behind him.
- **"How was that allowed?"** (75.96, 77.60): the type helper. HOW WAS THAT ALLOWED? sits on codex glyph-cards, and a lattice line strikes each word.
- **"You can't dodge what you don't understand"** (81.52): a warrior leaps (a dodge pose) on "dodge" (82.24). The line is already there: light doesn't care how fast you jump.
- **"How was that allowed?"** (86.51): the circle shrinks; the fire gutters.

### VERSE 2a · 91.5–112.7 · C · the refrigerator sent back a thousand years

A story inside the story. A title card, `A THOUSAND YEARS AGO`, then a forge drawn in **woodcut ink** (the codex's cousin: hand-cut black lines on paper), lit by its hearth: the same lit-circle language.

- **"Send a fridge a thousand years back"** (92.06): a rolled blueprint falls out of a lattice-blue rip in the dark into the forge's light. It's drawn in lattice lines: parts, no words.
- **"blueprints to the forge"** (95.02): it unrolls on the anvil. Every part is numbered; **there is no title and no explanation** (`NO INSTRUCTIONS INCLUDED`).
- **"Blacksmith hammers every piece"** (97.26): sparks on the hammer hits (on the word times). Parts appear: a piston, a cylinder, a valve, a coil of pipe, a water trough.
- **"and never knows what for"** (100.28): he scratches his head. A woodcut question mark curls above him.
- **"Squeeze the air"** (102.44): a cutaway of the cylinder with air particles packing tight, and a thermometer glyph rising: `SQUEEZE → HOT`.
- **"and cool it"** (103.78): tepid water runs past the pipe and carries the heat off: `WATER CARRIES THE HEAT AWAY`.
- **"let it out"** (104.52): the valve opens, and the air expands.
- **"and it runs cold"** (105.56, "cold" at 107.12): **frost blooms** across the woodcut paper, white-blue crystals spreading from the nozzle: `RELEASE → COLD`.
- **"Built it with his own two hands"** (107.82): his hands on the machine, which frosts his fingers. **"and still can't tell you how"** (110.18): at the edge of the hearth light, just outside it, a card stands that he can't see: `THE MISSING RULE: squeeze a gas → it heats; let it expand → it cools`, with `PV = nRT` small beneath it.
- **Readout:** the blacksmith's rule sheet, `IRON · FIRE · WATER · BELLOWS`, with a torn-out page.

### VERSE 2b · 112.7–134.5 · C · the boards

- **"That's what it's like to face a mind that knows more rules than you"** (113.04): a pull-back from the forge's circle of light into black velvet, where four boards wait in a row, each in its own pool of light: **THE LADDER**.
- **"Tic-tac-toe"** (118.26): a 3 × 3 board fully lit. **"no surprises"** (119.64): **its whole game tree draws itself** above it as a tidy fan of tiny boards, all of it on the page. **"you can see the whole game through"** (121.56): `ALL OUTCOMES: KNOWN`.
- **"Chess, you lose"** (123.48): a chessboard, still fully lit, with a king toppling. Its tree runs off the page into the dark. **"but afterward you understand the cage"** (124.70): the board's rule-lines glow (how the pieces move), with the readout `MOVES: UNKNOWN · RESULT: KNOWN` (the chess-engine point, a callback to No. 01).
- **"Hide the pieces"** (128.76): a board half under fog, pieces moving inside it. **"change the rules"** (130.06): a board whose edges dissolve; squares keep going into the dark. **"now the whole world is the stage"** (131.42): the edgeless board's dark squares become the night sea, and the lit circle on the beach is just one square.
- **Caption on the last rung:** `RULES: UNKNOWN`. **Never imply the opponent rewrites physics:** the rules were always there; we just don't know them.

### CHORUS 2 · 134.5–157.5 · D · the stick on the boards

- **"Point a stick" / "(and you fall)"** (134.98): a lattice line from the dark board's edge strikes a chess piece that thought it was safe. Its ink un-draws and it tips.
- **"Point a stick" / "(and you're gone)"** (137.60): a piece on the fogged board.
- **"You didn't know it was allowed"** (140.08): the lit board's player (a codex hand) reaches for a move as the line arrives from off the board.
- **"How was that allowed?"** (144.18, 145.78): B's type helper, now struck across the board squares.
- **"You can't dodge what you don't understand"** (149.68): a knight jumps its L-shape to dodge, and the line meets it anyway.
- **"How was that allowed?"** (154.62): a hold on the empty square.

### BRIDGE 1 · 157.5–181.3 · E · a new ship, made of thought

- **"Five hundred years later"** (158.52): the same beach, the same paper sea. A date card turns from `1519` to `TODAY` (a codex year card flipping to a modern one; 500 years on is the 2020s), and the fire becomes the cool glow of a screen.
- **"there's a new ship on the sea"** (160.46): the lattice ship on the horizon again.
- **"Not made of wood, but made of thought"** (162.96): **the ship's lines flow into a lattice brain** (B's `toMind`), with masts becoming neurons and rigging becoming connections. **"a mind smarter than you and me"** (165.58): the label `A MIND SMARTER THAN US`.
- **THE SKEPTIC** "Oh please. It's just a program!" (168.40): he's still drawn in codex style, now in a modern hoodie or still in armour (E's choice, kept dignified). "It's trapped inside a box!" (171.04): the mind sits inside a lattice cube labelled `COMPUTER`. "It doesn't even have hands!" (173.58): he waves his own hands, his scroll jagged.
- **THE LOOKOUT** "Are you trapped inside your skull?" (175.68): a codex-anatomy drawing of a head (a profile skull with the brain inside, in ink). **"Signals down your spine"** (178.56): pulses of light run down a drawn spinal cord. **"and you stand"** (180.28): the figure stands up. The skull is a box too.

### BRIDGE 2 · 181.3–206.8 · E · signals move the world

- **"An email ships the cargo."** (181.74): the spine's pulse line continues out of a fingertip into a cable, then an envelope glyph, which becomes a trade route across a dark paper map, and a cargo ship's (drawn) route lights up.
- **"A phone call fires the missile."** (184.22): the line becomes a phone line, then a chain of consequence cards (`CALL → ORDER → LAUNCH`). Keep it sober and diagrammatic: no explosion, and no AI pressing a button.
- **"An AI online asked a rich man for its own computer fund."** (186.86): a single post card with a generic bot avatar and the text `I'd like money to rent my own computer.` (paraphrased). No platform logos, and **no depiction or name of the donor** (a faceless top-hat silhouette at most, labelled `A RICH INVESTOR`).
- **"He sent fifty thousand."** (190.62): the wallet counter ticks to `$50,000`. **"Official."** (191.96): a document card, `DOCUMENTED · 2024`, with a small `@Truth_Terminal` handle (the book's sourced fact; once, small).
- **"Already happened!"** (192.82, choir): a codex-red stamp, `ALREADY HAPPENED`.
- **"There are hands for hire everywhere"** (194.56): paper-cut hands rise out of the dark across the map, each with a coin glyph. **"and cheering fans for free"** (197.36): a crowd of small avatar cards with cheering scrolls (the book's 250,000 followers: `250,000 FOLLOWERS`). Don't paint the helpers as villains: they're amused.
- **"And the smarter it is than us"** (199.86): the knowledge map, a codex body drawing in three lit regions: `PHYSICS` brightly lit, `BIOLOGY` dim, `THE BRAIN` dark. **"the more it hits where we can't see"** (202.10, "see" at 204.22): one ruled line of light travels straight into the dark region, with a caption `maybe, maybe not (we don't know these rules)`.

### FINAL CHORUS · 206.8–229.0 · D · the whole world is the board

- **"Point a stick" / "(and you fall)"** (207.31): back on the beach; lines from the dark sea.
- **"Point a stick" / "(and you're gone)"** (209.78).
- **"You didn't know it was allowed / the game was on"** (212.28): **the pull-back begins**: up and up, until the beach's lit circle is a single square of firelight on a vast dark board of night that stretches to the horizon, where the mind glows.
- **"How was that allowed?"** (216.38, 218.02): the type helper, huge across the dark board.
- **"You can't dodge what you don't understand"** (221.90): the camera holds high; tiny lines rule themselves toward the circle from every side.
- **"How was that allowed?"** (226.85): a cut to black on the last hit.

### OUTRO · 229.0–242 · D · "We'll beat them on the beach."

- The drums stop; only waves. The fire is low. **THE SKEPTIC** "We'll beat them on the beach." (229.44): he sits by the fire sharpening his obsidian blade, calm, ready for the only fight he can imagine. He isn't a punchline; we recognise ourselves in him.
- **THE LOOKOUT** "This time, the ship is a mind." (233.72, "mind" at 236.60): on the horizon, the lattice **mind** hangs over the paper sea where the ship was. Hold, then the fire goes out.
- No end credits (directive 5). Show the title card `POINT A STICK · No. 08` (from copy.ts SHARED) quietly over the last waves.

## Don'ts (from the brief, plus this film)

- **Don't make the Aztecs fools or props.** The lookout, the wisest voice in the song, is an Aztec warrior, and so is the skeptic. No caricature, no costume clichés, no conquest gore, no conquistadors. Draw the codex style with care.
- **Don't claim guns alone conquered the Aztecs.** Keep the stick abstract (a line of light). Don't add a history lesson on screen that contradicts the book's note, and don't make claims about the conquest.
- **Don't call it the first Spanish ship ever seen there.** Expeditions reached that coast in 1517 and 1518. The book's parable is about first sight for *you*, the warrior; captions say `A SPANISH SHIP` or `1519`, never "the first".
- **Don't let the AI break physics.** "Change the rules" means rules we don't know.
- **No robots, no laser guns, no red eyes.** The ship and the mind are lattices of light.
- **Don't show brain-hacking as fact.** Use "maybe, maybe not".
- **No real living people.** Don't depict or name the donor.
- **No downloaded models and no credits in the film.**

## Review

Directors and builders score every section on the rubric in `docs/08-quality-bar.md`, at full size, in both 16:9 and 9:16, and especially **Clarity**: could a non-reader explain the line from the picture alone? Check that the two singers are always told apart (the font, the colour, and the speech scroll).
