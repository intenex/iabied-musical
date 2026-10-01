# Edit map · No. 06 "Correct Nest" (`nest-3d`)

General cookbook: [docs/11-editing.md](../../../../docs/11-editing.md). Storyboard: [docs/storyboard-06.md](../../../../docs/storyboard-06.md). Real models: [docs/models.md](../../../../docs/models.md).

## How this video is put together
- `video.ts` maps score sections to modules: intro, v1, v2, ch1/ch2/ch3 → `chorus.ts` (per-id state), v3, bridge, outro. Sections follow the singing (the pull-in / hold-back rule in `sectionAt`).
- Score: `src/videos/correct-nest/score.ts`. Timing: `public/timing/correct-nest.json` (from `songs/06-correct-nest/timing.json`, anchors in `songs/06-correct-nest/anchors.json`).
- Every word on screen: `copy.ts`. Colours: `palette.ts`.

## Shot table
| time (s) | section / shot | on screen | lyric | file · function | copy group | key constants |
|---|---|---|---|---|---|---|
| | | *(builders add a row for every shot they build)* | | | | |

## Re-render a single moment
```bash
npx tsx render/frames.ts --video nest-3d --at 20,80 --out /tmp/cn
npx tsx render/frames.ts --video nest-3d --at 20,80 --w 1080 --h 1920 --out /tmp/cn-p
```

## Gotchas
- **Video-wide:** three r186 `scene.environment` overrides `envMapIntensity` on materials without their own envMap; assign `cin.envMap` explicitly. Anything inside a `transmission` shell vanishes (use additive glass, `addGlass()` in `heroes/ic-saucer.ts`). Real models load with `loadModel` (a missing model fails the strict release render); credit them on the end card.
- *(builders add as they find them)*
