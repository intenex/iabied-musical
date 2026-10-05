# ld-d (builder D): loop + bridge, THE SIGN SHOP — live note

Brief: `docs/progress/17-ladder-in-the-dark-briefs.md` › Every builder and ld-d. Edit map: `src/cinema/songs/ladder/EDIT.md` › D.

## Files (mine)
- `src/cinema/heroes/ld-signs.ts` — THE SIGN SHOP (shared; API in its header): CompanySign, NeonFlag + FLAGS (14 fictional designs), SignMount + spin/spinAngle, ChaserBorder (rect or circle), RegisterSign (A's v1), WorldRing (+ RING placement; E's hook 3 mounts it too); re-exports EnamelPlate, WorkLamp, lampOn, NixieRow, ldPaint, nightLight and ld-neon's behaviours.
- `src/cinema/heroes/ld-signs-enamel.ts` — porcelain enamel plates (fitted sign-painter caps, chips, rust bleed, bolts, clearcoat; lampSide top/bottom), the caged WorkLamp (a NIGHT light).
- `src/cinema/heroes/ld-signs-nixie.ts` — the Nixie row (stacked cathodes 1 6 2 7 5 0 4 9 8 3 + `?`, point and comma cathodes, mesh anode, glass with getter flash; a NIGHT light).
- `src/cinema/heroes/ld-signs-mat.ts` — `ldPaint` (textured paint/enamel on THE NIGHT's light model) and `nightLight` (register a light).
- `src/cinema/heroes/ld-signs-tube.ts` — the old stand-in tube (now only the Nixie cathodes use `bendTube`).
- `src/cinema/songs/ladder/sections/loop.ts`, `bridge.ts`, `d-time.ts` (word times), `d-lab.ts` (LabWindow with an interior-mapped office, windowNeon, FlagSpinner, flagFlicker).
- copy.ts › `D · LOOP + BRIDGE` (D_COPY: the NOTICE header); everything else is SHARED.

## Done
- Sign shop v0 → on A's kit (NeonSign, ldSurface, NIGHT lights); RegisterSign for A; CompanySign `warm` (electrodes) for A; WorldRing for E.
- Loop v1 (f24319d3): jackpot on rung 5 (Rich!, coins), B's darkShot on rung 6, four identical cycles framing the growing PAYOUT staircase, the extrapolation plate on the tower.
- Bridge v1 (266fe11d): the slide-and-fuse into B's world ladder (E's options), the ring, the crew, the flags, NOTICE + rider, the lab's two window bays, the flag spinner, the crane into the black. End state = E's hook 3 start (rung 1 lit, crew in 'stop' on rung 1, every flag lit, the ring lit).

## Next
- Review rounds at full size in both aspects (loop, bridge); portrait framings; EDIT.md shot table; qa-fit both aspects.
- Bridge: the merge's art direction (the fuse moment's brightness, the ring legible), window shots closer, the spinner reading in the locked-off shot, the crane's end.

## Commands
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
SP=<scratchpad>/ld-d
npx vite build --outDir $SP/dist --emptyOutDir && (npx vite preview --outDir $SP/dist --port 5234 --strictPort --host 127.0.0.1 &)
npx tsx render/frames.ts --video ladder-3d --base http://127.0.0.1:5234 --at 125.0,126.5,127.5,128.1,129.8,131.3,133.3,136.3 --out $SP/r --sheet
npx tsx render/frames.ts --video ladder-3d --base http://127.0.0.1:5234 --at 137.4,138.4,139.6,141.0,142.6,144.6,146.4,148.2,150.5,152.4 --out $SP/b --sheet
npx tsx render/qa-fit.ts --video ladder-3d --from 124.8 --to 153.2 --base http://127.0.0.1:5234   # and --w 1080 --h 1920
```
