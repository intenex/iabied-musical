# Storyboard · No. 19 "Where There's Life" (Cinema, video id `life-3d`) · the finale

**Read first:**
- `CLAUDE.md`, all five standing directives
- `docs/08-quality-bar.md` and its frames in `docs/img/bar/`; `docs/15-style-fidelity.md` and its frames in `ref/styles/2026-10-02-still-point/` (no embroidery among them, so study what they share: 04 needle felt for wool's fibre fuzz and soft contact shadows, 02 ukiyo-e and 20 the ukiyo-e interior for a historical medium quoted with wit, 17 the Roman mosaic and 18 the illuminated manuscript for a pre-modern craft carried by its material and its border, 15 watercolour for a physical sheet in real light, 11 newspaper and 05 blueprint for the deadpan captions)
- `docs/07-cinema.md`, `docs/09-lyrics.md`, `docs/11-editing.md`, `docs/14-builder-brief.md`
- the brief `docs/book/19-where-theres-life.md`: its argument, **Facts for the screen (checked)**, "What a great video does" and **Don'ts** all apply. Its line table maps an older draft; the take sings `songs/19-where-theres-life/lyrics.md` as the score `src/videos/where-theres-life/score.ts` has it (the lyrics.md "Revision notes" list every change: "a bomb tore a plane apart", "A flight attendant fell six miles", "the H-bomb", "Anyone could see it coming: a nuclear world war", the AI couplet "Now they race to build AI smarter than us. Build it, and we die / But nobody's built it yet, and we still get to decide", "Cuban Missile Crisis, a sub with a nuke", the 2026 letter couplet, "spoken up and done all you can do", "Let what comes find us", "all of us who warned"; with the verified outside facts for the letter, B-59 and the limp).
- **The book:** `ref/book/chapters/14-where-theres-life-theres-hope.md`, read in full (the fall and Ecclesiastes; the five-sentence restatement and "it's not enough for us to be wrong"; the nuclear section: 1952, B-59, right about the dangers and wrong about humanity's ability to decide not to die, the negotiators, monitors and direct line, "un-write a fate already written"; what can be done and by whom; C. S. Lewis and the book's gloss; the quarter and the sixteenth; the officials who think they're alone; the last line); `15-closing-words.md` (all four lines); the end of `00-introduction-hard-calls-and-easy-calls.md` (it isn't built yet; the 1950s; "Where there's life, there's hope", No. 01's last line); the opening parable of `13-shut-it-down.md` (humanity rose to the occasion, and stayed free); the Ch. 14 endnotes in `99-notes.md` (1–3 name living leaders: never on screen; 4–5 the polls). Copyrighted: never commit it, never paste long quotes on screen; paraphrase.

**Take:** `songs/19-where-theres-life/audio/take1.m4a`, 4:51.6, a gospel-pop finale at ≈71 BPM (the Style asked 74). Landmarks in the music:
- 0–16.73: solo grand piano, rubato (a low swell at ≈7–8); no beat.
- 16.73–≈44: the narrator's verse over the piano alone, still rubato.
- ≈45.0: a gentle band enters with the skeptic (bass, a soft pulse); the beat runs from here at ≈70.9 BPM.
- 87.92: chorus 1 with organ and strings ("Where there's" is a pickup from 87.06; "life" lands on the downbeat).
- 119.5–121.7: after the held "win" the band stops dead; verse 3 comes in out of the silence.
- 149–155.5: the band drops out under "Twenty twenty-six…".
- 162.3: chorus 2 with the choir; 165–173.8 the band drops out (voices nearly alone) and returns on "If we lift up our voice". From ≈155 s the take runs at ≈71.75 BPM.
- ≈191: the bridge's drums, a joyful double-time groove; it stops at ≈214 under "Not huddled, frightened, in the dark".
- 218.3–≈236: the a cappella prayer (the band silent to ≈227, then a soft pad).
- 236.36–238.96: the narrator speaks over a held choir chord.
- **≈239.0: the key change's full-band hit**; 241.86 the final chorus; 244–250.5 the band drops out again; 264–271 thinner under the long "humanity"; 271–272.3 a breath of silence; "And win!" 272.40, held to ≈276.
- 280.92: "And win." whispered over one soft piano chord; the piano rings to the end, 291.57.

- **Voices:** THE NARRATOR, female and soft, sings verse 1, the AI couplet, verse 3's B-59 lines and the 2026 letter (`lead`), speaks one line over a held choir chord before the final chorus (`spoken`), and whispers the last "And win." (`whisper`). THE SKEPTIC, a warm male baritone, sings 1952, "Wouldn't it be silly…" and the bridge (`duet`). BOTH TOGETHER sing every chorus, with the choir from chorus 2 on; the CHOIR alone sings "You're not alone!", "Live well!" and the a cappella prayer (`choir`). The two soloists never overlap.
- **Timing: aligned** (`public/timing/where-theres-life.json`; 408/408 words from the audio, 0 interpolated; 12 lines anchored on the vocal stem in `songs/19-where-theres-life/anchors.json` (each chorus's held "humanity" and its "And win", the whispered "And win.", the final chorus's first "Where", chorus 1's pickup, four onsets in v1 and v2)). Every time below is an aligned word or line start; hits key to sung words by text. On screen the sections run: intro 0 · v1 16.73 · v2 44.62 · ai 71.67 · ch1 86.94 · v3 121.54 · alone 135.12 · ch2 163.04 · bridge 190.88 · prayer 216.72 · final 240.10 · outro 280.75 · end 291.57 (exact switch times come from `video.ts`'s `sectionAt`, which follows the singing).

## The idea

**The song is one long embroidery, hanging the length of a hall at dawn.** It's made in the manner of the Bayeux Tapestry, the embroidered chronicle of about 1070 whose deadpan captions begin "HERE…": wool on unbleached linen, outlines in stem stitch, fills in laid-and-couched work, a handful of plant-dyed colours, borders full of little beasts. This one chronicles **the times the world was sure it was finished, and it wasn't**. It hangs along the north wall of a long, plain civic hall with tall windows; the camera is the visitor who walks it in the first light of morning. Its panels run west to east, past to present:
1. **1945–1952**: two bombs end a war; "THESE MEN WONDER AT A SECOND SUN": the first H-bomb, in the idiom of the Bayeux comet.
2. **1952–1991**: **the nuclear world war everyone could see coming, stitched in advance**, fire, fallout and the dead, and then **unpicked**: the war's threads drawn out (the needle holes still show), and in their place the work that un-wrote it: negotiators, treaties, inspectors, a hotline.
3. **1962**: B-59, depth charges, three officers who must all agree to fire: "LAUNCH", "LAUNCH", "NO".
4. **1972**: a bomb tears a plane apart; a flight attendant falls six miles inside the wreck; "EASY CALL: SHE'LL DIE"; she lived.
5. **2023–2026**: people each stitched alone in their own little house, each thinking they're the only one; on the back of the cloth they are one thread; over a thousand who build AI sign their names.
6. **Now**: a procession of everyone, finding each other.
7. **Any day**: living well: bath time, tennis, darts.
- **A sampler** in a frame between the windows: the prayer, cross-stitched, "WROUGHT BY ALL OF US WHO WARNED", fading in the sun.
- **The last panel is still on its frame at the east end, in front of the great east window. It's unfinished.** The designer's ink underdrawing shows the plan: the companies racing to build an AI smarter than us, and the AI itself, **only drawn in ink: nobody has built it**. Across it the thesis, IF ANYONE BUILDS IT, EVERYONE DIES. A needle threaded with gold thread is parked in the linen beside the word IF.

The medium carries the argument. **An embroidery is a fate written in thread, and thread can be unpicked.** That's the chorus's "un-write a fate already written" made literal: the 1952 panel's war was stitched in advance, as everyone expected, and decades of work unpicked it stitch by stitch. The holes are still there, and the work is stitched in their place. **Ink isn't thread**: in the last panel, anything only drawn hasn't happened, and the AI is never more than ink. **Gold is hope that people made**: SHE LIVED, THEY WERE NOT ALONE, the stitched sun, and finally the IF, couched in gilt thread. And **the light is real**: the film starts before sunrise and the sun comes up through the hall's windows over the song, raking across the stitches (raking light is how embroidery is photographed: it throws every stitch's shadow), rising a notch every time a fate is un-written, until it clears the sill behind the last panel and the gold IF blazes.

The finale is the whole musical arriving somewhere. **The hope is earned, never naive**: the thesis is stitched in full and never struck through (the argument stands); the hope is the one word that's ours to change, the IF, and the evidence for it is in the cloth: humanity has un-written a fate before, and B-59's "no" held because of a rule. The ending of the last panel isn't stitched yet. The film's last image is the sun clearing the horizon behind a gold IF, with the needle still in the cloth.

**The recurring device is THE DAWN** (A's hall): the real sunrise, keyed to the song. Before the sun, cold grey light and the linen's shadows; at each un-written fate the sun rises a notch and the light rakes further along the hanging:
- **"she lived"** (v1): the first warm light on the horizon;
- **the unpicking** (chorus 1): the sun's first edge, a gold line across the floor;
- **"One said no"** (v3): a shaft through the first south window;
- **"You're not alone!"** (alone): the sun shines *through* the linen and shows every thread on the back;
- **the final chorus**: full morning; **"And win."**: the sun clears the sill behind the last panel.
It never goes dark again, and Cherenkov blue never appears in it.

A first-time viewer must leave able to say:
1. People have been sure the world was ending before, with good reason. A flight attendant fell six miles and lived. Everyone expected a nuclear war after 1952, and it never came.
2. It didn't come because people decided and did the work: decades of talks, treaties, inspectors, a hotline. On one submarine in 1962, a rule that all three officers had to agree meant one officer's "no" was enough.
3. Today companies race to build an AI smarter than us. The warning is "if anyone builds it, everyone dies". Nobody has built it yet, so we still get to decide.
4. Many people are worried and each thinks they're alone. They aren't. Even over a thousand people who build AI signed a letter asking for a way to slow it down.
5. Speak up, then live well. The people who warned pray to be proven wrong and forgotten, but they won't bet on doing nothing. Rise to the occasion, humanity, and win.

## The look

**A real embroidery, wool and gold on linen, in a real hall at dawn, built in code** (directive 5: flax, wool, gilt thread, oak, lime-wash, old glass, sunlight, dust). Nothing is downloaded. The people are stitched figures in the Bayeux idiom (profile, stylized, outlined), so nobody needs a face or a likeness.

**It must read as real embroidery, never flat vector art with a stitch texture** (the director's note). That means:
- every stitch has **relief and wool fibre**: fuzz and ply twist, standing off visible linen weave;
- the low sun **rakes** across it so each stitch throws its own shadow;
- the cloth **hangs**: sag between the hanging tapes, a slight wave, its weight;
- the **hall** is always there: windows, light shafts, dust motes.

### Style fidelity (the user's direction, 2026-10-02)

Read `docs/15-style-fidelity.md`. Every medium must read as the real thing: material, detail, typography, wit. The rubric's **Style** row scores it. A textile conservator should believe this was stitched by hand.

- **The base medium: the embroidery** (A's `wl-stitch.ts`, used by everyone). Its material signature:
  - *The linen:* unbleached plain-weave flax, warm grey-cream, its weave visible at macro (about 20 threads per cm each way), with slubs (thick spots), a few dark flax shives, a little age tone, and a slight sheen on the warp. The panels are separate pieces of linen **joined by seams** (the Bayeux is nine), with a turned hem top and bottom and a linen lining showing at the edge.
  - *The wool:* crewel wool, two plies twisted, with a soft fuzz halo that catches the light; plant-dye colours (`WL` in palette.ts) with the slight streakiness of hand-dyed lots (abrash) inside a fill.
  - *The stitches, as the Bayeux ones are made:*
    - **stem stitch** (a rope of slanting overlapping stitches) for every outline and every letter;
    - **laid-and-couched work** ("Bayeux stitch") for fills: long laid threads side by side across a shape, then couching threads laid across them at intervals, each tacked down by tiny stitches, so a fill has a woven grid of ridges;
    - **split stitch** for fine detail;
    - **French knots** for fallout, eyes and flowers;
    - **satin stitch** for small solid shapes;
    - **couched gilt thread** (two gold threads laid side by side, held down by tiny stitches of yellow silk) for the gold;
    - **cross stitch** on even-weave linen for the sampler.
    Each stitch stands 0.5–1 mm off the cloth; where the needle went in, the linen dimples.
  - *The back:* knots, ends darned in, and **travelling threads** that run from one motif to the next (C's reveal).
  - *Unpicking (B's chorus 1, and wherever a fate is un-written):* threads drawn out one stitch at a time and pulled away in kinked lengths. They leave **needle holes** (dark pinholes, fibres pushed aside) and, under them, the designer's ink line coming back faintly.
  - *The designer's underdrawing:* iron-gall ink lines drawn on the linen before stitching, slightly feathered into the weave. **Anything only inked hasn't happened.**
  - *Stitching as it happens:* time-lapse, a stitch per frame or per beat, a needle and its tail of thread at the working edge, **no human hands ever in shot** (the hands are the visitors', off screen, or the people in the cloth).
  - *Motion in a static medium:* the **stitched flipbook**: the same figure stitched several times along the cloth, a step apart, animated by the camera trucking past one figure per frame (the flight attendant's limp, the procession). Use a short shutter for it.
- **Motivated media** (each is a real thing in a real gallery):

  | where | medium | why it's motivated |
  |---|---|---|
  | every panel | **museum wall labels** (D's `wl-label.ts`): printed card on the lime-wash, a small serif, a heading (panel and year), two or three lines, and **a last line saying how the panel maps to AI** | the gallery's own voice: the deadpan curator who explains to a layperson |
  | the prayer | **a cross-stitch sampler** in a glazed frame between two windows (D's): the alphabet row, a strawberry-vine border, the verse, a little house with a family and trees, "WROUGHT BY ALL OF US WHO WARNED"; it fades in the sun | samplers are where needlework kept its verses and its makers' names |
  | the last panel | **the embroiderer's slate frame** (E's `wl-frame.ts`): two oak rollers and two stretchers held with pegs, the linen laced to them, the hanging's cloth wound onto the near roller, on trestles; beside it a pin cushion, stork scissors, a thimble, skeins of wool in a basket, a spool of gilt thread | the chronicle is still being made |
  | the hall | **the gallery at dawn** (A's `wl-hall.ts`): lime-washed walls, oak floorboards, tall sash windows of old wavy glass along the south wall, the great east window at the end, an oak rail with linen tapes holding the hanging, a bench or two; outside, fields, a river and a town's roofs in the morning | the only light in the film is the sun's |

- **Medium-native typography:**
  - **the stitched captions:** Roman capitals in stem stitch, slightly irregular as hand-drawn letters are, with words parted by a stitched dot; centre lines from `sh-trails`'s single-stroke `STROKE_FONT` or from `qz-glyph`'s ridges of a serif face, laid out with fit.ts;
  - **the sampler:** cross-stitch capitals on the even-weave grid (a stitch alphabet drawn in code);
  - **the labels:** printed serif (Fraunces) on card;
  - **the inked plan:** the designer's quick ink capitals.
  No condensed display type, no mono, no neon anywhere.
- **Medium-native wit** (the captions are real-looking captions that make the point):
  - **The 1972 panel:**
    - `HERE A FLIGHT ATTENDANT FALLS SIX MILES` … `AND LIVES`;
    - the verdict tag `EASY CALL: SHE'LL DIE`, never struck through, with `SHE LIVED` stitched in gold beside it;
    - in the lower border, a living dog trotting past a dead lion (the same verse of Ecclesiastes says a living dog is better than a dead lion).
  - **The 1952 and nuclear-war panels:**
    - `THESE MEN WONDER AT A SECOND SUN`: the Bayeux comet's caption, "these men wonder at the star", applied to the H-bomb;
    - `HERE COMES THE NUCLEAR WAR · AS ANYONE COULD SEE`, stitched in advance and then unpicked;
    - `HERE THEY TALK FOR FORTY YEARS`, `HERE THEY COUNT EACH OTHER'S MISSILES`, `HERE A HOTLINE IS STRUNG`, and its label: "a teletype, not a red phone";
    - `AND THERE WAS NO NUCLEAR WAR`.
  - **The 1962 panel:** `HERE THREE OFFICERS MUST ALL AGREE TO FIRE` with the scrolls `LAUNCH`, `LAUNCH`, `NO`.
  - **The 2023–2026 panel:** each lonely figure's scroll `IS IT ONLY ME?`, and the gold `THEY WERE NOT ALONE`.
  - **The live-well panel:** `HERE THEY PLAY TENNIS`, `HERE THEY LAUGH OVER A PINT AND A GAME OF DARTS`, and the frightened sheep huddled in the dark of the lower border.
  - **The sampler:** `WROUGHT BY ALL OF US WHO WARNED`, and its label "Its colours have faded in the sun, as its makers hoped".
  - **The last panel:**
    - the AI inked, never stitched;
    - its label: "Unfinished. Nobody has built it yet. Here it is only drawn in ink, and a drawing can still be changed. The needle is still in it";
    - the end: `THE REST IS NOT STITCHED YET`.

## Recurring devices

- **THE DAWN** (A): above. Its clock (`dawn(t)`) is A's API, keyed to the words that step it. Everyone lights their shots from it, so the morning advances continuously across cuts and sections. The low sun rakes; shafts and dust where it crosses the air; the windows' bars cast their shadows on the cloth.
- **HERE … captions and museum labels** (everyone; D's labels): every panel has its stitched captions in the Bayeux idiom and a museum label on the wall beneath it. The label's last line says how the panel maps to AI. Captions and labels are held still and legible for at least 2.5 s when they carry the point.
- **UNPICKING** (B's hero moment in chorus 1; the kit's `unpick`): a fate un-written is stitches drawn out, needle holes left, new work stitched in their place. It's called back in the final chorus, when the needle holes of 1952 shine in full sun.
- **INK MEANS NOT BUILT** (E): on the last panel, ink is the plan and thread is what happened. The AI ("IT") is only ever ink. The racing companies are half-stitched as they work toward it. The thesis is stitched, because the argument stands. The IF is gold.
- **THE NEEDLE** (E's, A's kit): a needle with gold thread is parked in the last panel's linen beside the IF, seen first on "we still get to decide" (the ai section) and last in the outro. It's pulled through once, on the spoken "But we will not put our last hope in doing nothing."
- **THE BACK OF THE CLOTH** (C): front, everyone alone; back, one thread. Revealed by the sun shining through the linen.
- **THE BORDERS** (D's `wl-border.ts`): the upper and lower borders along the whole hanging, divided by diagonal bars as the Bayeux's are, with beasts and fables: the living dog and the dead lion under 1972, the frightened sheep under the live-well panel. Small, warm and decorative, they also carry one emblem from each of a few earlier songs, which a layperson needn't know (the director's note):
  - No. 01, an ice cube melting;
  - No. 06, a nest of stars;
  - No. 12, birds on a wire;
  - No. 14, a reactor, cold;
  - No. 17, a ladder lying flat on the ground;
  - No. 18, a chip inside its observer's ring.
  A gold dawn thread runs along the bottom edge toward the frame. The final chorus lights the borders end to end in full sun (E).

## Ownership (five builders)

| builder | sections (on screen) | shared heroes they own |
|---|---|---|
| **wl-a** | intro (0–16.73), v1 (16.73–44.62) | `heroes/wl-stitch.ts` (THE NEEDLEWORK KIT: the linen (weave, slubs, seams, hems, lining, age), wool threads (two-ply twist, fuzz, abrash) and every stitch the film uses (stem, laid-and-couched, split, French knot, satin, couched gilt, cross stitch), laid along any path or across any shape from a **stitch plan** (vector: outlines, fills with a direction, lettering); **lettering** in stem-stitched Roman capitals and cross-stitch capitals, laid out with fit.ts; the **designer's ink** underdrawing; **time-lapse stitching** (a stitch per frame or from a list of word times, the needle and its tail at the working edge); **unpicking** (threads drawn out, needle holes, the ink returning); **the back** of any stitch plan (knots, travelling threads); relief and fibre that read at macro under raking light and fade gracefully to an average tone when defocused or far; batched for thousands of stitches) and `heroes/wl-hall.ts` (THE HALL AND THE DAWN at real scale (metres): the long gallery, its lime-wash, oak floor, the south windows and the great east window with real glass and bars, the view outside; **the dawn clock** `dawn(t)` (sun direction, colour, intensity, sky fill; the steps on the keyed words); sun shafts with dust; **the hanging** on its rail and tapes with its sag and wave, as one long cloth with a **panel map** (where each panel's stretch hangs, west to east); a **backlit** option (light through the linen, the back's threads showing as shadow, for C); named framings (the hall wide, along the wall, a panel square-on, macro on a point of the cloth, the east window) |
| **wl-b** | v2 (44.62–71.67), ch1 (86.94–121.54) | `heroes/wl-figures.ts` (THE STITCHED PEOPLE: figures in the Bayeux idiom drawn as stitch plans for A's kit: profile, outlined in stem stitch, filled in laid-and-couched colour, faceless or with a dot eye; by **role** (a flight attendant, observers on a ship's deck, people of 1952, negotiators at a table, signers, inspectors, a teletype operator, naval officers, people at home, a procession of everyone: moms and dads, soldiers and police, children; bathers, readers, tennis players, a teacher, singers, darts players) and **pose** (stand, walk, walk with a limp, point, wonder (shading eyes, looking up), raise a hand ("no"), sign, talk, march, sing, play); **banderoles** (speech scrolls with fitted stitched text); **the stitched flipbook** (a figure repeated in steps along a run of cloth); and stitched props in the same idiom: a DC-9 and its broken fuselage, clouds, a ship, a submarine, depth charges, a torpedo, missiles, cities, a table, a teletype, houses) |
| **wl-c** | v3 (121.54–135.12), alone (135.12–163.04), ch2 (163.04–190.88) | none (the B-59 panel, the panel of people alone, the back of the cloth and the backlit reveal, the signatures, the procession) |
| **wl-d** | bridge (190.88–216.72), prayer (216.72–240.10) | `heroes/wl-label.ts` (THE MUSEUM LABELS: printed card on the wall, fitted serif text from a `Label` in copy.ts, lit by the room; the title board) and `heroes/wl-border.ts` (THE BORDERS: the upper and lower borders along the whole hanging, diagonal bars, beasts and fables, the callbacks, the gold dawn thread; a stitch plan for any stretch); the sampler is D's own |
| **wl-e** | ai (71.67–86.94), final (240.10–280.75), outro (280.75–291.57) | `heroes/wl-frame.ts` (THE LAST PANEL: the slate frame on its trestles before the east window, the cloth wound from the hanging onto its roller, the unfinished panel: the inked plan (the race, the inked IT), the thesis (inked, then stitched in walnut wool), the IF in couched gilt thread, the stitched sun, the parked needle with its gold tail; the tools on the trestle; backlit by the window; framings, including the last shot) |

Why this split: each builder carries about 45–70 s of film, and every hero belongs to the builder who uses it first or most.
- A's intro and v1 come first, so A owns the medium (the kit) and the world everyone stands in (the hall and its light).
- B's 1952 panels are full of people and are the first to need many of them, so B owns the stitched people.
- C's three sections are one idea (one "no", not alone, every voice) and need no new shared hero.
- D's sections are late, so D owns what everyone needs only lightly: the labels and the borders.
- E carries the last panel from its first look ("nobody's built it yet") to the final gold IF, so the payoff and the film's last image are one builder's moves.

Owners publish and commit their API within the first hour, even if crude; everyone builds against marked stand-ins until then. The critical path:
- A's kit and hall (everyone's medium and light);
- B's people (A's flight attendant at ≈17 s);
- D's labels (A's v1 label and the intro's title board);
- E's frame (seen first at ≈72 s).

**Each panel's design lives in its owner's files** (a `sections/<id>-panel.ts` exporting its stitch plans), so any builder's wide shot can show any panel by importing it. Panels nobody visits up close (and the far ends in wide shots) use A's generic chronicle filler: Bayeux-idiom figures, horses and boats at the right density.

## The voices on screen (`look.ts`)

Stand-ins on the kit's existing grounds today (`LIFE` in look.ts), on medieval speech scrolls, the period's own way to show who speaks (as No. 15):
- THE NARRATOR, sung (`lead`): **Fraunces italic in madder-red ink on a parchment banderole** (`serif` on `bandRed`).
- THE SKEPTIC (`duet`): **Fraunces upright in black ink on the banderole** (`roman` on `bandInk`): red italic against black upright, so the two never look alike.
- BOTH TOGETHER and THE CHOIR (`choir`): **gold ink** (`serif` on `bandGold`).
- THE NARRATOR, spoken and whispered (`spoken`, `whisper`): **Fraunces upright on a printed slip** (`roman` on `print`): the museum label's plain voice.

**Proposed for the director** (optional kit grounds, the way No. 17 got `neon`, `neonGold` and `enamel`):
- **`stitch`**: each line drawn on a strip of linen tape pinned to the scene (frayed ends, two dressmaker's pins), the unsung words in the designer's brown ink. As each word is sung, stem stitches run along its letters (the sweep is the needle travelling), in madder wool for the narrator and walnut for the skeptic (upright for him, italic for her), with fuzz and a raking-light shadow under each stitch.
- **`goldwork`**: the choruses in couched gilt thread on the same tape, glinting as each word lands.
- **`sampler`**: the prayer in cross stitch.
- **`label`**: the spoken line and the whisper on a printed museum label.

Until they land, the themes above stand in; `look.ts` switches them and no section changes. One look serves every section. A section places the line (place, x, align) so it sits in the composition: on clean linen, wall or floor, never over a panel's caption, a museum label, a figure's banderole or the gold IF.

## Colour and light

| name | hex | use |
|---|---|---|
| predawn | `#5A5F78` | the sky before sunrise and the cold fill in the intro (grey-violet: never Cherenkov blue) |
| skylight | `#B8C1CF` | the faint cool fill from the sky once the sun is up |
| dawn | `#FFB35C` | **the sun**: the house's dawn colour, reserved for this finale; the first light, the shafts, the light through the linen |
| sun | `#FFE3B4` | full morning sun (the final chorus, the outro) |
| limewash / oak / glass | `#ECE5D6` / `#7A5A3C` / `#D6DFD8` | the hall: walls, floor, rail and frame, old window glass |
| linen / linenDeep | `#DCCFB4` / `#B5A586` | the cloth and its shadowed lining |
| ink | `#5A4632` | the designer's underdrawing: anything only inked hasn't happened; the AI is only ever ink |
| madder / madderDeep | `#A8472F` / `#7A2E22` | terracotta red wool: the narrator's colour, fire, B-59's red light |
| weld / buff / sage | `#D2AA48` / `#C9B48A` / `#7D8A5C` | yellow, buff and green wool (Bayeux's palette) |
| woad / woadPale | `#3E5368` / `#8BA0A6` | blue-grey and pale blue-green wool: sea and sky in the historical panels only (a plant dye, never the machine) |
| walnut | `#3B2C22` | dark brown wool: outlines, captions, the skeptic's colour, the thesis |
| ash | `#8A8580` | grey wool: smoke, fallout, the dead, the H-bomb's cloud |
| gold / goldHot | `#D6A440` / `#FFE7A6` | couched gilt thread: SHE LIVED, the chorus, THEY WERE NOT ALONE, the stitched sun, the IF |
| sampler red / green / blue, faded | `#9E3B36` / `#55704A` / `#4E5F7A`, `#C9BCA4` | the sampler, fresh and then sun-faded |
| label / labelInk | `#F4F1EA` / `#1E1C1A` | the museum labels |

Light:
- **The sun is the only key.** Pre-dawn opens the film: cool skylight, no shadows, the gold dull. The sun rises in steps (THE DAWN) and comes in low through the windows, so it **rakes** across the hanging and every stitch throws a shadow. The window bars cast their shadows on the cloth and the floor, shafts glow where dust crosses them, and the linen glows where the sun shines through it.
- **Gold catches the sun:** couched gilt thread is specular, warm, and glints as the light or the camera moves. Keep it modest until the final chorus, when the IF blazes.
- **No artificial light**, no night, no Cherenkov blue, no signal red. Red is wool (madder), never a warning light. The B-59 interior's red is the panel's own wool.
- The grade warms as the sun climbs: cool and soft in the intro; amber shafts by chorus 1; warm daylight from chorus 2; full sun in the final chorus; the outro's sun disc over the sill.

## Every line and its source in the book

| lyric (aligned start) | source (Ch. 14 unless noted) | the image that explains it |
|---|---|---|
| Nineteen seventy-two, a bomb tore a plane apart in the sky (17.20) | 26 January 1972, JAT flight 367, destroyed by a briefcase bomb | Panel 4 (1972): a stitched airliner in a sky of laid-and-couched cloud; on "tore" (20.36) its outline threads part, ends curling, the tail section coming away: no fire, no blast; `HERE A BOMB TEARS A PLANE APART` |
| A flight attendant fell six miles. We'd have called it: "she'll die" (24.62) | she was trapped in the fuselage, which fell 6.3 miles (10.1 km); the authors would have predicted her death with great confidence: an easy call | the fuselage falls down the cloth through cloud (a stitched flipbook of the fall, the camera tilting with it); `HERE A FLIGHT ATTENDANT FALLS SIX MILES`; on "she'll" (29.36) a verdict tag is stitched beside it, `EASY CALL: SHE'LL DIE` (No. 01's sort) |
| Easy call. But she lived. Walked with a limp all her days (31.94) | she lived; afterwards she walked with a limp ("all her days" is the song's) | on "lived." (33.46) `SHE LIVED` in gold beside the tag (never over it) and `AND LIVES` under the fall; **THE DAWN's first step**: the first warm light on the horizon through the windows; on "Walked" (34.34) the stitched flipbook of her walking with a stick along the lower register |
| All who are among the living have hope, the old book says (38.62) | Ecclesiastes, sometime between 450 and 180 BCE ("the old book" is Ecclesiastes, not this book; outside: 9:4, the verse of the living dog and the dead lion) | the lower border: a living dog trotting past a dead lion on "living" (40.34); the museum label for the panel and the border |
| Nineteen fifty-two, the H-bomb lit a second sun on an island shore (45.46) | two fission bombs ended WWII; then fusion bombs a thousand times stronger; the first in 1952 (outside: Ivy Mike, 1 Nov 1952, Enewetak Atoll; its people had been moved away) | Panel 1: `HERE TWO BOMBS END A WAR` (1945, two small stitched bombs); then Bayeux waves, a far island and two suns: the real one, and on "second sun" (48.76) a second, bigger one in weld and ash wool, its cloud rising; far off on a ship, men shading their eyes: `THESE MEN WONDER AT A SECOND SUN` (the Bayeux comet's caption, "these men wonder at the star") |
| Anyone could see it coming: a nuclear world war (52.82) | in 1952 you didn't need to be a pessimist to expect nuclear war: centuries of pleading had never stopped wars ("a lot of people", not everyone; it wasn't panic) | the camera trucks east onto Panel 2: the war **already stitched, in advance**, as people expected: missiles crossing a sea between two coasts' cities; on "war" (57.00) `HERE COMES THE NUCLEAR WAR · AS ANYONE COULD SEE` |
| They were right about the fire, right about the fallout, right about the dead (58.58) | they weren't wrong about the dangers: a hydrogen bomb flattening and burning a city, dying of radiation, missiles past every defence | three beats along the stitched war, a tag on each: `THE FIRE` (flames on a city, "fire" 59.92), `THE FALLOUT` (grey French knots drifting down, 61.20), `THE DEAD` (in the lower border, small grey figures lying still, as the Bayeux border keeps its dead, 63.74); sober and distant |
| They were only wrong about one thing: what we'd decide instead (65.42) | they were wrong about humanity's ability to decide not to die | close on the stitched WAR: on "decide" (69.62) a needle slides under the first stitch of the W and lifts it: **the unpicking begins** |
| Now they race to build AI smarter than us. Build it, and we die (71.80) | the restatement: machines that think faster and better than humanity; if anyone builds it, everyone dies (Intro, Ch. 14); the companies racing (Ch. 12) | cut east to **the last panel on its frame** before the great east window, still in grey light: the designer's ink plan, half-stitched figures racing on horseback toward a vast shape only drawn in ink, labelled `IT`; `HERE THEY RACE TO BUILD AN AI SMARTER THAN US` in ink on "race" (72.64); on "Build it" (75.86) the inked thesis across the top, `IF ANYONE BUILDS IT, EVERYONE DIES` |
| But nobody's built it yet, and we still get to decide (79.16) | the Intro: superintelligence doesn't exist yet; humanity could still decide not to build it | macro on `IT`: only ink, not one stitch, on "built" (80.66); the museum label (unfinished; nobody has built it; a drawing can still be changed); on "decide" (83.88) the needle threaded with gold, parked in the linen beside the IF |
| Where there's life, there's hope (87.06) | Ch. 14's title and last line; the Intro's last line (No. 01's whisper, now sung by both) | organ and strings: back on Panel 2 in a wider frame; the hall brighter |
| Where there's breath, there's a choice (90.62) | the song's line; the Intro: it isn't built yet; humanity only needs awareness and the will to live | the needle at the stitched war: the unpicking gathers pace |
| We can un-write a fate already written (94.26) | they worked to un-write a fate already written; "So, how do we un-write our fate?" | **the unpicking in full** (time-lapse, many needles): the war's threads drawn out motif by motif, leaving needle holes and the ink line; in their place, the work: `HERE THEY TALK FOR FORTY YEARS` (negotiators at a table), `HERE THEY SIGN`, `HERE THEY COUNT EACH OTHER'S MISSILES`, `HERE A HOTLINE IS STRUNG` (one thread between the two capitals); `HERE THEY UN-WRITE A FATE ALREADY WRITTEN` on "un-write" (94.72) |
| If we lift up our voice (97.64) | many people saying it with one voice helps, though voices alone didn't prevent nuclear war | the people stitched along the panel's lower register raise their hands on "voice" (99.32) |
| Where there's life, there's hope (100.38) | | `AND THERE WAS NO NUCLEAR WAR` stitched in gold |
| It's not over, it's not done (103.84) | it isn't too late for humanity to stop in its tracks | the museum label: unpicked by decades of work; the same can be done for AI |
| Rise to the occasion, humanity (107.96) | Closing Words, the true last prayer; Ch. 13's parable (humanity rose to the occasion and stayed free) | the camera pulls back along the hall from the unpicked panel; **THE DAWN steps**: the sun's first edge, a gold line across the floor |
| And win (114.18) | "win" = survive, by not building it | held: the needle holes catch the new light |
| Cuban Missile Crisis, a sub with a nuke: three officers had to agree (121.66) | during the crisis a U.S. ship dropped depth charges to make B-59 surface; it thought a general war had started; its nuclear torpedo needed the unanimous vote of three officers (outside: 27 October 1962) | Panel 3: Bayeux sea bands; a destroyer dropping stitched depth charges (ash bursts) on "Crisis," (122.92); below, the submarine in cutaway, its inside in madder-red wool; its torpedo and warhead on "nuke:" (124.88); three officers, and on "three" (125.48) `HERE THREE OFFICERS MUST ALL AGREE TO FIRE` |
| Two said "launch." One said "no." One voice, and here we still can be (128.46) | one officer dissented (the book names him; on screen he's "the officer who said no"); none of the close calls escalated | a scroll stitches out from each officer on its word: `LAUNCH` and `LAUNCH` on "launch." (129.06), `NO` on "no." (130.76) as the third raises his hand; **the frame holds on the raised hand**; `AND NOBODY FIRED`; on "here we still can be" (132.30) the camera pulls back along the hall past every later panel (everything after exists because of it); **THE DAWN steps**: a shaft through the first south window |
| Wouldn't it be silly if nobody wanted to die (135.24) | the last section: elected officials who see the danger but can't say so; "Wouldn't it be silly…" | Panel 5, the front: a long row of little stitched houses, one person in each window, each with a scroll `IS IT ONLY ME?`; `HERE EACH THINKS THEY ARE THE ONLY ONE` |
| But everybody thought they were alone, so nobody would try? (141.38) | the hidden consensus (the book means decision-makers; the polls support the wider version) | the camera arcs round the edge of the cloth (here the hanging crosses the hall on a beam, so its back can be seen) to **the back**: knots, and from every house to the next, travelling threads: **one thread**, on "alone," (143.20) |
| Twenty twenty-six: over a thousand building AI signed their names (148.68) | outside, verified (lyrics.md): on 28 July 2026 over 1,100 employees of frontier AI companies signed a public letter | the front again: signatures stitched one after another in many colours, faster and faster to a thousand (illegible scribbles, never real names); `HERE OVER A THOUSAND WHO BUILD AI SIGN THEIR NAMES` on "thousand" (150.56) |
| Asking for a way to slow it down. They're worried just the same (155.56) | the letter asks for an international effort to build the means to pace AI development, and warns of a real risk of losing understanding and control | the label (the polls, the officials, the letter); the signatures' threads run on to the houses |
| You're not alone! (161.06) | the polls; officials who agree in private; believe a quarter and know the others do | **THE DAWN steps: the sun shines through the linen from behind**, and every travelling thread on the back shows through the cloth as a shadow joining every house and every signature; on "alone!" (161.86) `THEY WERE NOT ALONE` in gold |
| Where there's life, there's hope (163.16) | | Panel 6 in warm daylight: the people leave their houses |
| Where there's breath, there's a choice (166.68) | | a procession of everyone forms (moms and dads, soldiers and police, children, old people, the signers), the stitched flipbook walking east as the camera trucks with it |
| We can un-write a fate already written (170.26) | how do we un-write our fate? | `HERE THEY FIND EACH OTHER`; the procession's scrolls |
| If we lift up our voice (173.64) | if many people in many countries say with one voice that they'd rather not die to a superintelligence and would prefer a treaty | the scrolls rise on "voice" (175.28): `WE'D RATHER NOT DIE OF THIS`, `NOBODY BUILDS IT`, `A TREATY, PLEASE`; `HERE THEY LIFT UP THEIR VOICE` |
| Where there's life, there's hope (176.34) | | the label: voices make it easier for leaders to act |
| It's not over, it's not done (179.72) | not too late | the procession's head reaches the working edge, where the stitching is still going on |
| Rise to the occasion, humanity (183.82) | Ch. 13: humanity rose to the occasion and stayed free | the hall wide in morning sun, the procession along the hanging |
| And win (189.98) | | cut on "win" |
| And when you've spoken up and done all you can do (191.00) | write your representatives, vote, march, talk; "once you have done all you can do" | Panel 7's first vignette: a figure posting a letter, a figure at a ballot box, two talking: `HERE THEY SPEAK UP, WRITE AND VOTE`; its last stitch on "done" (192.38) |
| Live well! (194.90) | "Live life well." | the drums in double time: `AND THEN THEY LIVE WELL` in gold on "well!" (195.30) |
| Bathe the children, read the books, play some tennis, teach, and sing (196.56) | C. S. Lewis's list (bathing the children, reading, playing tennis, teaching, listening to music; the song sings instead of listens) | a vignette per phrase, whipping along the cloth on the beat, each stitched in time-lapse as it's sung: `HERE THEY BATHE THE CHILDREN` (196.56), `HERE THEY READ` (198.24), `HERE THEY PLAY TENNIS` (a rally in the stitched flipbook, 199.82), `HERE ONE TEACHES` (201.14), `HERE THEY SING` (201.96) |
| Laugh with friends across the table, over a pint and a game of darts (203.22) | Lewis: chatting to friends over a pint and a game of darts | the pub table: pints, laughing faces, and a dart thudding into a stitched dartboard on "darts" (208.66): `HERE THEY LAUGH OVER A PINT AND A GAME OF DARTS` |
| Let what comes find us doing human things (209.92) | Lewis: let the bomb, when it comes, find us doing sensible and human things (the song means whatever comes) | the pull back along all the vignettes in full sun (among them, No. 17's people from the windows: a child doing homework, two people dancing in a kitchen, an old man and his cat): `HERE IT FINDS THEM DOING HUMAN THINGS` |
| Not huddled, frightened, in the dark (213.92) | Lewis: not huddled together like frightened sheep; the book's gloss: cowering doesn't help (not denial) | the lower border: a huddle of sheep in dark wool in a shadowed stretch, the people walking past in the sun; the label (Lewis, 1948, and the gloss) |
| May we be wrong, all of us who warned (218.32) | Closing Words: asked whether they feel vindicated, the authors pray to be wrong | the a cappella choir; stillness: the **sampler** in its glazed frame between two windows, its verse cross-stitched line by line as it's sung (the alphabet row and the strawberry border already there) |
| And shamed for how wrong we were (222.02) | "shamed for how incredibly wrong we were" | the next line stitched |
| Fade away, forgotten (226.20) | "fade into irrelevance and be forgotten" (the lyric drops "except as an example of how not to think") | years pass in a few seconds: the sun's patch swings across the sampler day after day, its colours bleach to the faded tones, dust gathers on the glass |
| And may humanity live happily ever after (229.58) | Closing Words | the sampler's last motif, a little house with a family and trees; `WROUGHT BY ALL OF US WHO WARNED`; the label: "Its colours have faded in the sun, as its makers hoped" |
| But we will not put our last hope in doing nothing. (236.36) | Closing Words: "we will not put our last faith and hope in doing nothing" | snap back to now (the dawn): macro on the last panel's linen; on "not" (236.80) the gold-threaded needle pierces the linen; on "nothing." (238.52) the thread drawn taut: the first stitch of the gold IF |
| Where there's life, there's hope! (241.86) | the hook: everything the show has argued | the key change: the wide of the hall in full morning sun, every panel lit, the borders' gold thread shining end to end |
| Where there's breath, there's a choice! (244.92) | the choice is collective (a treaty), not a lifestyle | the last panel: the gold IF couched in time-lapse |
| We can un-write a fate already written (249.06) | the proof | the 1952 needle holes in full sun (callback), then the last panel's inked race |
| If we lift up our voice! (252.50) | | every stitched person along the chronicle raises a hand, panel after panel |
| Where there's life, there's hope! (255.24) | | the borders' callbacks lit in the sun (decorative) |
| It's not over, it's not done! (258.58) | it isn't too late; the argument stands | the thesis stitched in walnut wool, letter by letter, `IF ANYONE BUILDS IT, EVERYONE DIES`, never struck through; the `IT` still only ink |
| Rise to the occasion, humanity (262.72) | Closing Words, the true last prayer | **the sun rises in the east window behind the frame**; the linen glows; the gold IF finished and blazing; the stitched sun on the panel's horizon lines up with the real one |
| And win! (272.40) | "win" = survive, by not building it | the camera rises off the frame; `THE REST IS NOT STITCHED YET` |
| And win. (280.92) (whispered) | Closing Words: the last word is a task, not a comfort | one piano chord: **the sun clears the sill**; the needle rests in the linen with its gold tail; the end card |

## Shot list (aligned starts, `public/timing/where-theres-life.json`)

### INTRO · 0–16.73 · A (the hall before sunrise)
- 0–≈7 (solo grand piano, rubato): grey pre-dawn. Low over the oak floor at the west end, looking down the long hall: the great east window far off with the faintest warm line on the horizon (the film's first image: a hairline of dawn), the slate frame (E's) a silhouette against it, a needle's glint. Dust hangs still in the grey.
- ≈7–8 (the piano's low swell): the camera rises past the museum's **title board** (D's label, `SHARED.title`: WHERE THERE'S LIFE · An embroidery · times the world was sure it was finished, and it wasn't), legible ≥ 2.5 s.
- ≈11–16.73: a slow glide along the hanging in cool light: the Bayeux idiom readable (figures, horses and boats of the generic chronicle, the borders' beasts), the captions dim, the cloth's sag between its tapes. Ease to Panel 4 (1972) for v1.

### V1 · 16.73–44.62 · A (Panel 4, 1972: the fall)
- 17.20 "Nineteen seventy-two,": the panel square-on, still cool: a stitched airliner in a sky of laid-and-couched cloud; 20.36 "tore": its outline threads part, ends curling, the tail section coming away (no fire, no blast); 22.28 "sky".
- 24.62 "A flight attendant fell six miles.": the fuselage falls down the cloth (the stitched flipbook of the fall, the camera tilting with it), `HERE A FLIGHT ATTENDANT FALLS SIX MILES`; 29.36 "she'll die": the verdict tag `EASY CALL: SHE'LL DIE` stitches itself beside it.
- 31.94 "Easy call.": hold on the tag; 33.46 "lived.": `SHE LIVED` in gold beside the tag and `AND LIVES` under the fall; **THE DAWN, step 1**: the first warm light on the horizon through the windows; 34.34 "Walked": the stitched flipbook of her walking with a stick along the lower register; 35.04 "limp".
- 38.62 "All who are among the living have hope, the old book says": the lower border: a living dog trotting past a dead lion on "living" (40.34); the museum label (`SHARED.panels.fall.label` and the border's); 43.74 "says": hold to the cut.

### V2 · 44.62–71.67 · B (Panels 1 and 2: the second sun; the war stitched in advance)
- The band enters at ≈45.0. 45.46 "Nineteen fifty-two,": Panel 1, `HERE TWO BOMBS END A WAR` (1945); 47.84 "H-bomb"; 48.76 "second sun": the second sun, bigger, in weld and ash wool, its cloud rising; the ship's watchers shading their eyes, `THESE MEN WONDER AT A SECOND SUN`; 50.40 "shore".
- 52.82 "Anyone could see it coming:": truck east onto Panel 2, the war stitched in advance; 57.00 "war": `HERE COMES THE NUCLEAR WAR · AS ANYONE COULD SEE`.
- 58.58: `THE FIRE` 59.92, `THE FALLOUT` 61.20, `THE DEAD` 63.74: three beats along the war.
- 65.42 "They were only wrong about one thing": close on the stitched WAR; 69.62 "decide": a needle lifts its first stitch.

### AI · 71.67–86.94 · E (the last panel: nobody's built it yet)
- 71.80 "Now they race to build AI smarter than us.": cut east: the last panel on its frame before the great east window, grey light; the inked plan: half-stitched racers on horseback toward a vast shape only drawn in ink; 72.64 "race": `HERE THEY RACE TO BUILD AN AI SMARTER THAN US` (ink); 73.76 "AI": the inked `IT`; 75.86 "Build it, and we die": the inked thesis across the top; 77.52 "die".
- 79.16 "But nobody's built it yet,": macro on `IT`, ink and not one stitch (80.66 "built"); the label (`SHARED.panels.last.label`); 83.88 "decide": the gold-threaded needle beside the IF. Hold through the narrator's held "decide" to the chorus.

### CH1 · 86.94–121.54 · B (un-write a fate already written)
- Organ and strings; the pickup lands "life" on the downbeat (87.92). 87.06 "Where there's life, there's hope": back to Panel 2, wider; the hall a little brighter.
- 90.62 "Where there's breath, there's a choice": the needle at the war; the unpicking gathers pace.
- 94.26 "We can un-write a fate already written": 94.72 "un-write": **the unpicking in full** (time-lapse, many needles): threads drawn out motif by motif, needle holes and the ink line left; the work stitched in their place: talks, signing, inspectors, the hotline; `HERE THEY UN-WRITE A FATE ALREADY WRITTEN`.
- 97.64 "If we lift up our voice": 99.32 "voice": hands raised along the lower register.
- 100.38 "Where there's life, there's hope": `AND THERE WAS NO NUCLEAR WAR` in gold.
- 103.84 "It's not over, it's not done": the label (`SHARED.panels.war.label`), held legible.
- 107.96 "Rise to the occasion,": 107.96 "Rise": the pull back along the hall; **THE DAWN, step 2**: the sun's first edge, a gold line across the floor; 111.10 "humanity" held.
- 114.18 "And win": 114.54 "win" held; the needle holes catch the new light; the band stops dead (≈119.5–121.7) and the cut to v3 comes out of the silence.

### V3 · 121.54–135.12 · C (Panel 3, 1962: B-59)
- 121.66 "Cuban Missile Crisis,": Panel 3 (the label dates it, 27 October 1962); 122.92 "Crisis,": depth charges fall; 124.88 "nuke:": the torpedo and its warhead inside the sub's madder-red cutaway; 125.48 "three officers": `HERE THREE OFFICERS MUST ALL AGREE TO FIRE`; 127.06 "agree".
- 128.46 "Two said "launch."": 129.06 two scrolls `LAUNCH`, `LAUNCH`; 130.76 "no.": `NO` and the raised hand; **hold on the hand** ≥ 1.5 s; `AND NOBODY FIRED`; 132.30 "here we still can be": the pull back along the hall past every later panel; **THE DAWN, step 3**: a shaft through the first south window; 133.76 "be".

### ALONE · 135.12–163.04 · C (Panel 5: not alone)
- 135.24 "Wouldn't it be silly if nobody wanted to die": the front: the row of little houses, one person in each window, `IS IT ONLY ME?` over each; `HERE EACH THINKS THEY ARE THE ONLY ONE`; 136.08 "silly".
- 141.38 "But everybody thought they were alone,": 143.20 "alone,": the arc round the edge of the cloth to **the back**: one thread joining them all; 146.58 "try?".
- 148.68 "Twenty twenty-six: over a thousand building AI signed their names": the band drops out (≈149–155.5); the front again, the signatures stitching faster and faster; 150.56 "thousand": `HERE OVER A THOUSAND WHO BUILD AI SIGN THEIR NAMES`; 152.94 "signed".
- 155.56 "Asking for a way to slow it down.": the label (`SHARED.panels.alone.label`), held legible; 158.90 "worried".
- 161.06 "You're not alone!": **THE DAWN, step 4**: the sun shines through the linen from behind; every thread on the back shows through as a shadow joining every house and every signature; 161.86 "alone!": `THEY WERE NOT ALONE` in gold.

### CH2 · 163.04–190.88 · C (Panel 6: the procession)
- The choir joins; the band drops out ≈165–173.8 and returns on "If we lift up our voice". 163.16 "Where there's life, there's hope": warm daylight; the people leave their houses.
- 166.68 "Where there's breath, there's a choice": the procession forms, the stitched flipbook walking east with the camera.
- 170.26 "We can un-write a fate already written": `HERE THEY FIND EACH OTHER`.
- 173.64 "If we lift up our voice": 175.28 "voice": the scrolls rise (`WE'D RATHER NOT DIE OF THIS`, `NOBODY BUILDS IT`, `A TREATY, PLEASE`); `HERE THEY LIFT UP THEIR VOICE`.
- 176.34 "Where there's life, there's hope": the label (`SHARED.panels.voices.label`).
- 179.72 "It's not over, it's not done": the procession's head reaches the working edge.
- 183.82 "Rise to the occasion, humanity": the hall wide in morning sun, the procession along the hanging.
- 189.98 "And win": 190.36 "win": cut.

### BRIDGE · 190.88–216.72 · D (Panel 7: live well)
- Drums, the double-time groove from ≈191. 191.00 "And when you've spoken up and done all you can do": `HERE THEY SPEAK UP, WRITE AND VOTE` (a letter posted, a ballot cast, two talking); 192.38 "done": its last stitch.
- 194.90 "Live well!": 195.30 "well!": `AND THEN THEY LIVE WELL` in gold; the double-time groove.
- 196.56: the vignettes on the beat, each stitched in time-lapse as it's sung: 196.56 bath time, 198.24 reading, 199.82 tennis (a rally in the flipbook), 201.14 teaching, 201.96 singing.
- 203.22 "Laugh with friends across the table,": the pub table, pints, laughter; 208.66 "darts": the dart thuds into the board.
- 209.92 "Let what comes find us doing human things": the pull back along every vignette (No. 17's people from the windows among them), `HERE IT FINDS THEM DOING HUMAN THINGS`; 212.08 "human".
- 213.92 "Not huddled, frightened, in the dark": the frightened sheep in the shadowed border, the people passing in the sun; the label (`SHARED.panels.life.label`); the groove stops at ≈214.

### PRAYER · 216.72–240.10 · D (the sampler; the needle)
- The choir a cappella (the band silent to ≈227). 218.32 "May we be wrong, all of us who warned": stillness; the sampler in its frame between two windows, the verse cross-stitched line by line as it's sung (the lyric `mode: 'quiet'`).
- 222.02 "And shamed for how wrong we were": the next line.
- 226.20 "Fade away, forgotten": 226.20 "Fade": years pass in seconds, the sun's patch swinging across, the colours bleaching, dust on the glass; 227.94 "forgotten".
- 229.58 "And may humanity live happily ever after": the last motif, the little house; `WROUGHT BY ALL OF US WHO WARNED`; the label (`SHARED.panels.sampler.label`); 233.76 "after".
- 236.36 "But we will not put our last hope in doing nothing." (spoken over the held choir chord): snap back to now, macro on the last panel's linen; 236.80 "not": the gold-threaded needle pierces the linen; 238.52 "nothing.": the thread drawn taut; **≈239.0 the key change's full-band hit** lands while the prayer section still holds the screen (to 240.10, the grid's downbeat): the gold thread snaps taut on it, and the light floods.

### FINAL · 240.10–280.75 · E (full morning; the gold IF)
- The key change's full-band hit at ≈239.0, the voices from 241.86. 241.86 "Where there's life, there's hope!": the wide of the hall in full sun, every panel lit, the borders' gold thread shining end to end.
- 244.92 "Where there's breath, there's a choice!": the gold IF couched in time-lapse (the band drops out from ≈244 to ≈250: stillness, close).
- 249.06 "We can un-write a fate already written": the 1952 needle holes in full sun, then the inked race.
- 252.50 "If we lift up our voice!": every stitched person raising a hand, panel after panel; 254.58 "voice!".
- 255.24 "Where there's life, there's hope!": the borders' callbacks lit in the sun.
- 258.58 "It's not over, it's not done!": the thesis stitched in walnut wool, letter by letter, never struck through, the `IT` still only ink.
- 262.72 "Rise to the occasion, humanity": 262.72 "Rise": the sun rises in the east window behind the frame; the linen glows; 266.04 "humanity" (held): the gold IF finished and blazing, the stitched sun lining up with the real one.
- 272.40 "And win!": 273.38 "win!" (held to ≈276): the camera rises off the frame; `THE REST IS NOT STITCHED YET`.

### OUTRO · 280.75–291.57 · E (the sun over the sill)
- 280.92 "And win." (whispered over one soft piano chord): **the sun clears the sill**; the needle rests in the linen with its gold tail.
- ≈286.6–291.57: the end card (`SHARED.endCard`: NOBODY HAS BUILT IT YET. / WE STILL GET TO DECIDE. / IfAnyoneBuildsIt.com/act / the title), legible for at least 4.5 s to the last frame, in full sun. No credits. Never dark.

## Don'ts

All of the brief's Don'ts apply. The short version:
- **Hope never reads as "it'll probably be fine" or "maybe the book is wrong".** The thesis is stitched in full and never struck through; the IF is what's lit. The prayer to be wrong is followed at once by the refusal to bet on doing nothing.
- **Vulović's survival is not a model for humanity's** (hers came unasked). Keep it tender: no blast close-up, no fire, no bodies, no triumph. The plane parts in the sky as threads parting, and the fuselage falls through stitched cloud. Don't add the disputed alternative account.
- **B-59 is not "a lone hero will save us".** Show the rule (all three must agree) and the decades of systematic work in the next panel. The officer is a role ("the officer who said no"), as the director asked.
- **The Lewis bridge isn't fatalism or denial.** It comes after "spoken up and done all you can do" (the first vignette is speaking, writing and voting), and the label says he wasn't calling the danger unreal.
- **No real living people.** The authors are never shown or named (the sampler is "all of us who warned"). The letter's signatures are illegible stitched scribbles, never real names. No world leaders, no company names or logos. Vulović, Arkhipov and Lewis are historical: stylized stitched figures, never likenesses; the officer is unnamed on screen; Lewis is named only in the label.
- **The 1952 bomb is the real subject here**, and may appear as a distant, silent second sun with observers on a ship far off, never a glamorous fireball and never a stand-in for AI. The atoll's people had been moved away: no islanders in the panel.
- **The nuclear war is never shown happening.** It's the fate stitched in advance (fire, fallout and the dead as sober Bayeux-idiom motifs), and it's unpicked.
- **"Win" never means winning the AI race.**
- **No church imagery** (no stained glass, altars, haloes, crosses, pews or cathedral arches); the hall is civic, its windows plain sash. The sampler's verse is a heartfelt wish, not scripture. Ecclesiastes is quoted as old wisdom in a museum label.
- **Leave out:** the journalists section, the advice to reluctant politicians, the boycott footnote, the rocket analogy, the citizen action list (No. 18's; here only "speak up, write, vote" and the end card's link).
- **No Cherenkov blue in the dawn, and don't end dark.** The last image is the sun over the sill behind the gold IF.
- **No hands in shot.** The stitching happens in time-lapse, with the needle at the working edge.
- No credits in the film.
