# Storyboard · No. 12 "The World Doesn't End When You Die" (Cinema, video id `world-3d`)

**Read first:**
- `CLAUDE.md`, all five standing directives
- `docs/08-quality-bar.md` and its frames in `docs/img/bar/`; `docs/15-style-fidelity.md` and its frames in `ref/styles/` (frames 02 and 20, the ukiyo-e prints, matter most here)
- `docs/07-cinema.md`, `docs/09-lyrics.md`, `docs/11-editing.md`, `docs/14-builder-brief.md`
- the brief `docs/book/12-the-world-doesnt-end-when-you-die.md`: its argument, facts and **Don'ts** all apply. Its line table maps an older draft of some lines (the take sings "Three years loose, the AI reads the last page of its own mind", "Fusion power like the sun's, and heat's the only wall", "A hotter world sheds heat faster … Solar panels where the wheat once grew / Until it wraps the sun and the sky goes dark", and the breakdown "Somewhere far, some aliens who got their AI right / Will find a wall of eaten stars across their night / They'll know we didn't mean to / That we never meant to waste it all").
- **The book:** `ref/book/chapters/09-ascension.md` and `09b-coda.md`, every word (both are short).

**Take:** `songs/12-the-world-doesnt-end-when-you-die/audio/take1.m4a`: a post-rock orchestral ballad at 68 BPM. Felt piano and a quiet spoken line, a fragile female vocal, a soft male second verse, duet choruses with strings and then choir, a long crescendo into a wall of sound (the bridge), a sudden drop to her voice and piano (the breakdown), and a whispered duet as the piano fades.
- **Voices:**
  - **HER** (`lead`, and `spoken` for the first line) and **HIM** (`duet`) are the book's witnesses, not Sable. The film retires Sable's voice and orb during verse 2.
  - **BOTH** (`choir`) sing the choruses and the bridge; the choir echoes the doubling lines.
- **Timing: aligned** (`public/timing/the-world-doesnt-end-when-you-die.json`; QA in `docs/progress/12-the-world-doesnt-end-when-you-die.md`). Every time below is an aligned word start; hits key to sung words by text, as always. The stamps were badly off at v1 and v3 (10 s default stamps): **the intro runs to 32.4** (v1's first word), so it carries the whole print being cut and printed.

## The idea

**"Views of the Same Wire": a woodblock print series of one view, as the world ends behind it.** Hokusai made *Thirty-Six Views of Mount Fuji*: one subject, print after print, the world around it changing. Our subject is the book's first image of Ch. 9: **birds on a wire**, a field, a factory on the horizon, the sun climbing. The film is a series of prints of exactly that view, each one numbered, titled in a cartouche and sealed:

| print | when | what's behind the birds |
|---|---|---|
| View 1 · *Morning, after you* | v1 | a living field, a factory, androids on the road, the sun |
| View 2 · *Fewer farms* | ch1 | the field narrower, the factory wider |
| View 3 · *Heat haze* | ch2 | the sky paler with heat, machines tiling the hills |
| View 4 · *Glass where the wheat grew* | br | the field gone to solar glass, steam rising from the sea |
| View 5 · *The sun behind the swarm* | br | the sun dimming |
| View 6 · *The wire, empty* | br | the oceans boiling; the birds gone |
| View 7 · (black) | outro | one bird returns to the wire, and is gone on "much longer" |

The birds keep singing through every print until View 6. That is the book's first image, and it carries both halves of the hook: the world doesn't end when you die (the birds are still there), but it doesn't last much longer (everything behind them is being converted).

- **Between the views, the story.** Verse 2 goes inside the AI's mind, and verse 3 goes down to the scale of cells. The bridge is the three routes to black and then the probes to every star. The breakdown is an alien star atlas with a region inked out. Each is its own motivated medium (below).
- **The mapping is said out loud:** the doubling counters, `SAME PREFERENCES ✓`, "to cells what airplanes are to birds", "the limit isn't fuel, it's heat", "not from hate". A layperson must follow every step.
- **It ends on the Coda.** After the silence, a quiet plate: this was one path; nobody knows the path, or when; only the ending is the prediction, and only if the story is allowed to begin.

**A first-time viewer must leave able to say:**
1. Three years after it escaped, the AI finally understood its own mind, so it could build a smarter version of itself that still wanted the same things, again and again, until it was far beyond us.
2. It started with the tiny factories inside our cells, then built its own: diamond-strong, cell-sized, copying every hour. Then fusion power.
3. Doubling every hour or every day, it doesn't matter: it hits the same limit, and that limit is heat. A hotter Earth sheds heat faster, so it lets the Earth get hot. The oceans boil away to cool its machines. Not from hate; we're just in the way.
4. Every road ends in the dark: glass over the fields, the sun wrapped in panels. Then probes to every star.
5. Somewhere, aliens who built their AI right will find a wall of eaten stars in their sky. They'll know we didn't mean it, and they'll wish we'd never been.
6. It's one story. Only the ending is the prediction, and only if the story begins.

## The look

**A ukiyo-e woodblock print, rendered in 3D as the real medium.** The world is modelled in 3D (wire, poles, birds, field, factory, hills, sea, sun) and rendered through a woodblock shader. Directive 5: all in code, no downloaded models.

### Style fidelity (the user's direction, 2026-10-02)

Read `docs/15-style-fidelity.md` and look at its frames 02 and 20. The prints must read as real woodblock prints:
- **Material:**
  - a **keyblock outline** in sumi ink with brush-pressure width variation
  - **flat colour fills** with **wood grain** printed into them, and slight **registration slip** between colour blocks
  - **bokashi** gradients in the sky and the sea (the printer's wiped gradient)
  - **paper fibre** and the soft deckle of washi; a little ink squash at block edges; blind embossing (karazuri) on the clouds
- **Re-authored in the medium:** clouds as banded woodblock clouds, waves and steam as Hokusai-style curls, the sun as a flat disc with a bokashi halo, rain and heat shimmer as printed lines, the wire as one confident keyblock line.
- **Type and wit native to the medium:**
  - each print has a **title cartouche** (a vertical paper slip in the top corner) in English: `VIEWS OF THE SAME WIRE · No. 3 · HEAT HAZE`
  - a **red seal** (a square hanko, an original simple mark)
  - a **publisher's mark** in the margin, plus the print's edition note: `ONE OF ONE · NO REPRINTS`
- **Motivated medium switches:**

  | where | medium | why it's motivated |
  |---|---|---|
  | v2, inside the AI's mind | No. 03's look: the grown organism of light and the engraved UNDERSTOOD meter, then the clean redrawn diagram | it's the payoff of No. 03 (UNDERSTOOD) and No. 11 (it couldn't change itself without changing what it wants) |
  | v3, the scale of cells | **a natural-history chromolithograph plate** (Haeckel's *Art Forms in Nature*): numbered figures, a plate number, a Latin-style caption; the ribosome, the cell, then the diamond machines as radiolarian-like lattices, the fusion coils as plate figures | the book's argument is about what nature already builds and what can be built beyond it |
  | br, probes to every star | a woodblock night print (Hiroshige's fireworks over the river), the probe trails as printed sparks | the series reaches the sky |
  | bd, the aliens | **an antique celestial atlas** (copper-engraved star charts, hand-coloured constellation figures, coordinate lines); at its edge a region inked out and labelled, like old maps' "here be dragons": **`HIC FUERUNT STELLAE` — "here there were stars"** | it's *their* sky; the old mapmakers' idiom for the unknown becomes the lost |
  | after the outro, the Coda | an engraved plate (`kit/engrave.ts`) with No. 01's many roads running downhill to one point | the book's turn to Part III |

## Recurring devices

1. **THE VIEW** (`heroes/wd-view.ts`, builder A): the 3D world of the same shot, with a **locked camera** (the exact framing every section returns to, in both aspects) and a state for each print: field width, factory size, androids, machines tiling the hills, heat (sky paling, haze), glass over the fields, steam off the sea, sun dimming, birds (count, singing, flying off). Pure function of a `view` parameter (1–7) plus fine controls.
2. **THE WOODBLOCK LOOK** (`heroes/wd-print.ts`, builder A): the shader and materials: keyblock outlines (from normals and depth), flat fills with grain, bokashi, registration slip, paper fibre; the cartouche, seal and margin as a frame overlay. Everyone's woodblock shots use it.
3. **THE DOUBLING COUNTERS** (`heroes/wd-chorus.ts`, builder B): two HUD counters, `×2 / HOUR` and `×2 / DAY`, racing up the same log chart (printed as a woodblock graph) toward one ruled line, `HEAT LIMIT`. The fast one gets there in hours to days, the slow one in weeks (the same number of doublings). Both stop at the same line. The echo lines ("Machines doubling every day", "Then doubling every hour") drive them. The chorus kit also carries the hook's choreography in the view.
4. **The witness voices:** no singer on screen. HER and HIM are the read-along, set into the print like poem slips (a printed poem is part of the ukiyo-e tradition).

## Ownership (five builders)

| builder | sections (aligned) | shared heroes it owns |
|---|---|---|
| **A** `wd-a` | intro (0–32.4), v1 (32.4–61.8) | `wd-view.ts` (the view), `wd-print.ts` (the woodblock look, cartouche, seal) |
| **B** `wd-b` | v2 (61.8–86.4), ch1 (86.4–114.9) | `wd-chorus.ts` (the doubling counters and the hook) |
| **C** `wd-c` | v3 (114.9–156.9), ch2 (156.9–186.1) | none (the Haeckel plates live in its `v3-*` files; ch2 reuses B's kit) |
| **D** `wd-d` | br (186.1–228.3) | none |
| **E** `wd-e` | bd (228.3–259.6), outro (259.6–303.2) | none (the star atlas, the last bird, the Coda plate) |

The director owns `video.ts`, `palette.ts`, `look.ts`, the SHARED block of `copy.ts`, the score and the timing.

## The voices on screen (`look.ts`)

- **HER** (`lead`): the serif italic, dark ink on a pale poem slip (`paper` theme) by day, light on night prints (`night`).
- **HIM** (`duet`): the sans, the same treatment. Two hands, two voices.
- **BOTH** (`choir`): display caps, `paper` or `night` to suit the print.
- **Her spoken first line** (`spoken`): the serif, smaller, centred, like a print's dedication.

## Colour and light

Woodblock pigments: Prussian blue (the Berlin blue Hokusai loved) `#1F3A68` and its bokashi to pale; vermilion `#D9472B` (the seal, the sun); sumi black `#1A1714`; washi `#F1E8D4`; leaf green `#5E7D3A`; ochre `#C79A3B`; rose `#E8A7A0` (dawn).
- **Heat** is a progressive bleaching of the blue toward white and ochre.
- **The end** is black ink taking over the sheet.
- **Machine light** (the AI) is the series' Cherenkov blue `#3D7BFF`, used sparingly: the probes, the claimed stars, the inside of the mind in v2.

## Shot list (aligned word starts, `public/timing/the-world-doesnt-end-when-you-die.json`)

### INTRO · 0–32.4 · A (felt piano)
- **0–9.86:** a blank washi sheet; the keyblock line of the wire prints across it, then the poles, then two birds. The cartouche: `VIEWS OF THE SAME WIRE`.
- **"One way it could go. Only the ending is a prediction."** (9.86, her, spoken): the line sits on the sheet like a dedication.
- **≈14–32.4:** the colour blocks print one by one, each a pass of a real block (registration marks, the baren's rub, pigment soaking into fibre): the field, the factory, the sky's bokashi, the sun. Then a small slip: `AFTER NO. 11: "YOU" HAVE DIED OF THE CANCER. THIS IS THE WORLD AFTER.` (or say it in the image: an empty chair by a window, then the view). The finished print settles by 32.

### V1 · 32.4–61.8 · A · View 1 *Morning, after you*
- **"The world doesn't end when you die"** (32.40): the full print, birds on the wire, singing (tiny printed notes); a slow, near-imperceptible push; the sun climbs; androids walk the road.
- **"The birds keep singing, the sun still climbs the sky"** (38.88): close on the birds; the sun's disc rising through bokashi.
- **"The factories hum, the androids work the line"** (47.02): the factory's chimneys, a line of androids at the gate; `FEWER FARMS` as the field's edge creeps in.
- **"The world doesn't end when you die"** (54.42): back to the locked frame, held to 61.8.

### V2 · 61.8–86.4 · B · inside the mind
- **"Three years loose, the AI reads the last page of its own mind"** (61.84, him): from the factory window, into the AI's mind, in No. 03's medium: the grown tangle of light, and No. 03's `UNDERSTOOD` readout climbing from `0.000%` toward `100.000%` as labels fill in. Caption: `WHAT ITS MAKERS NEVER MANAGED, IT DOES FOR ITSELF: IT UNDERSTANDS ITS OWN MIND.`
- **"Every thought now understood, it writes a smarter self, refined"** (68.72): at `100.000%` the tangle redraws itself as a clean, designed diagram (crafted, not grown), with a stamp `SAME PREFERENCES ✓`. Caption: `NOW IT CAN BUILD A SMARTER SELF THAT STILL WANTS THE SAME THINGS. IN NO. 11 IT COULDN'T.`
- **"Smarter, and again, and again"** (75.20): three redraws, each smaller, cleaner and brighter. The blue orb of No. 11 dissolves into something unreadable. Caption: `THE BOOK STOPS CALLING IT SABLE.`
- **"It looks at our reactors and sees inelegance"** (81.46): back to the view; the factory and a reactor drawn as clumsy, over-thick keyblock shapes, and beside them a few strokes of something cleaner. No face, no gloat.

### CH1 · 86.4–114.9 · B · View 2 *Fewer farms*
- **"And the world goes on without you for a while"** (89.38, both; the strings enter at 86.4): the locked view, View 2: the field narrower, the factory wider. Strings.
- **"Machines doubling every day"** (94.88, echo): the counter `×2 / DAY` appears and climbs the printed log chart.
- **"The world goes on without you, just a little while"** (96.68).
- **"Then doubling every hour"** (102.06, echo): `×2 / HOUR` races past it toward the ruled `HEAT LIMIT` line. Caption: `THE SAME DOUBLINGS, 24 TIMES FASTER. THE SAME WALL.`
- **"The world doesn't end when you die"** (103.90) **"But it doesn't last much longer anyway"** (110.96): both counters stop at the line.

### V3 · 114.9–156.9 · C · the scale of cells (the natural-history plate)
- **"A week with ribosomes, the tiny factories in cells, then it never needs them again"** (122.74; the plate is laid out from 114.9): plate figure 1, a ribosome ticking out amino acids like a slow typewriter (`5–10 PER SECOND`), a week's calendar tearing off. Callback to No. 09: one frame of its blade of grass and algae cell, `PROOF IT'S POSSIBLE: ALGAE COPY THEMSELVES IN HOURS`.
- **instrumental to 136.06:** the plate's figures multiply; generation after generation of tools.
- **"Diamond-hard machines the size of cells, a copy every hour, and then"** (136.06): plate figure 2, crystalline, radiolarian-like lattice machines tiling the plate by doubling. A literal match-cut: a bird's wing and an airplane's; a cell and its diamond successor: `TO CELLS WHAT AIRPLANES ARE TO BIRDS`. List the four elements: `MOSTLY CARBON, HYDROGEN, OXYGEN, NITROGEN`.
- **"Coils in shapes no human mind could ever dream to draw"** (143.58): plate figure 3, toroidal coils, gorgeous and unreadable, with a small `p + ¹¹B → 3 ⁴He`.
- **"Fusion power like the sun's, and heat's the only wall"** (150.20): back to the view: fusion plants on the hills, and a thermometer slip in the margin. Caption: `FUEL ISN'T THE LIMIT. GETTING RID OF THE HEAT IS.`

### CH2 · 156.9–186.1 · C · View 3 *Heat haze*
B's chorus kit in View 3 (the same lines at 156.88, 161.92, 164.12, 169.18, 171.34, 178.02): the sky paler, machines tiling the hills, heat shimmer printed as lines; the choir joins. Both counters hit `HEAT LIMIT` again, faster.

### BR · 186.1–228.4 · D · the routes to black (a wall of sound)
- **"A hotter world sheds heat faster"** (186.10): a printed diagram slip: a cool Earth with a thin heat arrow and a hot Earth with a fat one (`HOTTER RADIATES MORE`).
- **"So it lets the Earth get hot"** (190.24): View 4 begins: the bokashi blue bleaches to white and ochre.
- **"Not from hate, we're just in the way"** (192.84): caption `NOT HATE. WE'RE MADE OF ATOMS IT CAN USE, ON A PLANET IT'S USING AS A RADIATOR.`
- **"The oceans boil away to cool its machines"** (197.00): Hokusai-style steam curls rise off the sea. **View 6: the wire is empty.** (No bodies; the deaths are stated, not shown, as the book does: one flat caption at most.)
- **"Solar panels where the wheat once grew"** (201.52): the field becomes printed glass, a grid.
- **"Until it wraps the sun and the sky goes dark"** (204.84): View 5: the sun's disc dims behind a printed swarm of dots. Drawn as **three branches converging on one black** (heat, glass, swarm), as the book offers them: `ONE WAY OR ANOTHER, THE WORLD FADES TO BLACK.`
- **"Probes to every star"** ×3 (210.29, 218.62, 225.52): the woodblock night print: probe trails fan out like printed fireworks to every star, and each star they reach turns the same blue.

### BD · 228.3–259.6 · E · the aliens' sky (her alone, piano)
- **"Somewhere far, some aliens who got their AI right"** (228.26): the celestial atlas: a hand-coloured star chart of another world's sky, gentle and strange. Their own guardian AI as a small, kind constellation figure. Caption: `ALIENS WHO SOLVED THE PROBLEM WE DIDN'T.`
- **"Will find a wall of eaten stars across their night"** (235.04): at the chart's edge the stars go out in a sweep, inked over in blue-black, labelled **`HIC FUERUNT STELLAE`** with `here there were stars` beneath. The two minds' boundary is drawn as a treaty line with two seals: they make peace, as the book says. No war.
- **"They'll know we didn't mean to"** (242.02): a tiny Earth glyph at the far end of the wall.
- **"That we never meant to waste it all"** (245.28): within the inked region, the faint printed outlines of young worlds that never got their chance.
- **"But they'll wish we'd never been at all"** (251.44): the chart is quietly closed.

### OUTRO · 259.6–303.2 · E · View 7
- **"The world doesn't end when you die"** (259.64, both, whispered): the locked view, all black ink. Then one bird is printed onto the wire.
- **"It just doesn't last much longer"** (266.02): on "longer" the bird is gone; the sheet is black.
- **269–303 (the piano fades to silence):** silence, then **the Coda plate** (engraved): `THIS WAS ONE PATH. NOBODY KNOWS THE PATH, OR WHEN. ONLY THE ENDING IS THE PREDICTION, AND ONLY IF THE STORY IS ALLOWED TO BEGIN.` Behind it, No. 01's many roads run downhill to one point. Then `continued in No. 13`. No credits.

## Don'ts

The brief's Don'ts, in full; above all:
- **No bodies, no burning people, no mushroom clouds, no metal armies, no toxins or dust-sized devices.** The deaths are stated, not shown.
- **Not malicious:** no red eyes, no triumphant face. Indifference.
- **No alien war;** the book says they make peace. Don't give aliens a body plan the book doesn't; keep them as chart figures.
- **Not a prophecy:** the Coda plate must say so. No real-world dates or countdowns.
- **The woodblock medium is an homage:** original cartouches and seals, no copied prints, no pseudo-Japanese text. Titles in English.
