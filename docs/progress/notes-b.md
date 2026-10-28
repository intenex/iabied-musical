# notes-b: programme notes for Nos. 12–19 (2026-10-29)

Writer **notes-b** (the site rebuild's WP-B content, `docs/site-review.md` › WP-B; the shared brief is
`docs/site-builders.md`). One `SongNote` per song in `src/site/copy/songs/<id>.ts` (format and comments:
`src/site/copy/songs/types.ts`). notes-a writes Nos. 01–11; the song page (`site-song`) renders them.

## RESUME HERE

- **Branch:** `site-notes-b` (worktree `out/wt-notes-b`, from `main` at 42fb3a61), pushed. Never main.
- **State: all eight written, checked, typechecked, and read twice as a newcomer.** Each has a one-sentence idea,
  a two-sentence why, five analogy rows and twelve footnotes, plus `open`.

  | No. | id | rows | notes | voices |
  |---|---|---|---|---|
  | 12 | the-world-doesnt-end-when-you-die | 5 | 12 | none (the singers are unnamed witnesses) |
  | 13 | first-try | 5 | 12 | none (narrator and gang) |
  | 14 | prompt-critical | 5 | 12 | the engineer; the reactor's gauge |
  | 15 | lead-into-gold | 5 | 12 | the brother; the sister (and telling the story); both |
  | 16 | i-dont-want-to-be-alarmist | 5 | 12 | the crooner, a made-up character; his barbershop quartet |
  | 17 | ladder-in-the-dark | 5 | 12 | none (narrator and gang chant) |
  | 18 | shut-it-down | 5 | 12 | none (narrator and crowd) |
  | 19 | where-theres-life | 5 | 12 | the narrator; the skeptic, the show's doubter; everyone |

- **Style:** matched to the page builder's exemplars (site-song 67a3104f: Easy Call, Grown, Ice Cream): one plain
  sentence for the idea; `book` names the passage ("Chapter 10, space probes"), not the chapter title again; glosses
  say where the lyric departs from the book; things after the book say "After the book; …".
- **Shared file touched:** `src/site/copy/songs/types.ts` gained `voices?`, byte-identical to 67a3104f's lines so the
  branches merge cleanly.
- **Next (for whoever picks this up):** the director's plain-language pass across all 19; check the libretto renders
  `voices` sensibly where two voice ids share a name (14's spoken/lead, 19's lead/spoken/whisper).
- **Commands** (from the worktree):
  ```bash
  npx tsx tools/site/check-notes.ts the-world-doesnt-end-when-you-die first-try prompt-critical lead-into-gold i-dont-want-to-be-alarmist ladder-in-the-dark shut-it-down where-theres-life
  npx tsc --noEmit -p .
  git push
  ```

## How the notes are written (so a later editor keeps them consistent)

- **Sources per song:** `docs/book/NN-slug.md`, the chapters it cites in `ref/book/chapters/` (copyrighted, never
  committed; a short phrase at most), `songs/NN-slug/timing.json` (lines copied from `lines[].text`),
  `docs/storyboard-NN.md`, the film's `src/cinema/songs/<video>/copy.ts` and `EDIT.md` (what's on screen when), and
  `src/content/catalog.ts`. Lyrics changed after some briefs were written: always trust timing.json.
- **`at`:** the sung time of the lyric that names the image: the line's start, or the naming word's start when the
  film's camera lands mid-line (checked against each film's EDIT.md shot table). Rows run in film order.
- **Outside the book, labelled as such:** the 2026 sandbox escape (13, 16) and the 2026 "pace the frontier" letter
  (19), from `docs/book/04-go-hard.md` › 2026 update and the songs' `lyrics.md` sources; plus checked facts from the
  briefs (Tacoma-style history, protons 82/79, Ecclesiastes 9:4, the 1952 test, Vulović's 28 aboard, Hillel).
- **People:** roles for the living (a head of government, the "godfather of AI", a celebrated AI scientist, the head
  of a major AI lab); historical people by name (Fermi, Midgley, Sinclair, Vulović, Arkhipov, C. S. Lewis). The book's
  made-up story (Sable, Galvanic) is always called the book's story.
- **Policy (17–19):** the book's proposal stated as the book states it (chips gathered and watched by many nations,
  a low threshold, no publishing of capability research, a treaty on equal terms, enforcement as a last resort, no
  violence, nothing bundled), with its own concessions in `open`.

## Log

- 12–19 first drafts committed one by one (175d734b … 392e8c60).
- Style update from the coordinator (exemplars at site-song 67a3104f): types.ts `voices` (53223929); 12–14
  reworked (a9dd29f3); 15–19 reworked, Ladder to twelve footnotes (456b68de).
- Second newcomer read: jargon ("superintelligence") said plainly, the "privately" estimate fixed (it was said in a
  recorded Q&A), the moratorium groups described as the book does, trims (933d0379, 575f4f05).
