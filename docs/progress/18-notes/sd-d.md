# sd-d (No. 18 bridge + quarter; THE PEOPLE and THE MARCH): working note

Brief: `docs/progress/18-shut-it-down-briefs.md` › Every builder + sd-d. Files I own: `src/cinema/heroes/sd-people.ts`,
`src/cinema/songs/shut/sections/{bridge,quarter}.ts`, `sections/d-*.ts`, copy.ts block `D · BRIDGE + QUARTER`, EDIT.md
`## D · BRIDGE + QUARTER (builder D)`. Port 5244 for snapshots. Node 22 for everything.

## Done
- `sd-people.ts` (3345e3f0 … ef0d69f7): SdPerson (No. 16's AlPerson re-dressed by role; head swap for women's faces;
  present-day wardrobe; hats and props: beanie, bobble, cap, police cap, beret, hard hat, toque, flat cap, knit hat;
  carriers (the mum's baby on her back), lanyard, scarf (no flag stripes), backpack, hi-vis band, hood, epaulettes;
  the held card with its stencil laid out by fit.ts; poses: seat, sit, card height, flip, look, turn, laugh, talk,
  point, reach (fist bump), torch, walk; contact spheres + cardBox for kit/contact), SdCrowd (instanced; walk, card
  up/sky/flip, two-faced colours, 'far' detail, muted tops, hi-vis 1 in 150), SdTorches, TRACK/trackPoint/trackLap
  on A's map, crowdField, preloadSdPeople. API relayed to the director; sd-e uses SdCrowd for the field.
- `bridge.ts` v1 (de034936 … 385c7cd3): J jobs halves (orange/violet, worker + robot), S seam fist bump, R robots
  (the split turns), A anything (three west disputes, seams that don't line up; patchwork round the bowl), W aerial
  as the banks strike again and WE'D RATHER LIVE on "live", O board ONE ASK…, M front rows stand on "marching".
- `quarter.ts` v1 (5c6c74ff … ef0d69f7): D dark (floods die, moonlight, 25% SHUT IT DOWN!), C board 25%, L alone
  (nurse), torches one by one, P POV of the rows behind her, W wide 100%, O board 100% + AND EVERYONE CAN SEE…,
  R the row (mum, dad + child, cop, soldier) tracked from behind against the far stand, A aisles (the march down
  the east stand onto the track, d-march.ts), K walking with them + the stranger on "you"; the bowl turns white
  from "right" (sd-e's chorus 3 starts from white).
- `d-pics.ts` (per-band text boxes: bandBox), `d-time.ts`, `d-march.ts`, EDIT.md › D, portrait sweeps.
- QA: qa-fit 16:9 clean 124.6–157.6; qa-contact clean in the seam, row, alone (palms ≈17 mm clear).

- Since: card text designed round the aisles (bandWords: whole sections per word, one size per line), the worker
  and the robot each in a section; per-aspect stunt programs (westRegions: 9:16 paints the disputes, the chant and
  WE'D RATHER LIVE into the portrait slice; the halves and tiers keep the straight and the 9:16 lens widens), every
  word on the stands whole in frame in both aspects; the march through A's GATES; the lone woman beside the
  chant's letters (her POV a wall of red cards in torchlight); the child sits behind the dad's head; the row's
  camera closer; SdCrowd figure upgrade (lathed jacket, elbows that bend, the card between the hands); the
  robot wide drifts. qa-fit clean in both aspects; qa-contact clean; tsc clean.

## Next (if resumed)
- Polish candidates: the walk's sculpted walkers read as toys up close (consider more hats, scarves, ponchos);
  the anything band-0 pizza text in 9:16 is small; the dark 25% read; the J wide's first frame (chorus 2's state
  → cards down on the cut).
- Director review notes, then seams with B (124.67) and E (157.59: the bowl is white, marchers on the track).

## Commands
- `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- snapshot: `npx vite build --outDir <scratch>/sd-d/dist --emptyOutDir` then `npx vite preview --outDir <scratch>/sd-d/dist --port 5244 --strictPort --host 127.0.0.1 &`; pass `--base http://127.0.0.1:5244`
- frames: `npx tsx render/frames.ts --video shut-3d --at 126.2,130.6 --out <scratch>/sd-d/rN` (add `--w 1080 --h 1920`)
- qa: `npx tsx render/qa-fit.ts --video shut-3d --from 124.6 --to 157.6` and `npx tsx render/qa-contact.ts --video shut-3d --from 127.3 --to 128.8` (also 143.4–144.8, 148.4–151.9)
- look-dev of the people: `--q '&sdlook=line'` (or row, crowd) at any bridge time
