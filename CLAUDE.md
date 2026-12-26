# IABIED: The Interactive Musical

A musical adaptation of *If Anyone Builds It, Everyone Dies* (Yudkowsky & Soares). There are 19 songs, and each gets a code-rendered music video. The site is live at https://iabied-musical.vercel.app. Films stream from Cloudflare Pages (`iabied-films`).

**New session?** Read [docs/13-handoff.md](docs/13-handoff.md) first: what the user wants now, where everything is, the rules and the playbook. Work in progress is in `docs/progress/`, one short file per piece of work, ending with the exact next step.

## Standing directives for every music video

These are the user's standing requirements. They apply to every video, every session, and after every context compaction. Nothing ships without all five.

1. **Quality bar.** Match or beat the No. 03 "Grown, Not Crafted" Cinema final. That means the 3D Cinema renderer, sculpted heroes, designed light, real optics and camera intent. Put the same effort into every video.
   - Read [docs/08-quality-bar.md](docs/08-quality-bar.md) and look at its frames in `docs/img/bar/`.
   - The build guide is [docs/07-cinema.md](docs/07-cinema.md).
2. **Read-along lyrics.** Every sung word appears on screen, perfectly word-synced from the aligner, flashy, and integrated into each shot.
   - Read [docs/09-lyrics.md](docs/09-lyrics.md), `src/cinema/kit/lyrics.ts`, and the per-section `lyrics()` hook.
   - Timing comes from `tools/align` and must pass the sync-sheet QA in [docs/06-sync.md](docs/06-sync.md). No sung line ships on a guessed time.
3. **The book drives the direction, for an audience that never read it.** The audience is laypeople with no knowledge of the book and no technical background. Every song and video must be understandable first, then compelling and educational, while staying extremely witty and creative. Every lyric must be understood: what it says, what it references in the book, and why.
   - Each song stands alone. People land on any song, so set up names, parables and premises inside the song, and say how an analogy maps to AI.
   - No unexplained jargon, anywhere.
   - Read [docs/10-book.md](docs/10-book.md) and the song's brief in `docs/book/NN-slug.md`.
   - Read the cited chapters in full. The book text is in `ref/book/chapters/`; it's gitignored and copyrighted, so never commit it. Regenerate it with `python3 tools/book/extract.py`. If it's missing, ask the user for the epub.
   - Every storyboard maps each lyric line to its source in the book and to the image that explains it.
   - Every section builder gets the brief and the chapter paths.
4. **Built to be edited.** Every video must be easy to change later. Small fixes will keep coming, so a future editor (human or AI) must be able to find and change any detail in minutes.
   - All on-screen words live in one file per video: `src/cinema/songs/<id>/copy.ts`.
   - Hits are keyed to lyric words by text, never to bare timestamps.
   - Tweakable timings and camera constants are named at the top of each section file.
   - Each video has an edit map, `src/cinema/songs/<id>/EDIT.md`, with:
     - a shot table (time, file, copy group, constants)
     - recipes for common edits
     - the exact re-render and release commands
   - Read [docs/11-editing.md](docs/11-editing.md).
   - Section builders follow this from the first line they write, and the director checks it before sign-off.
5. **Art direction you can build in code.** Strongly prefer a music video direction where everything can be drawn and modelled programmatically, extremely slick and in a superb style, with confidence (the user's direction, 2026-10-01).
   - Pick a look that stands without downloaded assets: paper, ink, engraving, type, light, glass, brass, abstraction. Creatures and people don't have to be photoreal in it.
   - Render that look as a real medium, at the quality of the style reference in [docs/15-style-fidelity.md](docs/15-style-fidelity.md) (the user's direction, 2026-10-02): its material, its details, its typography and its wit, never a tint. The rubric's **Style** row scores it.
   - Real 3D models are always allowed when you strongly think they're the way to go, for example No. 02 And Yet, where realistic animals were the point. Process: [docs/models.md](docs/models.md).
   - **No credits inside the films.** Credits for models and other assets go on a separate credit screen the user will add later. Record them in `docs/models.md` and `assets/models.json`.

## Process for a new song

Follow the full process in docs/08-quality-bar.md (the step-by-step version with commands is the playbook in [docs/13-handoff.md](docs/13-handoff.md); builder briefs are in [docs/14-builder-brief.md](docs/14-builder-brief.md)). Keep `docs/progress/NN-slug.md` current and commit it after every phase, so a session that ends mid-build loses nothing. Delete it when the video ships:
1. Save the take to `songs/NN-slug/audio/`.
2. Write `src/videos/<id>/score.ts` to match the take's real structure (the Suno m4a embeds line stamps; see `ffprobe`/`ffmpeg -map 0:s:0`).
3. Run the aligner and pass the sync sheet.
4. Write the book brief and the storyboard (`docs/storyboard-NN.md`): one hero per section, each line mapped to the book, sync points from aligned times.
5. Build the shared heroes and kit.
6. Run four parallel section builders with strict file ownership. Each does three or more full-size review rounds against `docs/img/bar/`.
7. Review everything as director at full size, for both 16:9 and 9:16, until every rubric row (including Lyrics and Clarity) scores 4 or more.
   - Check that `copy.ts` holds every on-screen word and that `EDIT.md` is complete.
8. Do the final render from an isolated worktree.
9. Make the phone cuts (under 30 MB, sent to the user) and the HLS release on Cloudflare (a versioned folder).
10. Add the catalog entry, then deploy.

## Repo conventions

- Solo project: commit small, focused steps and push to `main` after every commit.
- No real living people named in lyrics or visuals (roles only).
- Renders, QA and probes never launch the user's own Chrome: they use Playwright's separate Chrome for Testing (`render/browser.ts`, channel `chromium`). After checking out a commit from before 2026-10-21 in any tree, run `bash tools/dev/cft.sh <tree>` before running tools from it (the QA, pin and pack scripts do it themselves). Once per machine: `npx playwright-core install --no-shell chromium`. (the user's rule, 2026-10-21: a headless copy of their Chrome app took macOS's Chrome launches and left their normal Chrome without a window.)
- **The Mac stays usable** (the user's standing rule, 2026-12-12): renders, QA and agents' probes keep a margin for the user, give way whenever other heavy work is running, and never overload the machine (WindowServer once stopped answering and the Mac restarted). Everything that opens a render page goes through the load gate (`render/load.ts`, inside `render/browser.ts` `launch()`): a machine-wide cap on live test browsers that drops while the user is at the keyboard or their apps need the CPU or GPU (down to one slow browser while another app holds most of the GPU, none when the machine is saturated or runs on its battery), a pause between frames for browsers over the cap, low CPU priority, and a time limit on a page that stops answering. Never bypass it; a waiting probe is the gate working. `npx tsx render/load.ts` shows the state. Close browsers and stop dev servers when done, run other heavy commands under `nice -n 10`, keep few agents running at once, and run release renders in one lane, never beside a builder wave. Tell every builder.
- Section builders don't edit shared files (`src/cinema/cinema.ts`, `song.ts`, `kit/*`, `hud.ts`, shared heroes, scores, timing). They report shared bugs instead.
