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

## State

- 2026-12-22 17:15: frames of 07 (16:9 nearly done, then 9:16); then 09, 04, 05, the cutouts, 16, 06, 02, one after the other, each waiting for 9 GB of free disk.
- June and Felix: scenes 00 to 04 of 36 done in both shapes; they pause while anything else renders. **Until they end, don't edit `film.metal`, `water.metal`, `transport.metal`, don't rebuild `stage-fine`, and don't change `light.bin`, the poses or the everyday clothes.**

## Next step

When 07's frames are in: check both shapes, then `STEPS="2 3 4 5" bash render/staged.sh hopes-and-copes`, watch it, then ja and zh-Hans, deploy, delete its frames and masters.
