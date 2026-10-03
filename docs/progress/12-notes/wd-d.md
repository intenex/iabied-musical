# wd-d (builder D) · No. 12 br (185.34–228.14): the routes to black, probes to every star

## Agreed with the director
- Views 4–6 are now in lyric order (e791661): 4 THE WIRE, EMPTY (the heat route) · 5 GLASS WHERE THE WHEAT GREW · 6 THE SUN BEHIND THE SWARM.
- The night print's cartouche is the series plus "FIREWORKS FOR NO ONE", with no number (`D_BR.night.cartouche`).
- wd-view has `clouds` (fcc6625): the night uses `clouds: 0`, and `sun: -0.6` puts the sun below the horizon. That value is outside the documented 0..1, which is OK'd; note it in EDIT.md › D.
- wd-e wants br's last frame tilted up so the night sky fills most of the frame by about 228.0, with the claimed stars machine blue `#3D7BFF` and unclaimed stars washi `#F1E8D4`. bd opens on its atlas sky (a match on sky). Tell wd-e if the last frame changes.

## Done (first pass, round 1 rendered)
- `sections/br.ts`: the shots A DIAGRAM, BCD HEAT/HATE/BOIL, E TRIPTYCH and F NIGHT, all chosen from `sub.frameT`. Tweakables are at the top; HUD and lyrics hooks are in place.
- `sections/br-time.ts`: every word is found by its lyric text.
- `sections/br-diagram.ts`: the plate of two orthographic Earths (coastlines, graticule, heat arrows, machines, a heat halo).
- `sections/br-print.ts`: discMaterial, a radial-bokashi print shader.
- `sections/br-thermo.ts`: the thermometer slip.
- `sections/br-steam.ts`: the Great Wave of steam. It's wired in but not yet rendered or reviewed.
- `sections/br-panels.ts`: `Sheet`, the render-to-texture triptych sheets (adapted from gohard's split).
- `sections/br-night.ts`: the night sky plane, stars, and the three probe waves (Prim's spread for wave 3).
- `copy.ts` › `D_BR`: every word.
- Round 1 (16:9 only) read well: the globes plate, the heat view with the thermometer, the triptych (strong), and the night print.

## Done this session (2026-10-03, rounds 2–3, both aspects)
- Night sky: grain cut (take 0.35, band 0.22), plane Y1 1000, 720 stars denser low (x ±220, up to y≈805), wave-1 bursts per aspect inside the locked frame (`setPortrait` rebuilds the schedule), relay keep 0.12, smaller legend (`LEGEND` 300×56), camera far 1400 in shot F (`NIGHT_FAR`; reset to 400 elsewhere; told wd-e).
- Steam wave reads as Hokusai: Prussian `STEAM_SHADE` base wiped to white, deeper overhang + claws; the view's billows kept low (`STEAM_PUFFS` 0.2); inks out with sheet 1; 9:16 shift `WAVE_SHIFT_P`.
- Triptych: sheet 2 waits for sheet 1's shrink (`S2_PRINT` [0.78, 1.0]); 9:16 stack ends above the lyric (`P_STACK_BOTTOM` 0.755).
- 9:16 thermometer smaller/higher (clear of the birds in the push).
- Diagram: the hot Earth's extra arrows start outside the halo (`HALO_CLEAR`), arrows aimed at the other globe hidden, 9:16 times slip at the hot globe's shoulder; copy `16× THE HEAT OUT`.
- qa-fit clean in both aspects (185.3–228.2). EDIT.md › D written.
- Director decision applied: ch2 ends with all birds on the wire; br empties it (shot D, View 4).

## Next (in order)
1. Final report to the director (scores in the report). Optional polish: the merge frame (209.8–210.2) shows ghosted sheet borders for a frame or two; the ink is a dimming rather than a visible flood.

## Commands
```bash
S=/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/25e2d3ff-02c8-4ae3-87f5-9091c5b83383/scratchpad/wd-d
npx tsx render/frames.ts --video world-3d --at 186.3,188.5,190.4,193.0,197.2,199.5,201.7,203.5,205.0,207.5,210.5,213.0,216.0,221.5,225.7,227.9 --out $S/r2 --sheet
npx tsx render/frames.ts --video world-3d --at 188.5,193.0,199.5,203.5,207.5,213.0,221.5,227.9 --w 1080 --h 1920 --out $S/r2p --sheet
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/world/copy.ts "// ============================================================== D · BR (builder D)" "\n// =+ E · " <owned files>
```
