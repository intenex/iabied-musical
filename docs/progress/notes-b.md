# notes-b: programme notes for Nos. 12–19 (2026-10-29)

Writer **notes-b** (the site rebuild's WP-B content, `docs/site-review.md` › WP-B; the shared brief is
`docs/site-builders.md`). One `SongNote` per song in `src/site/copy/songs/<id>.ts` (format and comments:
`src/site/copy/songs/types.ts`). notes-a writes Nos. 01–11; the song page (`site-song`) renders them.

## RESUME HERE

- **Branch:** `site-notes-b` (worktree `out/wt-notes-b`, from `main` at 42fb3a61). Pushed after every song. Never main.
- **State:**

  | No. | id | note | checked | reread 1 | reread 2 |
  |---|---|---|---|---|---|
  | 12 | the-world-doesnt-end-when-you-die | written | ok | | |
  | 13 | first-try | written | ok | | |
  | 14 | prompt-critical | written | ok | | |
  | 15 | lead-into-gold | | | | |
  | 16 | i-dont-want-to-be-alarmist | | | | |
  | 17 | ladder-in-the-dark | | | | |
  | 18 | shut-it-down | | | | |
  | 19 | where-theres-life | | | | |

- **Next:** write 15–19 (brief, chapters, timing.json, storyboard, catalog), then two skeptical rereads of all eight.
- **Commands** (from the worktree):
  ```bash
  npx tsx tools/site/check-notes.ts the-world-doesnt-end-when-you-die first-try prompt-critical lead-into-gold i-dont-want-to-be-alarmist ladder-in-the-dark shut-it-down where-theres-life
  npx tsc --noEmit -p .
  git push
  ```

## How the notes are written (so a later editor keeps them consistent)

- **Sources per song:** `docs/book/NN-slug.md`, the chapters it cites in `ref/book/chapters/` (copyrighted, never
  committed; quote a short phrase at most), `songs/NN-slug/timing.json` (lines are copied from `lines[].text`),
  `docs/storyboard-NN.md` and the film's `src/cinema/songs/<video>/copy.ts` + `EDIT.md` (to see what's on screen
  when), and `src/content/catalog.ts`.
- **`at`:** the sung time of the lyric that names the image (a line's `t0`, or the naming word's when the picture
  lands mid-line), checked against the film's EDIT.md shot table.
- **`book`:** "Chapter N, Title" from the chapter file's heading; "and Chapter M, …" when a second chapter is the
  source of part of the gloss. Things outside the book say so ("Not in the book: …").
- **Voice:** the site's (curly quotes and apostrophes in display text; `line` keeps timing.json's straight ones).
  The book's illustrative story (Sable, Galvanic) is always labelled as the book's story; real events use roles,
  never living people's names.
- **Analogy rows and footnotes don't repeat each other:** the rows decode the song's images; the footnotes explain
  the lines a newcomer would trip on (references, real events, numbers, jokes).

## Log

- 12, 13, 14 written and committed (175d734b, 189d4d96, f2b0eebb).
