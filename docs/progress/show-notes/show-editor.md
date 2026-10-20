# show-editor: no wasted space between the songs (2026-10-19)

The user (2026-10-19): "the Overture is totally unnecessary in the giant wasted space it takes up there - just a simple lead in that's quick to the first video could be really good let's try that. No wasted space at all, focus on making this super efficient throughout for these small animations between everything."

## Done

**1. The overture is a 6.5 s lead-in (was 44.1 s; 9ecd445c).**
- What plays:
  1. The title over a beat of silence.
  2. THE MUSICAL pops at 1.5 s on Where There's Life's bright piano run.
  3. At 2.9 s the kitchen window fades up on that song's bar-81 piano phrase, joined two beats early so it keeps the song's beat.
  4. One steady push in on the window (`WINDOW_PUSH` in `src/cinema/look/exterior/look.ts`), with Felix at the table through the glass. He looks up at June over the last 1.5 s.
  5. 01 cuts in to the room as the phrase dies away.
- The audio runs continuously from 1.5 s to the end, with no silence.
- The song stems aren't on this Mac, so `tools/voice/medley.ts` gained `from:` (cut a piece from an audio file). The two pieces come from r4's medley, archived as `show/music/overture-medley-r4.m4a`; it's the same git blob as the old `book-00.m4a`, so the repo didn't grow.
- **Not heard by a human yet.** Someone should listen to the sting and the phrase join.
- Test renders are in the session scratchpad, `show-editor/`:
  - `b00.mp4` (1280×720 with audio)
  - `b00-into-01.mp4` (the hand-off into 01's opening; the cut reads clean)
- **Release:** 00 needs a new revision. The live r4 is the 44 s film. Use r5, which makes the user's custom Suno overture r6.

**2. Dead air in the book scenes: measured, then trimmed where safe.**
- The pipeline is already tight:
  - Every scene has 0.6 s before its first line and 0.8 s after its last (the tail plays under the vamp, straight into the song).
  - Lines are 0.18–0.3 s apart.
  - Real silences inside voiced lines: only about 12 s across 01–19 if every pause of 0.5 s or more went to 0.4 s, and they're acting (16's "I'm counting her" pause drives `pauseKnit`). Left alone.
- The rest is the 46 `@beat`s on the main track: 40.3 s in all.
- Trimmed the pure pauses that sit before each scene's vamp, one commit per scene: **4.0 s across 7 scenes.**

| scene | where | beat | why it can be shorter |
|---|---|---|---|
| 10 | Okafor: "…he needed me to show up." → "This thing gonna need you to show up?" | 1.0 → 0.7 | a setup pause; 0.7 still sets the question apart |
| 10 | after Okafor's question → "…Goodnight, Mr. Okafor." | 1.5 → 1.0 | the question still lands on a full second |
| 11 | after the phone's chime and the turn of the phone → Felix reads it | 0.8 → 0.5 | the turn is already in the gap before it |
| 12 | opening: the phone face-down, then "It made the plague." | 0.8 + 1.2 → 0.6 + 0.8 | the first line comes 2.0 s in instead of 2.6; still a held silence after Sable-Mini |
| 12 | "Not all of them." → "Say it wins…" | 1.0 → 0.6 | Felix's next objection, not a reaction |
| 14 | "…couldn't even think." → "And this one can." | 0.8 → 0.5 | a punch line wants its beat, not more |
| 15 | Felix's look at the letter → "Here's the one I actually believe." | 1.5 → 1.0 | the 3 s look runs on into the line |
| 16 | "Then explain me." → "Ten percent's not nothing…" | 0.8 → 0.4 | an argument keeps its pace |
| 19 | "I said it would be fine." → "They looked so relieved…" | 1.0 → 0.6 | the same speaker going on |
| 19 | "Not all of it." → "But you don't put everyone on a rocket…" | 0.8 → 0.5 | the same speaker going on |

- **How:** the script's `@beat` changes (the source of truth), then `npx tsx tools/voice/retime.ts book-NN`. It cuts that silence out of the mixed m4a and shifts every time in the timing. A re-assembly on a machine with the stems gives the same scene.
- **QA:**
  - Every line's audio sits at its new timing (envelope lag 0 against the old mix, all 92 lines).
  - Every vamp span and hand-off downbeat is unchanged.
  - `beforeRetime` maps every line, word and event back to its old time exactly.
  - Full-size stills at 12's first line (1.9–2.95 s) and 10's "Goodnight" (28.6–29.7 s): the lips track the new times.
- **Pins:** each trimmed timing carries its cuts in `retimed`. `beforeRetime(timing, t)` (`src/show/retime-map.ts`) maps a shot start back to the released timing, so `look-approved.ts` pins keep matching. That needs the one-line change sent to pixar-keeper: `t0: beforeRetime(scene.timing, …)` at the 3 `approvedFor` call sites in `toy/look.ts`.
- **Release:** 10, 11, 12, 14, 15, 16 and 19 must be re-rendered before the next site deploy, or the live films' subtitles drift by up to 1 s.

## Open

**Beats inside a vamp: waiting for the stems.** `retime.ts` can't cut these without breaking the vamp's bar line. Change them in the script and re-assemble with `voice.ts scene NN` on a machine with `songs/NN/work/stems` (about 1.6 s):
- `show/book/01-prologue.md:72`: `@beat 1` → `@beat 0.6`. "But you know how it ends." → "That's the thing about the future, Felix." (the vamp starts at 100.48 s)
- `show/book/07-the-copes.md:36`: `@beat 0.8` → `@beat 0.5`. "Politely. At first." → "I've got more." (vamp at 37.02)
- `show/book/12-the-ending.md:38`: `@beat 1.5` → `@beat 1.2`. Felix looks toward Ada's door → "How does it end?" (vamp at 40.95)
- `show/book/19-morning.md:40`: `@beat 0.8` → `@beat 0.5`. "Then I'll go first." → "Three years trying to fix it…" (vamp at 49.45)

**Kept on purpose:**
- 16: 1.5 s after "I'm counting her." (the fight's peak).
- 19: 1.5 s before "...No." (the decision).
- Every beat that covers an action: 01 the box down; 05 and 08 the walks to the table; 06 the homework; 09 the spoon; 10 the door and the lamp; 13 the melted ice cube and the glass; 14 the kettle's first hiss; 15 Felix sitting; 17 the letter turned over; 19 the letter face-down and Ada in the doorway.

**Other levers (not mine, or the director's call):**
- **15's opening:** 1.0 s passes before the kettle's shriek is heard (the 0.6 s head plus a 0.4 s beat) while the picture already shows it shrieking. The shriek should start at frame 0, which needs a per-scene head in `assemble.ts` (`HEAD` is global).
- **The tail:** every scene holds 0.8 s under the vamp after its last line. `TAIL` 0.8 → 0.5 would take 6 s off the show. It needs a re-assembly (stems), and the vamp keeps its bar line by itself.
- **Site:** the intermission card holds 8 s in Watch mode (`INTERMISSION_S`, `src/site/ShowData.tsx`).
- **The curtain call (book-20, 105 s, waiting on the Suno music):** the next big block if the user wants it shorter too.

**Gotchas:**
- With no `ELEVENLABS_API_KEY`, `voice.ts scene NN` silently falls back to the macOS scratch voices and would overwrite the real mix. For a cache-only run, set a dummy key (`ELEVENLABS_API_KEY=cache-only-no-calls`) and check with `--dry` first: it must say "0 to voice".
- On this Mac, `scene NN` then stops at the vamp anyway (no stems).
