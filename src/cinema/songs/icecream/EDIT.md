# Edit map · No. 05 "Ice Cream" (`icecream-3d`)

General cookbook: [docs/11-editing.md](../../../../docs/11-editing.md). Storyboard: [docs/storyboard-05.md](../../../../docs/storyboard-05.md).

## How this video is put together
- `video.ts` maps score sections to modules: intro, v1, ch1/ch2/ch3 → `chorus.ts` (per-id state), v2, pre, v3, aside, bridge, outro. Sections follow the singing (the pull-in / hold-back rule in `sectionAt`).
- Score: `src/videos/ice-cream/score.ts`. Timing: `public/timing/ice-cream.json` (from `songs/05-ice-cream/timing.json`, anchors in `songs/05-ice-cream/anchors.json`).
- Every word on screen: `copy.ts`. The aside's facts cite `songs/05-ice-cream/lyrics.md` (revision notes, 2026-10-01).

## Shot table
| time (s) | section / shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| | | *(builders add a row for every shot they build)* | | | | |

## Re-render a single moment
```bash
npx tsx render/frames.ts --video icecream-3d --at 37.6,158.5 --out /tmp/ic
npx tsx render/frames.ts --video icecream-3d --at 37.6,158.5 --w 1080 --h 1920 --out /tmp/ic-p
```

## Gotchas
- **Video-wide:** three r186 `scene.environment` overrides `envMapIntensity` on materials without their own envMap; assign `cin.envMap` explicitly to control reflections (docs/07-cinema.md).
- *(builders add as they find them)*
