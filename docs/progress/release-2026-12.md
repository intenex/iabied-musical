# The December release: new June and Felix, five restaged songs, better figures in five more

Everything is built and checked. What is left is final frames, films, uploads and the site. Nothing of it is live yet. Update this file after every step; delete it when all is live.

## What goes out

| What | New | How |
|---|---|---|
| June and Felix, 37 scenes, 72 films | rebuilt bodies, clothes, faces, rigging | `show/june-felix/RELEASE.md`; masters render under `tools/dev/give-way.sh` |
| 07 Hopes and Copes, 09 Could a Superintelligence, 16 Alarmist, 06 Correct Nest, 02 And Yet | whole films | `docs/11-editing.md`, "Publish a film from this Mac"; en, ja, zh-Hans |
| 04 Go Hard | 0–15.9 and 188.7–211.3 s | staged plates |
| 03 Grown | 165.97–169.03 s | cutout `grown-actor` |
| 05 Ice Cream | 59.17–63.13 s | staged plates `ice-cream` |
| 10 Sixteen Hours | 45.77–49.95, 229.4–233.1 s | cutouts `sixteen-*` |
| 18 Shut It Down | 100.03–101.55, 139.1–157.8 s | cutouts `shut-*` |

## Before a staged song's final frames

1. `bash tools/dev/edges.sh SONG` with `SHEET=`: nothing may change a frame before or after its cut. Done for 02, 04, 06, 07, 09, 16 (2026-12-22).
2. After the 16:9 frames: look at one frame a second, and at every place where a tile jumps between two frames. In No. 07 that found men standing in the curtain.
3. To redo single pictures, delete them and run `plates.sh` again: it plays the shot and draws only what is missing.

## June and Felix: how it goes out

The last published snapshot isn't on this Mac, so the new films go to **a new Pages project, `iabied-interludes-2`** (`snapshot.py --initial`), and the old one stays as it is for tabs that are open. At release, in one commit: `SCENE_FILMS` and `CURTAIN_CALL` in `src/show/scene-films.ts`, and the host there, in `src/site/Player.tsx`, `show/june-felix/{check-streams,test-current}.mts` and `phone/check-release.mjs`. A browser's saved list of the old films doesn't cover the new revisions, so `accept()` drops it (check with `test-current.mts`). Not before the films are up: every song's site deploy ships whatever is in `main`.

## After the songs: the homepage

The hero loop and the trailer (`tools/trailer`, r12) still show shots of the old films of 02, 03, 04, 06, 07, 09, 10, 16, 18. The tiles and posters go out with each song (`tools/site/tile.sh`). When all songs are live: new hero loop, then the trailer, from the new films.

## State

- **Live (2026-12-22): 07 Hopes and Copes in English** (r19, project `iabied-hopes-and-copes`, with its tile, poster and card). Its ja and zh-Hans frames are being drawn; then its films, the same project again, `film-revs.json`, and its old models out of `assets/models.json`.
- Then 09, 04, 05, the cutouts, 16, 06, 02: each in its three languages before the next, each waiting for 8 GB of free disk. The 9:16 framing of 09, 16, 06 and 02 was looked at shot by shot before their frames were drawn (signs whole, nobody cut in half; `tools/dev/pair.sh` shows a moment in both shapes). 09's ending was broken in both shapes (a ride hid the last marks) and is fixed; the stage program now warns about that.
- June and Felix: scenes 00 to 05 of 36 done in both shapes; they pause while anything else renders. **Until they end, don't edit `film.metal`, `water.metal`, `transport.metal`, don't rebuild `stage-fine`, and don't change `light.bin`, the poses or the everyday clothes.**

## Each song, once its frames are in

1. Look: one frame a second, and the jump scan, in both shapes; page stills for the lyrics.
2. `STEPS="2 3 4 5" bash render/staged.sh <song> [ja|zh-Hans]`, `tools/site/tile.sh`, `scripts/og-cards.ts`.
3. Deploy the project, `bash tools/mvqa/checklive.sh <song>` (every file; a new project answers a few pieces with 522 in its first minute), then the catalogue, the site build, `scripts/preview-vercel.ts`, the deploy.
4. Delete the masters and, after the third language, the frames.
