# Backstage (the Observatory rebuild, WP-F)

The user's ask (2026-10-28/29): the site rebuild takes over the Observatory (`/explore/`, `src/observatory/`) and makes it read as the same production as the homepage. Brief: [docs/site-builders.md](../site-builders.md), [docs/site-review.md](../site-review.md) sections 2, 3.7 and WP-F.

## RESUME HERE

- **Branch `site-observatory`**, pushed to origin, not merged, not deployed. Worktree: `/Users/intenex/code/iabied-musical/out/wt-obs` (from main 42fb3a61).
- **The name:** the Observatory is now **Backstage**: "The ideas behind the songs, in your hands." Reached from the header's Go deeper. ("The Lobby" was the review's suggestion, but the Show's pre-show screen is already its lobby, and a lobby reads as a waiting room; backstage is where you see how the show really works.)
- **Done so far:** stage 1 and stage 2 of WP-F: the site's header and sky, the bar and the exhibits menu, the song line on every exhibit, the night theme and the mechanical passes, the new start page, skeletons and prefetch with the heavy rooms split, a plain-words pass over every room's first screen and the shared labels, roles instead of named people, the hand-offs to The Argument and the musical's one guide.
- **Next:** see the checklist below (the open items) and "What's weak" at the end.
- **Commands** (from the worktree):
  - dev: `VITE_TRAILER_BASE=http://127.0.0.1:8790/r3 ./node_modules/.bin/vite --port 5274 --strictPort --host 127.0.0.1`, then `http://127.0.0.1:5274/explore/`
  - production build of Backstage alone: `./node_modules/.bin/vite build -c vite.observatory.config.ts` (to `out/observatory`), served by `./node_modules/.bin/vite preview -c vite.observatory.config.ts --port 5275 --strictPort --host 127.0.0.1`
  - typecheck: `npx tsc --noEmit -p .` (and `-p tsconfig.observatory.json`)
  - tests: `node --import tsx --test $(find src/observatory server/observatory -name '*.test.ts' | sort)` (1087 pass)
  - screenshots and probes (Chrome for Testing): `/Users/intenex/code/iabied-musical/out/obs/` (`shoot.ts`, `timing.ts`, `panels.ts`), e.g. `npx tsx ../obs/shoot.ts ../obs/<dir> http://127.0.0.1:5274 ../obs/<spec>.json`

## Checklist

- [x] Kit header with `current="deeper"` and `base="/"` (the smallest kit change: `src/site/kit/Header.tsx`)
- [x] Backstage shell: the kit sky, the bar (Backstage · the exhibit, All exhibits), the exhibits menu, the footer
- [x] Song line on every exhibit (`copy/backstage.ts` `EXHIBITS`), linking to `/#/song/<id>/show`
- [x] Night theme (`night-theme.css`) and the mechanical passes (`tools/observatory/`)
- [x] Start page
- [x] Skeleton instead of "Opening the room…", prefetch on hover, focus and idle
- [x] Split the heavy room chunks: the workshop's labs (styles 869 KB to 110 KB), the research labs (script 936 KB to 107 KB), the atlas's folds (481 KB to 144 KB)
- [x] Copy pass: every room's first screen, the shared labels ('authored' to 'made-up', 'Keep this limit' to 'What this doesn't show', literal capitals to sentence case), colour words matching the new palette
- [x] Roles, not names: source credits name organisations (`research/credits.ts`), citations drop 'Name et al.', incident accounts say the customer, the maintainer, the discoverer
- [x] The Argument: the atlas and the doubts open with a line pointing to `/#/argument`; 13 objections link to their everyday twin (`/#/argument/<doubt>`), named with its song
- [x] One guide: Talk it through keeps the written walkthrough and hands questions to the musical's guide (`/#/song/<id>/show?ask=` or `/#/argument/ask/`, prefill only); the private access-code chat UI is gone
- [x] Phone review at 390x844, keyboard (skip link, doors, the exhibits menu traps focus, Esc returns it), reduced motion (skeleton and menu animations stop)
- [x] Critique rounds one and two (see Evidence)
- [ ] After the merges: the song page links back with `exhibitsForSong` (the song-page builder will add it once this is on main)
- [ ] Deeper rooms beyond their first screens still carry some lab wording (see What's weak)

## How the re-skin works

- `night-theme.css` points every family of the rooms' variables (`--ob-*`, `--op-*`, `--exp-*`, …) at the kit's tokens and restyles the shared housings, buttons, fields, sliders and focus rings. It loads after the rooms' own styles and outranks them through `.ob-app[data-theme="night"]`.
- The rooms' own colours were moved by scripts in `tools/observatory/` (run from the shell commit 61ab5f35, in order): `palette.py` (teal, steel, violet to the kit's blue, bone and night, in OKLCH, keeping lightness), `typepass.py` (tiny type up, capitals off), `surfacepass.py` (6 px corners, no glints or drop shadows, darker cool surfaces), the Martian Mono and system monospace replacement, `greenpass.py` (interface mint and sage to bone). Copy that named a colour was updated to match, and merged categories got hand-picked colours.
- Every word of the frame lives in `src/observatory/copy/backstage.ts`. The song page can import `exhibitsForSong(songId)` from there.

## Coordination

- **The Argument** (`site-argument`): deep links `/#/argument/<doubt-id>`, `/#/argument/<step>`, `/#/argument/ask/<question>` (prefill only). Its builder says the ids won't change.
- **The song page** (`site-song`): `/#/song/<id>/show?ask=<question>` opens the guide sheet with the question in the box (prefill only, 300 characters). It will import `exhibitsForSong` from `src/observatory/copy/backstage.ts` after this branch merges.
- Both are on main now (04f4a109). This branch merges into it cleanly: checked on the merged tree (`git merge-tree`), the whole project typechecks, 1092 tests pass, and the links work end to end: `/#/argument/unplug` opens that doubt, `/#/song/point-a-stick/show?ask=…` opens the guide with the question ready, `/#/argument/ask/…` fills The Argument's box (`out/obs/merged/merged-s.jpg`).

## Evidence (`/Users/intenex/code/iabied-musical/out/obs/`, gitignored)

- Before: `before/` (the Observatory as it was, every room, desktop and phone).
- Shell and passes: `s1/` to `s5/`. Critique round one: `r1/` (every room, desktop `d1-s.jpg`..`d4-s.jpg`, phone `m1-s.jpg`, `m2-s.jpg`). Round two: `r2/`, `r3/` (menus, deeper screens, the guide hand-off), `r4/` (the atlas), `r5/` (study pages, the small versions on the start page).
- Skeletons mid-load: `s6/skel-*.png`. Keyboard: `kbd/`.
- Side by side with the musical's homepage and Songs page: `final/side-d-s.jpg` (1440x900) and `final/side-m-s.jpg` (390x844); full-size frames in `final/`.
- Timing (Slow 4G, 4x CPU, uncompressed local build): no room shows a status line; content in 1.3 to 3.2 s (`timing.ts`). On the live CDN (compressed) the same chunks are about a quarter of the bytes.
- No console errors in any room, desktop or phone; no room scrolls sideways at 390 px (`overflow.ts`).

## What's weak

- The mechanical colour passes were checked room by room on first screens and a sample of deeper states; a few deep diagrams may still pair two similar blues or greys (the collision check in the notes found and fixed the ones that matter to a demo's meaning).
- Deeper inside the rooms (past the first screen and the first fold), many small labels still read like a lab notebook: the court's evidence trays, the workshop's optional labs, the research labs' depth panels.
- One drawing is still on pale paper: the SAE lab's feature-tray scene (its ink is drawn for a light page).
- Nine of the nineteen songs have an exhibit of their own; the others reach Backstage through the evidence room's studies (the song page already links each study).
- `HumanFutureStory`, `HumanFutureCinema` and `home-cinema/` are unused (not reachable from any room) and were left alone.
