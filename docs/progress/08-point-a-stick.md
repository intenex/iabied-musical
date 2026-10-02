# No. 08 "Point a Stick": live progress

The live checklist for this film. The director updates it and commits after every phase, so any session can resume from **Next step** at the bottom. The playbook is in [../13-handoff.md](../13-handoff.md).

The user's request (2026-10-02): "Here's the next song", meaning build it to the full standard and release it. The user was near their weekly limit, so keep this file current.

## Facts

| | |
|---|---|
| Take | `songs/08-point-a-stick/audio/take1.m4a` (4:03; the Style says 88 BPM, the take runs at about 90.2) |
| Score | `src/videos/point-a-stick/score.ts`, catalog id `point-a-stick` |
| Timing | `public/timing/point-a-stick.json`, `public/audio/point-a-stick.m4a` |
| Book | `docs/book/08-point-a-stick.md`; Ch. 6 "We'd Lose" (`ref/book/chapters/`) |
| Film | id `stick-3d`, folder `src/cinema/songs/stick/`, heroes `src/cinema/heroes/ps-*.ts` |
| Storyboard | `docs/storyboard-08.md` |
| Builders | agents `ps-a` … `ps-e` (brief template: `docs/14-builder-brief.md`) |
| Release | slug `point-a-stick`, folder `out/films-site/point-a-stick/r1` |

**Voices:**
- THE LOOKOUT (female): `lead` when sung, `spoken` in the intro and the last line.
- THE SKEPTIC (male baritone): `duet`, a voice added to `src/score/types.ts` for this song.
- The choir: `choir`. The chorus answers "(and you fall)" and "(and you're gone)" are `backing`.

**Sections** (aligned starts, from `songs/08-point-a-stick/work/analyze.log`):

| intro | v1 | pre | ch1 | v2a | v2b | ch2 | br1 | br2 | final | outro |
|---|---|---|---|---|---|---|---|---|---|---|
| 1.3 | 22.56 | 43.80 | 65.00 | 91.40 | 112.43 | 133.41 | 157.01 | 178.00 | 204.25 | 230.51 |

- The first sung word in each section comes later: intro 8.02, v1 24.10, pre 44.20, ch1 66.64, v2a 92.06, v2b 113.04, ch2 134.98, br1 158.52, br2 181.74, final 207.31, outro 229.44.
- The end is about 242.

## Checklist

- [x] Take saved, line stamps read (`songs/08-point-a-stick/work/stamps.srt`, gitignored)
- [x] Score matched to the take (commit 04c2364)
- [x] Aligned and QA passed. Every section is anchored; two held-chorus "How"s are anchored in `anchors.json`; the inaudible "(How was that allowed?)" echo is dropped; the sync sheet was checked row by row (commit 355cba2)
- [x] Handoff docs: `docs/13-handoff.md`, `docs/14-builder-brief.md`, this file
- [x] Book brief and Ch. 6 read; `docs/storyboard-08.md` written and committed (a33cc0c)
- [x] Film folder scaffolded (video.ts, palette.ts, look.ts, copy.ts, EDIT.md, placeholder sections), registered in `src/videos/index.ts`, plus a 'fire' lyric theme in the kit (17f0d3d)
- [x] Builders A–E launched on 2026-10-02 (status per builder below)
- [ ] Director round-2 reviews; every rubric row at 4+ in both aspects
- [ ] Director seams pass; whole-film contact sheet; EDIT.md Release section
- [ ] Final render from a worktree (both aspects); phone cuts
- [ ] HLS r1 + 720p fallbacks; wrangler deploy; catalog entry; vercel deploy
- [ ] Verified live; phone cuts sent to the user; summary given

## Builder status

| builder | owns | status |
|---|---|---|
| ps-a | intro, v1; heroes `ps-shore.ts` (world, fire, lit circle), `ps-codex.ts` (figures, speech scrolls, unInk, glyphs) | APIs landed 925f3cd and relayed; early notes sent (sand reads as orange plastic and must fall off to dark at the rim; ground the figures; a clean horizon for the ship); hero fixes landed (seated sharpening c54a7ca, round defocused stars, pose IK) and relayed; intro first pass 1eb4b22. Notes sent: fix the 'first ever seen' fact; blow-outs near the fire; date label and map legibility; the brazier; start the ship's lines on 'water' |
| ps-b | pre, ch1; heroes `ps-ship.ts` (lattice galleon, `toMind`), `ps-stick.ts` (stick beam, StickSet, AllowedCards), `ps-lattice.ts` (line primitive) | APIs landed e9f0881 and relayed; ch1 first pass c6e5a93. Early notes sent: the ship is blown out at distance (needs LOD), hold the hit before unInk, the backing lyrics band, the ALLOWED? card unreadable when sung, star bokeh |
| ps-c | v2a, v2b; heroes `ps-forge.ts`, `ps-boards.ts` (D reuses the boards) | round 1 0693bdc (matte captions, frost ferns, the missing rule framed, the tic-tac-toe tree). Round-2 notes sent: the ending must use A's real shore (it reads as a tiled floor), enlarge small tags, ease the woodcut table hatch, a frost close-up on 'cold' |
| ps-d | ch2, final, outro; no heroes (composes A, B, C) | round 1 done (7a3bb5f, 9ca73f2, dcd648c; EDIT block 57076ae); the outro is lovely. Round-2 notes sent: the lit circle reads as an orb from above, calm the grid, the mind overlaps a warrior at 207.7; asked A for a sand distance fade |
| ps-e | br1, br2; hero `ps-signals.ts` | round 1 3567e07 (br1 rebuilt on the beach with the ship→mind morph and the skeptic; legible stamp). Round-2 notes sent: close-up lattice blowout, the lookout's disembodied arm, the knowledge map as one body; mind placement matches D's `final-mind.ts` MIND |

The exact briefs are in [08-point-a-stick-briefs.md](08-point-a-stick-briefs.md). To relaunch a builder in a new session, send its brief again and add: "You are resuming builder X. Read your EDIT.md block and `git log -- <your files>` for what's done."

## Decisions and notes

- The take's tempo is about 90.2 BPM. The kicks fall on beats 1 and 3 of the aligner's grid (phase 1).
- Verse 2 and the bridge are long, so each is split at a real line stamp: v2a is the fridge, v2b the game boards; br1 is the new ship and the skull, br2 the hands for hire.

## Open hero requests

- **B (ps-ship):** close-range exposure control. DONE in 6b4051d (max-blended lines) and relayed.
- **A (ps-shore):** a sand fibre distance fade for D's overhead pull-back. DONE in 042e810.
- **A (ps-codex/ps-shore):** a hero-level clamp so figures near the brazier never blow out (intro ~13.7, final ~213). OPEN.

## Whole-film pass 1 (2026-10-02)

- One frame per sung line (16:9): every section is on real heroes, and every line has a read-along.
- Open items:
  - figures blow out near the fire;
  - D's overhead sand reads as grey speckle;
  - E's post text appears late, and its knowledge map is still a list;
  - C's ending needs A's real shore.
- Still to do: a 9:16 whole-film pass at sign-off.

## Director's recurring notes (check every section)

- **Paper and cards near lights blow out to glow.** Captions must stay matte and readable on a phone.
- **Labels, readouts and tags are too small.** Every word on screen must be phone-legible, or cut.
- **Two singers, two looks.** The singer must be in frame with their speech scroll where possible.
- **The lattice blows out in close-ups.** It must stay countable lines (see the B request above).
- **Facts stay exact.** No "first ship ever seen" (1517 and 1518 came earlier); never name the donor.

## Next step

The builders are building. As director:
- Relay each shared hero's API to its users when it lands (A's shore and codex go to B, D and E; B's ship and stick go to A, C, D and E; C's boards go to D).
- Check first frames early.
- Then do round-2 reviews at full size in both aspects (the format is in `docs/14-builder-brief.md`).

Watch `git log --oneline` for builder commits.
