# Edit map · No. 04 "Go Hard" (`gohard-3d`)

General cookbook: [docs/11-editing.md](../../../../docs/11-editing.md). Storyboard: [docs/storyboard-04.md](../../../../docs/storyboard-04.md).

## How this video is put together
- `video.ts` maps score sections to modules: intro, ch1/ch2/ch3 → `chorus.ts` (per-id state), v1, v2, break, v3, bridge, outro. Sections follow the singing (pull-in / hold-back rule in `sectionAt`).
- Score: `src/videos/go-hard/score.ts`. Timing: `public/timing/go-hard.json` (from `songs/04-go-hard/timing.json`, anchors in `songs/04-go-hard/anchors.json`).
- Every word on screen: `copy.ts`. Incident facts cite `docs/book/04-go-hard.md` (2026 update + METR).

## Shot table
| time (s) | section / shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| | | *(builders add a row for every shot they build)* | | | | |

## Re-render a single moment
```bash
npx tsx render/frames.ts --video gohard-3d --at 56.7,109.4 --out /tmp/gh
npx tsx render/frames.ts --video gohard-3d --at 56.7,109.4 --w 1080 --h 1920 --out /tmp/gh-p
```

## Gotchas
*(builders add as they find them)*
