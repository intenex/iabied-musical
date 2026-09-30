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
5. **Personas.** When a take nails a character's voice (NARRATOR in 01, SABLE in 10, SKEPTIC in 08, SISTER in 15), save it as a Persona and use it for that character's other songs. See the cast table in `docs/01-musical.md`.
6. **Numbers are written as words** on purpose ("one hundred point six five"). Digits get mangled.
7. **No real living people are named in lyrics.** They're referenced by role ("the godfather of AI"). It keeps the songs evergreen and avoids Suno's name filter.
8. `[brackets]` are structure and performance cues and are *not sung*. `(parentheses)` are backing vocals and ad-libs.
9. If a take runs long, tell Suno to shorten by deleting a verse, never the chorus. If it truncates, use **Extend** from the last good section.

## Send-back checklist (after you pick a take)

Drop the chosen WAV (or MP3) into `songs/<nn-slug>/audio/` and tell me. The pipeline in `docs/05-production.md` separates stems, aligns every word, maps the beats, and re-times the video automatically.
