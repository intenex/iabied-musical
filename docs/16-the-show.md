# The Show: the whole musical as one film

**Status (2026-10-08):** in production.
- Done: the book (22 scenes, pass 2), every scene voiced with Eleven v4 (the expressive re-voice, approved), the `#/show` player (radio plays until a scene's film exists), the scene engine, and the Designer Toy look (one style throughout).
- Released: book-01 r1. The rest are built, reviewed at full size and released in order (the live checklist is [progress/show.md](progress/show.md)).
- On hold: book-00 and book-20 until the user's custom Suno tracks replace the medleys ([show-music.md](show-music.md) §1).

**The ask (the user, 2026-10-07):** "allow the full musical to be played as a continuous movie… an engaging exposition that happens between the actual songs to stitch things together." They want:
- the scenes voiced with ElevenLabs v4;
- "an extremely good 3d rendering and modeling system… to cheaply make extremely high quality animations in a creative style… extremely crisp and compelling and very high quality";
- the show "maximally interactive" for people who want that, and a plain movie for people who just want to watch.

On style they added that the No. 09 puppets were "kind of horrific looking" and that they "really didn't like the old timey feel". So: nothing retro, nothing stop-motion, a completely different direction.

## Why: what the scenes are for

The main objection to the musical is that the songs aren't fully understandable on their own. In a real musical, the **book** (the spoken script) carries the story between numbers. Ours does three jobs before every song:
1. **Raise the objection** a smart newcomer actually has (the doubt taxonomy in [02-branching.md](02-branching.md)).
2. **Set the song up:** its names, premise and jargon, and how its parable maps to AI, said out loud in plain words. The song cards behind this are summarised per scene in each scene file's opening comment.
3. **Hand off:** the scene's last line runs straight into the film's first spoken line ("That's the thing about the future, Felix." → "Some things about the future, you can't know…").

## The book: one night, 11:52 p.m. to dawn

**Logline.** June has just quit her job on an AI lab's safety team. She comes to her brother's kitchen at midnight with her desk in a box. Felix is a charming optimist engineer with an offer letter from Galvanic on the table, and they want an answer by 9 a.m. He has every objection; she has the book. The songs are the stories she tells. By dawn he isn't sure she's right. He is sure he can't bet everyone on her being wrong.

| | |
|---|---|
| **June** | Dry, warm, exhausted, precise. She never preaches, and she concedes where the book's case is thin. |
| **Felix** | Quick, funny, likeable, never a strawman. His objections are the best ones, in the words skeptics really use. |
| **Ada** | Felix's daughter, 9. Seen, never heard: ElevenLabs refuses to design a child's voice. Her homework is on the fridge, she's asleep down the hall, and she's in the doorway at dawn, dressed for school. |
| **Mr. Okafor** | The downstairs neighbour, woken at 3 a.m. by the "game show". He asks the night's plainest question: "This thing gonna need you to show up?" |
| **Sable** | Galvanic's AI, from the book's Part II. Its glow takes over the kitchen in Act II (Cherenkov blue: the screens, then the walls). |

**Why Galvanic.** It's the book's fictional lab: Mink (No. 05) and Sable (Nos. 10–11) are Galvanic's. Making it Felix's offer turns the Act II story personal: "A lab. Let's call it Galvanic." / "Let's not."

**Running order and the night.**

| scene | clock | sets up | the objection |
|---|---|---|---|
| 00 Overture | 11:52 | the prologue's first moment (~10.6 s, r8): the title is the fine print on the back of Felix's offer letter; THE MUSICAL; the camera pulls back to the prologue's frame 0 ([overture-r8](progress/show-notes/overture-r8.md)) | — |
| 01 Prologue | 11:52 | 01 Easy Call | "Nobody can predict the future." |
| 02 So Far | 12:04 | 02 And Yet | "It thinks Lincoln invented the sandwich." / "It's decades away." |
| 03 The Greenhouse | 12:19 | 03 Grown, Not Crafted | "Somebody wrote it; they'll fix the line." |
| 04 Going Hard | 12:37 | 04 Go Hard | "It doesn't *want* anything." |
| 05 The Freezer | 12:58 | 05 Ice Cream | "We already train it to be nice." |
| 06 Ninety-One | 1:21 | 06 Correct Nest | "Smarter means kinder." |
| 07 The Hopes | 1:44 | 07 Hopes and Copes | "It'll need us / trade / leave." (and the hinge: it won't let us switch it off) |
| 08 The Beach | 2:06 | 08 Point a Stick | "It's in a box; tell me exactly how." |
| 09 The Game | 2:28 | 09 Could a Superintelligence… | "No magic. Specifics." |
| 09b A Knock | 2:51 | (Act I ends on a knock at the door) | |
| *Intermission* | | | |
| 10 Entr'acte | 2:51 | 10 Sixteen Hours | Okafor: "This thing gonna need you to show up?" Then Felix: "How would it actually go?" |
| 11 Just a Tool | 3:38 | 11 Sable-Mini | "We'd notice. It's a tool." |
| 12 The Ending | 4:02 | 12 The World Doesn't End… | "Most wants get full. It could stop there." |
| 13 The Engineer | 4:31 | 13 First Try | "We'll test and fix it. We'll get warnings." |
| 14 The Kettle | 4:53 | 14 Prompt Critical | "Slow and careful." |
| 15 The Alchemist | 5:14 | 15 Lead Into Gold | "If I don't, someone worse will." |
| 16 Alarmist | 5:33 | 16 I Don't Want to Be Alarmist | "They'd say so." / "It's marketing." / the fight over Ada |
| 17 The Race | 5:51 | 17 Ladder in the Dark | "If we stop, they win." |
| 18 The Plan | 6:09 | 18 Shut It Down | "You can't stop technology." / "The recipes get cheaper." |
| 19 Morning | 6:38 | 19 Where There's Life | the decision |
| 20 Curtain Call | 7:02 | — | bows and credits |

**Length.** About 14½ minutes of dialogue (13,200 characters), plus the overture and curtain call. With the ~70 minutes of songs, the show runs about 95 minutes.

**Pass 2 (2026-10-07)** followed three independent reviews: a script doctor, a first-time viewer and a fair skeptic. Their notes are in the session scratchpad and are summarised in the commit message.
- **A goal and a clock.** "Don't sign it." / "Give me till nine."
- **No scene sings its song first.** Each scene ends on a character line, not an announcement.
- **One real fight** (16: "I'm not using her. I'm counting her.").
- **Honest concessions.** In 13, the warning-shot point is "the book's thinnest page". In 18, the enforcement is "heavy-handed". In 19, June admits "Neither do I. Not all of it.", then makes the rocket standard.
- **The hinge said aloud.** "It won't let us switch it off" is now on the main track (07).
- **An Act I cliffhanger** (09b).
- **Ada is silent.** Okafor takes the 3 a.m. question.
- **Sound effects and room tone** (`@sfx`, `ambience:`).

**Running props** (each one pays off):
- the ice cube (01, melted by 13: "Easy call")
- the offer letter (01, face-down at 19)
- the fleece vest (01, 18)
- Ada's prime-number homework (06)
- the spoon microphone (09), whose "game show" wakes the neighbour (10)
- the phone face-down (11–12)
- the kettle (on at 14; it shrieks at 15 as No. 14 ends on "as safe as a teakettle")
- the window: black, then grey at 17, then dawn at 19. Dawn is the show's first warm light, which matches [00-vision.md](00-vision.md).

**Rules for writing scenes.**
- Each scene is 40–80 seconds.
- Plain words.
- One laugh at least.
- No real living people (roles only).
- Paraphrase the book, never quote it at length.
- Don't steal the song's own jokes and lines. Set them up.
- Felix's objection is always the strongest real version.
- Where the book's case is contested, June says so (the side question "So what's the real chance?" in scene 16).

The format is in `src/show/script.ts` (header) and [show/README.md](../show/README.md). The scenes are in `show/book/`.

## The pipeline

```
show/book/NN-slug.md ──► tools/voice (ElevenLabs eleven_v4, per-line cache in show/voice/)
                              │
                              ├─► public/show/audio/book-NN.m4a      dialogue + the next song's band "vamping till ready"
                              └─► public/show/timing/book-NN.json    lines, words and characters with times
                                         │
          scene engine (look TBD) ◄──────┤  lip-sync, blinks, eye-lines, gestures, camera: all automatic
                 │                       │
          render.ts → HLS ──► site #/show (scenes and songs back to back; radio play until a scene is rendered)
```

- **Voices:** see `show/cast.json`. Each line is cached by its own text, so editing one line re-voices only that line.
  - Credits: the account had about 19,000 characters left this cycle (2026-10-07). The main book is ~13,600. The optional side questions (~3,400) and any retakes need more.
- **Underscore:** under a scene's last few seconds, the next song's first bars of instrumental loop, cut from its own stem, and end on a bar line. The film's intro then continues like a band "vamping till ready".
- **The player:** `#/show` plays `src/show/running-order.ts`. A scene that has no film yet plays as a radio play: its voiced audio with word-synced subtitles. The whole show is watchable from day one, and each scene upgrades to animation when it's rendered.

## Look-dev: choosing the style

Eight directions were proposed (2026-10-07):
1. designer toy (soft vinyl 3D)
2. Clear Line (modern cel-shading)
3. Kinetic Vector (2.5D flat motion design)
4. Lumen (people drawn in lines of light)
5. Glasswork
6. modern Diorama
7. low-poly facets
8. Holo/Scan (Act II device)

1–4 are being built side by side as one test moment, the kitchen at 1 a.m. Each produces:
- a wide shot
- two close-ups
- a 9:16 frame
- a 2-second motion test

Labs: `npx tsx render/frames.ts --lab look-<toy|clearline|vector|lumen> --video easy-3d --at 0,1,2 --out <dir>`. Stills go in `docs/img/lookdev/`. The user picks one, which may be a mix.

What every direction shares, and what makes it cheap:
- **Automatic acting from the script and the voice timings:**
  - visemes from ElevenLabs' character timings
  - blinks, and eyes on whoever is talking
  - nods and gestures on *emphasised* words
  - expressions from the audio tags (`[tired]`, `[laughing]`)
  - blocking from a small vocabulary of stage directions (enters, sits, crosses to, picks up, looks at)
- **Automatic coverage, a virtual editor:**
  - an establishing wide
  - singles on the speaker, with cuts timed to the line (J and L cuts)
  - reactions on big lines
  - the 180° rule
  - `@shot` overrides in the script
- **Render cost:** 2–4 samples per frame, against the films' 8–24. A one-minute scene renders in minutes.
- **Live-capable:** the same scene code can run live in the browser for interactive mode.

## The scene engine (built 2026-10-08)

The user chose (2026-10-08) **Designer Toy** for the kitchen and **Lumen** for Act II.

Book scenes render like song films: video ids `book-NN`, registered in `src/videos/index.ts`.

| piece | file | what it does |
|---|---|---|
| staging | `@do` / `@set` lines in `show/book/*.md` | blocking the animation reads, e.g. `@do FELIX go window`, `@set lamp off`; vocabulary in `src/show/stage/blocking.ts` |
| blocking | `src/show/stage/blocking.ts` | where everyone is at t: walks between marks, sit/stand, facing, eye-line overrides, held props, gestures, and prop/light states |
| director | `src/show/director.ts` | acting cues (visemes, blinks, eye-lines, stress nods, emotions from the tags) and the automatic shot list |
| the stage | `src/show/stage/scene-section.ts` | one section that runs a scene and hands a StageFrame to the look on screen |
| looks | `src/cinema/look/toy/look.ts`, `src/cinema/look/lumen/look.ts` | implement `src/show/stage/look.ts` |
| camera grammar | `src/show/stage/camera.ts` | where the camera goes for each shot kind (the 180° rule, push-ins) |
| blocking preview | `src/show/stage/preview-look.ts` | grey stand-ins; force it with `?look=preview` |
| release | `render/scene.sh <id> <rev>` | renders both aspects and packages HLS; add the id to `src/show/scene-films.ts` and `#/show` plays the film instead of the radio play |

**One look throughout (the user, 2026-10-08):** every scene is Designer Toy.
- When June switches the lamp off (scene 10), the toy kitchen plays on in the dark by moonlight, city glow and the laptop, until it comes back on in 13.
- Lumen is retired: `?look=lumen` still shows it, for reference.
- The overture and curtain call use the exterior look, which wraps the toy kitchen.

**Doors open by hand.** `@do NAME open|close door|window|freezer` walks the actor to the opening's handle mark, and the prop changes when the hand reaches the handle (`PropState.by`). Walks between the flat and the porch wait for the door, and the walker opens it if it's shut. A bare `@set door open` still works, but the QA flags it.

**Side questions render too.** `book-NN~side` (`SIDE_IDS` in `src/show/stage/book-ids.ts`) plays in the kitchen as it stands at the side's place in its scene.

**Interaction QA (run before every review):** `npx tsx render/toy-qa.ts --video book-NN --out <dir>`. It scans the whole scene in a few seconds. It flags body–prop and body–set penetration, arm-through-body, held props floating or inside the body, tipped containers, doors moving with no hand on them, people in a door's swing or walking through a closed door, and sliding feet. It also renders close-ups of the worst issues (toy-props; docs in `docs/progress/show-notes/look-toy.md`).

**Acting from the voice:** the face follows each `[audio tag]` from where it sits in the line (`tagTimes`). The direction rules for the voices (expressive but natural, at most one laugh per line, a `@beat` for stage action) are in `show/voice-sample/README.md`.

**Editing a scene's staging:** change its `@do` lines, then re-time it, which costs nothing: `npx tsx tools/voice/voice.ts scene <NN>` re-assembles from the voice cache. Then preview it: `npx tsx render/frames.ts --video book-NN --q '&look=preview' --at …`.

**Builders (2026-10-08):**
- `toy-scenes`: the characters, the acting and the camera (`src/cinema/look/toy/` except `set*`).
- `toy-props`: the set, props, openings, the dark kitchen, the exterior look and the QA tool.
- `voice-director`: the expressive re-voice.
- Earlier, now finished: toy-set, look-toy, look-lumen, overture.

## Interactivity: watch, or play along

One toggle on `#/show`.
- **Watch:** never pauses. It's a movie.
- **Play along:** the same movie, with ways in.
  1. **Side questions:** pre-voiced chips at the end of a scene (`? side … ?end` in the script), e.g. "Build what, exactly?", "Has that actually happened?", "So what's the real chance?". Each plays a short exchange, then the show resumes.
  2. **Take Felix's seat** (next): pick which objection he raises next. The show detours to the song that answers it, using a short alternate bridge, then rejoins the night.
  3. **Talk to June** (later): your own objection, answered live in her voice. It uses an LLM plus `eleven_v4_turbo` streaming (~150 ms to first sound), lip-synced in the browser. It follows the Guide's honesty rules ([12-experiences.md](12-experiences.md) §5): steelman, cite, concede, never claim to be human.
  4. **Play the game show:** buzz YES or NO before each reveal in No. 09.
  5. **Predict, then reveal:** before a true story, e.g. scene 04's breakout ("what do you think the agents did?").
  6. **Your choices remembered,** on the device only. In Act II, the story can call back the objection you picked in Act I.
  7. **The intermission lobby:** the playbill, your place on the Constellation, and the 30-second check-in.
  8. **Pause and explore:** pause a scene, look around the kitchen, and tap a prop for its book note.

## The idea list: everything around the musical

**The film**
- One continuous ~95-minute master with chapters, for YouTube and archiving.
- A 30-minute cut: scenes plus each song's highlight.
- A trailer.
- "Previously…" recaps when you resume mid-show, generated from the script.
- Exit music: each song's last chord rings under the next scene's first seconds.

**Sound**
- Room tone and foley (fridge hum, kettle, rain, dawn birds), made with ElevenLabs sound effects and cached like the voices.
- Dubbed editions: v4 speaks 90+ languages, so the book scenes can be re-voiced in each language with the same characters, plus translated lyric subtitles. This is the single biggest reach multiplier.
- An audio-described track.
- A podcast/audio-drama edition of the whole show.

**Sing and share**
- Karaoke for every song: we already have the instrumental stems and word timings.
- Share clips: any line of a scene or song as a 9:16 clip with captions.
- Vertical shorts auto-cut from both aspect ratios.

**The musical as a musical**
- A printable libretto: the book plus the lyrics.
- A playbill.
- A cast-album page.
- A free school and community production kit: libretto, lead sheets, backing tracks from the stems, staging notes, and a free licence to perform it.
- Classroom and book-club guides with honest discussion questions.

**The site**
- The Guide linked from every scene.
- "Why?" during a song: the book note for the line being sung, from the storyboards' line-to-book maps.
- Watch parties: synced viewing with friends and live reactions.
- The credit screen (directive 5), which is the curtain call.

**Measurement**
- Keep [12-experiences.md](12-experiences.md)'s principles: measure understanding, not conversion; show disagreement; no manipulation.

## Roadmap

1. **Now:**
   - the book v1
   - the voice pipeline
   - `#/show` with radio plays
   - look-dev of four styles, so the user can pick
2. **Then:**
   - the scene engine in the chosen look: characters, the kitchen set, the night-to-dawn light rig, automatic acting and coverage
   - the prologue first, reviewed at full size in both aspect ratios
   - then all 21 scenes
3. **Then:**
   - the overture and curtain call music
   - underscore polish
   - the continuous master
   - release on the site
4. **Then:** play-along (side questions, take Felix's seat), Talk to June, the game-show buzzers, karaoke.
5. **Then:** dubbed editions, the podcast, shorts, the libretto and playbill, the production kit.

## Open decisions (the user's)

1. The look, after the look-dev frames.
2. ~~The frame story~~ approved (2026-10-07: "a great direction").
3. ElevenLabs credits for the side questions and retakes.
4. ~~Voices~~ chosen: Sarah (June) and Roger (Felix).
5. Whether the overture titles and credits name the book's authors. Credits are attribution, not depiction, but the house rule is not to name living people in visuals, so ask first.
