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

## Next (in order)
1. **Night sky fixes** in `br-night.ts`:
   - The grain is far too strong (horizontal streaks): cut `wdTake(px, paper, g, 1.1)` to about 0.35 and soften the wiped band.
   - Plane Y1 → 600, so a 27° portrait tilt never shows the plane's edge.
   - Make the stars denser low (`y = 25 + 535·u^1.6`, N ≈ 600, x ±220).
   - **Wave-1 bursts must be inside the locked frame.** The visible sky at the locked landscape view is y ≈ 2–111 on the plane (x ±164); portrait is x ±93, y up to ≈195. So pass `portrait` to the NightSky constructor and pick LAUNCH/BURST per aspect: landscape bursts at about (−100, 62), (8, 88), (105, 70); portrait at about (−55, 70), (5, 110), (60, 80).
   - Relay trace keep 0.22 → 0.12.
   - Make the legend smaller (size 22, box about 300×56).
2. Render round 2 in **both aspects** at the brief's times: 186.3, 188.5, 190.4, 192.0, 193.0, 195.0, 197.2, 199.5, 201.7, 203.5, 205.0, 207.5, 210.5, 213.0, 216.0, 218.8, 221.5, 224.0, 225.7, 227.5.
   - Check the diagram labels now sit above the globes, clear of the lyric slip.
   - Check the arrows are bold, and look at the steam wave at 199.5–201.
   - Check the triptych at 207.5–209.9: ink floods all three, then the verdict replaces the header.
   - Check the merge into the night at 209.8–210.4.
3. Portrait-specific layout: the thermometer at the left mid, captions at the top, sheets stacked, the night legend at the top left.
4. A motion strip at 12 fps for: the shrink into the triptych (201.4–202.5), the ink and merge (207.4–210.6), and the first burst (210.2–213.2).
5. Run `npx tsx render/qa-fit.ts --video world-3d --from 185.3 --to 228.2`, also with `--w 1080 --h 1920`.
6. Fill in EDIT.md › D: the shot table, recipes, the `sun: -0.6` note and the re-render commands. Commit it with `commit-block.py` using start "## D · BR (builder D)" and end "\n## ".
7. Review rounds 2 and 3 against `docs/img/bar/` and the ukiyo-e references (02, 20), score every rubric row, then send the final report to the director.

## Commands
```bash
S=<scratchpad>/wd-d
npx tsx render/frames.ts --video world-3d --at 186.3,188.5,190.4,193.0,197.2,199.5,201.7,203.5,205.0,207.5,210.5,213.0,216.0,221.5,225.7,227.9 --out $S/r2 --sheet
npx tsx render/frames.ts --video world-3d --at 188.5,193.0,199.5,203.5,207.5,213.0,221.5,227.9 --w 1080 --h 1920 --out $S/r2p --sheet
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/world/copy.ts "// ============================================================== D · BR (builder D)" "\n// =+ E · " <owned files>
```
