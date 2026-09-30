# Branching: how the show follows your doubt

The source of truth is `src/content/catalog.ts` (`SONGS`, `DOUBTS`). This document explains the design.

## Two ways in

| Door | What happens |
|---|---|
| **Watch the show** | The canonical order 01→19 (see `01-musical.md`). After each song, the "Where are you now?" card still appears, but **Continue the show** is the primary button. |
| **Start with your doubt** | An intake form lists 17 common objections in the words a skeptic actually uses. Picking one opens the song that answers it most directly. Typing your own objection sends it to the Guide, who answers and recommends a song. |

## The loop after every song: "Where are you now?"

1. **Three preset exits.** These are the objections this particular song most often provokes, each routed to the song that answers it. (For example, after *Grown, Not Crafted*: "It's still just predicting text. It doesn't want anything." → *Go Hard*.)
2. **Free text.** "Or say exactly what doesn't add up…" opens the Talk panel. The Guide steelmans the objection, answers with the book's reasoning, then recommends the next song via structured output (`next`, `why`, `followups`).
3. **Continue the show.** Always available, so the linear path is never lost.

We never score the viewer or show a "doubt meter". The show just goes where they are.

## Routing rules

- Every song has 3 exits. Exits favor **downstream** claims (answers the viewer hasn't seen) and occasionally route **upstream** when the objection really lives in an earlier link. For example, "that's too specific to be a prediction" → *Easy Call*.
- Special destinations: `@talk` (open the conversation), `@act` (what you can do), `@constellation` (the map), and `@curtain`.
- The Guide prefers songs the viewer **hasn't watched** (`watched` is sent with every request) and never recommends the song they just finished.
- **Offline mock.** With no API key, a keyword router over the same objection taxonomy answers in the Guide's voice. The demo is fully usable without a backend key.

## Doubt taxonomy → songs

| Doubt (as a skeptic says it) | Primary answer | Backup |
|---|---|---|
| Nobody can predict the future. | 01 Easy Call | — |
| Superintelligence is decades away. | 02 And Yet | 17, 01 |
| It's just autocomplete / a tool. | 03 Grown, Not Crafted | 04 |
| Machines don't want things. | 04 Go Hard | 03 |
| We built it; we'll make it do what we want. | 03 Grown, Not Crafted | 05 |
| Just train it to be nice. | 05 Ice Cream | 10 |
| Something that smart would be good. | 06 Correct Nest | 07 |
| It would need us / trade / leave Earth. | 07 Hopes and Copes | — |
| It's in a computer; unplug it. | 08 Point a Stick | 11 |
| How exactly would it kill everyone? | 09 Could a Superintelligence Do That? | 10, 08 |
| We'll fix problems as they show up. | 13 First Try | 14 |
| The labs have safety handled. | 15 Lead Into Gold | 16 |
| This is fearmongering. | 16 I Don't Want to Be Alarmist | 01 |
| If we don't, someone worse will. | 17 Ladder in the Dark | 15 |
| The benefits are worth the risk. | 15 Lead Into Gold | 16 |
| You can't stop technology. | 18 Shut It Down | 19 |
| I believe it, and it's hopeless. | 19 Where There's Life | — |

## The Constellation

Songs are stars on an inward spiral, from Overture at the rim to Finale at the center. `dependsOn` threads connect each claim to the claims it builds on. Watched songs glow, and a thread lights up once both of its ends are examined. It answers "where am I in the argument?" at a glance, and anything can be played from it.

## Guide contract (LLM)

System prompt: `server/brief.ts`. It contains a condensed but complete version of the book's argument, the catalog with claims, and hard rules:
- Steelman in one sentence, then answer specifically in 110–190 words.
- **Honesty over persuasion.** No invented facts or quotes. Distinguish the book's predictions from established facts, and note real disagreement.
- No manipulation, flattery, or fear-mongering. Move toward hope and action when the viewer is convinced or anxious.
- Mark at most 3 key phrases with `*asterisks*`, which the kinetic renderer highlights.
- End with `<<<{"next","why","followups"}>>>`.

Provider-agnostic: `LLM_PROVIDER=openai|anthropic|mock` plus `LLM_MODEL`. Any OpenAI-compatible endpoint works via `OPENAI_BASE_URL`, so the model you had in mind drops in with an env change.
