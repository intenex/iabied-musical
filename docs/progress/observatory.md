# Backstage (the Observatory rebuild, WP-F)

The user's ask (2026-10-28/29): the site rebuild takes over the Observatory (`/explore/`, `src/observatory/`) and makes it read as the same production as the homepage. Brief: [docs/site-builders.md](../site-builders.md), [docs/site-review.md](../site-review.md) sections 2, 3.7 and WP-F.

## RESUME HERE

- **Branch `site-observatory`**, pushed to origin, not merged, not deployed. Worktree: `/Users/intenex/code/iabied-musical/out/wt-obs` (from main 42fb3a61).
- **The name:** the Observatory is now **Backstage**: "The ideas behind the songs, in your hands." Reached from the header's Go deeper. ("The Lobby" was the review's suggestion, but the Show's pre-show screen is already its lobby, and a lobby reads as a waiting room; backstage is where you see how the show really works.)
- **Done so far:** the site header and sky, the bar and the exhibits menu, the song line on every exhibit, the night theme, the mechanical palette, type and surface passes, the new start page, the skeleton and prefetch.
- **Next:** see the checklist below.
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
- [ ] Split the two heavy room chunks (the workshop, the research room) so first screens arrive fast
- [ ] Copy pass on every room for laypeople
- [ ] The Argument: the atlas and the doubts point to `/#/argument`
- [ ] One guide: the dialogue room hands live questions to the musical's guide
- [ ] Phone review at 390x844, reduced motion, keyboard
- [ ] Two rounds of harsh critique, fixes

## How the re-skin works

- `night-theme.css` points every family of the rooms' variables (`--ob-*`, `--op-*`, `--exp-*`, …) at the kit's tokens and restyles the shared housings, buttons, fields, sliders and focus rings. It loads after the rooms' own styles and outranks them through `.ob-app[data-theme="night"]`.
- The rooms' own colours were moved by scripts in `tools/observatory/` (run from the shell commit 61ab5f35, in order): `palette.py` (teal, steel, violet to the kit's blue, bone and night, in OKLCH, keeping lightness), `typepass.py` (tiny type up, capitals off), `surfacepass.py` (6 px corners, no glints or drop shadows, darker cool surfaces), the Martian Mono and system monospace replacement, `greenpass.py` (interface mint and sage to bone). Copy that named a colour was updated to match, and merged categories got hand-picked colours.
- Every word of the frame lives in `src/observatory/copy/backstage.ts`. The song page can import `exhibitsForSong(songId)` from there.
