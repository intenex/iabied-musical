# sd-b (builder B) · No. 18 chorus1 + chorus2, the card section, the map

Brief: `docs/progress/18-shut-it-down-briefs.md` › Every builder + sd-b. Env: Node 22 (`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`), dev server 5178, my preview port 5242.

## Done
- `heroes/sd-cards.ts` (+ `-picture`, `-geo`, `-glsl`): THE CARD SECTION, one shared instance per film (`CardSection.shared(cin)`, `attach`), on A's SEATS, lit by A's SDL_U and seatVisibility; mid/far fans per section by on-screen size; near fans with materials; fans shaded behind raised cards (dark grout); 34 cm cards; waves (4, span, ink band); stunt text stretched to its band; CARD_GRADE. API in the header and EDIT.md › B.
- `heroes/sd-map.ts`: the world (Miller), 24 clusters, sites, rings in five nations' seal colours, red halos until breathe, the hidden Indian Ocean island (pulse, red ring), `countTimes`, `unwatchedAt`, `paintWorld`, `paintCount`, `mapLayer`.
- `sections/b-time.ts`, `b-chorus.ts` (choreography for both choruses + the board program), `b-pics.ts` (chant, treaty, signature, seals, tick, pause, promise, release, letter, meter, sealOfSeat, oceanOfSeat), `b-cam.ts` (moneyShot etc.).
- `chorus1.ts` (10 shots) and `chorus2.ts` (12 shots), round 2 in 16:9 and 9:16; qa-fit OK both aspects both choruses (snapshot on 5242).
- copy.ts › `B_CARDS`, `B_CHORUS`; EDIT.md › B block (APIs, shot tables, recipes).

## Status (ready for director review)
- Both choruses through 3+ review rounds in 16:9 and 9:16; qa-fit OK (both choruses, both aspects); ≈0.4–0.75 s/frame on the snapshot.
- Final review frames: `<scratch>/sd-b/final-16x9-C1`, `final-9x16-C1`, `final-16x9-C2`, `final-9x16-C2` (+ `c2o` for the redrawn meter).

## Would still improve
1. Near fans at 0.5–2 m read as toys (use D's SdPerson there + `missing`); depth (defocused near-row heads) in the money shots; breath steam on "breathe".
2. Chorus 2 9:16: the island and rings shots are cramped (long lens on a narrow frame); the board shots small.
3. The promise pictogram (crossed fingers) reads only as a gold fist from across the field.

## Commands
- frames: `npx tsx render/frames.ts --video shut-3d --at 52.3,54.8 --out <scratch>/sd-b/rN --sheet` (+ `--w 1080 --h 1920`)
- commit: `git commit -m "..." -- <my files>`; copy.ts via `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/shut/copy.ts "// ============================================================== B · CHORUS1 + CHORUS2 (builder B)" "\n// =+ C · " <files>`
