# The site rebuild: the night kit, the header, the Show's lobby (2026-10-28/29)

The user's ask (2026-10-28): make the rest of the site as good as the new homepage. The brief and the plan are in [docs/site-review.md](../site-review.md). This note covers work packages WP-A (the kit and the header) and WP-C (the Show's house), done by the `site-kit` agent.

## RESUME HERE

- **Branch `site-kit`**, pushed to origin, not merged, not deployed. Worktree: `/Users/intenex/code/iabied-musical/out/wt-site-kit` (made from main 48976a07; the Dropbox clone is stale and its `.git` is damaged, so don't work there).
- **Done:** the shared kit, the new header and phone menu, per-page titles, the favicon, a Songs page, the Show's lobby with the night strip, and the Show's frame restyled. Typecheck passes. Screens verified at 1440x900 and 390x844 (see Evidence).
- **Next:**
  1. Review and merge `site-kit` into main. Expect small conflicts only in `src/site/home/Home.tsx` and `home.css` if the trailer work changed them (the hero film and song tile moved to `src/site/kit/`). `home/media.ts` is untouched.
  2. WP-B, the song page ("the programme note"), after the i18n-lyrics merge (both touch the player). Build it on the kit: `Sky`, `HeroLoop`, `SongTile`, `ButtonLink`, `night.ts` (`songClock`, `dawnAt`), `setPageMeta`, words in `src/site/copy/`.
  3. WP-D The Argument (`#/argument` already routes to the old Doubt page), WP-E What Now (`#/now` routes to the old Act page), WP-H (document scrolling, real paths with per-song OG cards, a Lighthouse pass).
- **Commands:**
  - dev: `ln -s /Users/intenex/code/iabied-musical/node_modules node_modules` once, then `./node_modules/.bin/vite --port 5270 --strictPort --host 127.0.0.1`
  - typecheck: `npx tsc --noEmit -p .`
  - screenshots (Chrome for Testing): `npx tsx ../site-kit/shoot.ts <outDir> http://127.0.0.1:5270 <spec.json>` from the worktree; the script and specs are in `/Users/intenex/code/iabied-musical/out/site-kit/`.

## What changed

### The night kit (`src/site/kit/`)
- `tokens.css`: night, bone (dim, faint, hair), the machine's blue, the footlights' amber (and `--k-glow` for warm type), the three faces, the gutter, the easings, `--k-head`.
- `kit.css`: the sky (`.k-sky`, read from `--dawn` 0..1), the pill buttons (`.k-btn`), the full-bleed film (`.k-film`), the song tile (`.k-tile`), type roles (`.k-kicker`, `.k-display`), the page shell (`.k-page`).
- `parts.tsx` (`Sky`, `Button`, `ButtonLink`, `PlayIcon`), `HeroLoop.tsx` and `SongTile.tsx`, moved from the homepage.
- `night.ts`: the night clock. Each scene's title, story hour and running time (mirrors `show/book/*.md` and `public/show/timing`), `songClock`, `itemClock`, `nightPos`/`dawnAt` (11:49 PM = 0, 7:02 AM = 1), the hour marks, the night's colours (`SKY_GRADIENT`, `skyAt`), `SHOW_MINUTES` (about 90).
- `page.ts`: `setPageMeta` (tab title and share tags) and `useScrollDawn`.
- The homepage now uses the kit and aliases its tokens. It renders the same: 7 of 8 frames are pixel-identical, and the eighth is within 2% fuzz (grain noise). Evidence: `out/site-kit/cmp-before/` vs `cmp-after/`.

### The header and navigation (`kit/Header.tsx`, `kit/header.css`, `copy/nav.ts`, `copy/site.ts`)
- The wordmark is "If Anyone Builds It · *The Musical*" (it was "IABIED"), stacked on phones.
- Four doors plus one: The Show, Songs, The Argument, What Now, then Go deeper ↗ (the Observatory). The current door has an amber footlight.
- Under 980 px, a Menu button opens the programme over the night sky: the doors in big Fraunces with a line each, "Resume No. 07, Hopes and Copes at 1:44 AM in the story" when there's a saved place (the sky sits at that hour), the map, Go deeper, the credit. It's a modal: focus stays inside, Esc closes and returns focus.
- The header is transparent at the top of a page and turns solid with a hairline once the page scrolls; the Show fades it while a film plays, and now it takes no clicks while hidden.
- Sources (`ResearchCompanion`) shows only on a song page and in the Show, restyled in amber.
- Routes (`state.ts`): `#/songs` (new), `#/argument` (also `#/doubt`), `#/now` (also `#/act`).
- Every route sets `document.title` and the share tags ("Ice Cream · If Anyone Builds It: The Musical"); the Show names what's on stage. Link previews still come from `index.html` until WP-H moves to real paths.
- `public/favicon.svg`, `favicon.ico` and `apple-touch-icon.png` (a sun rising on the night, one blue star) end the `/favicon.ico` 404.
- The `Backdrop` canvas is retired (it ran every frame and ignored reduced motion): the older pages sit on the kit's static sky at their hour (a song at its hour of the night, What Now at dawn).
- Deleted dead code: `Backdrop.tsx`, `MainLanding.tsx`, `main-landing.css`, `MusicalInvitation.tsx`, `musical-invitation.css`, `musical-preview-model(.test).ts`.

### Songs (`src/site/songs/`, `copy/songs-index.ts`)
A first version of WP-G, so the header's Songs door lands on a list: "Nineteen songs, one night.", Watch the whole night, then each act with its hours of the night and its live tiles; the sky warms as you scroll. Still to do from WP-G: a filter by the six ideas, seen marks.

### The Show's house (`ShowLobby.tsx`, `Show.tsx` chrome, `ShowCards.tsx`, `ShowChapters.tsx`, `show.css`, `copy/show.ts`)
- **The lobby:** `#/show` opens on the silent hero film under a marquee ("Tonight · If anyone builds it, everyone dies · *A musical in three acts*"), "19 songs and the story between them, with one intermission. About 90 minutes.", **Take your seat** (or **Resume No. 07, Hopes and Copes · 1:44 AM** with Start from the overture), Start from a song (the drawer), and the plain choice **Straight through** / **Pause for questions**, each with a line.
- **The night strip:** the running order as one band from midnight to dawn: songs at their story hours, the acts, the intermission, the hours. It draws itself once (the page's one orchestrated moment) and the sun rises at the end. Seen songs light amber, a saved place glows. On desktop each song is a button with a tooltip that starts the night at its scene; on phones the strip is a picture (the ticks are too close to tap) and Start from a song does the job.
- The overture loads under the lobby, so the seat starts it at once (`play()` inside the click). Deep links (`#/show/<item>`) skip the lobby as before. Space takes the seat; the URL stays `#/show` while in the lobby.
- The sky behind the stage sits at the current item's hour (the intermission at 2:51 AM, the end at dawn).
- The transport: the story hour beside the title, the strip in the night's colours, a bone play pill, amber accents, the mode switch in plain words.
- Cards: one credit line (the homepage's; the old "Based on the book by…" named the authors), "End of Act One · 2:51 AM / Intermission / Act Two begins with *Sixteen Hours*", the end card at dawn ("Curtain · 7:02 AM · May we be *wrong.*") leading to What now, Watch the finale again, Start the night again. Resume and tap-to-play in the kit's look.
- The drawer: "Tonight's programme", each act with its one-line summary from `ACT_COPY`, no "film" labels, scene titles and hours from `night.ts` so they never flash "Scene 2" while scripts load, seen songs labelled for screen readers.
- The state machine, preload, dips and hand-offs are unchanged; only the lobby gates the first play.

## Findings

- The overture film (`book-00` r5) is 6.5 s long: it's the title card. So "0:00 / 0:06" in the review was its true length, not a frozen clock. The user's custom overture is still to come.
- The homepage's committed `media.ts` points at `trailer/r1` but asks for the r2 hero and `-sm` previews, which r1 doesn't have, so locally (and on any deploy of main as is) the hero falls back to the MP4 loop and the tiles have no posters. The trailer agent's uncommitted `media.ts` change is part of that work.
- `.lobby` was already the intermission card's class in `show.css`, so the Show's lobby root is `.house`.

## Not done (in scope, left for later)

- "House lights down" on the song page while its film plays: that's the Theater's player, which this package couldn't touch. Do it in WP-B.
- The Show's old "still in production / rehearsal" card notes are still in `ShowCards.tsx` (unreachable now that every scene has a film).
- The phone night strip is decorative only; a bigger tap target version could come later.

## Evidence (`/Users/intenex/code/iabied-musical/out/site-kit/`, gitignored)

- Before: `before/small/` (home, show, doubt). After: `after/small/`.
- The homepage pixel diff: `cmp-before/small/` vs `cmp-after/small/`.
- Header: `h-home-d`, `h-home-m`, `h-menu-m`, `h-songs-d`, `h-song-d`, `h-argument-m`. Show: `s-lobby-d`, `s-resume-d` (resume, saved place, a focused tick's tooltip), `s-drawer-m`, `v-lobby-m`, `v-lobby-rm-d` (reduced motion), `v-intermission-d` (the transport), `v-end-d`, `v-end-m`, `v-song-m`.
