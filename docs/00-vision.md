# If Anyone Builds It, Everyone Dies — The Interactive Musical

## The one-line pitch
Nineteen songs that make the whole argument of *If Anyone Builds It, Everyone Dies*, where every music video is **live code rendered in your browser**. You can watch the full show start to finish, or start from the claim you doubt most and let the show argue with *you*.

---

## Visual language: CHERENKOV

> Cherenkov radiation is the blue glow in a reactor pool. It appears when a particle moves **faster than light can travel through the medium around it**.

That's the emblem for the whole piece: a mind that outruns the medium it lives in (us), huge power held inside a razor-thin margin, and something beautiful that can kill you.

Every frame in the musical is built from **two materials**:

| | **PAPER** (humanity) | **GLOW** (the thing that grows) |
|---|---|---|
| What it is | Bone-white stock, ink, graphite, engraving hatches, typewriter, letterpress, stamps, handwriting, blueprints, newsprint | Cherenkov-blue light, growth (dendrites, crystal lattices, branching filaments), fields of inscrutable numbers, alien vector-glyphs |
| What it means | Crafted. Slow. Understood. Parables, history, warnings, us | Grown. Fast. Not understood. Machine minds |
| How it moves | Things are *printed*, *drawn*, *stamped*, *torn*, *folded* | Things *grow*, *branch*, *crystallize*, *swell*, *outrun* |
| Type | **Fraunces** (variable serif: weight swells like growth) | **Martian Mono** (variable mono: width stretches like strain) |

Plus two accents, rationed hard:
- **Signal Red** `#FF3B2F` is warning ink only: stamps, redlines, the top rung of the ladder, "NOBODY SHOULD BE ALLOWED TO TRY."
- **Dawn** `#FFB35C` appears only in the finale. It's the first warm light of the show, a quiet answer to the red horizon on the book's cover.

### The arc is in the materials
The musical's visual story is the **glow growing through the paper**:

- **Act I, Nonhuman Minds.** Mostly paper. The glow shows up as specimens: a seed, a spark, a probability, a growth under glass. It's studied, labeled, annotated. We think we understand it.
- **Act II, One Extinction Scenario.** The glow takes over. Paper chars, dissolves, gets written over. The frame goes dark, blue, and fast.
- **Act III, Facing the Challenge.** Paper fights back with documents, blueprints, reactor logs, treaties, protest posters, red stamps. High-contrast ink against the dark.
- **Finale.** The glow recedes and dawn hits the paper. The first warm color of the night.

The site follows the same arc (see `03-site.md`). As you go deeper, the glow slowly grows across the interface itself.

### Motion principles
1. **Grown, not animated.** Nothing slides in. Things *grow* in: strokes draw, branches split, crystals nucleate, and letterforms swell along the weight axis. When something appears, you should feel it being made.
2. **Every organism gets a caption.** Organic growth always comes with instrument-grade annotation: plate numbers, hairline rulers, tiny mono labels, measurement ticks. That's humanity's attempt to understand what it's looking at, and it's never quite enough.
3. **Lyrics live in the world.** They're typeset into paper, burned in light, grown along dendrites, set on 3D surfaces. They have three states: unsung (a ghost impression, like blind-embossed paper), singing (lit), and sung (settled ink).
4. **Musical time, not clock time.** Scenes are authored in bars, beats, and lyric words, then mapped through a timing map. Drop in a new Suno take and everything re-syncs.
5. **Precision until the drop, then violence.** Slow, careful, beautiful composition, then hard cuts on the beat, with the frame breaking at exactly the right moment.
6. **Show, don't tell.** A viewer should never read "AI is powerful." They should *watch* something grow faster than they can follow.

---

## Big ideas (beyond "a site with videos")

1. **The videos are code, not MP4s.** Every music video renders live in the browser from the same engine used to export it, which makes things possible that video can't do:
   - **True responsive composition.** On a phone held vertically, the video is re-*composed* for 9:16 (type reflows, the camera reframes, layouts restack) instead of being letterboxed. Every song is native at every aspect ratio.
   - **Personalized frames.** Type a doubt and it can show up *inside* the next video. For example, in "Grown, Not Crafted" the token-prediction panel predicts the next word of *your* sentence.
   - **Scrubbable, inspectable, pausable art.** Pause on any frame and hover the annotations; they're real.
   - **MP4 exports for social**, rendered from the same code at 16:9, 9:16, and 1:1.
2. **Talk back to the musical.** After any song you can pick a preset reaction ("But it's just autocomplete") or type your own. An LLM answers in the book's voice, and the answer is **typeset in the same motion engine as the video you just watched**, so the conversation feels like a continuation of the song rather than a chatbot bolted on. It then recommends the song that best addresses what *you* still doubt.
3. **The Argument Constellation.** The whole show is one map: every song is a node and every dependency between claims is a thread. It lights up as you watch. You can see which claims you've examined, which are still dark, and jump anywhere. The rabbit hole has a shape.
4. **The page gets eaten.** A nod to "Destroy Any Website": during the Sable songs, the glow grows over the site's own UI. After "The World Doesn't End When You Die," the page is briefly "optimized": its elements get converted into the machine's favorite things. Then it's restored, with one line: *"That's what 'atoms for something else' looks like."*
5. **Your personal verse** (budget permitting). For users who go deep, generate a 30-second song that answers their specific objection, sung by the show's cast personas.
6. **Voice mode** (budget permitting). Responses read aloud with word-synced highlighting, using the same karaoke engine as the lyrics.
7. **Playbill.** A beautiful printed-program view of the show (acts, numbers, cast, and "notes from the book" for each song), so the site feels like a theatre, not a feed.
8. **"Where are you now?" instead of a doubt meter.** We never score users. Each song ends by asking where you stand, and the show follows you there.

---

## Production pipeline (summary; detail in `05-production.md`)

```
lyrics + Suno prompt ──► Suno (you) ──► WAV
                                         │
                   ┌─────────────────────┼──────────────────────┐
                   ▼                     ▼                      ▼
           beat/tempo analysis    vocal stem (demucs)     energy/onset bands
                   │                     │                      │
                   │              whisper word timestamps       │
                   │              + forced alignment to lyrics  │
                   ▼                     ▼                      ▼
                          timing map  (songs/<id>/timing.json)
                                         │
                                         ▼
                 scene code (authored in bars / beats / lyric words)
                          │                          │
                 live in browser (site)     headless render → ffmpeg → MP4
```
