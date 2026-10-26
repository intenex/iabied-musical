# Photosensitivity: flash windows over 3/s (builder mv-flash, round 3 window 3)

Brief: [brief.md](brief.md). Meter: `python3 tools/mvqa/flashmeter.py clip.mp4 t0 t1 --fps 30 --runs` (Harding/WCAG: a
flash = two opposing changes of >= 0.10 relative luminance; limit 3 a second in any region). Worktree
`out/wt-mv-flash` (dev server :5299), branch `next-mv-flash`. Before = the review renders `out/review/mv/current/`
(main b139957c); after = `render/render.ts --from/--to` from the worktree.

## RESUME HERE
- **Order:** No. 14 (42.40 full frame; 9:16 TL 190.97) → No. 09 (9:16 TL/TR 106.30-108.00, 4.0/s) → No. 15 (centre
  51.70, TL 206.90, both aspects) → No. 17 (16:9 centre 61.27).
- **No. 14 (in progress):** both windows are `flickerOn` fluorescent strikes (three blinks in 0.6 s) on a lamp that fills
  the frame: v1's SPEED lamp on "Speed." (the name card) and v3's emergency lamps at the section's start. Fix: a calm
  `softStrike` in `heroes/pc-room.ts` (one soft catch, then a swell); `SPEED_STRIKE` (v1.ts), `EMERGENCY_STRIKE`
  (v3.ts). Next: render 41.5-44.5 and 190.5-192.5 in both aspects, meter, frames, land.

## Numbers (max flashes in any 1 s, per region; before -> after)
