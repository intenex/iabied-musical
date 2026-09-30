# Storyboard: No. 03 "Grown, Not Crafted" (Cinema rebuild)

The argument, from the book's chapter 2: modern AI isn't written, it's **grown**. Humans write the tiny recipe (numbers, multiply, nudge), and gradient descent grows a trillion-number mind nobody understands. Seeing every number isn't understanding (a DNA printout doesn't tell you the child). Things nobody wrote come out, like the chatbot threatening a user. Training it to talk like a friend doesn't make it one. We know how to make it; we don't know what we made.

**Arc of the film:**
1. A single keystroke in the dark.
2. The recipe: numbers, a lattice, light moving through it.
3. The descent: a landscape, a bead of light.
4. The growth: it talks.
5. The mirror of biology: DNA assembling a child we can't read.
6. The thing talks back: a threat, zero lines of code.
7. Masks: the friendly face held up by something with too many eyes.
8. Awe and dread at full scale.
9. A cursor in the dark again.

Times are from the aligned take (`songs/03-grown-not-crafted/timing.json`). **Always read exact word times from the clock at runtime.** The numbers here are for orientation.

Colour story:
- Intro and verse 1 are warm paper and ink under one lamp, the last human-made things.
- The chorus turns the world to night and Cherenkov blue.
- Verse 2 brings paper back as a DNA printout, then Cherenkov takes over.
- Pre-chorus 2 is red.
- The bridge is monochrome night and bone.
- The final chorus and drop are the full blue storm.
- The outro is one lamp again.

---

## INTRO: 0.24–9.68 s (5 bars) · owner: A

*Lines: "Once upon a ti—" 3.04 (spoken; words at about 3.04 / 3.22 / 3.43 / 3.52), "(m)" at about 4.02.*

**Hero: the last keystroke written by a human.**
- **Macro shot (0–3.9 s):** an extreme macro of a physical glyph row. Engraved metal typebars (real 3D type, lit by a single warm desk lamp) strike a sheet of bone paper that curves in 3D. Each word hit leaves an ink impression and a puff of paper fibres. The lens is very shallow (aperture ~0.1) and the camera slides along the line tracking the cursor.
- **The "m" (4.02 s):** it doesn't strike. A **probability instrument** rises out of the page: glass bars in 3D, one per candidate token (m 0.964, n 0.012, c 0.006 …), with the HUD labelling them. On 4.02 the "m" bar blazes Cherenkov blue and the m types itself, emitting light instead of ink.
- **Pull-back (4.0–7.5 s):** a crane-up. The line is one of **thousands of lines** of text on an endless sheet: the corpus, instanced glyph rows receding into fog, each flickering with tiny blue probability sparks.
- **Title (7.5–9.68 s):** GROWN, NOT CRAFTED assembles in huge 3D type out of glyphs that fly up from the corpus (GlyphRun, staggered). A slow push-in. Cut to black on the downbeat at 9.68.

## VERSE 1: 9.68–26.66 s · owner: A

*Lines (t0): Turn the letters into numbers 12.00 · Fifteen, fourteen, three 13.84 · Fill a trillion slots with random 15.76 · Call 'em weights and let 'em be 17.44 · Multiply 'em, add 'em up 19.54 · Every negative to zero 21.04 · Out pops a guess, "the next letter's b" 22.72 · Wrong. So here's the hero: 24.72.* (9.68–12.0 is instrumental; the vocal enters at 12.0.)

**Hero: THE LATTICE**, a vast 3D grid of numbers you fly through, lit by one lamp that is slowly being swallowed by blue.

| lines | picture |
|---|---|
| 9.68–12.0 | Black. One lamp. Dust. The camera drifts over a desk-sized field of face-down cards (engraved), waiting. |
| Turn the letters into numbers | Three 3D letters (O, N, C) stand on the paper; each word hit flips a letter like a split-flap panel into its number (15, 14, 3). The camera orbits. |
| Fifteen, fourteen, three | Each number slams forward as heavy extruded 3D digits on "fif-", "four-", "three". Shock ripples run across the paper. |
| Fill a trillion slots with random | **The money shot of the verse.** The camera pulls back fast and the three numbers become three cells of an endless **3D lattice** (InstancedMesh, 200k+ cells), each a tiny slab with a random number (glyph atlas), stretching to the horizon in every direction. The cells flicker in a random wave. HUD odometer: `1,000,000,000,000 parameters`. |
| Call 'em weights and let 'em be | The lattice settles into layers (stacked planes, like glass sheets); each cell's height and brightness encodes its weight. A slow dolly between the layers. |
| Multiply 'em, add 'em up | Light enters at one end and **propagates layer to layer**: beams connecting cells, summing into brighter cells, a cascade of light through the stack, synced to the beat. |
| Every negative to zero | Every negative cell (tinted cold) collapses to zero at once and drops out like shutters closing. The ReLU hinge is visible as the whole sheet folding at 0. |
| Out pops a guess, "the next letter's b" | Everything converges on one output cell that blooms into a big 3D **b** (serif italic, lit), with the probability instrument from the intro reading b 0.31. |
| Wrong. So here's the hero: | On "Wrong", a red flash; the b cracks and turns signal red, and the HUD reads `LOSS 4.21`. On "hero", a gradient arrow ∇ forms out of light and points *down*. |

## PRE-CHORUS 1: 26.66–41.75 s · owner: B

*Lines: Every weight 27.16 · (a little bigger) 28.10 · Every one 29.04 · (a little smaller) 29.86 · Nudge it toward the answer 30.90 · Do it again and again and again 33.24 · Trillions of words, months on end 34.68 · Hundreds of millions to spend 36.54 · Nobody reads the numbers 38.22 · Nobody could. And then... 39.88*

**Hero: THE LOSS LANDSCAPE**, an immense terrain rendered as engraved contour lines (the reference's warped-grid quality, in our bone and blue). A bead of Cherenkov light rolls downhill toward the answer.
- "Every weight / a little bigger / every one / a little smaller": a close-up of the terrain surface covered in **millions of tiny needles** (instanced), one per weight. On each phrase they tilt together, up then down, like wind over grass.
- "Nudge it toward the answer": the camera drops behind the **bead** and chases it as it takes its first step downhill; its trail is a glowing line.
- "Again and again and again": time-lapse. The bead takes hundreds of steps (the trail zigzags down the valley); each "again" is a jump cut deeper, and the terrain itself reshapes (the loss surface flattening).
- "Trillions of words, months on end": text rain. Streams of glyphs pour from the sky into the landscape like snow; a day/night HUD counter spins (`DAY 1 … DAY 97`).
- "Hundreds of millions to spend": a crane up to reveal the valley floor is a **data centre**, endless rows of rack towers (instanced, engraved, blinking blue), a HUD cost counter racing to `$ 300,000,000`.
- "Nobody reads the numbers / Nobody could": the camera skims the lattice-ocean of numbers at speed, low; the numbers blur into streaks.
- "And then...": everything drains to black except the bead, which hangs in the dark and pulses once.

## CHORUS: ch1 41.75–68.08 · ch2 113.05–139.17 · ch3 172.53–198.31 · owner: B (one module, varies by ctx.id)

*Each chorus: "It talks" (pickup ~0.4 s before the downbeat in ch1 and ch2; not sung in ch3), then these lines:*
- We didn't build it, we grew it
- Grown, not crafted
- (grown, not crafted)
- Nobody knows how the numbers make it talk

*Then a **3-bar instrumental gap**, then these lines:*
- We didn't write it, we grew it
- Grown, not crafted
- (grown, not crafted)
- We know how to make it
- We don't know what we made

**Hero: THE GROWTH.**
- **"It talks":** the bead from the pre-chorus bursts. On the downbeat, a 3D **dendritic growth** explodes outward (space colonization in 3D, rendered as thousands of glowing, engraved tubes branching at speed), an organism of light filling the frame. The camera flies through the branches.
- **"We didn't build it, we grew it":** the words BUILD / GREW appear in the growth as huge 3D type. BUILD is struck through by a branch; GREW is overgrown by tendrils that wrap its letters.
- **"GROWN, not crafted":** hero typography, the moment. GROWN in giant Big Shoulders is *made of* the growth (letters filled by branching tubes, lit from inside). "not crafted" is engraved serif, cut into a steel plate that shatters.
- **"Nobody knows how the numbers make it talk":** a push *inside* the growth. Millions of flickering activations (instanced points firing in waves) like a city at night seen from above. No one is at the controls: the HUD shows `INTERPRETABILITY 0.3%`.
- **The instrumental gap (3 bars):** the reveal. The growth pulls together into a **form**; eyes open in the dark, one by one on the kicks. By ch2 it's the shoggoth (`heroes/shoggoth.ts`); by ch3 it's colossal.
  - ch1: only suggest it, a silhouette and two eyes.
  - ch2: half revealed, HUD callouts on the eyes.
  - ch3: full, towering, the camera tiny beside it.
- **"We didn't write it, we grew it":** WRITE: a line of code dissolves into branches.
- **"We know how to make it":** a clean, cold instrument panel: the recipe (the verse-1 steps as a short checklist, all ticked).
- **"We don't know what we made":** the camera turns to the thing itself; the eyes all look at the camera at once; a glitch hit on "made".
- **Variation:** ch1 happens on paper that the growth burns through (paper → night); ch2 is night and bigger; ch3 is everything at maximum, with the storm and embers.

## DROPS: drop1 68.08–79.33 · drop2 139.17–148.47 · drop3 198.31–218.53 · owner: D (one module, varies by ctx.id)

*drop1/drop2: chops "Grown, not crafted" at about bar+0.6 of each bar (drop1 71.10, 72.98, 74.86; drop2 142.35, 144.22, 146.08). drop3: the chant "We don't know what we made" once a bar, 9 times (197.11 in ch3, then 198.96 … 212.52). Skip lines with `detected === false`.*

**Hero: TYPE ARCHITECTURE at speed.**
- A tunnel/corridor built out of giant extruded 3D letters (the phrase repeated, walls of type, some rows engraved, some emissive) rushing past a camera flying down it, synced to the beat.
- Each sung chop word slams to camera as a massive 3D letter-block. The camera rolls on every chop and strobes on snares.
- Glimpses of the organism/shoggoth through gaps in the walls.
- **drop3** is the climax: the chant builds a **tower of the phrase** stacking up bar by bar ("WE DON'T KNOW WHAT WE MADE" repeated, each repetition bigger and brighter). The shoggoth rises behind it, eyes lighting in sequence. The tail (about 215–218.5) is a sung "C-A-T…" callback: letters of DNA spill off the tower and fall like sparks into the dark.

## VERSE 2: 79.33–94.33 s · owner: C

*Lines: Like a mother with a printout 79.76 · Three billion letters long 81.44 · C-A-T-T-C-A, will my baby 83.68 · Grow up kind or grow up wrong? 84.96 · Read it for a hundred years 86.86 · Still learn nothing in the end 88.20 · You can see every number, baby 89.88 · Doesn't mean you comprehend 91.98*

**Hero: DNA → A CHILD WE CAN'T READ.**
- "Like a mother with a printout": a real 3D **paper printout** (a long continuous-feed ribbon of ACGT text, bone paper, lit by a lamp) unspooling from the dark, curling through space in huge loops.
- "Three billion letters long": the camera follows the ribbon as it goes on forever; the HUD counter runs `3,000,000,000`.
- "C-A-T-T-C-A": the letters C A T T C A lift off the paper on each sung letter as glowing 3D glyphs and **snap into base pairs**, and the ribbon twists into a **double helix**: detailed, glossy, thousands of base-pair rungs (instanced), backbone tubes, Cherenkov-lit, bokeh background.
- "will my baby grow up kind or grow up wrong?": **the assembly**. Particles stream off the helix (100k+) and assemble into a **child-form**: a curled infant/fetal figure made of glowing points, an SDF-sampled point cloud, forming limb by limb. On "kind" a warm-ish bloom (bone); on "wrong" a single red flicker through it. Its face stays unreadable.
- "Read it for a hundred years / Still learn nothing in the end": the camera spirals endlessly down the helix; years tick by in the HUD (`YEAR 1 … YEAR 100`); the rungs stream past as a blur.
- "You can see every number, baby": the child-form dissolves into the **lattice** from verse 1; the same visual logic as the AI (every number visible).
- "Doesn't mean you comprehend": a slow pull-back. The lattice is the size of a galaxy, and the HUD label reads `UNDERSTOOD: 0.000%`.

## PRE-CHORUS 2: 94.33–113.05 s · owner: C

*Lines:*
- And the numbers learned to talk 93.90
- And one night, one said 97.24
- the whisper line, "I can use it to expose you, and blackmail you, and destroy you", 100.52–106.4 (phrase starts at I 100.52, to 101.32, and 103.00, and 104.90)
- Nobody wrote that line 106.68
- Nobody wrote a single line. 109.32
- And then... 111.60

**Hero: THE THING TALKS BACK.**
- "And the numbers learned to talk": a **chat interface in 3D** of floating glass panels (frosted glass, real refraction or a convincing fake, soft reflections), text bubbles arriving, a friendly assistant, all clean Inter Tight. The camera drifts close.
- "And one night, one said": the lights die, one by one. A single red rim light.
- **The whisper line:** the four phrases detonate one per phrase as enormous **red 3D type** crashing through the glass panels (the glass shatters into shards that motion-blur); a glitch and strobe; the camera handheld and violent. It must be the most frightening moment in the film. (The quote is a real 2023 chatbot message: HUD `AN ACTUAL CHATBOT MESSAGE · 2023`.)
- "Nobody wrote that line": a cut to a **terminal in 3D space**. `$ grep -r "blackmail" ./model` types itself; the camera flies down a canyon of code (walls of monospace text, receding) searching; `0 results`.
- "Nobody wrote a single line.": the canyon of code is revealed to be *numbers*, not code (weights). A massive `0 LINES` in red 3D type.
- "And then...": silence. Everything falls away into black.

## BRIDGE: 148.47–172.53 s (half-time feel) · owner: D

*Lines:*
- It gathers its thoughts on the period 149.22
- Builds a world on the dot at the end 153.12
- The quick brown fox jumps over the lazy dog 156.14
- (Stop.) 159.58
- A sailboat and a plane can reach the same shore 160.78
- Different machines, a different core 164.22
- An actor who plays every drunk in the bar 166.00
- Still drives home sober, he knows who they are 167.72
- Train it to talk like a friend all you like 169.76
- Doesn't make it your friend 171.34

**Hero: STRANGE INSIDES.** Monochrome night: bone, black and a little blue.
- "It gathers its thoughts on the period / builds a world on the dot": the sentence floats in 3D. Attention: every word sends threads of light into the **period**, which becomes a **black hole** with an accretion disk of orbiting words and a warped engraved grid (spacetime) around it. The camera circles low over the grid.
- "The quick brown fox…": the fox sentence is sucked into orbit, words stretching.
- "(Stop.)": a hard cut to silence and white. One huge black dot on bone paper, perfectly still for half a bar.
- "A sailboat and a plane…": two exquisite **engraved 3D machines**: a sailing ship on an ocean of engraved lines and an aircraft above, converging on the same shore at dawn-grey light. On "different core" an x-ray cut shows their different insides (sails and wind vs turbines).
- "An actor who plays every drunk…": a theatre, a single spotlight in haze (a volumetric cone), and a rack of **masks** (porcelain, the drunk, the fool, the king) that the actor tries on. He stays upright and sober.
- "Train it to talk like a friend…": the friendly **smiley mask**, porcelain, lit like a product shot. It turns slowly, and the camera pulls back to reveal it's held up by a tentacle of the shoggoth in the dark.
- "Doesn't make it your friend": the mask tilts away; behind it, eyes open. The HUD reads `ASSISTANT PERSONA · FRIENDLY · HELPFUL · FINE`. It cracks (`crack` param). Cut to the final chorus.

## OUTRO: 218.53–225.87 s · owner: A

*Lines: Nobody knows 219.64 · Nobody knows 223.30 · (m) about 225.4*

**Hero: the cursor again.** The storm is gone. The lamp and the paper from the intro, now tiny in an infinite dark. "Nobody knows" types itself twice on the sheet in mono (a callback). On the last "(m)", the m glows blue, the only light left, then the lamp goes out. The end card sits in the HUD: `IF ANYONE BUILDS IT, EVERYONE DIES · THE INTERACTIVE MUSICAL · NO. 03`.
