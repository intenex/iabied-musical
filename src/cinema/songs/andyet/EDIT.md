# Edit map · No. 02 "And Yet" (`andyet-3d`)

General cookbook: [docs/11-editing.md](../../../../docs/11-editing.md). Storyboard: [docs/storyboard-02.md](../../../../docs/storyboard-02.md).

## How this video is put together
- `video.ts` maps score sections to modules: intro, v1, pre1 → `pre.ts`, ch1/ch2/ch3 → `chorus.ts` (per-id state), v2, bridge, outro.
- Score: `src/videos/and-yet/score.ts`. Timing: `public/timing/and-yet.json` (from `songs/02-and-yet/timing.json`, anchors in `songs/02-and-yet/anchors.json`).
- Every word on screen: `copy.ts`.

## Shot table
| time (s) | section / shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| | | *(builders add a row for every shot they build)* | | | | |

## Common edits
*(filled in as the sections are built: see docs/11-editing.md for the general recipes)*

## Re-render a single moment
```bash
npx tsx render/frames.ts --video andyet-3d --at 69.8,80.1 --out /tmp/ay
npx tsx render/frames.ts --video andyet-3d --at 69.8,80.1 --w 1080 --h 1920 --out /tmp/ay-p
```

## Gotchas
*(builders add as they find them)*
