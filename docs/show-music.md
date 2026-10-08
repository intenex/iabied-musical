# The show's scene score: Suno prompts

The book scenes currently have only an ambience bed, plus a few bars of the next song's instrumental vamping under the last line. This is a proper score for the spoken scenes: eight instrumental cues in one house palette, so the play between the songs feels like one film. The songs jump between genres, from synthwave to operetta to gospel; the score is the constant.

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
