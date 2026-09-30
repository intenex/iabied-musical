# IABIED: The Interactive Musical

A musical adaptation of *If Anyone Builds It, Everyone Dies* (Yudkowsky & Soares). There are 19 songs, and each gets a code-rendered music video. The site is live at https://iabied-musical.vercel.app. Films stream from Cloudflare Pages (`iabied-films`).

## Standing directives for every music video

These are the user's standing requirements. They apply to every video, every session, and after every context compaction. Nothing ships without all three.

1. **Quality bar.** Match or beat the No. 03 "Grown, Not Crafted" Cinema final. That means the 3D Cinema renderer, sculpted heroes, designed light, real optics and camera intent. Put the same effort into every video.
   - Read [docs/08-quality-bar.md](docs/08-quality-bar.md) and look at its frames in `docs/img/bar/`.
   - The build guide is [docs/07-cinema.md](docs/07-cinema.md).
2. **Read-along lyrics.** Every sung word appears on screen, perfectly word-synced from the aligner, flashy, and integrated into each shot.
   - Read [docs/09-lyrics.md](docs/09-lyrics.md), `src/cinema/kit/lyrics.ts`, and the per-section `lyrics()` hook.
   - Timing comes from `tools/align` and must pass the sync-sheet QA in [docs/06-sync.md](docs/06-sync.md). No sung line ships on a guessed time.
3. **The book drives the direction.** Every video must make every lyric understood: what it says, what it references in the book, and why. Be extremely witty and creative, and still immediately clear to someone who never read the book.
   - Read [docs/10-book.md](docs/10-book.md) and the song's brief in `docs/book/NN-slug.md`.
   - Read the cited chapters in full. The book text is in `ref/book/chapters/`; it's gitignored and copyrighted, so never commit it. Regenerate it with `python3 tools/book/extract.py`. If it's missing, ask the user for the epub.
   - Every storyboard maps each lyric line to its source in the book and to the image that explains it.
   - Every section builder gets the brief and the chapter paths.

## Process for a new song

Follow the full process in docs/08-quality-bar.md:
1. Save the take to `songs/NN-slug/audio/`.
2. Write `src/videos/<id>/score.ts` to match the take's real structure (the Suno m4a embeds line stamps; see `ffprobe`/`ffmpeg -map 0:s:0`).
3. Run the aligner and pass the sync sheet.
4. Write the book brief and the storyboard (`docs/storyboard-NN.md`): one hero per section, each line mapped to the book, sync points from aligned times.
5. Build the shared heroes and kit.
6. Run four parallel section builders with strict file ownership. Each does three or more full-size review rounds against `docs/img/bar/`.
7. Review everything as director at full size, for both 16:9 and 9:16, until every rubric row (including Lyrics and Clarity) scores 4 or more.
8. Do the final render from an isolated worktree.
9. Make the phone cuts (under 30 MB, sent to the user) and the HLS release on Cloudflare (a versioned folder).
10. Add the catalog entry, then deploy.

## Repo conventions

- Solo project: commit small, focused steps and push to `main` after every commit.
- No real living people named in lyrics or visuals (roles only).
- Section builders don't edit shared files (`src/cinema/cinema.ts`, `song.ts`, `kit/*`, `hud.ts`, shared heroes, scores, timing). They report shared bugs instead.
