# sd-d (No. 18 bridge + quarter; THE PEOPLE and THE MARCH): working note

Brief: `docs/progress/18-shut-it-down-briefs.md` › Every builder + sd-d. Files I own: `src/cinema/heroes/sd-people.ts`,
`src/cinema/songs/shut/sections/{bridge,quarter}.ts`, `sections/d-*.ts`, copy.ts block `D · BRIDGE + QUARTER`, EDIT.md
`## D · BRIDGE + QUARTER (builder D)`. Port 5244 for snapshots. Node 22 for everything.

## Done
- 3345e3f0 / 9c76228d `sd-people.ts` v0: SdPerson (No. 16's AlPerson re-dressed by role; head swap for women's
  faces; present-day wardrobe; hats and props; the held card; poses), SdCrowd (instanced; walk, card up / sky /
  flip, two-faced card colours), TRACK / trackPoint / trackLap on A's map, crowdField. API relayed to the director.
- `sections/d-time.ts`: every bridge and quarter word time by line and word text.

## Plan (shots)
- BRIDGE: B1 jobs: far stand split LEFT/RIGHT (orange AI TAKES OUR JOBS + worker frowning at a robot / violet AI
  MAKES US RICHER + worker smiling at a robot), left on "agree", right on "jobs"; B2 close: neighbours across the
  seam aisle, opposite colours, laughing; B3 robots: the split turns TOP/BOTTOM (the coalition's lines cross), NO
  KILLER ROBOTS / ROBOTS, NOT PEOPLE, ON THE FRONT LINE; B4 anything: every section its own harmless dispute (CATS,
  DOGS, PINEAPPLE ON PIZZA: YES / NO side by side, TEA, COFFEE, EARLY BIRD, NIGHT OWL), pull back on "anything";
  B5 "live": every section flips together WE'D RATHER LIVE; board ONE ASK. NOTHING ELSE BUNDLED.; "marching": the
  front rows stand. One warm bank.
- QUARTER: Q1 floods die on "If"; 25% of cards up in the dark, SHUT IT DOWN faint, CARDS UP: 25%; Q2 one person
  alone in the dark with her card; Q3 torches one by one, on "everyone" she turns round and sees the rows behind
  holding cards up (lit by torches), "else" the banks clank back, everyone stands, "too" CARDS UP: 100%;
  Q4 the row: mom (back carrier), dad (child on shoulders), cop, soldier, a dolly from behind against the light,
  each centred on their word; Q5 the march: rivers of people down every aisle to the track; the walking camera on
  the track; a stranger falls in step beside the lens on "you".

## Next
- Bridge on A's bowl and B's cards (B's sd-cards.ts not committed yet: don't commit imports of it before B does).

## Commands
- `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- frames: `npx tsx render/frames.ts --video shut-3d --at 126.2,130.6 --out <scratch>/sd-d/rN` (add `--w 1080 --h 1920`)
- look-dev of the people: `--q '&sdlook=line'` (or row, crowd) at any bridge time
