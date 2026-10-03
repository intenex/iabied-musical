# Builder D (qz-d) resume note · No. 09 bonus + br1 + br2

**STATUS: SIGNED OFF by the director at b2a4db4 (bonus, br1, br2; rubric 4+ in both aspects, br1 Style 5). No further changes unless the director asks.**

## Director round 2 (bonus + br2): DONE, ready for re-review (br1 signed off)
Commits db63f2e (the endless shaft: br2-tower.ts; the push-tilt-climb), e90abdd (br2 hostess at stage left with her mic in a warm follow spot, no arm over the cards; bonus canopy calmed; 9:16 skeptic lyric above his head), 3b51703 (the sign stays above the read-along as it settles), e678a27 (EDIT.md). qa-fit passes both aspects (2 s steps).
1. Thesis shot 149.3–151.45: DONE (ten chase rails racing up, lantern rows every 1.5 m to 360 m, haze building with height, the far end dissolving, an accelerating climb with a hard brake onto the sign). No change to A's qz-studio was needed.
2. 145.8 blue-ghost hostess / 9:16 arm over PREDICTED at 144.6: DONE.
3. Bonus canopy 116–118: DONE (other molecules fade within 1.6 m of the lens, one hero with a halo, saturation 0.82).
4. 9:16 skeptic lyric over the nameplate: DONE (SKEPTIC_LYRIC_P = 0.12).
Review times: 113.1, 114.0, 116.4, 116.95, 117.4, 117.8, 144.6, 145.8, 147.2, 149.3, 149.7, 150.1, 150.5, 150.9, 151.2, 151.45 (both aspects); 12 fps strip of 149.3–151.4.

## Update after the reset (round 4–5, ready for the director's full-size review)
Commits: 7320d08 (haze cones march from the far wall: the sirens' beams and the bridge spot now show; puppets and rod tags posed after the shot; sapling by "seed"; scale stage left with a TONS plate; inlaid carbons), 6e01537/abe6b91 (the deck colour bug found and reported; A fixed it at the source in 367d94b, my workaround removed), aee25b1 (plaque 5 in frame on "more"; "Nature's just the floor!" square on all five plaques with the read-along on the riser under the header; the crane arrives at the sign 0.3 s before E's cut), af310f1 (9:16 page shots fill the frame), fc51bb8 (the hero carbon lingers in its leaf with a halo, then lands in the slice; rings sized to the slice), 44a34e1 (EDIT.md). qa-fit passes in both aspects (quiet server). Final review frames: scratchpad qz-d/final-l and qz-d/final-p (30 times each, with contact sheets).
Self-scores (both aspects): bonus 4 on every row (Style ~4: period kit models, split-flap board, letterpress tags; the canopy is the weakest image); br1 4–5 (Style 5: the halftone front page); br2 4 (the medal relief could be crisper; the snap moment works).
Still open if the director wants more: a calmer canopy (fewer molecules near the lens), leaf normal maps, the medal's relief contrast, the 9:16 hostess arm crossing the PREDICTED card at 144.6.

State at 52ddfab (2026-10-02). All three sections run end to end on the real shared heroes (A's studio, B's puppets/podium/verdict, E's floor row). `npx tsc` is clean on my files; `render/qa-fit.ts --from 106 --to 152` passed in both aspects at f455089. EDIT.md block `## D · BONUS + BR1 + BR2` is written (shot table, recipes, commands, gotchas). copy.ts block `D · BONUS + BR1 + BR2` holds every word (BONUS, BR1, BR2).

## Commits so far
9585cb9 br1 first pass (halftone newspaper) + time modules + protein · 04b8604 br2 first pass · 99b7292 bonus first pass · a8cb273 bonus r2 (oak, leaves, bark, slice, sun) · 2fad405 br2 r2 (cards, floor, crane to the ceiling) · f455089 9:16 framings + EDIT.md · 52ddfab bonus r3 WIP.

## Director notes: status
- 149.5 lyric over THE FLOOR header: DONE (br2 F shot lyrics `high`; L ends with the header above the lyric band). Re-check at full size.
- 139.0 stray glove: DONE (hostess hidden in A/N/M, in frame only in L/F).
- Tree leaves need form: PARTLY. Curved veined alpha-cut oak cards, per-leaf curl, backlit translucency, crown-depth shading (r3, not yet reviewed). Still look a bit flat/saturated in B6; review and push further (normal map from veins, cooler greens, fewer brighter leaves).
- br2 → final seam at 151.5: br2 ends face to face with THE CEILING sign at the top of the tower (16:9 cam (0, 71.5, 2.3); 9:16 farther back so the 11 m sign fits); E's final cuts in from the house with the set rising. Check E's first frames vs my 151.45 frame after E's latest commits.
- sub.frameT shot rule: DONE in all three (`shotAt(sub.frameT)` in update); removed the one hard switch inside br2's L portrait pan (52ddfab). Re-audit camFor branches for any `t <` hard switches.

## Next, in order
1. Render bonus at full size (both aspects) and review r3: B1 (sirens' beams visible? hostess big enough), B2 (sapling reads with leaves by "seed"), B3 (dial TONS readable after the push), B5 (board readable after the ✓), B6 (hero molecule clear, OXYGEN/CARBON tags in frame), B7 (rings neat; balls land before T.factory; label in frame), B8 (plaque 4 slams above the lyric band; slice back in).
2. Bonus polish: the canopy still busy; consider a calmer B6 (fewer molecules near camera, defocused foreground leaves, the beam visible behind). B7 rings: make carbons shrink and sink into the wood as they land so the rings read as rings.
3. br1 review at full size (both aspects): portrait page framings were widened (f455089), not yet re-rendered. Possibly add a coffee ring / fold shading for paper realism; panel photo contrast.
4. br2 review: medal relief legibility (calmer gold at 2fad405, re-check), the snap moment at 138.42–138.8 (make the chain's leap off the page read: a flash on the page, the ribbon rising), cards two-shot in 9:16 pan.
5. Score every rubric row (Form, Light, Depth, Camera, Type, Sync, Idea, Lyrics, Clarity, Style) per section in both aspects; iterate to 4+. Current self-estimate: br1 ~3.5–4, br2 ~3.5, bonus ~3.
6. Re-run qa-fit both aspects, update EDIT.md if constants moved, commit with commit-block.py, push, report to the director with frame paths.

## Files (all in src/cinema/songs/quiz/sections/)
bonus.ts, bonus-time.ts (shared findLine/wordT/kickAfter), bonus-kit.ts (materials, Card), bonus-tree.ts, bonus-co2.ts, bonus-scale.ts, bonus-lights.ts, bonus-tags.ts · br1.ts, br1-time.ts, br1-paper.ts (page + PhotoWorld), br1-world.ts (desk, Expert, Computer2008, LabBench, nameplate, HazeCone), br1-protein.ts, br1-stage.ts · br2.ts, br2-time.ts, br2-medal.ts, br2-cards.ts.

## Key constants
bonus: GROW_END, THICK_TAIL, DOME_LEAD, SIREN_X, SCALE_AT/YAW, SUN, DOOR_LEAD, CUT, CUT_LAG, CUT_SLIDE, RINGS, MOL_N; bonus-tree TREE; bonus-co2 ATOM. br1: SPOT_AT, DOME_OUT, HOSTESS_AT, PRINT, COUNT_LAG, AP_PAGE, GRADE; br1-paper PAGE (rects, cell); br1-stage BRIDGE_SPOT. br2: FOLD_AT, SNAP_LAG, GLOW_RAMP, BLUE_LIGHT, ROD, TAG_LAG, MEDAL_PIVOT/LEN/LEAD, CARD_AT, HOUSE, CRANE_LAG, CRANE_TOP; br1-protein FOLD/PROTEIN.

## Review commands
```bash
npx tsx render/frames.ts --video quiz-3d --at 106.8,108.6,109.6,110.3,111.5,113.1,115.6,116.9,117.5,119.4,120.3,122.6,124.5,126.0,128.6,130.3,132.2,135.6,137.5,138.6,139.0,140.2,142.9,144.4,145.9,147.0,149.0,150.6,151.45 --out /tmp/qz-d --sheet
npx tsx render/frames.ts --video quiz-3d --w 1080 --h 1920 --at (same) --out /tmp/qz-d-p --sheet
npx tsx render/qa-fit.ts --video quiz-3d --from 106 --to 152   (and --w 1080 --h 1920)
```
The shared dev server (5178) hot-reloads on other builders' edits and kills long QA runs: I ran qa-fit against a quiet server (no HMR, own cache) started with `npx vite --config <scratchpad>/vite.quiet.ts` on port 5191 (`--base http://127.0.0.1:5191`); restart it to pick up edits.

## Known issues
- Paper masthead: I used "The Morning Naysayer" instead of the suggested "THE DAILY SKEPTIC" because a real UK site "The Daily Sceptic" exists (flag to the director).
- Bonus B6 canopy busy and saturated; B7 carbons can still look like a heap mid-flight.
- The newspaper's photos are rendered in prepare() once per frame (no motion blur, by design).
- Builder C's v3-lawn.ts had a TS error at one point (not mine).
