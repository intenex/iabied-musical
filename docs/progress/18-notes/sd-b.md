# sd-b (builder B) · No. 18 chorus1 + chorus2, the card section, the map

Brief: `docs/progress/18-shut-it-down-briefs.md` › Every builder + sd-b. Env: Node 22 (`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`), dev server 5178, my preview port 5242.

## Done
- `heroes/sd-cards.ts` (+ `-picture`, `-geo`, `-glsl`): THE CARD SECTION, one shared instance per film (`CardSection.shared(cin)`, `attach`), on A's SEATS, lit by A's SDL_U and seatVisibility; mid/far fans per section by on-screen size; near fans with materials; fans shaded behind raised cards (dark grout); 34 cm cards; waves (4, span, ink band); stunt text stretched to its band; CARD_GRADE. API in the header and EDIT.md › B.
- `heroes/sd-map.ts`: the world (Miller), 24 clusters, sites, rings in five nations' seal colours, red halos until breathe, the hidden Indian Ocean island (pulse, red ring), `countTimes`, `unwatchedAt`, `paintWorld`, `paintCount`, `mapLayer`.
- `sections/b-time.ts`, `b-chorus.ts` (choreography for both choruses + the board program), `b-pics.ts` (chant, treaty, signature, seals, tick, pause, promise, release, letter, meter, sealOfSeat, oceanOfSeat), `b-cam.ts` (moneyShot etc.).
- `chorus1.ts` (10 shots) and `chorus2.ts` (12 shots), round 2 in 16:9 and 9:16; qa-fit OK both aspects both choruses (snapshot on 5242).
- copy.ts › `B_CARDS`, `B_CHORUS`; EDIT.md › B block (APIs, shot tables, recipes).

## Status: director's round-2 notes (in progress, fe395d56)
Notes: (1) 9:16 framing: the stunt from just under the lyric to ~75% of the height; (2) the letter's label garbled;
(3) chorus 2's board shot skewed and its caption cropped; (4) depth: soft near-row heads and raised cards in 16:9's money shots.
- Done: per-aspect stunt programs (`planFor(portrait)` in chorus1/2). 9:16 pictures are laid out in the frame of the shot that reads them (sd-cards `Region.view`), so every band spans the frame. The 9:16 money shot comes from the balcony aisle (A's a-cams `framed`). 16:9 map, treaty and letter are shot from inside the crowd (`crowdShot`, `CardFrame.down`). The far stand is recentred (FAR_C 0.279) so the words sit between tunnel mouths. The letter's label is on two bands. Chorus 2's board is square-on.
- Verified at full size: 9:16 (52.9–65.3, 109.8–117.5: `<scratch>/sd-b/n12p`) and 16:9 (55.0, 59.9, 107.8, 109.8, 114.9: `<scratch>/sd-b/n13`). qa-fit 16:9 OK for both choruses (47f6cb3c).
- Next: confirm qa-fit 9:16 for both choruses (`--w 1080 --h 1920`; zsh does not word-split `$A`, so pass the flags literally), then report to the director.

## Commands
- frames: `npx tsx render/frames.ts --video shut-3d --at 52.3,54.8 --out <scratch>/sd-b/rN --sheet` (+ `--w 1080 --h 1920`)
- commit: `git commit -m "..." -- <my files>`; copy.ts via `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/shut/copy.ts "// ============================================================== B · CHORUS1 + CHORUS2 (builder B)" "\n// =+ C · " <files>`
