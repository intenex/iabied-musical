# Launch hardening (round 1, 2026-10-30)

The ask: make the site "extremely polished in every regard and ready for launch", without redesigning anything. Six items, in order of value: SEO and sharing basics, the site's origin in one place (for the move to everyonewilldie.com), performance, robustness, accessibility, and every page at phone, tablet and desktop sizes. Then (the coordinator, same day): merge main's credits page and the Japanese and Chinese site, add /credits to the sitemap, and make the per-page metadata language-aware.

## RESUME HERE (2026-10-31)

- **Done and live.** `launch-r1` was merged into main (408394ef, 2026-10-30 07:52 JST) and deployed with site 61781b3c; every site deploy since carries it. Nothing on the branch is pending.
- **Open:** the items under "Left for later" (below). The move to everyonewilldie.com waits on the user; its recipe is in docs/13-handoff.md › "Moving to everyonewilldie.com". Analytics too, if the user wants them.
- The commands below still apply: typecheck, the Vercel-like preview, the viewport sweep, Lighthouse with Chrome for Testing.

## The branch at its end (2026-10-30; merged since, history)

- **Branch `launch-r1`**, pushed to origin, not merged to main, not deployed. Cut from origin/main 79e36fcd; origin/main is merged in up to 836b64b7 (the credits page and the Japanese and Chinese site). The worktree `out/wt-launch` was removed at the end; check the branch out anew to work on it.
- **Done:** all six items and the language-aware heads (below). Typecheck and the production build pass at every commit.
- **Merging into main:** `src/site/home/media.ts` changes only its two `*_BASE` lines (`import.meta.env?.`), so a rev bump merges cleanly. `index.html` changes the share block's comment and its canonical and og:url lines (to `%SITE_ORIGIN%`), which sit just above og:image: a trailer-rev bump to og:image may conflict there; keep both. `docs/13-handoff.md` gains one section, "Moving to everyonewilldie.com", before "The user's rules".
- **Left for later:** see the last section.
- **Commands** (from a worktree with node_modules linked):
  - typecheck: `npx tsc --noEmit -p .`
  - build as Vercel serves it: `bash scripts/build-vercel.sh`, then `npx tsx scripts/preview-vercel.ts --port 5322` (gzips text; follows host and query conditions and redirects; restart it after a build, it reads config.json once). Try `curl -s 'http://127.0.0.1:5322/song/ice-cream?lang=ja' | grep -E 'html lang|canonical|hreflang'`.
  - the viewport sweep: `npx tsx tools/site/shots.ts --base http://127.0.0.1:5322 --out <dir> --views desktop,tablet,phone-375 --screens 3 --no-media` (report.txt lists overflow, clipped text, console errors and failed requests; `--pages '/?lang=ja,/songs,…'` sweeps a language, since the first page's ?lang= is remembered)
  - Lighthouse: lighthouse 12.8.2 (in the npx cache) with `CHROME_PATH` pointing at Playwright's Chrome for Testing and `--chrome-flags="--headless=new"`; never the user's Chrome.

## What changed

1. **SEO and sharing** (`scripts/share-pages.ts`, run at build):
   - `/robots.txt`: keeps crawlers out of `/api/` and the films' `/studio/`, names the sitemap. The studio page says noindex.
   - `/sitemap.xml`: home, the Show, Songs, the 19 song pages, The Argument, What Now and Credits, each in English, Japanese and Chinese with hreflang alternates (75 addresses), and Backstage.
   - JSON-LD on the English heads: the homepage has the site (WebSite) and the musical (CreativeWork with its 19 songs); /show has the musical; each song page has the song (MusicComposition), its film (VideoObject: running time, card, stream, first-published date from git) and a Songs breadcrumb.
   - **Languages:** every page's head is also written in Japanese and Chinese from their translation files and served for `?lang=ja` / `?lang=zh-Hans` (also ja-JP, zh, zh-TW, as the app reads them). Each has `<html lang>`, title, description and card text, og:locale, its own canonical, and that language's word chunks preloaded. Every head names all three (hreflang; the plain address is English and x-default, since it adapts to the visitor). At runtime the canonical and hreflang follow the page and the site's language. A song's share text in another language leads with its translated logline (the programme notes are English).
2. **The origin in one place:** `src/site/origin.ts` (`SITE_ORIGIN_DEFAULT`, or `SITE_ORIGIN` in the environment for one build).
   - The heads say `%SITE_ORIGIN%` and vite.config.ts fills it in; the app gets `__SITE_ORIGIN__`.
   - setPageMeta keeps canonical and og:url on the page's own address on that origin (a deep part such as /argument/unplug shares /argument), whatever host the tab is on. What Now's share links use it.
   - `FORMER_ORIGINS`: once the origin moves, the build adds a 308 from the old host to the same path on the new one. The recipe is in docs/13-handoff.md, "Moving to everyonewilldie.com".
3. **Performance:**
   - The homepage loads only its own code. The other pages (Songs, Argument, song, Show, What Now, Credits) load when opened, and so do Backstage's and the research library's chunks. The homepage's critical JS and CSS went from about 300 KB to 112 KB gzipped (with the language system main added).
   - Each page's head modulepreloads its own chunk and fetches its CSS. A link the pointer rests on, or that takes focus, starts loading its page.
   - A song's head preloads its stage poster (its LCP). The song page's evidence (the research library) loads after the page settles, and so do the analogy's stills (a stream segment each).
   - Tile posters load only as they come near the screen; the homepage used to fetch all 19 at once (about 2.2 MB). The hero's stream and a song's living poster loop wait for the page to settle (`kit/settle.ts`).
   - The four faces are preloaded (homepage CLS 0.045 to 0), and the films' host is preconnected.
   - The films' code registry (src/videos) loads only where a score is needed (the Show).
   - CJK faces load only for Japanese or Chinese (checked).
   - The hero's own still is deliberately not preloaded. It fills the screen, which Chrome treats as a background, so the homepage's LCP is its type, and a 250 KB still fetched from the head slowed that by about 1.4 s on a slow phone. It is the first picture the homepage asks for once it renders: nothing else competes now, and the films' host is already connected.
4. **Robustness:**
   - A page chunk that 404s after a deploy reloads the page once. A second failure within a minute shows "This page didn't load" with Try again (`kit/lazy.tsx`, in all three languages), never a loop. Backstage has its own recovery (`room-recovery.ts`).
   - FilmPlayer falls back to the MP4 when hls.js can't be fetched. When everything fails it says so, with Try again; the Show detects that by a data attribute.
   - The trailer's native-HLS stream (Safari, and Chrome where it has it) now falls back to its MP4, as hls.js did. The lyric overlay's import is caught.
   - Checked in Chrome for Testing with native HLS and with hls.js (canPlayType forced off), blocking the stream, the hls.js chunk and the MP4, for the song player, the trailer and the hero loop.
   - iOS autoplay: the hero, tiles and song poster loops are muted and inline, with play() rejections caught, so Low Power Mode leaves the poster.
5. **Accessibility** (axe-core 4.12, WCAG 2.2 A/AA, on every page and state at 1440x900 and 375x812, and six pages in Japanese and Chinese; a keyboard walk of every page and dialog):
   - The page behind the trailer is inert while it's open (`kit/modal.ts`).
   - The Show's programme drawer takes focus, is a named dialog, gives focus back, and keeps Space for its own items.
   - The guide sheet returns focus sensibly.
   - The playing libretto's dim lines were 2.8:1; every step is now over 4.5:1.
   - The wordmark's accessible name starts with its visible words (label in name).
   - Two asides nested in other landmarks are now named sections.
   - The guide's chat log scrolls without smoothing under reduced motion.
   - Every Tab stop shows a focus ring (checked).
   - Left as is: the Show transport's scene ticks are under 24 px, but the programme drawer offers every scene at full size, which WCAG 2.5.8 accepts as the equivalent.
6. **Every page at 1440x900, 768x1024 and 375x812** (`tools/site/shots.ts`, extended with tablet and 375 views, overflow and clipped-text checks, `--no-media`): no overflow, no clipped text, no console errors and no failed requests on any of the 27 pages in English, or on eight pages each in Japanese and Chinese. Fixed: the song page's Before / lyrics language / Next row cut titles at tablet widths ("Ea..." for Easy Call at 768; "Could a Superintelligence Do That?" at 1024).

## Lighthouse (local production build, Vercel routing, gzip)

Before is origin/main 79e36fcd (`vite preview`), after is this branch (`scripts/preview-vercel.ts`), run interleaved so both saw the same load. The machine was saturated by film renders (load average 100 to 500 on 18 cores), so TBT mostly measures other processes and single runs swing; each run is listed.

Before: origin/main 79e36fcd. After 1: this branch before the i18n merge. After 2: the merged branch (`e0a75df3`).

| Page, form | Version | Perf | FCP (s) | LCP (s) | TBT (ms) | CLS | MB moved |
|---|---|---|---|---|---|---|---|
| /, mobile | before | 82, 73, 86 | 3.1, 4.2, 2.9 | 3.1, 4.4, 2.9 | 13, 2, 2 | 0, 0.045, 0.045 | 5.8, 6.7, 4.4 |
| | after 1 | 91, 93 | 1.7, 1.7 | 3.1, 3.1 | 10, 0 | 0, 0 | 4.3, 4.3 |
| | after 2 | 81, 56 | 2.1, 2.1 | 4.7, 3.4 | 2, 4348 | 0, 0 | 4.3, 1.5 |
| /, desktop | before | 45, 89, 97 | 1.0, 1.4, 0.8 | 5.5, 1.4, 0.9 | 575, 0, 0 | 0.036 (each) | 3.8, 3.8, 2.1 |
| | after 1 | 74, 89 | 0.4, 0.5 | 1.0, 2.0 | 518, 0 | 0, 0 | 2.4, 3.0 |
| | after 2 | 99, 99 | 0.5, 0.5 | 0.7, 0.7 | 0, 0 | 0, 0 | 1.4, 1.7 |
| /song/ice-cream, mobile | before | 37, 56, 68 | 4.3, 2.9, 4.4 | 5.8, 6.5, 5.7 | 3616, 590, 58 | 0 | 6.6 |
| | after 1 | 68, 76 | 2.3, 2.3 | 5.2, 5.0 | 356, 124 | 0 | 6.5 |
| | after 2 | 75, 39 | 2.4, 2.4 | 5.3, 5.8 | 1, 3281 | 0 | 6.5 |
| /song/ice-cream, desktop | before | 50, 91, 67 | 0.9, 1.0, 0.9 | 3.0, 1.6, 2.6 | 1739, 77, 358 | 0 | 6.6 |
| | after 1 | 60, 81 | 0.5, 0.6 | 1.8, 3.2 | 1440, 0 | 0 | 6.6 |
| | after 2 | 92, 61 | 0.6, 0.7 | 1.3, 1.3 | 169, 2323 | 0 | 5.4, 6.6 |

What holds across runs: the first paint a third to a half sooner (phone and desktop), no layout shift (0.036 to 0.045 before), SEO 92 to 100 (robots.txt), accessibility and best practices 100 throughout, and on the homepage no tile posters at load (about 2.2 MB before). "MB moved" counts everything in Lighthouse's window, including the hero's stream once the page has settled. The homepage's LCP is its header wordmark, painted with the first frame, and Lighthouse's simulation charges it with every request that starts before that frame; the hero's still (250 KB) starts within a few milliseconds of it, so the simulated LCP swings between 3.0 and 4.7 s with the machine's load, while the measured first paint is unchanged. A song page's LCP is its poster, preloaded now; on a throttled phone it shares the line with the page's code and the four faces, about 5 s in simulation either way.

## Left for later

- **The homepage's LCP is the header wordmark**, painted with the first frame: Chrome counts the full-screen hero as a background, and the title's words start invisible for their entrance. So LCP on a slow phone is bound by the first paint of a client-rendered app (about 1.7 s FCP under Lighthouse's throttling). Going lower would need the hero's markup prerendered into the HTML, a bigger change than hardening.
- **A song page still moves about 6.5 MB within a minute** on a fast connection: the living poster loop (about 3 MB, the 1280x720 preview) and four analogy stills (a 650 KB stream segment each), both now after the page settles. Smaller stills would need pre-made JPEGs on the films site, and a lighter loop a smaller cut there; both are films-site changes.
- **The Show's lobby skips ahead when a film can't load**, toasting "Couldn't load … Skipping ahead" before the visitor has taken a seat. This was seen only with media blocked; in a real outage the lobby would run through the night by itself.
- The trailer's and the Show's language and mode switches use role="radio" buttons without arrow-key movement; Tab and Enter work.
- `/studio/` (the films' renderer) is deployed publicly; it's now noindex and disallowed in robots.txt, but it could be left out of the production build.
