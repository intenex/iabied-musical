# sd-b (builder B) · No. 18 chorus1 + chorus2, the card section, the map

Brief: `docs/progress/18-shut-it-down-briefs.md` › Every builder + sd-b. Env: Node 22 (`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`), dev server 5178, my preview port 5242.

## Done
- `heroes/sd-cards.ts` (+ `-picture`, `-geo`, `-glsl`): THE CARD SECTION, one shared instance per film (`CardSection.shared(cin)`, `attach`), on A's SEATS, lit by A's SDL_U and seatVisibility; mid/far fans per section by on-screen size; near fans with materials; fans shaded behind raised cards (dark grout); 34 cm cards; waves (4, span, ink band); stunt text stretched to its band; CARD_GRADE. API in the header and EDIT.md › B.
- `heroes/sd-map.ts`: the world (Miller), 24 clusters, sites, rings in five nations' seal colours, red halos until breathe, the hidden Indian Ocean island (pulse, red ring), `countTimes`, `unwatchedAt`, `paintWorld`, `paintCount`, `mapLayer`.
- `sections/b-time.ts`, `b-chorus.ts` (choreography for both choruses + the board program), `b-pics.ts` (chant, treaty, signature, seals, tick, pause, promise, release, letter, meter, sealOfSeat, oceanOfSeat), `b-cam.ts` (moneyShot etc.).
- `chorus1.ts` (10 shots) and `chorus2.ts` (12 shots), round 2 in 16:9 and 9:16; qa-fit OK both aspects both choruses (snapshot on 5242).
- copy.ts › `B_CARDS`, `B_CHORUS`; EDIT.md › B block (APIs, shot tables, recipes).

## Next
1. Depth in the money shots (defocused heads of the near rows in the foreground); breath steam in the floodlight on "breathe".
2. Polish: the S letter shape at seat res, the promise pictogram, the meter's read, near fans' look in the crane shot.
3. A further full-size review round in both aspects; score the rubric; final report.

## Commands
- frames: `npx tsx render/frames.ts --video shut-3d --at 52.3,54.8 --out <scratch>/sd-b/rN --sheet` (+ `--w 1080 --h 1920`)
- commit: `git commit -m "..." -- <my files>`; copy.ts via `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/shut/copy.ts "// ============================================================== B · CHORUS1 + CHORUS2 (builder B)" "\n// =+ C · " <files>`
