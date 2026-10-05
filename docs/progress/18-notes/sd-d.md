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

## Next
- A's GATES (front-wall steps at every band-0 aisle) when they land: path the march through them (d-march).
- Polish: the walk (crude instanced figures near the lens), the marching shot's foreground, the POV's near cards,
  the 25% read in the dark; 9:16 qa-fit; three review rounds against docs/img/bar/ in both aspects.

## Commands
- `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- snapshot: `npx vite build --outDir <scratch>/sd-d/dist --emptyOutDir` then `npx vite preview --outDir <scratch>/sd-d/dist --port 5244 --strictPort --host 127.0.0.1 &`; pass `--base http://127.0.0.1:5244`
- frames: `npx tsx render/frames.ts --video shut-3d --at 126.2,130.6 --out <scratch>/sd-d/rN` (add `--w 1080 --h 1920`)
- qa: `npx tsx render/qa-fit.ts --video shut-3d --from 124.6 --to 157.6` and `npx tsx render/qa-contact.ts --video shut-3d --from 127.3 --to 128.8` (also 143.4–144.8, 148.4–151.9)
- look-dev of the people: `--q '&sdlook=line'` (or row, crowd) at any bridge time
