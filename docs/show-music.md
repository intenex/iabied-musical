# The show's music between the songs: Suno prompts

Two parts:
1. **The overture and curtain call:** custom tracks to replace today's cut-together medleys. These are first, and they hold up the release of `book-00` and `book-20`.
2. **The scene score:** quiet instrumental cues under the spoken scenes.

## 1 · The overture and the curtain call (custom tracks)

The user's call (2026-10-08): the medleys cut from the songs work, but custom tracks will be better. **Neither film goes live until these exist.**

**Two ways to make each. A is recommended.**

- **A · A Cover of the current medley** (keeps the show's real melodies, and its timing):
  1. Upload the current medley to Suno: `out/suno-upload/overture-medley (44s).m4a` / `out/suno-upload/curtain-call-medley (105s).m4a`.
  2. Make a **Cover** with the style below. The Cover keeps the melodies and the section changes where they are, so the films' cuts stay on the music, and it re-orchestrates everything as one piece instead of a medley.
  3. Generate 2–4 takes and keep the most cinematic.
- **B · Fresh, from the prompt alone:**
  - Use the style and the lyrics-box structure below.
  - Longer is fine (the overture 60–75 s, the curtain call 100–120 s).
  - I re-key the films' shots to the take's sections afterwards. Every shot is keyed to named music marks (`src/cinema/look/exterior/EDIT.md`), so that's quick.

Save the takes as `songs/show-cues/overture/take1.m4a` and `songs/show-cues/curtain-call/take1.m4a` (`take2`… for alternates), then tell me which you prefer.

### `overture`: the title, the city at night, three windows, the kitchen

What the picture does, in order (the music should follow it):
1. The title over black.
2. The city fades up at night.
3. A programmer typing at his monitors.
4. A couple asleep in front of the TV.
5. A nurse home from a long shift.
6. Felix's kitchen window.
7. The camera pushes through the glass and lands on the prologue's first frame, which starts in D minor under the dialogue.

**Style:**
```
Cinematic musical theatre overture, instrumental, D minor, 100 BPM. Opens with a single dramatic piano chord in silence, then a ticking clock and soft heartbeat pulse under low strings as a city appears at night. Sections pass like windows: crisp typewriter-click percussion with a cold synth arpeggio; a delicate music box lullaby; a tired, tender piano arpeggio with cello. Builds to a warm full-orchestra statement of the main theme, swells, then settles onto one long held piano chord that fades into silence. Felt piano, strings, celesta, light brass, subtle analog synth pulse. Hopeful but uneasy, clever, cinematic
```
**Exclude styles:** `vocals, singing, choir, rap, EDM drop, distorted guitar, heavy drums`

**Lyrics box (structure; Instrumental on):**
```
[Instrumental]
[Intro: one piano chord, silence]
[Night: ticking clock, heartbeat pulse, low strings]
[Window 1: typewriter clicks, cold synth arpeggio]
[Window 2: music box lullaby]
[Window 3: tired piano arpeggio, cello]
[Build: the main theme, full orchestra]
[Swell]
[Outro: one long held piano chord, fade to silence]
```

### `curtain-call`: morning send-off, the bows, the credits, the final card

What the picture does, in order:
1. **Morning (it follows No. 19, "Where There's Life", C major):** Felix sees Ada off to school, Mr. Okafor raises his coffee downstairs, and Ada waves up from the pavement.
2. **The bows:** held frames with name cards, then the whole company in the windows.
3. **The credits:** the song list rolls as the camera rises into the sunrise.
4. **The final card:** "What you can do".

**Style:**
```
Joyful Broadway curtain call and bows, instrumental, C major, 112 BPM. Opens gentle and warm: morning piano, soft strings, birdsong-like flute, a light glockenspiel melody like a child waving goodbye. Then a rousing full-company bows march: punchy brass, bright piano, swinging rhythm section, handclaps, wordless gospel choir oohs, big and celebratory. Then the credits: an expansive, emotional orchestral reprise of the main theme rising like a sunrise. Ends with a quiet solo piano statement of the theme and a final soft chord. Hopeful, earned, uplifting
```
**Exclude styles:** `lead vocals, rap, EDM, distorted guitar, sad, dark`

**Lyrics box (structure; Instrumental on):**
```
[Instrumental]
[Intro: morning piano, strings, birdsong flute]
[Theme: glockenspiel melody, light and playful]
[Bows: full company march, brass and handclaps, choir oohs]
[Bows: bigger, celebratory]
[Credits: orchestral reprise of the main theme, rising]
[Credits: swelling, sunrise]
[Outro: solo piano, the theme, one final soft chord]
```

*(Optional, later: a sung company finale for the bows, with lyrics by me, in the songs' own lyric rules. Say the word and I'll write it.)*

## 2 · The scene score

The book scenes currently have only an ambience bed, plus a few bars of the next song's instrumental vamping under the last line. This is a proper score for the spoken scenes: eight instrumental cues in one house palette, so the play between the songs feels like one film. The songs jump between genres, from synthwave to operetta to gospel; the score is the constant.

**Made in code, not Suno** (the user, 2026-10-11): each cue is composed as a score in `show/score/<cue>.py` and rendered with sample libraries by `tools/score/` (the builder's note: [progress/show-notes/show-score.md](progress/show-notes/show-score.md)). The Suno prompts below are now the composition briefs.

**The palette** (every cue): felt piano, upright bass, cello and a small string section, celesta, soft brushed kit. A faint ticking-clock or analog-synth pulse is the AI-era thread; it echoes the overture's ticking clock and heartbeat. No vocals, ever. It's mixed about 24 LU under the dialogue and ducks further under every line, so it needs to be warm and simple rather than busy.

## How to make them (Suno)

1. Make **cue A first**, with Instrumental on, and generate 2–4 takes. Pick the one with the most hummable little melody.
2. **Optional but best:** make cues B, C, D, F and G as **Covers of the cue A take you picked**. Paste each cue's style below into the cover's style box, so the same melody runs through the night in different moods (a leitmotif). If a cover drifts too far from its brief, a fresh generation from the prompt alone is fine.
3. Cue E (Mr. Okafor) and cue H (the intermission) are their own pieces.
4. Each cue should be **2–3 minutes**, with a long, even middle that loops cleanly. The tool cuts and loops it to each scene's length.
5. Save each take as `songs/show-cues/<cue-id>/take1.m4a` (`take2.m4a`… for alternates); m4a or mp3 is fine. Then tell me which take you like, or I'll pick by listening with the tools.

For every cue:
- **Exclude styles:** `vocals, singing, choir, humming, spoken word, rap, heavy drums, EDM drop, distorted guitar`
- **Lyrics box:** the structure tags given per cue, nothing else.

---

### A · `midnight-kitchen`: the main theme (June and Felix)

Scenes: 01 Prologue, 02 A Fable, 05 Ice Cream, 09 The Game. Also the default for any scene without its own cue.

**Built in code** (`show/score/midnight-kitchen.py`, 2026-10-11): fitted to 02 at 82 BPM, not 84, which puts its section changes in 02's pauses.

**Style:**
```
Intimate late-night chamber jazz score, 84 BPM, D minor drifting to F major. Warm felt piano melody, a simple wistful four-note motif, soft upright bass, brushed snare, gentle cello countermelody, celesta sparkle, faint ticking clock pulse. Wry, warm, a little tired, like a midnight kitchen conversation between siblings. Sparse, soft dynamics, film underscore, instrumental
```
**Lyrics box:**
```
[Instrumental]
[Intro: solo felt piano, the motif]
[Theme: bass and brushes enter]
[Bridge: cello takes the motif]
[Theme: piano and cello together]
[Outro: piano alone, the motif, unresolved]
```

### B · `talk-me-out-of-it`: the argument (curious, cerebral, a ticking pulse)

Scenes: 03 The Greenhouse, 04 Going Hard, 07 The Copes, 08 The Beach, 15 The Alchemist, 17 The Race.

**Style:**
```
Curious, cerebral film underscore, 96 BPM, A minor. Plucky pizzicato strings and marimba ostinato, soft analog synth arpeggio, muted felt piano answering phrases, upright bass, light tick-tock percussion like a clock and a chess timer. Thinking music: playful tension, puzzles being worked out, never aggressive. Steady, even, loop-friendly, instrumental
```
**Lyrics box:**
```
[Instrumental]
[Intro: tick-tock pulse and pizzicato]
[Section A: marimba ostinato, piano answers]
[Section B: synth arpeggio joins, slightly more urgent]
[Section A again]
[Outro: pulse alone]
```

### C · `small-hours`: tender (June's honesty, the window, the fight's aftermath)

Scenes: 06 The Birds, 13 First Try (after the lamp comes back on), the end of 16 Alarmist, 18 The Plan.

**Style:**
```
Tender, fragile solo felt piano and cello duet, 66 BPM, D minor resolving to B-flat major. Slow sustained cello lines, gentle piano arpeggios, soft string pad, occasional celesta like distant stars, quiet room tone. Exhausted, loving, honest, 3 a.m. stillness. Very sparse, lots of space, cinematic underscore, instrumental
```
**Lyrics box:**
```
[Instrumental]
[Intro: solo piano, soft]
[Verse: cello enters, slow melody]
[Swell: string pad, a little warmer]
[Verse: piano and cello, quieter]
[Outro: one sustained cello note fading]
```

### D · `lights-out`: Act II dread (the lamp is off; "It made the plague")

Scenes: 10 from the moment June switches off the lamp, 11 Just a Tool, 12 The Ending.

**Style:**
```
Dark minimal ambient film score, 60 BPM, D minor. Low sustained cello and bass drones, a slow muffled heartbeat sub pulse, cold glassy synth pads, distant detuned felt piano notes far apart, faint electrical hum like a laptop in a dark room, soft reversed swells. Hushed dread, anxious, still, intimate, never loud. No melody hooks, no drums, instrumental
```
**Lyrics box:**
```
[Instrumental]
[Intro: drone and hum]
[Section: heartbeat pulse enters, distant piano notes]
[Section: glassy pads rise slowly]
[Section: everything thins out]
[Outro: drone alone]
```

### E · `the-knock`: Mr. Okafor (sleepy, grumpy, comic)

Scenes: 09b Knock, and the start of 10 Entr'acte at the door (until he leaves).

**Style:**
```
Sleepy comic chamber underscore, 100 BPM lazy swing, F major. Grumbling bassoon and tuba walking line, plucked pizzicato strings, soft brushed snare, a sleepy clarinet sigh, little muted trumpet comment. A grumpy neighbour in a bathrobe shuffling upstairs at 3 a.m.: dry, warm, gently funny. Light and quiet, instrumental
```
**Lyrics box:**
```
[Instrumental]
[Intro: bassoon and tuba shuffle]
[Theme: clarinet sighs over pizzicato]
[Theme: muted trumpet comments]
[Outro: tuba walks off, one last bassoon grumble]
```

### F · `the-kettle`: rising tension (the kettle, the fight over Ada)

Scenes: 14 The Kettle, 16 Alarmist (until the fight breaks).

**Built in code** (`show/score/the-kettle.py`, 2026-10-12): F minor at 104.89 BPM, not E minor at 88. No. 14's take, which 14 hands off to, really runs at 104.96 BPM in F minor, so the cue sits on its vamp's bar grid and ends in its key.

**Style:**
```
Slow-building tension film underscore, 88 BPM, E minor. Quiet string tremolo slowly growing, low piano ostinato on one repeated note, ticking clock, airy flute harmonics like a kettle starting to whistle, cello swells rising in intensity, subtle sub pulse. Pressure building in a small kitchen. Starts almost silent, grows steadily, never explodes, instrumental
```
**Lyrics box:**
```
[Instrumental]
[Intro: ticking and one piano note, almost silent]
[Build: string tremolo enters]
[Build: flute harmonics, cello swells]
[Peak: full strings, held, tense]
[Outro: sudden drop to the ticking alone]
```

### G · `morning`: dawn (Ada in the doorway)

Scene: 19 Morning. It hands off into No. 19 "Where There's Life" (C major, 74 BPM), so key and tempo match.

**Style:**
```
Warm hopeful dawn film underscore, 74 BPM, C major. Gentle grand piano, soft string section swelling slowly, glockenspiel and celesta like first light, light woodwinds like birdsong, upright bass. Tired but hopeful, the first warm light after a long night, a child waking up. Tender, rising, never triumphant, instrumental
```
**Lyrics box:**
```
[Instrumental]
[Intro: solo piano, quiet]
[Theme: strings rise softly, glockenspiel]
[Theme: woodwind birdsong, fuller]
[Outro: piano alone, resolved, open]
```

### H · `intermission`: the interval (the break between Act I and Act II)

Plays under the intermission card, about 2–3 minutes.

**Style:**
```
Relaxed late-night lounge jazz piano trio, 92 BPM, C major and A minor. Warm acoustic piano improvising on a gentle wistful melody, brushed drums, walking upright bass, a soft vibraphone. Theatre interval music: the lobby, a drink, a breath before the second act. Smooth, elegant, unobtrusive, instrumental
```
**Lyrics box:**
```
[Instrumental]
[Intro: piano alone]
[Head: trio plays the melody]
[Solo: piano improvises, vibraphone comps]
[Head: melody returns]
[Outro: soft ending, last chord rings]
```

---

## How it fits (for the tools)

- A scene's front matter gets `score: <cue-id> [start s]`. tools/voice mixes the cue under the whole scene, about 24 LU under the dialogue, ducking another 6 dB under each line, with a fade in and out.
- The existing end-of-scene vamp (the next song's own instrumental) still takes over for the last bars, so every hand-off into a song stays on its downbeat.
- Short events, such as the lamp going off, the lamp-on flare, the knock and the phone buzz, stay ElevenLabs sound effects (`@sfx`).
