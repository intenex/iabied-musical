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

## Plan (shots, frame-time windows from e-time.ts)
Chorus 3 (157.59–182.07):
- E1 voices alone (→ echo "(Shut" 158.67): on the field among the marchers, floodlights at half; the far stand flips red on "Shut" by voice alone.
- E2 the echo (→ "Every" 160.10): the crowd's echo ripples round the bowl from the far side; crane up.
- E3 the last three (→ "Shut" 162.30): the map at UNWATCHED 3; "see" 161.76 the last clusters slide in, rings close (B's map) + the board's caption.
- E4 the zero (→ "Every" 164.02): the scoreboard close: the operator lifts 3 on "(Shut" 162.66 and hangs 0 on "down!)" 163.26; held.
- E5 every nation (→ "Not" 165.72): aerial: every section's seal round the bowl at once; stamped on "mean" 165.22.
- E6 the band (→ ≈167): low under a pylon at half light; 166.27 every bank on at once (the slam).
- E7 not these (→ "Shut" 169.54): the three gestures turned face down for good on pause / promise / press; the board: a law in every nation.
- E8 three waves (→ "And" 172.46): three red waves round the bowl and across the field's marchers.
- E9 breathe (→ 182.07): the red lifts off for the last time; the whole bowl, stands and field, is the Earth seen from above; the wave goes round and keeps going; slow aerial.
Outro (182.07–195.97):
- F1 the card (→ "lawfully" 186.74): POV, your hands turn the instruction card over: AFTER THE RALLY; each ask underlined as it's said.
- F2 the march (→ "Talk" 189.54): the marchers leaving round the track.
- F3 talk (→ ≈190.6): the card's 4th line underlined; rack past it to neighbours turning to each other.
- F4 full time (→ end): wide on the scoreboard end; the end card on the board (legible from ≤191.4); the great hit 191.96 every card up; the banks off on "Shut" / "it" / "down."; the board's work lamp the last light.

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
- B: sd-map (mapLayer / paintCount for chorus 3's last three rings) and b-pics (the three gestures) — stand-ins in chorus3.ts.
- C: '\n' in two-line slots, the '·' on word boards, maybe a 'next' board (asked).

## How I render
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
S=<scratchpad>/sd-e   # long runs: snapshot to $S/dist, `npx vite preview --outDir $S/dist --port 5245 --strictPort --host 127.0.0.1 &`, pass --base http://127.0.0.1:5245
npx tsx render/frames.ts --video shut-3d --at 157.8,161.8,163.3,166.3,170.2,174.1,178.5 --out $S/rN --sheet   # chorus 3
npx tsx render/frames.ts --video shut-3d --at 182.4,184.5,186.8,189.6,191.2,192.0,193.5,195.9 --out $S/rN --sheet  # outro
# add --w 1080 --h 1920 for 9:16
```
