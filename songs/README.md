# Songs: lyrics and Suno prompts

Each file has:
- **What it has to land**: the claim(s) a listener must walk away holding
- **Suno**: copy-paste blocks for *Custom* mode: **Style of Music**, **Exclude Styles**, recommended settings, and **Lyrics**
- **Visual treatment**: engine mix and shot ideas
- **Where are you now?**: the branch exits offered after the song

## How to use these in Suno

1. Use **Custom** mode. Paste *Style of Music* and *Lyrics* exactly.
2. Paste *Exclude Styles* into the exclude field (under More Options).
3. Suggested sliders are starting points. Raise **Weirdness** for more surprising takes and **Style Influence** for tighter genre adherence.
4. Generate 4–8 takes and pick for **hook first, then diction**. The lyrics carry the argument, so if a take mumbles a key line, reject it.
5. **Personas.** When a take nails a character's voice (NARRATOR in 01, SABLE in 10, SKEPTIC in 08, SISTER in 15), save it as a Persona and use it for that character's other songs. See the cast table in `docs/01-musical.md`. A Persona carries one voice, so in a duet apply it only if the other voice still comes through (otherwise generate without it).
6. **Numbers are written as words** on purpose ("one hundred point six five"). Digits get mangled.
7. **No real living people are named in lyrics.** They're referenced by role ("the godfather of AI"). It keeps the songs evergreen and avoids Suno's name filter.
8. `[brackets]` are structure and performance cues and are *not sung*. `(parentheses)` are backing vocals and ad-libs.
9. If a take runs long, tell Suno to shorten by deleting a verse, never the chorus. If it truncates, use **Extend** from the last good section.

## Writing rules (every song, standing)

The audience is **laypeople who never read the book** and have no technical background. Understandable first, then compelling and educational, and still witty and catchy.

1. **Each song stands alone.** The site lets people jump in anywhere, so set up every name, premise and parable inside the song: who Sable and Galvanic are, what the birds care about, why the King hangs the town.
2. **Analogies land on AI out loud.** A parable must say, in the lyrics, how it maps to AI. Don't leave the listener to infer it.
3. **No unexplained jargon.** Replace or explain gradient descent, weights, GPUs, alignment, interpretability, "comparative advantage", "NP-hard" and the like in the line itself.
4. **Speakers must be audible.** Suno can't reliably sing two same-gender voices.
   - Give different characters different genders, and tag every block, e.g. `[Verse 1: Female Vocal, THE LOOKOUT]` / `[Male Vocal, THE SKEPTIC]`.
   - Never write overlapping counterpoint (Suno merges it); alternate lines instead. Use `[Duet]` only for lines truly sung together.
   - Name the voices in the Style of Music, and leave the Vocal Gender setting unset for duets.
   - Cast rule: THE SKEPTIC is always a male baritone, so his counterparts are female.
5. **Spell for the ear.** Write "led" for the metal, and numbers as words. The video can display a different spelling.
6. **Facts and arithmetic are exact.** Rounded numbers must still add up (thirteen thousand + one eighty-seven thousand = two hundred thousand). Outside facts and recent events are verified, with sources in the song's revision notes.
7. **Recent real events are welcome** when they make a point land harder, e.g. the 2026 OpenAI sandbox breakout in No. 04.
8. **Every revision is logged** in a `## Revision notes` section at the end of the song file, as old → new with the reason.
9. **Write for Suno's delivery** (learned from takes):
   - Put **one sentence per line**, and add `[pause]` after a line that must land on its own. Suno runs spoken sentences together otherwise (No. 14's intro and outro).
   - **Don't put a colon mid-phrase** if you don't want a stop there, and give a name or label its own line if it needs a beat ("Curse one: speed." rushed "speed").
   - Write **"AI", not "A.I."** (the dots can read as stops).
   - Put **a voice tag above every line** in duets (`[Female Vocal: THE LOOKOUT alone …]`). A tag only reliably carries to the next line.
   - Parentheses are often (not always) sung as backing. Brackets are never sung.
   - Fast patter and rap make technical lines unintelligible. Prefer sung lines at a tempo where every word is clear (No. 14's rewrite).
   - The lyrics field takes at most 5000 characters, and Style at most 1000.

## Send-back checklist (after you pick a take)

Drop the chosen WAV (or MP3) into `songs/<nn-slug>/audio/` and tell me. The pipeline in `docs/05-production.md` separates stems, aligns every word, maps the beats, and re-times the video automatically.
