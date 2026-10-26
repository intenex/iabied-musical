# Photosensitivity: flash windows over 3/s (builder mv-flash, round 3 window 3)

Brief: [brief.md](brief.md). Meter: `python3 tools/mvqa/flashmeter.py clip.mp4 t0 t1 --fps 30 --runs` (Harding/WCAG: a
flash = two opposing changes of >= 0.10 relative luminance; limit 3 a second in any region). Worktree
`out/wt-mv-flash` (dev server :5299), branch `next-mv-flash`. Before = the review renders `out/review/mv/current/`
(main b139957c); after = `render/render.ts --from/--to` from the worktree.

## RESUME HERE
- **All four films DONE and on main** (2026-10-26): No. 14 (f87b08c9), No. 09 (67df89ca), No. 17 and No. 15 (see
  `git log --oneline origin/main -- docs/progress/mv/flash.md`). Every window the director listed is now under 3
  flashes a second in both aspects (2.5 at most); the numbers are below. Clip pairs `out/review/mv/NN-flash*-{before,after}.mp4`.
- **What flashed, and the fix pattern** (for the next film): a fluorescent strike's blinks on a lamp that fills the frame
  (No. 14: pc-room `softStrike`, one soft catch then a swell); rotating beacon beams sweeping the haze across the lens
  (No. 09: half the speed, a softer beam); a neon sign toggled at 8 Hz on a hit (No. 17: one swell, `REGISTER_RING`);
  turning book leaves whose far face stands dark between the lens and the lit page (No. 15: gd-book `through`, paper
  lit through, and a slower riffle). The meter at 30 fps under-reads a strobe faster than 15 Hz (No. 17's 8 Hz toggle
  read 3.5): look at the frames, not only the count.
- **Next (if anyone resumes):** the director's next full renders, metered with
  `python3 tools/mvqa/flashmeter.py <mp4> --fps 30 --runs` over every film in both aspects.

## Numbers (max flashes in any 1 s, per region; before -> after)
| Film | window | aspect | region | before | after |
|---|---|---|---|---|---|
| 14 | 42.40 name card "Speed." | 16:9 | all | 3.5 | 1.0 |
| 14 | 42.40 name card "Speed." | 9:16 | all | 3.5 | 1.5 (centre; others 1.0) |
| 14 | 190.97 v3 emergency lamps | 9:16 | TL | 3.5 | 0.5 |
| 14 | 190.97 v3 emergency lamps | 16:9 | TL | 2.5 | 0.5 |
| 09 | 106.30 bonus sirens | 9:16 | TL / TR | 4.0 / 4.0 | 2.0 / 2.0 |
| 09 | 106.30 bonus sirens | 16:9 | all | 0 | 0 |
| 17 | 61.27 "money ring" | 16:9 | centre | 3.5 | 0.5 (max 1.0 TR) |
| 17 | 61.27 "money ring" | 9:16 | centre | 2.5 | 0.5 (max 1.0 BR) |
| 15 | 206.9 riffle | 16:9 | TL (max) | 3.5 | 2.0 (max 2.5 centre) |
| 15 | 206.9 riffle | 9:16 | TL (max) | 3.0 | 2.0 (max 2.5 centre) |
| 15 | 51.7 ch1 turn to the dream | 16:9 | centre | 3.5 | 1.5 (max 2.0 BL) |
| 15 | 51.7 ch1 turn to the dream | 9:16 | centre | 3.5 | 2.5 |
