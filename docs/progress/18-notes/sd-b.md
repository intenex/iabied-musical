# sd-b (builder B) · No. 18 chorus1 + chorus2, the card section, the map

Brief: `docs/progress/18-shut-it-down-briefs.md` › Every builder + sd-b. Env: Node 22 (`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`), dev server 5178, my preview port 5242.

## Done
- `src/cinema/heroes/sd-cards.ts` (+ `-picture`, `-geo`, `-glsl`): THE CARD SECTION on A's SEATS, lit by A's SDL_U (with seatVisibility). API in the file header; committed 90b4bdef, then d6ffe80c (mid/far LOD per section, lighter hands, `gaps: false` regions, `CARD_GRADE`).
- `src/cinema/heroes/sd-map.ts`: THE COUNT's map (world, 24 clusters, sites, rings in seal colours, the hidden island), `countTimes(clock)`, `unwatchedAt(t, T)`, `paintWorld`, `paintCount`, `mapLayer`. Committed d6ffe80c.
- API summaries sent to the director (both heroes).

## Next
1. `sections/b-time.ts` (chorus word times by text), `sections/b-pics.ts` (the chorus pictures: chant, treaty, seals, gestures, letter; exported for E), `sections/b-chorus.ts` (the choreography as card layers + the board program).
2. chorus1.ts shots S1–S7; chorus2.ts new angles; copy.ts block `B · CHORUS1 + CHORUS2`; EDIT.md block.
3. Near-row quality: maybe D's SdPerson for the nearest seats in close shots; breath steam.
4. Review rounds (both aspects), qa-fit, perf.

## Commands
- frames: `npx tsx render/frames.ts --video shut-3d --at 52.3,54.8 --out <scratch>/sd-b/rN --sheet` (+ `--w 1080 --h 1920`)
- commit: `git commit -m "..." -- <my files>`; copy.ts via `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/shut/copy.ts "// ============================================================== B · CHORUS1 + CHORUS2 (builder B)" "\n// =+ C · " <files>`
