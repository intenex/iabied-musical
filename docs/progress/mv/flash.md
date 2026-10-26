# Photosensitivity: flash windows over 3/s (builder mv-flash, round 3 window 3)

Brief: [brief.md](brief.md). Meter: `python3 tools/mvqa/flashmeter.py clip.mp4 t0 t1 --fps 30 --runs` (Harding/WCAG: a
flash = two opposing changes of >= 0.10 relative luminance; limit 3 a second in any region). Worktree
`out/wt-mv-flash` (dev server :5299), branch `next-mv-flash`. Before = the review renders `out/review/mv/current/`
(main b139957c); after = `render/render.ts --from/--to` from the worktree.

## RESUME HERE
- **Order:** No. 14 (42.40 full frame; 9:16 TL 190.97) → No. 09 (9:16 TL/TR 106.30-108.00, 4.0/s) → No. 15 (centre
  51.70, TL 206.90, both aspects) → No. 17 (16:9 centre 61.27).
- **No. 14 DONE** (185fb9f5): both windows were `flickerOn` fluorescent strikes (three blinks in 0.6 s) on a lamp
  that fills the frame (v1's SPEED lamp on "Speed."; v3's emergency lamps). Now pc-room `softStrike` (one soft catch,
  then a swell): `SPEED_STRIKE` (v1.ts), `EMERGENCY_STRIKE` (v3.ts).
- **No. 09 (in progress):** the bonus sirens (`bonus-lights.ts` `SIREN`): two rotating beams at 1.6 turns/s swept the
  haze across the lens, alternating, so the 9:16 top corners flashed 4/s on "Bonus round!". Try: `rps` 0.8, `haze`
  0.5, `light` 11 (uncommitted in the worktree). Next: meter `out/mvflash/09a-*.mp4`, frames, land.
- **No. 15 (prepared):** 206.9 is the riffle (`e-riffle.ts` `RIFFLE`: a leaf every 0.42 s, each one's shadow sweeps
  the spread); try: `RIFFLE_SHADOW` in e-book.ts (the candle's shadows lift to 0.45 while the leaves flick;
  uncommitted). 51.7 is ch1's turn1 between two cuts 0.9 s apart (the cut to the wide, the leaf's glint, upright glow
  and landing shadow, the cut to the dream): not yet tried.

## Numbers (max flashes in any 1 s, per region; before -> after)
| Film | window | aspect | region | before | after |
|---|---|---|---|---|---|
| 14 | 42.40 name card "Speed." | 16:9 | all | 3.5 | 1.0 |
| 14 | 42.40 name card "Speed." | 9:16 | all | 3.5 | 1.5 (centre; others 1.0) |
| 14 | 190.97 v3 emergency lamps | 9:16 | TL | 3.5 | 0.5 |
| 14 | 190.97 v3 emergency lamps | 16:9 | TL | 2.5 | 0.5 |
