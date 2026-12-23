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

- 2026-12-22 19:00: 07: 16:9 frames final, 9:16 being drawn; its tile and share card are made. Then 09, 04, 05, the cutouts, 16, 06, 02, one after the other, each waiting for 9 GB of free disk. Before a song's 9:16 set, check that no title or person is cut in half at the sides (07's opening was).
- June and Felix: scenes 00 to 05 of 36 done in both shapes; they pause while anything else renders. **Until they end, don't edit `film.metal`, `water.metal`, `transport.metal`, don't rebuild `stage-fine`, and don't change `light.bin`, the poses or the everyday clothes.**

## Next step

When 07's 9:16 frames are in: look at them, then `STEPS="2 3 4 5" bash render/staged.sh hopes-and-copes`, watch it, then ja and zh-Hans, deploy, delete its frames and masters.
