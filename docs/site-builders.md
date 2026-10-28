# Site builders: the shared brief (2026-10-29)

The user's ask (2026-10-28): make the rest of the site as good as the new homepage, "absolutely incredible … to this AAA level of quality … review everything with a very critical eye and make everything better in every way from the content to the direction to the visual impressiveness … maximally visually impressive and compelling on all fronts." The plan is [docs/site-review.md](site-review.md): read section 2 ("The bar") and your package's sections. The night kit, the header and the Show's lobby are done and merged ([docs/progress/site-rebuild.md](progress/site-rebuild.md)). The homepage (`src/site/home/`) is the reference for quality: open it and study it before you design anything.

## Where to work

- Repo: `/Users/intenex/code/iabied-musical` (branch `main`). **Never** work in `/Users/intenex/Dropbox/code/iabied-musical`: it's a stale copy with a damaged `.git`. Never run git there.
- Make your own worktree and branch from `main`:
  ```bash
  git -C /Users/intenex/code/iabied-musical worktree add out/wt-<name> -b <branch> main
  cd /Users/intenex/code/iabied-musical/out/wt-<name>
  ln -s /Users/intenex/code/iabied-musical/node_modules node_modules
  ```
- Your dev server, in the background: `./node_modules/.bin/vite --port <your port> --strictPort --host 127.0.0.1`.
  - The homepage media (posters, tiles, the hero) come from the films site. Until trailer r3 is live there, run your server with `VITE_TRAILER_BASE=http://127.0.0.1:8790/r3`. The local media server on 8790 serves `out/trailer/site`; if it isn't up, start it with `python3 /Users/intenex/code/iabied-musical/tools/trailer/serve.py 8790`.
- Typecheck: `npx tsc --noEmit -p .`
- Commit small and often on your branch, and push it: `git push -u origin <branch>`. Never commit to or push `main`, never merge, never deploy (no vercel, no wrangler).
- Commit messages: clear and imperative, what and why. No attribution lines, no "Co-Authored-By", no AI model or tool names.

## Hard rules

- **Browsers:** screenshots and any browser automation use Playwright's Chrome for Testing via `render/browser.ts` `launch()` (channel `chromium`). Never the user's Chrome app, never `channel: 'chrome'`.
  - The GPU is busy with long film renders, so keep browser work light. No film renders.
  - A small screenshot helper exists: `/Users/intenex/code/iabied-musical/out/site-kit/shoot.ts`. Copy and adapt it.
- **Secrets:** don't print or copy `.env.local` or any key. Never run `pgrep -fl` or `ps e`.
- **No real living people** named in any copy. Use roles only: "a researcher", "an AI company".
- **The book is copyrighted.** Its text is in `/Users/intenex/code/iabied-musical/ref/book/chapters/` (gitignored, not in your worktree).
  - Read it as much as you need.
  - Quote at most a short phrase.
  - Never commit it or paste passages into files.
- **Stay inside your file ownership** (it's in your brief).
  - If you need a change in a shared file you don't own (the kit, `Player.tsx`, `App.tsx` beyond your route lines, `styles.css`), make the smallest change that works and list it in your report.
- **Don't touch** `src/cinema`, `studio`, `render`, `tools/trailer`, `tools/i18n`, `public/lyrics`, `songs/`, or anything that renders the films.

## The bar

- **Homepage level.**
  - Use the night kit in `src/site/kit`: tokens, `Sky`, buttons, `SongTile`, the `night.ts` clock and `page.ts` `setPageMeta`.
  - Type: Fraunces display, Inter Tight for reading, Martian Mono kickers used sparingly.
  - Colours: night, bone, blue and amber only.
- **Copy.** Every word your pages show lives in one copy file under `src/site/copy/` (directive 4 in `CLAUDE.md`).
- **Plain language** for people who never read the book and have no technical background. No unexplained jargon. Witty, but clear first (directive 3).
  - Anything that explains the book's argument must be faithful to it. Read the song briefs `docs/book/NN-slug.md` and the chapters they cite.
- **Phone and desktop.** Review both at full size in your own screenshots: phone at 390x844 (DPR 2, touch) and desktop at 1440x900.
  - Reduced motion gives stills.
  - Keyboard focus is visible.
  - Each route sets its `document.title` through `setPageMeta`.
- **Design discipline.** One bold idea per page, with everything else quiet and exact. Avoid:
  - generic SaaS cards;
  - an all-caps eyebrow over every heading;
  - "→" on every link;
  - fade-up on every section.
  - The homepage's motion is the model: one orchestrated moment, and scroll that drives light.
- **Self-critique.** After building, look at your screenshots as a harsh design critic would. List what's weak, fix it, and repeat at least twice. The user will judge this against the homepage.

## Reporting

- Keep `docs/progress/<your-name>.md` with a RESUME HERE section (state, branch, next steps, commands) and commit it as you go.
- **Your final message:**
  - the branch and its last commit;
  - what changed (files);
  - what you checked and how (screenshot paths);
  - what's weak or unfinished;
  - every change you made outside your ownership.
