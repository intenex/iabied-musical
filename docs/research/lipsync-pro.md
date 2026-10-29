# Lip-sync at a feature-animation standard: research and plan

Research for June's and Felix's dialogue, 2026-10-29. Nothing was changed or rendered.

Facts about our system come from three sources:
- the code at HEAD in `src/cinema/look/toy/`;
- the face builder's notes;
- read-only probes that ran `lipKeysOf` and `lipsyncAt` at 30 fps over all 37 `public/show/timing/book-*.json` files (1,125 s of lines).

The probe scripts are `lsprobe*.mts` in `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/182719fa-16a0-4fd8-9b98-69414f0be436/scratchpad/`. Each is a page long and easy to rebuild from §2.

**In short.** Our timing is already in the studio range: shapes lead the voice by 40–65 ms, closures hold two frames, and the jaw follows the clean voice's syllables. What separates our mouths from Pixar, Disney and DreamWorks dialogue is rhythm and restraint:
- unstressed syllables and small words open 60% as wide as stressed ones, where JALI uses about a third;
- the mouth shuts in 87% of short pauses;
- a quarter of the lip shapes come from T/D/N/L, which studios leave to the tongue;
- the lopsided corner switches sides every 2–3 s;
- every rounded sound cuts the smile by up to 80%.

Each fix removes motion, which suits the user's calm direction. The biggest gain in precision still open is to read phonemes (speech sounds) instead of guessing them from spelling.

## 1. Principles: how studios sync mouths to sound

**[S]** = a sourced rule. **[CP]** = common practice, taught by studio animators but not published as studio rules.

Studios don't publish frame-level rules. Animators key dialogue by hand on layered face rigs (DreamWorks [DigiPro 2015](https://doi.org/10.1145/2791261.2791262); Disney [SIGGRAPH 2013](https://disneyanimation.com/publications/a-deformer-based-approach-to-facial-rigging/)), often from video of themselves acting the line. Frames below are at 24 fps (42 ms each); our films run at 30 fps (33 ms each).

1. **Passes [CP].**
   - Act first.
   - Block the jaw alone like a puppeteer, opening on vowels and closing on consonants (the "Muppet pass").
   - Add the corners: wide for "ee" and "ah", narrow for "oo" and "w".
   - Make M/B/P, F/V, OO/W, TH and L read.
   - Finish with the tongue, teeth and polish. Accents get the strongest shapes.

   Sources:
   - [Animation Mentor](https://www.animationmentor.com/?p=45180): a pass with the jaw alone, first;
   - a [WDAS supervisor's workshop](https://workshops.animationmentor.com/courses/animation/mastering-lip-sync-in-animation/): the "Muppet pass";
   - [a Pixar animator's lip-sync talk](https://animationapprentice.blogspot.com/2018/05/animating-lipsync-by-pixars-aaron.html): the jaw first, then wide shapes and F/OO, from video of himself;
   - [*Stop Staring*, ch. 4](https://www.oreilly.com/library/view/stop-staring-facial/9780471789208/ch04.html): open/closed and wide/narrow.
2. **The jaw keeps the rhythm and the lips make the sounds [S].** Speech is one jaw cycle per syllable ([the frame/content theory, 1998](https://cambridge.org/core/journals/behavioral-and-brain-sciences/article/abs/framecontent-theory-of-evolution-of-speech-production/4863C373F8A52560D49DF516AD20FA17)). Mouth opening tracks the voice's loudness, and both pulse at 2–7 Hz ([a 2009 study of audiovisual speech](https://pmc.ncbi.nlm.nih.gov/articles/PMC2700967)).
3. **Lead.**
   - [CP] A shape arrives 1–2 frames (42–83 ms) before its sound ([Pluralsight](https://www.pluralsight.com/resources/blog/software-development/proven-tips-animating-believable-lip-sync)).
   - [S] JALI ([§4.2](https://dgp.toronto.edu/~elf/JALISIG16.pdf)) puts a shape's peak at the start of its sound. The shape rises over the 120 ms before it (150 ms for rounding), holds to 75% of the sound, and fades over 120 ms.
   - [S] M/P/B/F start 137–240 ms ahead after a pause, and 127–188 ms ahead after a vowel.
   - [S] At the start of speech the mouth moves 100–300 ms before the voice (the same 2009 study).
   - [S] Viewers notice sound that comes too early at about 45 ms, but picture that comes too early only past about 125 ms ([ITU-R BT.1359](https://en.wikipedia.org/wiki/Audio-to-video_synchronization)). So err early, never late.
4. **Contacts.**
   - [S] M/B/P close the lips, F/V put the lower lip to the upper teeth, S/Z/SH narrow the jaw, and every non-nasal sound opens the lips at some point (JALI).
   - [CP] Hold M/B/P at least 2 frames. A one-frame closure, or closed, open, closed on three frames in a row, pops ([Animation Apprentice](https://animationapprentice.blogspot.com/2021/03/speed-lipsync-how-to-animate-dialogue.html)).
5. **Coarticulation: neighbouring sounds shape each other [S] (JALI's rules).**
   - Lip-heavy shapes (OO, OH, OY, W, SH, ZH, CH, J) start early and end late. They override the lips of the sounds next to them, except M/B/P and F/V, which they combine with.
   - L, N, T, D, G, K and NG leave the lips to the vowels round them.
   - A word's last consonant takes the lips of its vowel.
   - Repeated shapes merge.
   - Consonants shorter than a frame, except S/Z/SH, don't move the jaw.
   - Disney Research found four shape modes cover 91% of the lower face's speech motion ([SIGGRAPH 2017](https://home.ttic.edu/~taehwan/taylor_etal_siggraph2017.pdf)).
6. **Don't flap; hit the accents.**
   - [CP] Pose the important shapes, not every syllable (Pluralsight).
   - [S] JALI sizes a stressed vowel 9/10 and a de-stressed word 3/10.
7. **Loudness and emotion drive the jaw and lips separately [S] (JALI §4.3).**
   - The jaw comes from each stressed vowel's loudness against the clip's mean ± one standard deviation: 0.1–0.2 below that band, 0.3–0.6 within it, 0.7–0.9 above it.
   - The lips come from loudness and pitch.
   - Enunciating is mostly lips. Mumbling is little of either. Talking "through the teeth", or impatiently, is lips high, jaw low.
8. **Pauses usually leave the mouth open [S]** (JALI).
9. **An unstressed vowel is a relaxed "uh" (a schwa) [S]**, not a small copy of its letter's vowel (JALI).
10. **Teeth.**
    - [S] Young faces show the upper front teeth; showing the lower ones comes with age ([a 1978 study of tooth display](https://pubmed.ncbi.nlm.nih.gov/349139/)).
    - [CP] Appealing mouths keep the lower lip over the lower teeth.
11. **Asymmetry [CP]** is a habit and an attitude: one side leads for a whole thought.
12. **The head, brows and eyes follow the voice's prosody (its pitch, stress and rhythm) [S].**
    - Nods land on pitch accents (the syllables the pitch stresses) and last 2–4 sounds. In short sentences 42% of accents got a nod ([a 2002 study of visual prosody](https://www.cstr.ed.ac.uk/downloads/publications/2002/paper.vtts.pdf)).
    - Head motion follows pitch and loudness ([a 2004 study of head motion](https://www.queensu.ca/psychology/sites/psycwww/files/uploaded_files/Faculty/Kevin%20Munhall/Munhall_Psyc_Sci.pdf)).
    - Brow raises go with pitch rises 71% of the time ([a 1996 study of brows and pitch](https://www.isca-archive.org/icslp_1996/cave96_icslp.html)).
    - Speakers look away as a long turn starts and back near its end, over 70% of the time (a 1967 study of gaze, reviewed in [a 2025 survey](https://www.frontiersin.org/articles/10.3389/fcomm.2025.1524453/full)).
13. **Production systems start from phonemes [S].**
    - JALI, which also drove *Cyberpunk 2077* ([SIGGRAPH 2020](https://doi.org/10.1145/3388767.3407339)), reads phonemes from a forced aligner, a tool that times each speech sound against the recording.
    - MFA 3.0, a forced aligner, places the boundaries between sounds with a mean error under 15 ms ([2026](https://arxiv.org/abs/2606.18466)).
    - [CMUdict](https://en.wikipedia.org/wiki/CMU_Pronouncing_Dictionary) (BSD licence) gives every word's phonemes and the stress on each vowel.

## 2. Our system today

**Input.** ElevenLabs gives a time for every character, split evenly across each word ("first." gets 96 ms a letter).
- The timings are warped onto the clean clip's syllable peaks and vowel spans (`SPEECH_ALIGN` from `tools/toyface/speechalign.mts`; `fitWord`, lipsync.ts l.689).
- Loudness is added per syllable (`LOUD` l.314).

How each word is said comes from its spelling, through about 400 lines of rules and word lists:
- `reweigh` l.561, `vowelGroups` l.755;
- `MISREAD` l.805, `SPELL` l.862, `OU_OW` l.905;
- `vowelShape` l.921, `consonant` l.1016;
- `STRESS.words` l.344.

**Mouth shapes (visemes).** 16 speech shapes act on 46 face channels (`VISEME_CH`, face-rig.ts l.88–118). That's close to JALI's 13 shapes. One extra is an L shape, also used for T/D/N, which lifts the upper lip by 0.25 and stretches the lips by 0.15.

**The jaw** opens once per syllable (`buildTrack` l.1058; `lipsyncAt` l.1602–1621).
- Its height is the vowel's height × the word's weight × the mood × the loudness (`GAIN` l.282, `REDUCED` 0.5 l.319, `UNSTRESSED` 0.36 l.327).
- A soft ceiling limits it (`JAW_CEIL` l.63).
- It rises over 80 ms and falls over 90 ms, and settles over 0.2 s at a pause (`JAW` l.54).

**The lips** get one key per sound. Where shapes overlap, each channel takes the largest value asked of it.
- Leads (`LEAD` l.35): jaw 40 ms, lips 50, closure 45, F/V 65.
- Ramps (`LIPS` l.88): rise 80 ms (60 for a closure), fall 90 ms. Closures hold at least 85 ms.
- Rounding starts 80 ms early and ends 50 ms late (`ROUND` l.264).
- Clamps hold the mouth for M/B/P, F/V and T/D/N/S/Z (`CLOSE` l.100, `FV_JAW` l.109, `ALV` l.114).
- Rules keep every vowel visible (`VOWEL_ROOM` l.128, `AFTER_CLOSE` l.149, `BETWEEN` l.166).

**Corners.**
- Each phrase gets a corner shape set by its mood, alternating sides (`CORNERS` l.465; the switch is at l.1074/1087), on top of each speaker's habitual side (`SPEECH_SIDE` l.503).
- On a rounded mouth, face.ts `ROUND_OVER` (l.327, applied l.765–816) removes 80% of the corners' pull and 90% of their asymmetry.

**Upper face** (acting.ts).
- `UPPER` (l.229) gives each stressed word a brow flash and a 2.6° nod, peaking 20 ms before the word.
- Blinks come at line starts and sentence ends (`BLINK` l.106).
- Breaths come before lines and after pauses of 0.6 s or more (`BREATH` l.99).

**Already at studio practice:**
- separate jaw and lip tracks;
- leads of 1–2 frames;
- two-frame closures;
- F/V bites;
- rounding that blends into its neighbours;
- the jaw narrowing on S/T/D/N;
- every vowel visible;
- timing from the clean voice;
- a set of offline measurements most studios lack.

**Where it differs** (probes over the whole show):

| measure | ours | studio / JALI |
|---|---|---|
| jaw height (median): function words / unstressed syllables / stressed content syllables | 0.37 / 0.40 / 0.66 (1.7×); a line's peak is 1.74× its median | 3:1 |
| pauses of 0.2–0.6 s inside a line where the jaw shuts | 87%, for a median of 6 frames | usually open |
| share of lip keys from L/T/D/N | 25% (2,602 of 10,340) | none (the tongue alone) |
| corner side switches | ~23 a minute of speech | one side per thought |
| smile kept on a rounded vowel | 20% | held |
| how words are pronounced | spelling rules; ~120 misread words fixed by hand | dictionary and aligner |
| lip rise/fall | 60–90 ms | 120–150 ms |
| first consonant after a pause | forms 105–145 ms ahead | 137–240 ms ahead |

The jaw reverses direction 5.1 times a second by 0.08 or more, and 1.8 times by 0.4 or more. Syllables come at 3.5 a second. That's natural, not chatter.

## 3. Gap analysis and plan

Highest impact and lowest risk first. Every item:
- goes behind a look-dev switch (`&toy…=0`);
- passes the face pass on all 34 speaking films in both aspects;
- keeps every earlier fix.

"Frames" below means the mouth cropped at 2–3× at 30 fps, with the waveform underneath (review-r12-c's method).

**L0. Measure the studio films with their sound** (in parallel; needs the user's OK).
- *Change:* the trailers in `tools/gauntlet/fetch-ref.sh` were downloaded without sound. Add the audio, and optionally *Moana 2*, *How to Train Your Dragon* and *The Wild Robot*. On 15–20 dialogue close-ups at 23.976 fps, label:
  - each M/B/P's first shut frame against the burst of the sound;
  - the jaw's peak against each stressed vowel's loudest moment;
  - how long closures hold;
  - opens per syllable;
  - stressed against unstressed mouth height;
  - the mouth in pauses;
  - corner side switches.
- *Effect:* our constants come from studio medians, which answers directly how they time mouths to sounds.
- *Risk:* none to the films.
- *Verify:* a table of medians that sets L1–L3.

**L0 results (2026-10-29, lips-r1).** The user approved the downloads. Nine official trailers with sound were fetched into `out/cache/ref/av/` (gitignored, copyrighted: never commit or share): the six Pixar bar trailers, plus *Moana 2* (Disney), *The Wild Robot* (DreamWorks) and *How to Train Your Dragon* (2025, live action, real mouths, reported apart).

How they were measured (`tools/toyface/refmouth.py`; our labels are in `tools/toyface/refmouth-labels/`):
- The voice was separated from the music (demucs) and transcribed (Whisper).
- It was force-aligned letter by letter (wav2vec2 character CTC), with CMUdict phonemes mapped onto the letters.
- Closures and bursts were found from the voice's 1–8 kHz loudness.
- 15 dialogue close-ups were labelled frame by frame by eye: 11 animated, 4 live action. For each frame: the opening (0 lips together, 1 just parted, 2 small, 3 open, 4 wide), the teeth shown and the leading corner.
- *The Wild Robot* has no usable close-up: Roz has no mouth, and the other lines are voice-over.

Leads are sound time minus picture time, so positive means the picture is early. A frame's time is its first instant, which reads up to half a frame (21 ms) early.

| measure | animated (n; median; quartiles) | live action | ours before L0 | set |
|---|---|---|---|---|
| B/P: first shut frame before the closure's sound | 4; **+94 ms** (78–99) | M 1; +21 ms | ~+50 ms | `STUDIO.lead` |
| B/P: lips open before the burst | 5; **−57 ms** (−69 to −49) | 2; −34, −20 ms | +42 ms after it (after a silence, at 0.5 shut) | `STUDIO.lead` |
| closure hold | 5; **3 f** = 125 ms (83–167) | 1 f | ≥ 85 ms | kept |
| frames to shut / to open a closure | 1 f / 1 f (42 ms) | 2 f / 2 f | ~2 f at 30 fps | kept |
| first move after ≥ 0.25 s of silence, before the voice | 2; +99 ms | 3; +30 ms | ~+165 ms | `ANTICIPATE.rise` 0.12 with the lead |
| opening's peak (its plateau's middle) before the stressed vowel's loudest moment | 22; **+77 ms** (61–138); held 3 f (2–4) | 3; +2 ms; held 1 f | −7 ms (`mouthpeak.mts`: on the peak) | `STUDIO.lead` |
| distinct opening peaks per syllable | 14 phrases; **0.67** (0.56–0.95) at 5.4 syllables/s | 0.47–0.75 | 0.69 (rise and fall ≥ 0.1), 0.58 (≥ 0.15) | kept |
| unstressed and small words against stressed (fractions of wide open: 0, .1, .3, .6, .9) | **0.30 vs 0.60 = 0.5** pooled; per shot 0.70 (0.51–0.86) | ~0.76 | 0.25–0.28 vs 0.61 = 0.41–0.46 (after L1) | `ACCENTS` back half way: 0.29–0.31 vs 0.60 |
| pauses of 0.15–0.6 s inside a line that shut | **0 of 4** (lips just parted or teeth together) | — | 12% (after L2; the rest are M/B/P/F/V) | kept |
| corner-side switches | **0 in 15 s** of speech, 16 thoughts; 8 of 11 shots symmetric, 3 lopsided one way throughout (the wry or stern ones) | 0 | 3.0 a minute (after L3); every phrase lopsided | `CORNERS` warm and neutral nearer even |
| a vowel's opening, rise and fall (≥ 2 levels) | 17/18; **2 f = 83 ms** (42–125) each | 2 f / 2.5 f | jaw 80/90 ms; lips 110/120 ms (after L10) | `SOFT_RAMPS` 0.10/0.11 |
| teeth on open frames | upper only 104, both 82 (grins only), none 14 | both (one actor) | upper (after L6) | kept |

What an animator would also call out:
- An expression can skip a closure: 6 of 8 M/B/P shut. Anxiety's grimace "I'm" and 22's fast "about" stayed open.
- Small words get swallowed. Ming's lips shut through "the" two frames before the P of "panda".
- People talk through an expression. Riley keeps one small, held opening for all of "I got this", inside a braces grin.
- Rounding forms early. Maui's "Hoo" pucker forms on the H, 7 frames before the vowel's loudest moment.
- F/V bites land on the sound, not ahead of it (22's "everything").

**What changed (lipsync.ts `STUDIO`, `&toyoff=studio` for the values before):**
- **The whole lip-sync plays one frame earlier** (`STUDIO.lead` 0.033 s, in `lipsyncAt`).
  - Studios lead a real face's timing by about 2 frames at 24 fps, on closures, peaks and openings. Live action sits on the sound.
  - Every key moves together, so no two shapes meet differently.
  - `envcorr`: the mouth leads the voice's loudness by 70 ms instead of 30, and follows it better (r 0.434 → 0.449).
  - It's one frame, not two. The measures disagree on size (closures +73–94 ms, peaks +56–77, releases −36 to −57), and the picture stays well inside the ~125 ms a viewer accepts early.
- **`ACCENTS` (L1) back half way:** reduced 0.41, jaw 0.295, ee 0.25, func 0.78.
  - Played medians: small words 0.25 → 0.29, unstressed 0.28 → 0.31, stressed 0.61 → 0.60. A ratio of about 0.5, the studio median.
  - The jaw's reversals ≥ 0.08 go 4.62 → 4.88 a second. Opening peaks per syllable go 0.69 → 0.73 at ≥ 0.1, still about the studios' 0.67.
- **`CORNERS` warm and neutral nearer even** (warm lead 0.36, other 0.28; neutral 0.16 and 0.08 with a 0.02 mouth shift). Wry, hurt and angry stay lopsided. `CORNER_SIDE` (L3) is confirmed: studios never switched sides.
- **`ANTICIPATE.rise` 0.15 → 0.12.** With the lead, the first move after a silence stays where it was.
- **`SOFT_RAMPS` 0.11/0.12 → 0.10/0.11.**
- **Kept:** L2, L6, the closure hold and its 60 ms rise, the vowels' visibility (`vowelvis` on open vowels unchanged with the lead set to 0 for the probe: `TOY_STUDIOLEAD=0`).

**Caveats.**
- The samples are small: 4–6 timed closures, 2 onsets after a silence, 4 pauses. Trailer lines are emphatic, which inflates how wide small words open.
- An upload's picture may run up to a frame ahead of its sound. The live-action release opened 20–34 ms before the burst, where real lips open at it. That's why the lead is one frame and not two: the robust result is the difference from live action.
- The aligner's phonemes are ±20–40 ms. The closures came from the voice's loudness dips; five were checked by hand against the numbers, each within 5–10 ms.
- The automatic dark-gap measure agrees with the hand labels (rank correlation 0.71–0.96 in 9 of 11 animated shots). It fails on Wade (water) and 22 (teeth fill the mouth), where the hand labels stand alone.

**The shots** (labels `tools/toyface/refmouth-labels/<id>.json`; contact sheets regenerate with `refmouth.py sheet`):

| id | film | seconds | character | line (start) |
|---|---|---|---|---|
| ts4-woody-bo | toystory4 | 53.18–53.80 | Woody | "Bo?" |
| io2-anx-impression | insideout2 | 35.20–38.16 | Anxiety | "Oh, I'm sorry. We wanted to…" |
| io2-riley-gotthis | insideout2 | 74.74–75.99 | Riley | "I got this." |
| io2-joy-wrong | insideout2 | 119.37–120.12 | Joy | "…you wrong before?" (music under: frames only) |
| luca-alberto-problem | luca | 108.61–109.48 | Alberto | "You've got a Bruno" |
| luca-luca-silencio | luca | 112.78–114.20 | Luca | "Silencio Bruno." |
| el-ember-toohot | elemental | 115.24–116.20 | Ember | "those are too hot." |
| el-wade-why | elemental | 67.23–69.53 | Wade | "Why does anyone get to…" |
| tr-ming-panda | turningred | 102.02–103.35 | Ming | "will release the panda." |
| soul-22-earth | soul | 76.41–78.58 | 22 | "look, I already know…" |
| mo2-maui-chihoo | moana2 | 73.24–74.91 | Maui | "Can I get a Chi-Hoo?" |
| ht-astrid-about | httyd2025 | 105.48–107.40 | Astrid | "What are you gonna do about it?" |
| ht-hiccup-stupid | httyd2025 | 107.40–108.53 | Hiccup | "Probably…" |
| ht-hiccup-crazy | httyd2025 | 111.99–113.57 | Hiccup | "It's something crazy." |
| ht-hiccup-stick | httyd2025 | 116.58–118.08 | Hiccup | "Stick with me." |

To measure again on a new machine:
1. Fetch the trailers with sound. The ids are in `refmouth.py`'s header and `tools/gauntlet/fetch-ref.sh`. Ask the user first.
2. Run `~/.venvs/iabied-align/bin/python -I tools/toyface/refmouth.py prep all`.
3. Run `stats tools/toyface/refmouth-labels/*.json`.

**L1. A clear accent hierarchy.**
- *Change* (lipsync.ts):
  - `REDUCED` 0.5 → ~0.36;
  - `UNSTRESSED.jaw` 0.36 → ~0.26 (`ee` 0.30 → ~0.22);
  - `GAIN.func` 0.8 → ~0.75;
  - a neutral "uh" lip shape for unstressed vowels. Today "the" and "-ing" carry E/I's stretch × 0.65–0.75, a small grin;
  - optionally, more `LOUD` below a line's median (0.04 per dB).
  - Stressed words are unchanged. The target medians are ~0.27 against 0.66.
- *Effect:* the mouth shows the sentence's beats and flaps less. It's calmer, and the stresses read bigger without growing.
- *Risk:* low to moderate; overdone, it gets mumbly. `LIPS_MIN` and the vowel-visibility rules stay.
- *Verify:*
  - Medians as targeted. Each line's peak at least ~2.2× its median. `envcorr` at least 0.47. `vowelvis`, `shut` and `lowpeaks` unchanged.
  - Frames of 03 25.84–29.9 ("Billions of random numbers. Show it some text, it guesses the next word."): only BIL, RAN, NUM, SHOW, TEXT, GUESS and WORD open big. "-lions", "of", "it" and "the" part 1–3 px with no grin. Nothing shuts but M/B/P.
  - Also 02 49.6–50.5 and 01 39.8–42.2.

**L2. Lips parted in short pauses.**
- *Change:* in `lipsyncAt`, a gap under 0.6 s inside a line holds the jaw at ~0.05 × the mood's gain or more (the lips just apart, no teeth), easing between the words.
  - M/B/P/F/V after the gap still close or bite on their own lead.
  - Longer gaps keep acting's lip press and then the breath.
  - Angry lines keep their pressed lips.
- *Effect:* no shut-and-reopen at each comma; the next phrase grows from a relaxed mouth.
- *Risk:* low. Above ~0.07 the jaw looks slack.
- *Verify:*
  - The share of short pauses that shut drops from 87% to under 20%. `closures` and `shut` unchanged.
  - Frames of 01 82.17–86.5 ("Fine. Till nine. Talk me out of it.") and 03 27.0–28.1: between the sentences the lips stay just apart.

**L3. One corner side per thought.**
- *Change:* in `CORNERS` (l.1074/1087), lead every phrase from the speaker's `SPEECH_SIDE`. Switch sides only on a new mood after a sentence end. Accent only the phrase's most stressed word.
- *Effect:* switches drop from ~23 a minute to 3 or fewer. Each character keeps a consistent lopsided mouth, not a mannered swap.
- *Risk:* very low; it removes motion.
- *Verify:* the switch count. Today, Felix's five wry phrases at 01 81.2–87.7 alternate R, L, R, L, R, and the whole mouth slides ±0.07 sideways at each switch. Frames in both aspects: one side throughout, and no sideways drift.

**L4. T/D/N/L keep the vowels' lips; a word's last consonant uses its vowel's lips.**
- *Change:* in `consonant()` (l.1016), l/t/d/n get a key with `tongueUp` only and no lip shape. They keep `TONGUE_JAW`, and t/d/n keep `alv` (the jaw clamp). The last vowel's lip key runs on through the consonants after it. M/B/P, F/V, W, R and S/SH keep their own shapes.
- *Effect:* 25% fewer lip keys and smoother lips. "Don't", "told" and "food" stay rounded to the end.
- *Risk:* low. On "light" and "all", check the tongue tip still shows.
- *Verify:* `snaps` shows fewer one-frame stretch moves; `vowelvis` unchanged. Frames of 16 29.56–31.8 ("Don't use Ada."): the O holds through the n and t. Also 18 23.49–24.69.

**L5. A pronunciation check against CMUdict (no visual change).**
- *Change:* `tools/toyface/cmuaudit.mts` holds the dictionary's entries for the show's ~1,000 words. It lists every word whose vowels, syllable count or stress differ from `syllablesOf()` and `vowelShape()`.
- *Effect:* misread words are found automatically instead of by hand.
- *Risk:* none.
- *Verify:* the list. Fix it through the existing word lists, or with L7/L12.

**L6. Upper teeth, not lower.**
- *Change:* in face-rig.ts `VISEME_CH`, lower `lowerLipDepress`: E 0.18 → ~0.08, I 0.2 → ~0.08, S 0.18 → ~0.06. A and AW are unchanged.
- *Effect:* "ee" and "s" show a soft band of upper teeth, with the lower lip covering the lower teeth. Younger and less toothy, as the user asked in run 4.
- *Risk:* low.
- *Verify:* lab stills of E, I and S, front and three-quarter. Frames of 14 38.2–38.7 ("six") and 07 28.6–28.8 ("we").

**L7. Phoneme timing from a forced aligner.**
- *Change:*
  - Align every line's clean clip (`public/show/voice/<key>.mp3`) once, offline, using MFA's English model or a wav2vec2 phoneme aligner in the `tools/align` venv. Check disk space first.
  - `speechalign.mts` writes the vowel spans and the onsets of M/B/P, F/V, W and TH as anchors to `speech-align.ts`; `fitWord` already warps the letters onto them.
  - Where alignment fails or is off by more than 0.1 s, keep today's fit.
  - Never run `voice.ts`.
- *Effect:* bites and closures land within a frame of the voice. Workarounds such as `ALIGN.share`, `STOP_GAP` and `MIN_WORD` stop multiplying.
- *Risk:* low to the look; moderate as engineering.
- *Verify:*
  - `mouthpeak` spread under today's 0.03 s.
  - `envcorr` no worse.
  - Clip pairs:
    - 01 82.0–82.4: "Fine.", the bite on the hiss;
    - 07 25.6–25.9: "But", shut until the burst;
    - 10 64.5–64.8: "Remember";
    - 18 22.4–22.8: "Good".

**L7 results (2026-10-29, lips-r1; `PHONETIME`, `&toyoff=phonetime`).**
- **How it works.**
  - `tools/toyface/phonealign.py` aligns each of the book films' 300 clean clips letter by letter. It uses the wav2vec2 LV60K-960h character model already cached for `tools/align`, and writes the cache `out/cache/phonealign/ctc.json`. MFA wasn't needed.
  - `speechalign.mts` writes each b/p/m, f/v, w and th the dictionary says, at its CTC time, as code 6000 + its letter: 1,159 anchors, with 170 left out because they were over 0.1 s from the voice aligner's letter.
  - `fitWord` warps the word onto them along with the syllables' peaks. It keeps each anchor only where the warp stays in order, so a bad anchor drops alone and never costs the fit.
- **Checks.**
  - Where an energy dip already timed a b/p/m (39 letters), the CTC agrees to a median of 0 ms (|off| 15 ms, 67% within a frame).
  - Against the voice aligner's even split, the consonants move a median 24 ms earlier (|off| 30 ms, p90 70 ms).
- **Measures.**
  - `envcorr` r 0.4499 → 0.4547.
  - `mouthpeak` spread 0.034 → 0.036 s: the vowels' spans move a little with the consonants round them. The target was under 0.03.
  - Vowels seen under 0.7 of asked 89 → 93.
  - A mixed result: the consonants follow the voice, the vowels' peaks very slightly less. The data regenerates identically without the CTC.
- **Clips:** `out/review/10-lips-phonetime-*`: 01 "Fine. Till nine.", 07 "But whatever", 10 "Remember training?".

**L8. Talk through the expression.**
- *Change:* this touches face.ts (face) and perform.ts (acting).
  - perform.ts passes the expression's corner channels (`CORNERS`, the base smile, affect, `UPPER`) separately.
  - face.ts `ROUND_OVER` then cuts the expression's pull by ~0.4 instead of 0.8, and its asymmetry by ~0.5.
  - The speech shapes' own pull and stretch go as now. `mouthSide` stays centred.
- *Effect:* warm and wry lines keep their smile through "you", "so", "sure" and "one", instead of flickering neutral about twice a second.
- *Risk:* medium. A smiling pucker can look duck-like, and the OO hole mustn't drift to a corner (critic r11).
- *Verify:* lab stills first: U, W and O at smile 0, 0.4 and 0.8. Then `&toyfacelog` corner traces on 19 50.2–56.4 (June, [warm, wry]) and 19 56.88–57.8 ("Don't get cocky."): the dip on each rounded sound should be 30% or less.

**L8 results (2026-10-29, lips-r1; face.ts `TALK_SMILE`, `&toyoff=talksmile`).**
- On a rounded mouth, `roundOver` (the `ROUND_OVER` block, now a pure function) cuts the expression's corner pull by 0.3 × the rounding instead of 0.8. It evens the corners' one-sidedness by 0.5 instead of 0.9.
- The speech shapes' own pull (`lipsyncAt`'s `pull`, passed by perform.ts as `FacePose.speechPull`) and stretch go as before, and `mouthSide` stays centred.
- On 19 50.2–58.3 (`talksmile.mts`):
  - The expression's own cut on a rounded sound: median 80% → 30%.
  - The whole dip of the corners: 83% → 45% at smile 0.4. The rest is the speech's own "ee" spread giving way to the rounding.
- Face QA (teeth, lips, lids, skin) on the span: 0 records in both aspects.
- Lab stills: U, W and O at smile 0, 0.4 and 0.8 stay round and centred; nothing reads as a duck's bill.
- Clips: `out/review/10-lips-talksmile-book-19-50.2-58.3-*`.

**L9. Anticipation after silence.**
- *Change:* the first M/B/P, F/V, W or OO after 0.25 s or more of silence forms over ~0.15 s instead of 0.06–0.08 s, with its peak unmoved. The jaw stays shut until its own rise (the lesson of "Good").
- *Effect:* the lips meet softly before "But" and bite before "Fine": prepared, not sudden.
- *Risk:* low. Too long a press reads as a grimace.
- *Verify:* frames of 07 25.55–25.8, 10 63.3–63.5 and 01 82.0–82.2: the shape forms over 4–5 frames, with no dark opening before the voice.

**L10. Gentler ramps on everything but the contacts.**
- *Change:* `LIPS.rise`/`fall` 0.08/0.09 → ~0.11/0.12 for vowels, R, S and TH. Closures, F/V and `ROUND` are unchanged.
- *Effect:* the lips flow from vowel to vowel instead of flickering on every letter.
- *Risk:* medium; short vowels can smear.
- *Verify:* fewer one-frame lip moves in `snaps`; `vowelvis` and `shut` no worse. Frames of 02 49.98–50.5 and 01 42.6–44.

**L11. Lips peel apart.**
- *Change:* when a closure releases into a vowel with the jaw under 0.3, drive the seal morphs (face-rig.ts l.216) for ~2 frames, so the middle parts first.
- *Effect:* softer releases in close-ups.
- *Risk:* medium. A lingering keyhole would repeat "Good".
- *Verify:* an M-to-A lab sequence. Frames of 01 39.75–39.9 and 10 64.55–64.73.

**L11 results (2026-10-29, lips-r1; `PEEL`, `&toyoff=peel`).**
- As an M/B/P lets go into a small opening, the lips' sides stay met for a moment and the middle parts first. From 10 ms after the hold's end, for 70 ms, the face's seal is held at 1 easing to 0. This is the pucker's seal of the sides with its round middle hole (face-rig.ts `morphWeights`' new `peel`).
- The seal gives way as the jaw opens past `SEAL.open`'s 0.12–0.35, so a wide release parts at once.
- It shows on 252 releases, for 1 frame (median) and 2 at most, never 3. That matches the studios' one-frame release (L0): it's that frame, not an extra one, and too short to read as the "Good" keyhole.
- The speech channels are unchanged; only the shape of that frame changes.
- Clips: `out/review/10-lips-peel-*`.

**L12. Phonemes instead of spelling (last).**
- *Change:* build the keys from L7's phonemes behind `&toyphones=1`, mapped as in JALI:

  | phonemes | our shape |
  |---|---|
  | AA, AO, AW, AY | AW or A |
  | AE, EY | A |
  | IY, IH | I |
  | UW, W | U or W |
  | OW, OY | O |
  | R, ER | R |
  | UH | UL |
  | unstressed AH, IH | the new "uh" |
  | S, Z | S |
  | SH, CH, JH | CH |
  | F, V | FV |
  | M, B, P | MBP |
  | TH, DH | TH |
  | L, N, T, D, K, G, NG, HH | tongue and jaw only |

  Retire `MISREAD`, `SPELL`, `OU_OW`, `SILENT_E` and `STRESS.words` once the measures match.
- *Effect:* every word is said right by construction.
- *Risk:* high, since it changes every word.
- *Verify:* every measure above, plus clip pairs of 01 36–48, 16 28–34 and 19 50–57.


**L5 and L12 results (2026-10-29, lips-r1).** The user approved the download. CMUdict sits in `out/cache/cmudict/`; the show's 831 words are committed in `src/show/cmu-lexicon.ts` (`tools/toyface/cmulex.mts`; licence and credit in `docs/models.md`).

- **The audit** (`tools/toyface/cmuaudit.mts`) found:
  - vowels: 82 words, 245 of the show's 2,982 words. "we", "me", "be" were said "eh". "I", "my", "why", "try" were said "ee". "only", "program" and "cost" got a short o. "Felix" was "Feh-lix", and "yes" was a schwa;
  - lip contacts: 72 words. "enough" had no bite. "page", "-tion" and "-ture" had no lips out. "password"'s w was silenced, while "who" and "whole" were puckered;
  - syllables: 23 words. "Mr" had no vowel, so no jaw at all. The others are the syllabic l and n of "people" and "isn't".
  - "AI" was said "ay-ee": its letters' names ran together.
- **L12 (`PHONES`, `&toyoff=phones`).** The spelling still groups and times the letters. Where a word's dictionary vowels number its groups, each group takes its vowel from the dictionary. It also takes the dictionary's stress, except where `STRESS`'s hand list sets the rhythm ("nobody" is NO-buh-dee, not NO-BAH-DEE).
  - The contacts follow the dictionary: a gh said F, the SH/ZH/CH/JH spellings, and w's said or not.
  - "Mr" is said "mister", and an acronym's letters keep their own vowels ("AIs" too).
  - A reduced "so" keeps one "oh". Heteronyms ("read", "live") keep the spelling.
  - The audit drops to 28 words (74 times) for vowels and 41 words for contacts. What's left: "how"/"now" (the W after the vowel is the glide), the hand-stressed words, and the heteronyms.
  - Measures: `vowelvis` vowels seen under half of asked 10 → 6, under 0.7 81 → 69. `envcorr` 0.4492 → 0.4499. Pucker snaps over 0.3 rise 1,859 → 1,991: the "oh-oo" glides and the lips out on SH/CH.
  - Off: identical to before (`lipsdiff`).
  - Clips: `out/review/10-lips-phones-*` (16 "I'm just saying. I don't want to be alarmist.", 01 "My job… the AI we're building…", 19 "I said it would be fine.").
- **Left on the spelling:** the 23 words whose syllables differ. The syllabic l/n ("people", "isn't") would need a small extra jaw beat. "a.m." splits into two words.

**Round 2 (2026-10-30, lips-r2; switches `syllabic`, `letters`, `numbers`, `wordspan`, `spell2`, all `lipsr2`).** The leftovers above, and a sweep of every line for a wrong mouth.
- **The sweep** (`tools/toyface/lipssweep.mts`): every 10 ms of every line, the clean voice at its true placement against the mouth as it plays. Main had 36 spans (7.3 s) of the voice speaking with the mouth shut and 25 (4.8 s) of the mouth open in silence.
- **Why the envelope fell.** Mostly not L1. ElevenLabs' aligner puts a phrase's first word late and squeezed ("So," 0.77 s late) and a sentence's last word late and long (its last letter takes the pause). The mouth said those words where the voice didn't, and the old `envcorr` map partly hid it: it mapped the voice through the aligner's own edge words. `tools/toyface/voicemap.mts` gives each line's true offset (as `tools/voice/assemble.ts` places the clip); `envcorr` keeps both maps.
- **Words at the voice's time** (`WORD_SPAN`): where the CTC letters (L7's) and the voice's energy agree a word is elsewhere, the generator moves it there and fits its syllables (434 words). envcorr 0.4547 → 0.4989 (true map 0.4646 → 0.5165); the sweep 36 → 7 spans (the rest are performed sighs and laughs) and 25 → 1.
- **Syllabic l, n, 'd** (`SYLLABIC`): one more syllable where the dictionary has an unstressed AH0 before L/N/D that the spelling doesn't, fitted to the voice's own peak for it. A small beat: half the stressed syllable at most (J p50 0.28, played 0.23).
- **"a.m."** (`LETTERS`) said "ay-em"; **digits** (`NUMBERS`) said as words ("2015" had pressed lips for 0.9 s of speech).
- **Dropped:** giving loud unstressed syllables back their accent cut (up to +0.008 envcorr, but a line's peak / median 2.03 → 1.86–1.93). The hierarchy stays as L1 set it: 0.30 / 0.32 / 0.67.
- **Left:** six hiatus words (two vowels said as two syllables: "nuclear", "idiot"), and the performed tags.

## 4. Beyond the mouth

- **Overlap.** It was the lowest rubric row with every blind critic (2/5). Hair, bun, cardigan and hems should trail by 2–4 frames and settle after real moves (critic r17). Calm means small, not absent.
- **Weight.** This was critic r17's largest gap. June's walk has no down-and-up, and her sit goes from a straight-legged post to a 0.25 s drop.
- **Moving holds.** Seven near-identical frames read as dead (16 34.01–34.59). Studios keep holds alive with a breath, a drift and a late settle.
- **Accents on the stressed syllable.** `UPPER`'s nod lands before the word, so on "imPORtant" it's a syllable early. Time nods and brow flashes from dictionary stress and the voice's pitch peaks (the 2002 and 2004 studies).
- **Done (2026-10-29, lips-r1; `STRESS_TIME` in acting.ts, `&toyoff=stresstime`):** a longer word's `UPPER` accent (the brow flash, the nod or tilt, the chest's lean) lands on its stressed syllable. The syllable comes from the dictionary (L5), timed by the line's own characters, not its first letter.
  - 136 of the show's words move, a median +0.2 s: "imPORtant", "gal-VAN-ic", "superintel-LI-gence", "congratu-LA-tions".
  - Where the dictionary's vowels don't number the word's vowel groups, or the stress is on the first syllable, nothing changes. "INfrastructure" is kept on its first syllable, where the voice stresses it.
  - Clip: `out/review/10-lips-stresstime-*`.
- **Hands and two-shots** (critic r17):
  - fingers move as one block;
  - hands mirror each other on numbers;
  - both characters are posed at the same height.

## 5. Sources

- JALI, SIGGRAPH 2016: https://dgp.toronto.edu/~elf/JALISIG16.pdf (project: https://www.dgp.toronto.edu/~elf/jali.html)
- JALI in *Cyberpunk 2077*, SIGGRAPH 2020: https://doi.org/10.1145/3388767.3407339
- VisemeNet, 2018: https://arxiv.org/abs/1805.09488
- Disney Research, SIGGRAPH 2017 (the shape modes of speech): https://home.ttic.edu/~taehwan/taylor_etal_siggraph2017.pdf
- The natural statistics of audiovisual speech, 2009: https://pmc.ncbi.nlm.nih.gov/articles/PMC2700967
- The frame/content theory of speech, 1998: https://cambridge.org/core/journals/behavioral-and-brain-sciences/article/abs/framecontent-theory-of-evolution-of-speech-production/4863C373F8A52560D49DF516AD20FA17
- ITU-R BT.1359: https://en.wikipedia.org/wiki/Audio-to-video_synchronization
- Visual prosody, 2002: https://www.cstr.ed.ac.uk/downloads/publications/2002/paper.vtts.pdf
- Head movement and speech intelligibility, 2004: https://www.queensu.ca/psychology/sites/psycwww/files/uploaded_files/Faculty/Kevin%20Munhall/Munhall_Psyc_Sci.pdf
- Eyebrow movements and pitch, 1996: https://www.isca-archive.org/icslp_1996/cave96_icslp.html
- Gaze in conversation (1967), reviewed in 2025: https://www.frontiersin.org/articles/10.3389/fcomm.2025.1524453/full
- Eyeblink timing in conversation, 2010: https://link.springer.com/doi/10.1007/s00221-010-2387-z
- Tooth display and age, 1978: https://pubmed.ncbi.nlm.nih.gov/349139/
- MFA, 2026: https://arxiv.org/abs/2606.18466
- CMUdict: https://en.wikipedia.org/wiki/CMU_Pronouncing_Dictionary
- DreamWorks facial system, DigiPro 2015: https://doi.org/10.1145/2791261.2791262
- Disney facial rigging, SIGGRAPH 2013: https://disneyanimation.com/publications/a-deformer-based-approach-to-facial-rigging/
- *Stop Staring*, ch. 4: https://www.oreilly.com/library/view/stop-staring-facial/9780471789208/ch04.html
- Animation Mentor: https://www.animationmentor.com/?p=45180 and https://workshops.animationmentor.com/courses/animation/mastering-lip-sync-in-animation/
- A Pixar animator's lip-sync talk: https://animationapprentice.blogspot.com/2018/05/animating-lipsync-by-pixars-aaron.html
- Animation Apprentice: https://animationapprentice.blogspot.com/2021/03/speed-lipsync-how-to-animate-dialogue.html
- Pluralsight: https://www.pluralsight.com/resources/blog/software-development/proven-tips-animating-believable-lip-sync
