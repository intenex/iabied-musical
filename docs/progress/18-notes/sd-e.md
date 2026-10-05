# sd-e (builder E): chorus 3 + outro — working note

Resume: read this, my EDIT.md block (`## E · CHORUS3 + OUTRO (builder E)`), my copy.ts block
(`E · CHORUS3 + OUTRO (builder E)`, the last block of the file), and
`git log -- src/cinema/songs/shut/sections/chorus3.ts src/cinema/songs/shut/sections/outro.ts src/cinema/songs/shut/sections/e-*.ts`.

Brief: `docs/progress/18-shut-it-down-briefs.md` › Every builder + sd-e. The phone highlight starts at 157.6 (my
chorus 3): chorus 3 + outro are the film's best 45 s.

## Files (all mine)
- `sections/e-time.ts` — every word time for chorus 3 and the outro (by line text + word text; beats from the clock's map)
- `sections/e-shots.ts` — which shot is on screen (frame time) and the cut leads (`CUT`)
- `sections/e-world.ts` — A's stadium (attached), B's CardSection, D's packed field SdCrowd, C's Scoreboard, posed together
- `sections/e-pics.ts` — far-stand regions, the chant picture, the seals in every section, the globe on the field
- `sections/e-earth.ts` — the orthographic globe seen from above (No. 01's coastlines)
- `sections/e-inks.ts` — card colours by name
- `sections/chorus3.ts`, `sections/outro.ts`
- copy.ts block `E · CHORUS3 + OUTRO (builder E)` (E_CHORUS3, E_OUTRO); EDIT.md block `## E · CHORUS3 + OUTRO (builder E)`

## Shots (as built; frame-time windows in e-shots.ts, details in EDIT.md › E)
Chorus 3: E1 voices (mast over the packed field; far stand flips red by voice; floods drop to half on 158.36) · E2 echo
(crane up, red round the bowl) · E3 map (money shot, B's map, last three ringed on "see") · E4 zero (score row + caption,
the 0 hung on 163.26) · E5 nations (SW pylon: every section's seal, stamped on "mean") · E6 gestures (money shot at half
light) · E6b slam (north end, every bank on at 166.27) · E7 gestures2 (face down for good) · E8 waves (high SW, three red
waves) · E9 breathe (the Earth on the field from above, white stands, breathing air ring, the sea wave round the stands).
Outro: F1 card (your slip: AFTER THE RALLY, underlines) · F2 track (the march round the north bend, cards up on "loudly")
· F3 talk (slip sharp, the rows in front talking soft beyond) · F4 fulltime (the end card on the scoreboard, the hit,
the lights off bank by bank, the board the last light).

## Dependencies (stand-ins until they land)
- A `sd-stadium.ts` (bowl, seat map, floodlight banks, framings) — requested: per-bank light levels, aerial framing, field/track constants.
- B `sd-cards.ts`, `sd-map.ts` — requested: per-seat colour layer (top-down Earth), looping wave, map state 3 → 0 on my times, exported gesture pictures, cards down/up.
- C `sd-board.ts`, `sd-seatcard.ts` — requested: hang with lift/swing, end-card rows, work lamp independent of floodlights; seat card back + per-ask underline.
- D `sd-people.ts` — requested: field full of marchers with per-marcher card colour, marchers leaving round the track, turn-and-talk pose.

## Done
- e-time.ts (word times, all by text) (b18a9472); e-earth (12670409).
- chorus 3 v0 on the real heroes (39cca8d6); outro v0 + EDIT block (29a0fea9).
- Decisions: the breathe payoff = the field marchers inside the track lay their cards flat to the sky as the Earth seen
  from above (north up the frame), the stands white (the red lifting off), a sky-blue air ring breathing round the
  globe, a sea-blue wave round the stands. The end card lives on C's scoreboard (head = title, line1/line2, the score
  row WATCHED 24 · UNWATCHED 0, cap = sub/next), framed big from 190.62 so it reads ≥ 4.5 s; the great hit and the
  lights going off are seen round it (the north stand's top rows below the board, the haze).

## Waiting on
- C's operator hands in the plate window (E4 reads without them: the plates lift, drop, swing and settle).

## QA so far
- qa-fit 157.5–195.9 both aspects (snapshot): my text clean; the only overflows were D's card stencils at setup
  (fixed by D in 1acaed0b). Motion strips at 12 fps checked: the 0's hang (162.55–163.9), the slam (166.05–166.9),
  the lights going off (193.3–194.3).
- Gotcha: in zsh, `B="--base http://…"; npx … $B` does NOT split into two args (it silently renders on the dev
  server). Write `--base http://127.0.0.1:5245` inline.

## Final review frames (scratchpad of the 2026-10-05 session)
`final-16x9/` (chorus 3 at the brief's 30 review times), `final-16x9-outro/` (17 outro times), `final-9x16/`,
`final-9x16-outro/`, plus strips `s-zero/` (the 0's hang), `s-slam/`, `s-off/` (the lights going off).

## Open polish
- F3's people are No. 16 sculpts; kept soft beyond the sharp slip. The march (F2) is SdCrowd 'near' at a distance.
- The field crowd's cards are D's flat SdCrowd boxes: from the mast (E1) the nearest read as plain red rectangles.
- E5 seals: SEAL.size 23 (bigger emblems), checked at 165.0.
- F1/F3 take 16 sub-frames (SEAT_SAMPLES) so the deep-defocus far stand doesn't split into 8 lens copies.
- C's seat card exposes no contact boxes, so qa-contact can't probe your hands; D's neighbours hold their own cards.

## How I render
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
S=<scratchpad>/sd-e   # long runs: snapshot to $S/dist, `npx vite preview --outDir $S/dist --port 5245 --strictPort --host 127.0.0.1 &`, pass --base http://127.0.0.1:5245
npx tsx render/frames.ts --video shut-3d --at 157.8,161.8,163.3,166.3,170.2,174.1,178.5 --out $S/rN --sheet   # chorus 3
npx tsx render/frames.ts --video shut-3d --at 182.4,184.5,186.8,189.6,191.2,192.0,193.5,195.9 --out $S/rN --sheet  # outro
# add --w 1080 --h 1920 for 9:16
```
