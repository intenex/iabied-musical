# ld-e (builder E): hook 3 + outro — working note

Resume: read this, my EDIT.md block (`## E · HOOK3 + OUTRO (builder E)`), and
`git log -- src/cinema/songs/ladder/sections/hook3.ts src/cinema/songs/ladder/sections/outro.ts src/cinema/songs/ladder/sections/e-*.ts`.

## Files (all mine)
- `sections/hook3.ts` — hook 3 (W1–W9 shots on the world ladder)
- `sections/outro.ts` — outro (O1–O6: verdict board, Climb down + the first tilt down, the coda)
- `sections/e-time.ts` — every word time for both sections (by line text + word text), outro downbeats at the take's tempo
- `sections/e-world.ts` — the shared world: ld-night 'centre' (carve + centreBuilding:false), B's world ladder (7.5 m, plates: 7), the crew (CREW: 3 companies + 2 leaders with pennants; companies step on "Climb", nations on "(climb)"), D's flags (FLAG_RUNGS), D's enamel plates (ENAMEL: extrapolation on the side face, world earnings on a bracket over rung 7's corner), the power rack + conduits + AI CHIPS vent (POWER)
- `sections/e-verdict.ts` — the verdict board (BOARD; landscape rows / portrait stack)
- `sections/e-street.ts` — the street canyon (STREET, HERO block = the tower's building, 10 floors, 7 bays), interior-mapped lamplit windows, wet street reflections
- `sections/e-rooms.ts` — the six hero rooms (ROOM_CELLS: floors 8/5/2, bays 3/4), LAMPS
- `sections/e-folk.ts` — the people (Folk, Cat, Baby)
- `sections/e-coda.ts` — the coda assembly (street + rooms + door + NOTICE end card + rider) and the descent camera (DESCENT, codaCam)
- copy.ts block `E · HOOK3 + OUTRO`: E_HOOK3 (empty: SHARED carries hook 3's words), E_OUTRO (notice, chips)

## Done
- v0 coda (2db6bd92), hook 3 v0 (1371f36a), outro v1 with the board, the climb down, the power, hook-3 framings (a271fb83).

## Next
- coda: people less mannequin-like (clothes silhouettes, joints), room light/falloff, the reveal showing the street; end card framing (both plates whole, held ≥4.5 s still)
- WorldRing (D) at the foot in hook 3 + outro when it lands
- portrait pass for everything; qa-fit both aspects; qa-contact (crew on rungs)
- EDIT.md block complete

## How I render
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
S=<scratchpad>/ld-e
npx tsx render/frames.ts --video ladder-3d --at 153.6,166.8,177.0 --out $S/rN --sheet            # hook 3
npx tsx render/frames.ts --video ladder-3d --at 183.8,191.0,192.2,195.0,205.0 --out $S/rN --sheet  # outro
# add --w 1080 --h 1920 for 9:16
```
