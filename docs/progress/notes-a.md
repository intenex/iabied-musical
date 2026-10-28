# notes-a: programme notes for eight songs (2026-10-29)

Writer **notes-a** writes the song pages' programme notes (WP-B in [../site-review.md](../site-review.md)) for:
and-yet, go-hard, correct-nest, hopes-and-copes, point-a-stick, could-a-superintelligence-do-that, sixteen-hours, sable-mini.
One file per song: `src/site/copy/songs/<id>.ts`, a default-exported `SongNote` (format: `src/site/copy/songs/types.ts`).

## RESUME HERE

- **Branch:** `site-notes-a`, worktree `out/wt-notes-a` (from `main` at 42fb3a61). Push the branch only; never main.
- **State: done.** All eight notes are written, checked, and through two newcomer passes plus a pass to the page
  builder's exemplars (site-song @ 67a3104f: Easy Call, Grown, Not Crafted, Ice Cream). Each has a one-sentence idea,
  a two-sentence why, five analogy rows with film times, twelve footnotes, an `open`, and `voices` where the song has
  named voices.

| song | rows | notes | voices |
|---|---|---|---|
| and-yet | 5 | 12 | spoken + lead: the ape-god; robot: the AI |
| go-hard | 5 | 12 | robot: one agent's real message (spoken mixes the Professor and the singer, so it's unnamed) |
| correct-nest | 5 | 12 | none: timing.json tags the boy-bird, the girl-bird and the storyteller alike |
| hopes-and-copes | 5 | 12 | choir: the hopeful chorus; lead: the debunker |
| point-a-stick | 5 | 12 | spoken + lead: the lookout; duet: the skeptic |
| could-a-superintelligence-do-that | 5 | 12 | spoken: the announcer; lead: the hostess; duet: Mr. Soberskeptic |
| sixteen-hours | 5 | 12 | spoken: the lab's log; lead: Sable |
| sable-mini | 5 | 12 | spoken: the announcer; whisper, lead, duet: Sable |

- **types.ts:** the optional `voices` field is copied verbatim from the page builder's commit 67a3104f, so merging
  site-song and site-notes-a is clean.
- **Next (only if asked):** merge is the coordinator's. If the page builder changes the format again, re-run the checks.
- **Commands** (from the worktree):
  - `npx tsx tools/site/check-notes.ts and-yet go-hard correct-nest hopes-and-copes point-a-stick could-a-superintelligence-do-that sixteen-hours sable-mini`
  - `npx tsc --noEmit -p .`
  - `git push origin site-notes-a`

## Conventions used (matching the exemplars)

- `idea`: one plain sentence. `why`: two sentences. Glosses: one to three sentences, and they say so where the lyric
  departs from the book (And Yet's "special power" and "It won't be long", Go Hard's 2026 case, the skeptic's "years",
  Hopes and Copes' ants' palace, Sixteen Hours' "wonder").
- `book`: "Chapter N, <the passage>" ("Chapter 5, the heat limit"); "(endnote)" when the gloss leans on an endnote.
  Events after the book: "After the book: a 2026 event" (Go Hard), with the chapter's earlier case named where there is one.
- Analogy rows are phrases without a final period; `at` is the sung start (`lines[].t0`) of the lyric that names the
  image, checked against the storyboard's shot at that time.
- `line` and `words` are copied exactly from `timing.json`; everything else uses curly quotes and American spelling,
  like the lyrics and the other notes.
- No living people named (the chatbot's donor, the Nobel winner, the lab staff are roles). Companies are named only
  where the lyric names them. The book's Sable story is labelled as its illustrative story; no biology detail beyond
  symptoms.

## Log

- And Yet: `open` says the timing is the book's hard call; "special power" glossed as generality.
- Go Hard: the 2026 sandbox breakout is after the book; its notes say so and state the conditions (safety
  restrictions off, some puzzles impossible); `open` gives both readings.
- Correct Nest: the knowing/caring split, Chapter 1's steering, the crafted-care caveat in `open`; no death.
- Hopes and Copes: each hope with the book's answer; `open` says the chapter argues motive, not means.
- Point a Stick: the conquest note names allies and smallpox so guns aren't the whole story; no donor named.
- Could a Superintelligence Do That?: the skeptic's "years" corrected to the book's week; the AlphaFold Nobel by role.
- Sixteen Hours and Sable-Mini: the Sable story framed as one invented path whose ending is the prediction.
- Pass 1 (newcomer): plainer whys, rows cut to length, American spelling, editor headers.
- Pass 2 (exemplars' style): one-sentence ideas, passage-named book lines, rows as phrases, `voices`.
