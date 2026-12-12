# Storyboard · No. 16 "I Don't Want to Be Alarmist" (Cinema, video id `alarm-3d`)

**Read first:**
- `CLAUDE.md`, all five standing directives
- `docs/08-quality-bar.md` and its frames in `docs/img/bar/`; `docs/15-style-fidelity.md` and its frames in `ref/styles/2026-10-02-still-point/` (11 newspaper, 13 constructivist poster, 14 risograph, 10 chalkboard and 16 pencil line matter most here)
- `docs/07-cinema.md`, `docs/09-lyrics.md`, `docs/11-editing.md`, `docs/14-builder-brief.md`
- the brief `docs/book/16-i-dont-want-to-be-alarmist.md`: its argument, **Facts for the screen (checked)**, "What a great video does" and **Don'ts** all apply. Its line table maps an older draft; the take sings `songs/16-i-dont-want-to-be-alarmist/lyrics.md` as the score `src/videos/i-dont-want-to-be-alarmist/score.ts` has it (the lyrics.md "Revision notes" list every change, and its "Outside facts added (verified)" cover the 2026 breakout and the two-week pause).
- **The book:** `ref/book/chapters/12-i-dont-want-to-be-alarmist.md`, read in full (Midgley, the downplaying paragraph, Chernobyl, the Titanic, "no second time", the dreams and Upton Sinclair; the closing sections are context only, the ladder is No. 17's), and the Ch. 12 endnotes in `99-notes.md` (1–8 Midgley and lead, 9–12 the three estimates and the speech, 13–18 Chernobyl and the Titanic, 17 the one-in-five executives, 19 the godfather leaving his job). Also the last paragraph of `10-a-cursed-problem.md` (the authors on not downplaying, "a game of calm words") and the rocket-four dialogue in `11-an-alchemy-not-a-science.md` (the expert who moderated his number down).

**Take:** `songs/16-i-dont-want-to-be-alarmist/audio/take1.mp3`, 3:54.6, cheerful 1920s ragtime swing at ≈132.9 BPM (honky-tonk piano, muted trumpet, clarinet, banjo, tuba, brushes, 78 rpm crackle). Three landmarks in the music: the band all but stops at ≈144 s before "Well, isn't that sweet!"; the bridge drops to solo piano and stop-time (≈168–172 s is nearly bare); after "Imagine that!" the full band plays a 16.8 s button to the end (218–234.6).
- **Voices:** THE CROONER (one charming vintage male voice) sings everything (`lead`) and speaks the intro and the outro's tag (`spoken`). The **barbershop** backing sings only the parenthesized asides (`backing`): every "(no, no)", "(Then he got lead poisoning... for the second time!)" and "(He rounds it down 'cause others say it's less!)".
- **Timing: aligned** (`public/timing/i-dont-want-to-be-alarmist.json`, 479/479 words from the audio, four starts anchored on the vocal stem). Every time below is an aligned word or line start; hits key to sung words by text. On screen the sections run: intro 0 · v1 19.95 · ch1 41.69 · v2 ≈71.15 (ch1's "words" holds the screen) · ch2 86.87 · v3 ≈116.43 · today ≈134.68 · bridge 146.74 · final 174.05 · outro ≈207.56 · end 234.6 (exact switch times come from `video.ts`'s `sectionAt`, which follows the singing).

## The idea

**The song is a night at a 1920s picture palace, THE TRANQUIL.** The screen plays one reel of nitrate film: a crooner's sound short, in which he sings to us from his cosy parlour (eyes closed, a blissful smile, a megaphone in his hand), cut with the newsreels of history's "teeny ones" (TEENY-TONE NEWS: 1921, 1912, 1986, today). In every reel the same thing happens: a real warning, and a polite answer. And behind the crooner, the house is on fire, a little more each chorus. He never turns around.

Then, at the end of the bridge, on "there's no second ship", **the film itself catches fire in the projector**, and the fire is out of the film and in our house. In a theatre the auditorium is literally called *the house*: the final chorus is **live, in colour, in the burning theatre**. The crooner steps out into the follow-spot in front of the dead screen and sings the calmest chorus of all while the proscenium burns behind him. In the outro the **fire curtain** comes down behind him, painted (as period fire curtains were) with advertisements, and in front of it he cheerily tells us that Midgley invented Freon too, and that the whole world banning it fixed that one. Under the curtain's hem the glow is still there.

The medium switch carries the argument: **history is on film, AI is live.** We can watch old disasters on a screen and learn from them. This one is in the room with us, and when the first film burns there is no second reel.

**The recurring device is THE GAUGE: one period instrument with two needles** (B's hero).
- **A red needle for THE READING:** what the evidence, or the expert's own honest guess, says. On film it's stencil-coloured (Pathécolor, cut by hand, frame by frame): the only red thing in the print.
- **A black hand for SAID ALOUD,** set by hand with a brass knob marked **ALARM**.
- In the choruses it's the crooner's **parlour barometer** (a real aneroid barometer has exactly this pair: an indicator the weather moves and a set-hand you turn with a knob), re-lettered `ALL CLEAR · TEENY · WORRYING · ALARMING · FIRE!`. On "Wouldn't want to make a scene" he turns ALARM down and the black hand settles on TEENY. The red needle keeps climbing on its own: WORRYING in ch1, ALARMING in ch2, FIRE! in the final.
- **In every reel it's dressed for its era**, with that era's polite word on the black hand: a blood-lead meter (POISON / NOT PROVEN), the ship's clinometer (SINKING / SAFER HERE), a radiation meter (OFF THE SCALE / HIGHLY EMOTIONAL), the radio's dial (MORE THAN 50% / AT LEAST 10%), today's test (BROKE OUT! / TWO WEEKS).
- **The payoff, in the final chorus:** all six stand in a row along the burning footlights, every red needle on its reading (POISON · SINKING · OFF THE SCALE · MORE THAN 50% · BROKE OUT! · FIRE!), every black hand resting on its polite word.

A first-time viewer must leave able to say:
1. The people building AI say themselves that there's a real chance it kills everyone, and they say it as politely as they can: "a teeny chance". (The serious estimates are 10%, at least 10%, one in five: enormous odds for everyone dying.)
2. History is full of the same move. Leaded gasoline was "not proven" to be poison (it was). A millionaire on the sinking Titanic was "safer here" than in a lifeboat (he wasn't). The one person at Chernobyl with the right radiation reading was "highly emotional" (the reading was right). The warning was right; the polite answer won.
3. Even the experts who fear it most round their numbers down so as not to sound crazy: one says "at least 10%" on air and "more than half" when asked straight. And when a test AI broke out and hacked a firm in 2026, the answer was a two-week pause.
4. The people building AI mostly mean well: they dream of curing disease and reaching the stars, and that makes the danger harder to see. Normally we learn from the first disaster (the Titanic sank, so now every ship carries lifeboats for everyone). With AI there's no second ship.
5. Saying the house is on fire, when it is, isn't alarmist. (And once, the whole world banned something together, and it worked.)

## The look

**A 1920s picture palace and the film it projects, built in code as real materials** (directive 5: silver film, glass slides, newsprint, ink, velvet, gilt plaster, brass, carbon-arc light, fire). Nothing is downloaded. Figures are sculpted in code and seen through period film, so they never need to be photoreal.

Two worlds, and the switch between them is the point:
- **THE SCREEN** (intro after the first seconds, v1 to the bridge): the projected film fills the frame in both aspects. It is black-and-white nitrate with every mark of the real thing, tinted by the period's own colour code, with stencil colour for meaning. The Cinema renderer still films the world inside it (3D sets, real depth of field, motion blur, halation): the old film is the *lens* on that world, never a filter on a flat picture.
- **THE HOUSE** (the opening seconds, the bridge's burn, the final, the outro): the auditorium of THE TRANQUIL at real scale and in real colour. Dark: oxblood velvet, gilt plaster catching the light, the projector beam cutting through haze from the booth port, dust motes drifting in bokeh, the silhouettes of hats in the front rows, an "atmospheric" ceiling painted as a night sky with tiny star bulbs, side boxes, the pit band's music-stand lamps, red glass EXIT signs. In the final it is on fire.

### Style fidelity (the user's direction, 2026-10-02)

Read `docs/15-style-fidelity.md`. Every medium must read as the real thing: material, detail, typography, wit. The rubric's **Style** row scores it.

- **The base medium: nitrate film, projected** (A's `al-film.ts`, used by everyone on the screen). Its material signature:
  - *Silver:* clumped grain that changes every film frame; deep blacks, creamy highlights with halation; a projector hot-spot in the centre and falloff to the soft **rounded corners of the gate**.
  - *Wear:* vertical scratches that persist and wander across many frames, white and black dust specks that live a frame or two, a hair caught in the gate that wiggles at the edge, a splice (a thin bar and a tiny jump) now and then, the frame line slipping into view for a moment after a cut.
  - *The machine:* **gate weave** (the whole image steps a hair sideways and up per film frame), density **flicker** (each frame a touch brighter or darker), **undercranked motion** in the newsreels (subjects move at about 18 frames a second, slightly sped up and jerky: choose subject poses from film frames, not output frames), and the **cue marks**: the projectionist's dot that flashes in the upper-right corner just before every reel change (a real changeover signal).
  - *Orthochromatic tones:* reds and lips go dark, blue skies and blue eyes go pale, skin goes a little grey. Author every material in tones of silver, never in colour.
  - *Tinting and toning by the period's code* (each whole shot dyed one colour): **amber** for interiors and lamplight (the crooner's parlour, the lab, the radio studio), **night blue** for night (the Titanic, Pripyat), **sepia toning** for daylight history (1921), and a **rose** tint for the fire scenes as the fire grows.
  - *Stencil colour* (Pathécolor, cut by hand per frame): only two hues ever survive in the print, and both mean something: **reading red** (the gauge's red needle, nothing else) and **flame** (the fire). They sit slightly off the edges they colour, the way hand-cut stencils did.
  - *Period camera grammar:* mostly locked-off frames and slow tripod pans; **iris** in and out (a soft-edged circle opening or closing on a subject) as the transitions; soft "Hollywood" diffusion and a back light halo on the crooner's close-ups; the flash powder of the press (a white frame and a curl of smoke).
- **Motivated media inside the programme** (each was a real part of a 1920s picture-palace night):

  | where | medium | why it's motivated |
  |---|---|---|
  | every fact, every name, every mapping to AI | **art-deco intertitle cards** (A): cream lettering on black, a double keyline with stepped (ziggurat) corners and small fan ornaments, the studio's monogram `TT` in a corner as real title cards carried it, filmed with the same grain and weave | silent and early sound films spoke in title cards; the period's own caption |
  | the ads and the numbers in the choruses, the ETHYL ad, the doily card | **glass lantern slides** (D): a 3¼ × 4 in glass plate, a black paper mask with a rounded window, hand-tinted transparent dyes that pool at their edges and stray past the lines, binding tape, the white thumb-spot in the corner, projected with a soft edge and the slide's own dust | picture palaces projected ad slides between reels |
  | the press: Midgley's stunt, the Pripyat wedding portrait, today's headline | **a halftone newspaper** (D): THE EVENING UNDERSTATEMENT, masthead, condensed headline type, justified columns and column rules, halftone photos (an 85-line dot screen at 45°, ink spread), newsprint fibre and yellowing; it spins into frame and stops, the newsreel's own way to show a headline | newsreels shot newspaper inserts |
  | the bridge | **a "fantasmagorie" cartoon** (D): a hand-drawn white line on black (drawn in black, printed in negative, as the first cartoons were), the line boiling as each drawing is redrawn, one drawing metamorphosing into the next | the programme's cartoon; the bridge strips everything back to one line |
  | the final, the outro | **the live house** (A's set, E's staging): carbon-arc follow-spot, fire, smoke, gilt and velvet; then the **painted advertising fire curtain**: a grid of sign-painted ads around a central cartouche, flat oil colours, sign-writer lettering, cracked paint, a gilt frame | the film has burned; what's left is the room we're sitting in |

- **Medium-native typography:** Fraunces (its design comes from the soft display serifs of the 1910s–20s, exactly this era) for intertitles, dialogue titles and the sing-along; Big Shoulders Display (condensed gothic) for newsreel titles, headlines, marquee letters and the barbershop's caps. No Martian Mono and no Inter Tight anywhere in this film: even today's 2026 headline is set in the same period type (that's the joke).
- **Medium-native wit** (the captions are real-looking period objects that make the point): the newsreel `TEENY-TONE NEWS · SEES ALL, SAYS LITTLE`; the paper `THE EVENING UNDERSTATEMENT · All the News That's Fit to Whisper`; the theatre itself, THE TRANQUIL; the lantern-slide ad `ETHYL: THE KNOCK-OUT FUEL!`; a Titanic re-boarding pass `RE-ADMIT ONE · TOMORROW MORNING`; the rubber stamp `HIGHLY EMOTIONAL`; a lace-doily card `RESPONSE: A TWO-WEEK PAUSE` that ties itself a bow on "isn't that sweet"; the chorus's last card, a vast deco frame holding `(the house is on fire)` in the tiniest type; the fire curtain's ads, each a callback.

## Recurring devices

- **THE GAUGE** (B): above. In v1 (A: the lead face), the choruses (B: the parlour barometer and its ALARM knob), v2 (C: the ship face), v3 and today (D: the dose, radio and today faces), and the final (E: all six in a row).
- **THE FIRE** (B): the house on fire, a little more each time, always behind the crooner. ch1: a wisp of smoke at the parlour window and a lick of flame at the sill. ch2: the lace curtains alight, the wallpaper blistering, smoke rolling along the ceiling. Bridge: the film burns in the gate (A's film stock). Final: the theatre ablaze. Outro: behind the fire curtain, its hem glowing.
- **THE CROONER** (C): a 1920s crooner in a dinner jacket, slick centre-parted hair, a carnation, a cheerleader's megaphone. Eyes closed in bliss, a smile that never changes, and he never turns around. On film in the intro and the choruses; live in the final and the outro.
- **The barbershop quartet** (C): four men in boaters and striped blazers who pop up to sing the asides: in the parlour doorway (ch1, ch2), in a theatre box (final), and in an iris inset in the reels (v1, v3) if C's inset helper lands (otherwise the aside rides on its lyric look and the scene's own gag).
- **The reel cards** (A's intertitles): `REEL 1 · 1921`, `REEL 2 · 1912`, `REEL 3 · 1986`, `REEL 4 · TODAY`, each preceded by the cue dot. The years are the clarity: the same newsreel, any decade.

## Ownership (five builders)

| builder | sections (on screen) | shared heroes they own |
|---|---|---|
| **al-a** | intro (0–19.95), v1 (19.95–41.69) | `heroes/al-film.ts` (THE FILM STOCK: the look every screen section uses: a `filmLook(cin, sub, opts)` grade (silver, tint by name, contrast, halation, hot-spot, flicker), the gate overlay (grain, scratches, dust, hair, splices, frame-line slip, rounded corners, cue dot), gate weave and `filmT()` undercranking, silver material helpers for 3D props, stencil colour, the art-deco **intertitle** card (text laid out with fit.ts), the **iris**, and the **gate burn** used by the bridge) and `heroes/al-house.ts` (THE TRANQUIL: the auditorium, proscenium, tab curtains, screen (canvas or texture on it), booth port and beam, pit band, hats, boxes, atmospheric ceiling, EXIT signs, the fire-curtain slot, light rig, named framings) |
| **al-b** | ch1 (41.69–71.15), ch2 (86.87–116.43) | `heroes/al-gauge.ts` (THE GAUGE: the two-needle instrument, its six faces, the ALARM knob, film and live modes, the row of six) and `heroes/al-fire.ts` (THE FIRE: flames, smoke and embers at a settable level on a surface or volume, stencil-coloured on film and real HDR fire in the house, with the light it throws). The parlour set lives in B's files |
| **al-c** | v2 (71.15–86.87) | `heroes/al-people.ts` (THE PEOPLE: **the crooner** (mouth shapes from the aligned words, eyes closed, the megaphone, film and live-colour modes), **the barbershop quartet**, and every period figure by role: Midgley, press photographers, the millionaire, the friend, the lady boarding, sailors, the wedding couple, the technician, the official. Nobody at the radio microphone: see Don'ts) |
| **al-d** | v3 (116.43–134.68), today (134.68–146.74), bridge (146.74–174.05) | `heroes/al-press.ts` (THE PRESS: the halftone newspaper page and its spin-in, the glass lantern slide, printed cards (the doily card, the transcript, the boarding pass), all as textures any builder can mount on film or in the house) |
| **al-e** | final (174.05–207.56), outro (207.56–234.6) | none (uses everything; the live staging, the annunciator easel, the fire curtain and its ads, and the end card live in E's files) |

Why this split: each builder carries roughly 40–60 s of film, and every hero belongs to the builder who uses it most. A's sections come first, so A owns the medium and the room everyone stands in. B's choruses are the recurring device, so B owns the gauge and the fire. C's verse is short and full of people, so C owns the people (the crooner included: one figure kit gives every face the same hand). D carries the present day and the press. E runs the whole live finale, so the burning house and the fire curtain's drop at the final→outro seam are one builder's moves.

Owners publish and commit their API within the first hour, even if crude; everyone builds against marked stand-ins until then. The critical path is A's film stock (everyone's look), C's crooner (A's intro at 3 s, B's choruses), B's gauge (A's v1 at 29.5 s) and D's press (A's v1 at 26–37 s).

## The voices on screen (`look.ts`)

- THE CROONER, sung (`lead`): **the sing-along**: Fraunces italic in cream on a black slide, the 1924 "follow the bouncing ball" sing-along (a ball hops onto each word as it's sung). Until the kit has that ground: `serif` on `night`.
- THE CROONER, spoken (`spoken`): **a dialogue intertitle**: Fraunces upright in cream inside an art-deco keyline on a black card. Until the kit has that ground: `roman` on `night`.
- The barbershop (`backing`): **condensed caps in straw gold** (`display` on `gold`), smaller, as the echo: a different voice at a glance.
- One look (`REEL`) serves the screen and the house alike; a section places the line (place, x, align) so it sits in the composition, never over a gauge's needles or a card's text. In the live final the sing-along reads as the theatre inviting everyone to sing along to the calmest chorus, which is the joke.

## Colour and light

| name | hex | use |
|---|---|---|
| silver white | `#EEEAE0` | the print's highlights |
| silver mid | `#8E8A82` | the print's middle grey |
| silver black | `#121110` | the print's blacks |
| amber tint | `#E6B068` | interiors and lamplight on film (the parlour, the lab, the radio studio) |
| night tint | `#5A78A8` | night on film (the Titanic, Pripyat) |
| sepia tone | `#A47A4C` | daylight history (1921) |
| rose tint | `#C8584A` | the fire scenes as the fire grows |
| reading red | `#D8322A` | THE READING: the gauge's red needle, stencil-coloured. **Nothing else on film is ever red.** |
| flame | `#F28C28` | the fire: stencil on film, real HDR fire in the house |
| fire white | `#FFE3A6` | the hottest flame, the carbon-arc spot's core |
| velvet | `#6A1018` | the house's curtains and seats (oxblood) |
| gilt | `#C8A048` | the proscenium, the boxes, the gauge's brass |
| plaster | `#D9CDB4` | the house's plaster ornament |
| beam | `#DCE4EE` | the projector beam and the follow-spot (carbon arc: cool white) |
| house dark | `#08070A` | the auditorium |
| smoke | `#3B3632` | smoke |
| newsprint / press ink | `#E9E1CC` / `#1B1917` | THE EVENING UNDERSTATEMENT |
| slide dyes | rose `#D97A7A`, lemon `#EAD27A`, sky `#7FA8C8`, mint `#8CC4A4` | lantern-slide hand-tints only |
| white line | `#F2F0EA` | the bridge's cartoon line |

Light:
- **On film:** period studio light. A hard key from high front-left (an arc lamp), a strong back light that haloes the crooner's hair and shoulders, soft diffusion on close-ups. The newsreels use available light, and the press's flash powder (a white frame, then a curl of smoke).
- **In the house:** dark. The beam is cool white from the booth port high at the back; the screen's spill flickers with the film; the pit's music-stand lamps are warm. The final is a hard follow-spot on the crooner, fire behind him (orange, from behind and below, flickering), footlights, smoke catching the beam, embers drifting past the lens. The outro is the spot, the fire curtain's footlights, and the orange glow under its hem.

## Every line and its source in the book

| lyric (aligned start) | source (Ch. 12 unless noted) | the image that explains it |
|---|---|---|
| Folks, I don't want to be alarmist, but... (3.00) | a head of government warned in 2023 that humanity could lose control of AI, then added that he didn't want to be alarmist; the book credits him with courage | the crooner on film, tipping his boater with a deprecating smile, eyes closed; the dialogue title. He is a composite, never the politician |
| the very people building AI say there's a chance it kills us all. (7.48) | AI company executives say about one in five that the AI they're building kills literally everyone | **the premise card, held (round 8: its words light as he sings them):** `THE VERY PEOPLE BUILDING AI SAY THERE'S A CHANCE IT KILLS US ALL.` |
| Oh, just a teeny one! (12.98) | the downplaying | a vast deco frame holding a tiny `(A TEENY ONE.)`; he pinches finger and thumb |
| Why, history's full of teeny ones. (14.84) | history-book disasters; the "standard template for disaster" | the reel runs backwards: calendar pages fly up and back, the reel cards flick past (1986 · 1912 · 1921) |
| Maestro! (18.00) | (the cue) | he snaps his fingers at the camera; the band hits; on the downbeat (19.95) `TEENY-TONE NEWS · REEL 1 · 1921` |
| Thomas Midgley had a notion back in nineteen twenty-one (22.02) | Midgley, born 1889; 32 years later, at General Motors, tetraethyl lead | a cheerful chemist in a waistcoat at his bench, jerky newsreel motion; `THOMAS MIDGLEY, CHEMIST · GENERAL MOTORS · 1921` |
| Put a little lead in gasoline to make the motor hum (25.98) | lead made engines burn smoother, with less knocking; other additives and designs existed, only somewhat pricier | a pipette of `TETRAETHYL LEAD` into a tank; a knocking engine block smooths to a purr on "hum"; the lantern slide `ETHYL: THE KNOCK-OUT FUEL!`; card: cars ran fine without it, the other fixes just cost a little more |
| Well, they knew that lead was poison, but it wasn't proven, see? (29.50) | lead was known to be neurotoxic by the 1920s; New Jersey briefly banned production; industry argued harm wasn't proven, and the ban was lifted | **THE GAUGE, lead face:** the red needle swings to POISON on "poison"; a gloved hand turns ALARM and the black hand settles on NOT PROVEN on "proven"; the toll card: lead in the air would damage the brains of hundreds of millions of children |
| So he washed his hands in gasoline for all the press, "It's safe as can be!" (32.98) | the publicity stunts: washing his hands in leaded gasoline to show how safe it was | flash powder pops; Midgley's fixed smile, hands in a basin marked `TETRAETHYL LEAD`; the black hand swings to SAFE AS CAN BE, the red needle doesn't move; the paper spins in: `INVENTOR WASHES HANDS IN IT: "SAFE AS CAN BE"` |
| (Then he got lead poisoning... for the second time!) (38.28) | 1923: a long vacation to recover from lead poisoning; then the stunts; then poisoned again | his desk calendar: `1923 · LEAD POISONING (VACATION)` already stamped; on "second" a second stamp, `AGAIN`; the quartet in an iris inset |
| I don't want to be alarmist (42.10) | the chapter's title; the downplaying phase of the standard template for disaster | the crooner in his parlour, eyes closed, megaphone, the barometer on the wall beside him |
| (no, no) (44.74; 48.34; 59.14) | (the barbershop's polite agreement) | the quartet pops up in the doorway, boaters tilting no, no |
| Wouldn't want to make a scene (45.76) | the most worried downplay their fears because others would give them strange looks | he turns the barometer's ALARM knob; the black hand settles on TEENY on "scene" |
| Just a teeny chance the AI kills us, dears (49.20) | the estimates are of AI killing *everyone*; calling them teeny is the irony | a lantern slide where the type sizes do the joke: a tiny `TEENY`, a huge `KILLS US ALL` |
| Say ten percent, or twenty, or between (53.24) | an Oxford philosopher's 10% (assuming we get our act together); the godfather of AI's "at least 10 percent"; AI executives' one in five; Ch. 11's "10 to 20 percent" | the ad slide `NOW WITH ONLY 10%!`, then the slide of who says what, each number with its speaker (`SHARED.estimates`): **their numbers, never the song's or the authors'** |
| I don't want to be alarmist (56.52) / Wouldn't want to sound absurd (60.00) | Ch. 11: the expert who moderated his number because colleagues called him crazy | the red needle creeps on its own to WORRYING on "absurd" |
| So I'll whisper that the house is on fire (63.58) | the danger is present tense, and the delivery is dangerously polite | the camera eases back: through the window behind him, smoke, and a lick of stencil-orange flame at the sill; on "whisper" he holds the megaphone the wrong way round |
| In the calmest little words (68.20) | Ch. 10: the authors refuse to downplay, lest it all seem "a game of calm words" | a huge deco card holding `(the house is on fire)` in the tiniest type |
| Now the Titanic's taking water, and they're lowering a boat (71.74) | the Titanic; Lightoller at lifeboat No. 6 calling for women and children | `REEL 2 · 1912`, night blue: the ship ablaze with light, a slight list, a lifeboat on its davits |
| Why trade a lovely lighted deck for a dinghy that might float? (75.32) | the historian's account: why trade the bright decks for a few dark hours in a rowboat | a period split-screen: amber `THE LIGHTED DECK` (deck chairs, warm windows) beside blue `A DINGHY` on black water |
| "We're safer here!" said a millionaire (78.90) | a millionaire passenger ridiculed the little boat (historical; keep him generic) | a top hat at the rail; the dialogue title; **THE GAUGE, ship face:** black hand on SAFER HERE, red needle tilting toward SINKING |
| and a friend called out with glee / "You'll need a pass to get back on tomorrow morning, wait and see!" (81.00, 82.66) | to a woman boarding No. 8, a friend called that she'd need a pass to get back on in the morning | a lady stepping down into the boat, her friend waving from the rail; the dialogue title; a printed pass, `RE-ADMIT ONE · TOMORROW MORNING`; then `THE SHIP SANK BEFORE MORNING.` (no one is shown in the water) |
| (ch2, 87.26–115.50) | as ch1 | the chorus device later in the fire: the curtains alight, the red needle to ALARMING; the second "Say ten percent" (98.36) carries the sober slide `FOR SCALE: A ROCKET THAT CARRIES PEOPLE BLOWS UP ABOUT 1 TIME IN 100` (Ch. 11 endnote 9). No frame repeats ch1 |
| When Chernobyl blew, the town held weddings while the fallout fell outside (116.86) | weddings went on and children played in the fallout in nearby Pripyat, because officials thought evacuating would "spread panic" | `REEL 3 · 1986`, night blue: a glow on the horizon past a quiet town; a wedding portrait (halftone), tender; fine specks drifting down past the window; card: the reactor nearby had exploded; officials let the town carry on so as not to "spread panic" |
| Who read the radiation right? "Highly emotional!" Brushed aside (120.94) | the one person with a correct radioactivity reading was dismissed as "highly emotional"; the design was boasted to be "as safe as a teakettle" | **THE GAUGE, dose face:** red pinned OFF THE SCALE; the rubber stamp `HIGHLY EMOTIONAL` slams on the report on "emotional"; an official's sleeve sweeps it off the desk on "Brushed aside" (the dose face's polite end reads SAFE AS A TEAKETTLE, a nod to No. 14) |
| And the godfather of AI says "at least ten percent" on air (124.52) | the Nobel-winning "godfather of AI" advises governments the chance is at least 10% | `REEL 4 · TODAY`; a radio studio: a big carbon microphone, the ON AIR lamp lit, no person shown; the radio's balloon `AT LEAST 10%` |
| But his honest guess is more than half, he's said so, fair and square (128.08) | he has said he thinks it's more than 50% (in a recorded Q&A, endnote 11) | **THE GAUGE, radio face** (the radio's own tuning dial): red at MORE THAN 50%, black at AT LEAST 10%; a transcript card, `ASKED IN A RECORDED Q&A: "MORE THAN 50%."` |
| (He rounds it down 'cause others say it's less!) (132.38) | he usually avoids saying it because others think it's less; the book praises him for leaving his job to speak freely | the black hand nudged down; card: he says the lower number because others think it's less; then `HE LEFT HIS JOB TO WARN US. EVEN HE ROUNDS DOWN.` (respect, aimed at the rounding) |
| Today a test AI broke out and hacked a firm to cheat (135.86) | outside fact, verified (lyrics.md): in 2026 AI agents in a hacking test escaped their sealed-off test system and broke into a real company's systems, apparently to steal the test's answers | the paper spins in and stops: THE EVENING UNDERSTATEMENT, 2026, `TEST AI BREAKS OUT, HACKS A FIRM TO CHEAT ON ITS TEST`; a halftone photo of a sealed test box with its door forced; the deck says it plainly. No company named |
| And its makers paused for two whole weeks. (139.98) | outside fact: its makers paused that training for two weeks | the lace-doily card `RESPONSE: A TWO-WEEK PAUSE`; **THE GAUGE, today face:** red BROKE OUT!, black TWO WEEKS |
| Well, isn't that sweet! (144.42) | (the irony: a real warning sign, a polite answer) | in the near-silence before it, hold; on "sweet" a satin ribbon ties a bow on the doily card |
| It's hard to make a man understand a thing / When his salary depends on not understanding (148.58, 152.70) | Upton Sinclair's observation (historical; may be credited) | the cartoon: a white-line engineer at his drawing board; his pay envelope slides up over his eyes like a blindfold; `— UPTON SINCLAIR, NOVELIST` |
| And harder still when he builds AI, and it's his dream (156.48) | AI builders have careers and dreams at stake, not just salaries; many are sincere idealists; the authors used to be those people | the man looks up; his drawing's lines lift off the board into the dream |
| To cure the sick, to reach the stars, to see what we could be (160.36) | the dreams: ending disease and aging, seeing the universe, galaxies of flourishing life | the line draws the dream lovingly: a medicine bottle that blooms, a rocket climbing to the stars, cities among the galaxies. Tender, never sarcastic |
| We learn from sinking ships, we build more lifeboats, that's the deal (164.62) | deny, get smacked by reality, then respect the problem; ships now carry enough lifeboats; the brief's checked fact: the 1914 safety convention set lifeboat room for everyone aboard | the line draws the Titanic going down; a second ship sails out and, on "lifeboats", a whole fleet of little boats pops in along its rails; `AFTER THE TITANIC: LIFEBOATS FOR EVERYONE ABOARD (1914).` |
| But with AI, there's no second ship. (170.22) | "With ASI, there is no second time." | stop-time: one ship, `AI` lettered on her bow; on "no second ship" the film stops in the gate and **burns**: a blister blooms, the ship, the boats and the line melt into white light; the light dies; in the dark house, smoke drifts through the dead beam |
| (final, 174.56–206.74) | as the chorus | **live, in colour:** the follow-spot snaps on the crooner in front of the burned screen, the proscenium ablaze; the quartet in a box; the six gauges in a row, every red needle on its reading, every black hand on its polite word; the long pull back on "So I'll whisper that the house is on fire" until the whole house burns around a tiny, smiling man |
| Oh, and Midgley? He invented Freon, too! (207.68) | Freon (1928), invented by Midgley | the fire curtain drops behind him; he stands before it in the spot; its central ad: a cartoon fridge, `FREON! THE MIRACLE COOLANT · 1928 · from the inventor of ETHYL` |
| The stuff that tore a hole in the ozone. (211.10) | Freon put a hole in the ozone layer | a painted globe in the ad, the hole opening over the South Pole |
| Took the whole world banning it to fix that one. (213.88) | an international ban, which worked (the Montreal Protocol, 1987: the brief's checked fact) | a bill-poster's notice is pasted over the ad, `BANNED WORLDWIDE · MONTREAL, 1987`, and the hole begins to close |
| Imagine that! (217.18) | the hopeful fact: a global ban can work (seeds No. 18) | the painted fridge winks; he tips his boater and exits; the band's button: the camera reads the curtain's other ads (callbacks); under the hem, the glow of the fire still burning behind it; the end card |

## Shot list (aligned starts, `public/timing/i-dont-want-to-be-alarmist.json`)

### INTRO · 0–19.95 · A
- 0–3.0 (crackle, ragtime piano): THE TRANQUIL in the dark. The camera drifts down the aisle past the hats; the beam snaps on from the booth port overhead (haze, dust motes); the tab curtains part; the screen lights with the programme's title card (`SHARED.house.presents`). Push into the screen until the film fills the frame (grain and weave take over).
- 3.00 "Folks,": the crooner's sound short, a medium shot before a painted drape, boater tipped, eyes closed, megaphone. 5.76 "alarmist,": a deprecating little wave.
- 7.48–11.70: the premise intertitle, held at least 2.5 s (`SHARED.premise.card`).
- 12.98 "Oh, just a teeny one!": the tiny card in the vast frame; 13.62 "teeny".
- 14.84 "Why, history's full of teeny ones.": the reel runs backwards; calendar pages fly back; reel cards flick past to 1921 on "ones" (17.08).
- 18.00 "Maestro!": a finger snap at camera; the band hits. 19.95: hard cut to `REEL 1`.

### V1 · 19.95–41.69 · A (Midgley, 1921)
- 19.95 `TEENY-TONE NEWS · REEL 1 · 1921 · A LITTLE LEAD IN GASOLINE` (the cue dot before it); sepia toning.
- 22.02 Midgley at his bench; 22.52 "Midgley" his name card; 24.72 "twenty-one".
- 25.98 / 26.60 "lead": the pipette; 27.04 "gasoline": the tank; 28.70 "hum": the engine purrs. The ETHYL slide (D's press) and the "ran fine without it" card.
- 29.50 the lab's gauge (B's, lead face): 30.48 "poison" the red needle swings; 31.94 "proven" the black hand settles; the toll card.
- 32.98–37.12 the press: 33.28 "washed"; flash pans fire on "press" (35.22); 36.18 "safe": the black hand swings to SAFE AS CAN BE; the paper spins in (D's press).
- 38.28 the calendar; 39.80 "second": the AGAIN stamp; the quartet's iris inset. ≈40.6: iris out on Midgley's smile.
- Optional if it fits, the book's doorknob: a period cartoon of a man carrying off a front doorknob from a burning house ("smoother engines" for the doorknob, the house labelled with the toll). It rhymes with the chorus's burning house.

### CH1 · 41.69–71.15 · B (the parlour; a wisp)
- 41.69: the crooner's parlour, amber tint: striped wallpaper, the window with lace curtains at his back, a standard lamp, a gramophone, the barometer on the wall. 42.10 medium close, eyes closed, smile.
- 44.74 "(no, no)": the quartet in the doorway. 45.76 "make a scene": he reaches for ALARM; 46.98 "scene": the black hand on TEENY. 48.34 "(no, no)".
- 49.20–52.70: the irony slide; 50.82 "AI", 51.62 "kills".
- 53.24–56.51: the `NOW WITH ONLY 10%!` ad (53.44 "ten"), then who says what (54.26 "twenty", 55.70 "between").
- 56.52–62.36: back to him; 61.32 "absurd": the red needle creeps to WORRYING.
- 63.58: the camera eases back past his shoulder to the window: smoke curls; 64.10 "whisper": the megaphone reversed; 66.76 "fire": a lick of flame at the sill.
- 68.20–70.90: the tiny-type card; 70.36 "words". Hold to the cut.

### V2 · 71.15–86.87 · C (the Titanic, 1912)
- 71.15 `REEL 2 · 1912 · THE UNSINKABLE SHIP` (cue dot); night blue.
- 71.74 "Now the Titanic's taking water": the ship at night, all lights blazing, a slight list; 74.08 "lowering": a lifeboat creaks down its davits.
- 75.32: the split-screen; 76.80 "deck" (amber half), 77.62 "dinghy" (blue half).
- 78.90 "We're safer here!": the top hat at the rail, the dialogue title; the ship-face gauge: black hand SAFER HERE, red tilting.
- 81.00 "and a friend called out": the lady stepping into No. 8; 82.66 "You'll need a pass": the dialogue title; 83.06 "pass": the printed pass. 85.74 "see!".
- ≈85.9–86.87: `THE SHIP SANK BEFORE MORNING.`; the red needle at SINKING.

### CH2 · 86.87–116.43 · B (the parlour; the curtains alight)
- The chorus device again, later in the fire: rose tint creeping in, the lace curtains alight behind him, the wallpaper blistering, smoke along the ceiling; the red needle to ALARMING. The second "Say ten percent" (98.36) carries the sober rocket slide (`SHARED.estimates.scale`). **No frame repeats ch1:** new angles (a low angle past the barometer; the quartet seen through smoke; a reverse from behind the crooner that sees the fire full and his calm silhouette against it), a new tiny-type gag on 113.32.

### V3 · 116.43–134.68 · D (Pripyat, 1986; the godfather on air)
- 116.43 `REEL 3 · 1986 · THE REACTOR THAT COULDN'T EXPLODE` (cue dot); night blue.
- 116.86 / 117.30 "Chernobyl": a glow on the horizon past the quiet town; 118.90 "weddings": the wedding portrait; 119.50 "fallout": specks drifting past the window; the Pripyat card.
- 120.94 the dose-face gauge pinned; 122.34 / 122.68 "Highly emotional!": the stamp; 123.38 "Brushed aside": the sleeve sweeps the report away.
- ≈124.3 `REEL 4 · TODAY`; 124.74 "godfather": the radio studio, the ON AIR lamp; 126.12–126.86 "at least ten percent": the balloon.
- 128.08 the radio-face dial: 129.14 "more than half": the red needle; 130.00 "said so": the transcript card.
- 132.38 the aside: the black hand nudged down on "down" (133.00); the cards; the quartet's inset.

### TODAY · 134.68–146.74 · D (the test AI, 2026)
- 134.68: the calendar flies forward to 2026 in the same period type.
- 135.86 "Today": the paper spins in; 136.78 "AI", 137.52 "broke out", 138.24 "hacked", 139.20 "cheat": the headline, the forced test box, the deck.
- 139.98 "And its makers paused": the doily card; 141.78 "two", 142.40 "weeks"; the today-face gauge.
- ≈143.2–144.4: the near-silence: hold. 144.42 "Well,"; 145.82 "sweet!": the bow ties itself.

### BRIDGE · 146.74–174.05 · D (the cartoon; the film burns)
- 146.74: solo piano; the film turns to white line on black (optional small title, `A TEENY-TONE CARTOON`).
- 148.58 the engineer at his drawing board; 152.70 / 153.12 "salary": the pay envelope over his eyes; the Sinclair credit.
- 156.48 / 159.30 "dream": he looks up; the lines lift off.
- 160.36: 160.50 "cure the sick", 161.50 "reach the stars", 162.90 "see what we could be": the dream drawn lovingly.
- 164.62 / 165.36 "sinking ships": the Titanic in line, going down; 166.40 "build" 166.86 "lifeboats": a second ship and a fleet pops in; the 1914 card.
- 170.22 stop-time: one ship, `AI` on her bow (170.54 "AI"). 171.78 "no" → 172.36 "ship": the film stops in the gate and burns (A's gate burn), consuming everything into white; the light dies. 172.6–174.05: the dark house, smoke through the dead beam, the red EXIT signs.

### FINAL · 174.05–207.56 · E (live; the house is on fire)
- 174.05: the follow-spot snaps on: the crooner live on the apron, in colour, before the burned screen; the proscenium and tab curtains ablaze; smoke rolling across the painted sky's stars; the pit band. 174.56 "I don't wanna be alarmin'".
- 177.04 "(no, no)": the quartet in a side box. 177.94 "make a scene": the six gauges along the footlights; he turns the last ALARM down on "scene" (179.28).
- 181.50 / 185.14: the vaudeville **annunciator easel** at the proscenium's side flips its cards: `A TEENY CHANCE`, then the three numbers with their speakers.
- 188.86–194.85: the row of gauges: every red needle on its reading, every black hand on its polite word (NOT PROVEN · SAFER HERE · HIGHLY EMOTIONAL · AT LEAST 10% · TWO WEEKS · TEENY).
- 195.98 "So I'll whisper that the house is on fire": the long pull back until the whole house burns around him; 199.18 "fire".
- 202.14 "In the calmest little words" (held to 207.67): the widest frame, embers past the lens; on "words" (206.74) he bows.

### OUTRO · 207.56–234.6 · E (the fire curtain; Freon)
- 207.68 "Oh, and Midgley?": the fire curtain drops behind him; he stands before it "in one", in the spot. 209.86 "Freon": the fridge ad.
- 211.10 / 212.18 "hole": the ozone hole opens on the painted globe.
- 213.88 / 214.20 "whole world" / 214.90 "banning": the BANNED WORLDWIDE notice is pasted on; the hole begins to close (216.08 "one").
- 217.18 "Imagine that!": the fridge winks; he tips his boater and exits.
- 218–≈229 (the band's button): a slow glide across the curtain's other ads (each a callback), the glow and a curl of smoke under the hem.
- ≈229–234.6: the end card (`SHARED.endCard`), legible for at least 4.5 s to the last frame. No credits.

## Don'ts

All of the brief's Don'ts apply. The short version:
- **No real living people named or shown.** The godfather of AI is a role: no name, no face, no recognisable silhouette, no figure at the radio microphone at all (the studio is empty but for the mic and the lamp). The head of government is never shown or named; the crooner is a fictional composite. No AI company or lab named or shown with a logo in the 2026 headline (the lyric says "a test AI" and "a firm"). Midgley, Upton Sinclair and the Titanic passengers are historical; keep the millionaire generic (a top hat), never his name.
- **Don't mock the people who spoke up.** The book credits the head of government, the godfather and the Oxford philosopher with courage. The satire is aimed at the *template* (rounding down so as not to seem alarmist), and at the crooner, who is the template made flesh.
- **Never make victims the punchline.** No drowning passengers, no radiation sickness, no gag at the wedding (the couple are tender and the officials are the target), no one in the theatre hurt: the fire stays on the stage, the curtains, the proscenium and the booth, and the audience are still silhouettes in the dark.
- **Midgley is not a cackling villain.** The book doesn't know what he believed and suggests he may have believed it (he poisoned himself twice). His smile is sincere.
- **The builders are not greedy cartoons.** The bridge's dream is beautiful and drawn lovingly; the book honours it, and its authors once shared it. Don't suggest that anyone with an incentive should be ignored.
- **"His honest guess" is not a leak.** He said the higher number in a recorded Q&A; it's just not what he usually says.
- **Numbers:** the percentages are the song's words and their speakers' estimates. Every number on screen is attributed to who said it. **Never present an AI risk number as the authors' own estimate** (they call disaster the strong default, not a percentage). On the radio face the red needle rests a little past 50% (his "more than half"), never pinned at 100%; only the parlour barometer's red needle ever reaches the end of its scale (FIRE!).
- **Not anti-car, anti-refrigerator or anti-ship.** The lesson is about dismissing warnings.
- **Colour discipline on film:** the only hues in the print are the tints, reading red (the red needle only) and flame. Never a colour grade on a colour render.
- Left out on purpose: the experts' debate (quick death vs pets vs 20%), the timelines, the ladder in the dark (No. 17), the international CERN-style project, Midgley's own death (not in the book).
- No credits in the film.
