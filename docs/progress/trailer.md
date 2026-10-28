# The trailer and the homepage (2026-10-28)

The user's ask (2026-10-28): "make the absolute best banger trailer that maximally teases and compels people to watch the musical", and then make the homepage "as absolutely visually stunning and creative as possible". Constraints:

- Avoid June, Felix and character animation, since those may be replaced with generated video later.
- Focus on the songs.
- Music from the songs, the films, newly generated music, and ElevenLabs are all allowed.

This replaces an earlier silent homepage preview (`public/landing/musical-*`, `src/site/MainLanding.tsx`, `MusicalInvitation.tsx`). Those files are still in the repo, but the homepage no longer uses them.

## State

- **RELEASED 2026-10-28 (the user's go).** Films site deploy `16c615f7` added `trailer/r1` (241 files; the site now holds 16,701). The site was deployed from 86aafce6 via `render/show-release.sh site`: the first try failed with `fetch failed`, and a retry of the prebuilt upload from `out/wtsite` went through. Verified live: the homepage loop, the 19 tiles, `og:image`, and trailer playback with sound over HLS. Logs: `out/release/trailer-r1/`.

- **Trailer r1 is built**: `tools/trailer/` (edit map: [tools/trailer/README.md](../../tools/trailer/README.md)).
  - A 1:58 cut in 16:9 and 9:16, cut from the 19 released films (b474a583 masters).
  - No characters, read-along lyrics in sync, code-drawn cards, and an ElevenLabs sound kit.
  - The mix is -14 LUFS integrated, with true peak at -1 dBTP or below.
  - Masters: `out/trailer/trailer-1920x1080.mp4` and `trailer-1080x1920.mp4`. Phone copies were sent to the user: `IABIED-trailer-r1-720p.mp4` and `-9x16.mp4`.
- **The new homepage**: `src/site/home/` (`Home.tsx`, `TrailerDialog.tsx`, `programme.ts` for every word it shows, `media.ts`, `home.css`), routed from `App.tsx` for `#/`. The page runs as one night at the theatre:
  - It opens in the dark on the silent trailer loop, and the title lands word by word as it does in the trailer.
  - "Play the trailer" opens a full-screen HLS player that ends on a curtain call.
  - Below come the premise, "What you'll understand by dawn" (the argument in six steps, each linked to its songs) and "Tonight's programme" (19 live film tiles by act).
  - The finale is "Where there's life, there's hope", with the sky warming from midnight to dawn as you scroll.
- **Media** are packaged in `out/trailer/site/r1/` by `tools/trailer/package.sh`. They're served in production from `https://iabied-films.pages.dev/trailer/r1/`.

## To release a new version (needs the user's word)

1. `cp -R out/trailer/site/r1 out/films-site/trailer/` (about 250 files; the films site holds 16,460 of its 20,000).
2. Deploy the films site the way `tools/mvqa/releaseall.sh` does. Never use `--force`.
3. Check that `https://iabied-films.pages.dev/trailer/r1/landscape/master.m3u8` returns 200.
4. Deploy the site with `npm run deploy`. This also ships everything else on main since the last site deploy.

## Next, if the user wants more

- Notes on the cut:
  - Each hook is one shot in `edit.json`.
  - The audio checks are `audit.py` and `listen.py`.
- A 30 s and a 15 s cut for social. Make them from the same edit file: a new `edit-30.json` reusing the shots.
- The hero loop is `loop.json`.
