# pc-c (builder C: v2 + the core) · resumable note

**Owns:** `src/cinema/heroes/pc-core.ts` (SHARED hero: the core cutaway; pc-d builds the night and the drop on it),
`src/cinema/songs/pc/sections/v2.ts` + `v2-time.ts`, `v2-art.ts`, `v2-manual.ts`, copy.ts block `C · V2 (builder C)`
(PC_CORE, V2), EDIT.md block `## C · V2 (builder C)`.

## Done (all committed and pushed; last code commit 6b01a9c, EDIT.md 9ee1804)
- pc-core API (86a95d5, only grown since): `PcCore.create(cin, { stand })`, `pose(t, state)` (power, bias, glow,
  whiteHot, water, boil, rods, rodsBack, flare, xenon, plate, pop, steam, shake, sparks, glass, lit, frame),
  `anchor`, `tip`, `rodY`, `reaction`, `view`, `shadows`, `envLevel`. `CORE_AT` = { x 4.4, y 0, z 1.8, scale 0.01,
  stand 60 } (agreed with pc-d). Rods as the book tells it: 0 = OUT (brake above, red tip IN the top of the core),
  ≈0.7 tip in the bottom, 1 = IN. 11 channels, 5 rods, 6 fuel channels. Felt xenon on top, pooled embers with
  bias −1, white-hot keeps joint structure, `frame` hides the gantry, case light, resin water, wispy steam,
  sparks caught in water with a blue pop, slow sparks hang then fly, shadows on.
- v2: eight shots (S1 FEEDS ITSELF lamp, S2 water as a brake boiling away, S3 the manual's FIG. 3 fire that
  turns off its own sprinklers, S4 COMPLICATIONS lamp, S5 rods going dark, S6 the speed-up tip close, S7 FIG. 7
  APPROVED ON PAPER, S8 the slam), engraved museum tags, lyrics low throughout with shots composed above the band.
  Three+ review rounds at full size in both aspects. Fit QA (both aspects): no v2/core overflows (the 5 reported
  overflows are setup-time digit canvases 256x128 and 1280x256 from build-art.ts — pc-d's, not mine).
- Final review frames: scratchpad `pc-c/final-l/` (16:9) and `pc-c/final-p/` (9:16), times
  117.3,118.2,119.5,121.8,124.0,126.2,128.1,129.0,130.5,133.0,135.5,139.0,142.2,144.6.

## Next
- (done 355ce8a, round 4) Director's round-1 notes: S1/S4 lamp shots now come at the panel from the left at 38°,
  ratchet in one eased step per beat (`ratchet()`, `RATCHET_STEP`, the take's beat grid), land on the word, then
  rack focus lamp → label (`LAMP_SHOT`: aperture 0.03, rackAt 0.3, rackDur 0.5) and truck 5 cm right. Reviewed full
  size in both aspects (scratchpad pc-c/r15, r15p). Self-score now Depth 4, Camera 4 in both aspects.
- (done 355ce8a) `room.adopt(core.group)` and `room.adopt(manual.group)` in v2's setup; chrome's env share 0.98 so
  adopt keeps it (adopt treats exactly 1 as "unset"). Told pc-d to adopt the core in build.ts too.
- The rod board defaults to 23 rods in (`ROOM.rodsInDefault`); v2 doesn't pass rods to the room. Never pass
  rods.out = 0 for every rod.
- (done) S8: SLAM_KICK (jolt + punch in on "slam"). Still open: steam catching the core's orange glow.
- (done 388f143) frame 0 also hides the chrome rod hangers (pc-d: they glared to the removed gantry in the drop at 185.2; checked 16:9).
- Final report to the director.

## Commands (Node 22 first: export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH)
- typecheck: `npx tsc --noEmit -p .`
- frames: `npx tsx render/frames.ts --video pc-3d --at 117.3,118.2,119.5,121.8,124.0,126.2,128.1,129.0,130.5,133.0,135.5,139.0,142.2,144.6 --out <scratch>/pc-c/rN --sheet` (+ `--w 1080 --h 1920`)
- fit QA: `npx tsx render/qa-fit.ts --video pc-3d --from 115.7 --to 146.3` (+ `--w 1080 --h 1920`)
- commit code: `git commit -m "..." -- src/cinema/heroes/pc-core.ts src/cinema/songs/pc/sections/v2*.ts`
- commit copy block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/pc/copy.ts "C · V2 (builder C)" "\n// =+ D · " <files>`
- commit EDIT.md block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/pc/EDIT.md "## C · V2 (builder C)" "\n## D · "`
- push: `git push origin main` (if rejected: `git pull --rebase origin main`, then push)

## Director's round-1 notes (2026-10-04 00:35, from a full-film review of 55 frames per aspect)
1. Your lamp shots (S1, S4) score 3 on Depth and Camera: add a beat-timed move or a rack focus from the lamp to its label so they aren't plain push-ins.
2. Otherwise v2 reads well in the director's review (the water as a brake, FIG. 3, FIG. 7, the tips arriving first). Keep `room.adopt` first on your list.
