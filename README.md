# If Anyone Builds It, Everyone Dies: The Interactive Musical

Nineteen songs that make the whole argument of *If Anyone Builds It, Everyone Dies* (Yudkowsky & Soares). Every music video is **code**: a three.js offline-quality renderer (Cinema) for the films, plus a live 2D engine for the site's interactive layers. Watch the whole show, or start from the claim you doubt most and argue with it.

## Start here
- `docs/13-handoff.md`: **read this first.** What is being worked on, where everything is, the rules and the playbook
- `docs/00-vision.md`: the pitch, the CHERENKOV visual language, big ideas
- `docs/01-musical.md`: running order, cast/Personas, argument map
- `songs/*/lyrics.md`: lyrics and copy-paste Suno prompts for all 19 songs
- `docs/02-branching.md`: how the show follows your doubt
- `docs/03-site.md`: the site
- `docs/04-engines.md`: the motion engine
- `docs/05-production.md`: the song → video pipeline
- `docs/06-sync.md`: lyric sync, the aligner stages and the QA gate every take must pass
- `docs/07-cinema.md`: the Cinema renderer, the visual language in 3D, the quality bar and review loop
- `docs/08-quality-bar.md`: **the bar every video must meet**, with reference frames, techniques and the production process
- `docs/09-lyrics.md`: read-along lyrics (required in every video)
- `docs/10-book.md`: **the book drives every video's direction**, with a brief per song in `docs/book/` (the book text lives in gitignored `ref/book/`)
- `docs/storyboard-NN.md`: the shot-by-shot plan for each song
- `show/june-felix/README.md`: the June and Felix scenes between the songs

## Run
```bash
npm install
npm run dev                 # site at http://127.0.0.1:5178, studio at /studio/?video=grown-not-crafted
npm run synth -- grown-not-crafted   # scratch instrumental + events for a score
```
Render a video (from a static build, so code edits can't disturb it):
```bash
npx playwright-core install --no-shell chromium  # once, and after Playwright updates
npm run build:render && npm run serve:render   # serves on :5179
npx tsx render/render.ts --video grown-not-crafted --base http://127.0.0.1:5179 --workers 4
```
Rendering and screenshot tools use Playwright's separate Chrome for Testing so
windowless render jobs cannot intercept normal Chrome launches on macOS.
The Guide (talk-back) runs in offline mock mode by default. Copy `.env.example` to `.env` to use a real model.
