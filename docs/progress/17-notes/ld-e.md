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
- v0 coda (2db6bd92), hook 3 v0 (1371f36a), outro v1: the board, the climb down, the power, hook-3 framings (a271fb83).
- Coda: held above each lit pair, looking down into the rooms; the end card lit by the door lantern as a NIGHT light;
  rain eases off for the card (04f4bfbb). Shadow-casting spot lamps in the rooms (a7662187). A thump on "Climb" (cb59fc6d).
- Hook 3: D's WorldRing (moved by D to z −3 so it clears the wrapped panels), round 3 framings and lyric spots
  (dfb35766); both enamel plates stacked over rung 7 (bf8bbea6); D's flag spinner on rung 1 (dd8de901); 9:16 trillion
  and payoff pan (a6586835); 9:16 swell framing and full-size read-along (5fcd3dc3); the crane's lyric high-right (cdee58e6).
- Reported to the director for review (final frames: scratchpad ld-e/final-16x9, final-9x16-outro, hp4 + hp5).
- QA: qa-fit 153.1–207.2 OK in both aspects (0 overflows); qa-contact 153.2–166.0 OK (crew fists and soles, min
  clearance 35 mm).

## Next
- Director's review notes. Possible polish: the coda's people are simple jointed figures (they read as ordinary lives
  at the hold distance, not up close); the generic interior-mapped windows are curtains/blinds only.

## How I render
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
S=<scratchpad>/ld-e   # long runs: build a snapshot to $S/dist and `npx vite preview --outDir $S/dist --port 5235`, pass --base http://127.0.0.1:5235
npx tsx render/frames.ts --video ladder-3d --at 153.6,166.8,177.0 --out $S/rN --sheet            # hook 3
npx tsx render/frames.ts --video ladder-3d --at 183.8,191.0,192.2,195.0,205.0 --out $S/rN --sheet  # outro
# add --w 1080 --h 1920 for 9:16
```
