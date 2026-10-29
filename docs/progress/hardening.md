# Hardening and sharing (WP-H), 2026-10-29

The site rebuild's last package ([docs/site-review.md](../site-review.md) 3.8 and WP-H; the shared brief is [docs/site-builders.md](../site-builders.md)), done by the `hardening` agent after the homepage, the Show, Songs, the song pages, The Argument, What Now and Backstage were merged.

## RESUME HERE

- **Branch `site-hardening`**, pushed to origin, not merged, not deployed. Worktree: `/Users/intenex/code/iabied-musical/out/wt-hard` (from main 27aea92e).
- **Done:** dead code deleted; the rebuilt pages scroll the document; real paths with the old `#/` links still landing; per-song share cards and per-path link-preview heads with their Vercel routes; the Backstage follow-ups; the accessibility and motion audit (Lighthouse accessibility 100 on every route, desktop and phone).
- **In progress:** the polish pass over every route at 1440x900 and 390x844.
- **Deploying (the coordinator):** `bash scripts/build-vercel.sh` then `vercel deploy --prebuilt --prod` as before. The build now also runs `scripts/share-pages.ts`, which needs `public/og/` (committed). Check the output first with `npx tsx scripts/preview-vercel.ts`.
- **Commands** (from the worktree):
  - dev (port 5275): `VITE_TRAILER_BASE=http://127.0.0.1:8790/r3 ./node_modules/.bin/vite --port 5275 --strictPort --host 127.0.0.1` (media: `python3 /Users/intenex/code/iabied-musical/tools/trailer/serve.py 8790`)
  - typecheck: `npx tsc --noEmit -p .`; tests: `node --import tsx --test $(find src/observatory server/observatory src/site -name '*.test.ts' | sort)`
  - the built site as Vercel serves it: `bash scripts/build-vercel.sh`, then `npx tsx scripts/preview-vercel.ts --port 5276`, then `curl -s http://127.0.0.1:5276/song/ice-cream | grep og:`
  - share cards: `npx tsx scripts/og-cards.ts --posters /Users/intenex/code/iabied-musical/out/trailer/site/r4/previews` (writes `public/og/`; Easy Call has no r4 poster yet, so it uses the live r3 one)
  - probes (Chrome for Testing), in `/Users/intenex/code/iabied-musical/out/hard/` (gitignored), run from the worktree:
    - `npx tsx ../hard/routes.ts <base> [m]`: every route and old link renders, with no console errors
    - `npx tsx ../hard/nav.ts <base> [m]`: the router end to end (no reloads, Back restores the place, pages keep their part of the address, reloads)
    - `npx tsx ../hard/tabwalk.ts <base> <path> [m]`: Tab through a page, every stop shows focus
    - `npx tsx ../hard/headings.ts <base>`: one h1 and no skipped levels on every route
    - `npx tsx ../hard/overflow.ts <base>`: nothing runs off a phone's screen sideways
    - `bash ../hard/lh.sh <base> <outDir> desktop|mobile`: Lighthouse accessibility in Chrome for Testing (the cached lighthouse 12.8.2)
    - `npx tsx ../hard/strip.ts <outDir> <base> <path> d|m <name> [reduced]`: a page as a strip of screens, with a contact sheet

## What changed

### Real paths (`src/site/state.ts`)
- The app routes on the path: `/song/<id>`, `/show` (`/show/<scene>`, `/play`), `/songs` (`/songs/<step>`), `/argument` (`/argument/<doubt|step|ask/…>`, `/map`), `/now` (`/now/<action>`). `/doubt` and `/act` still work.
- Every old link lands: `#/song/<id>/show`, `#/song/<id>/branch`, `?ask=`, `#/doubt`, `#/map`, `#/act`, `#/songs/<step>`, `#/now/<action>`, `#/show/<scene>/play` are rewritten in place to their paths (no reload, no extra history entry), at load and when followed on a page. Backstage's links into the musical (`/#/…`) keep working.
- Plain clicks on the app's links don't reload the page; new tabs, modified clicks, downloads, other sites and Backstage (`/explore/`) are left to the browser.
- A new page opens at its top and takes focus at its content; Back, Forward and a reload return to the place you left (kept per history entry in sessionStorage, re-applied once the fonts land). A page's own deep link (a doubt, a step, an action) doesn't fight a restored place.
- Pages keep their part of the address in place (`rememberRoute`): the Songs filter's step, The Argument's open doubt, What Now's action, the Show's scene.
- What Now's share buttons share `/song/<id>` (`now/share.ts`).

### Link previews
- `public/og/<id>.jpg`: a 1200x630 card per song (about 80 KB each), made by `scripts/og-cards.ts`.
- `scripts/share-pages.ts` (run by `scripts/build-vercel.sh`): a copy of the built `index.html` per song and per door with that page's title, description, canonical address, Open Graph and Twitter tags, and the Vercel routes that serve it at every sub-path. `index.html`'s share block sits between `<!-- share: -->` and `<!-- /share -->`.
- The words: `copy/site.ts` (`SHARE`, `songShare`): a song's preview is its idea in one line, then "Song 5 of 19 in a free musical about the race to build AI smarter than us." The app's tab uses the same.

### Document scrolling
`.app` is no longer a fixed box: the homepage, Songs, The Argument, What Now and the song pages scroll the document (`kit/page.ts`: `onPageScroll`, `useScrollDawn`, `scrollToEl`). The header is fixed. The Show is a fixed stage over a document that doesn't scroll, and the modal sheets (the menu, the guide, the trailer, a filled-window film) hold the page still.

### Dead code (deleted)
`src/site/views.tsx` (`Curtain`, `DoubtPicker`, `Constellation`, `ActPage`), the Theater's, rail's, exits', plate's, curtain's, doubt picker's, map's and Act page's CSS in `styles.css`, unused show.css and research-companion.css rules, the `map` route, `dawnFor` and the app sky, `PAGES.map`, `useLyricTitle`, the in-production card notes, `LOBBY.regionLabel`, `NAV.homeLink`, the `.actpage` header selector.

### Accessibility and motion
- Contrast: the kit's faint tier was 3.4:1 on the night; it's 0.58 bone now (5.7:1). Display lines set back on purpose keep 0.42 as `--k-faint-lg`.
- Focus: a zero-specificity ring on everything Tab reaches; a skip link ("Skip to the page"); a new page takes focus at its `main`.
- Reduced motion: the guide's words, the Show's cards and overlays hold still (the rest already did).
- The Show's root is a `main` landmark. One live region in the guide, not two.

### Backstage follow-ups
"Go deeper" has no arrow; the homepage footer says Backstage; each song page's evidence has "Try it yourself" with the song's exhibits (`exhibitsForSong`), and links into Backstage drop the outward arrow.
