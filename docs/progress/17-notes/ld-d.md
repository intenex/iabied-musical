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
- Sign shop v0 → on A's kit (NeonSign, ldSurface, NIGHT lights); RegisterSign for A; CompanySign `warm` (electrodes) for A; WorldRing for E (RING z −3.0, behind B's wrapped side panels).
- Loop: v1 (f24319d3) → round 3 (9700b95f, the director's notes): the lyric always high (never over a PAYOUT); jackpot (Rich!, coin geyser); B's darkShot on rung 6 (B widened its 16:9 framing so PAYOUT 5 reads whole); four identical cycles.
- Bridge: v1 (266fe11d) → round 3 (9700b95f) → round 4 (ea4d3009): the merge in four shots (slide; close at the parapet as the signs fly in and land; the ring's lettering striking letter by letter on "put every nation"; the pull back on "nation"); NOTICE + rider; the lab's bays in wet brick with interior-mapped rooms; the flag sign standing on rung 1 in front of the crew; the crane resting on a TOP RUNG? `??` sputtering in the cloud on "top".
- qa-fit (124.8–153.2) clean in both aspects (round 3). Contact QA hooks in both sections (C's checkClimber).
- After the 2026-10-05 crash: worktree pruned, uncommitted edits verified and committed (ea4d3009).

- Final review set (37 times, both aspects): `<scratchpad>/ld-d/final16/`, `final9/`. qa-contact 124.8–153.2 at 6 fps: OK (every climber ≥ 35 mm). qa-fit clean both aspects (round 3; no text changed since). Reported to the director (6fc315fd).

## Next (open)
- B: the 9:16 dark framing cuts PAYOUT 5/4's `$` and leading digits at 129.8 (asked ld-b; darkShot is B's).
- Polish if the director asks: the "still the dark" crane (141.7) is nearly black (dark glass rungs barely read); the slide's opening towers are small; the crane's far `??` (151–153) is small.

## Commands
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
SP=<scratchpad>/ld-d
npx vite build --outDir $SP/dist --emptyOutDir && (npx vite preview --outDir $SP/dist --port 5234 --strictPort --host 127.0.0.1 &)
npx tsx render/frames.ts --video ladder-3d --base http://127.0.0.1:5234 --at 125.0,126.5,127.5,128.1,129.8,131.3,133.3,136.3 --out $SP/r --sheet
npx tsx render/frames.ts --video ladder-3d --base http://127.0.0.1:5234 --at 137.4,138.4,139.6,141.0,142.6,144.6,146.4,148.2,150.5,152.4 --out $SP/b --sheet
npx tsx render/qa-fit.ts --video ladder-3d --from 124.8 --to 153.2 --base http://127.0.0.1:5234   # and --w 1080 --h 1920
```
