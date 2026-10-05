# ld-a (builder A) · No. 17 intro + v1, the neon kit, the night

Brief: `docs/progress/17-ladder-in-the-dark-briefs.md` › Every builder + ld-a. Renders go to the session scratchpad `/ld-a/rN`.

## Done (all committed and pushed)
- `heroes/ld-neon.ts` THE NEON KIT: NeonSign (tubes: glass, near-white core, clear neon / argon (warm-up) / phosphor; legs, electrodes (+ electrode glow), standoffs; the halo is a soft shell swept along the tube), lettering fitted to a box (block: each disconnected stroke its own unit; script: one tube per word, blacked-out jumpers; outline: Big Shoulders 700 contours, `await neonFontsReady()`), backer/raceway/wire, light(); behaviours strike/unstrike/flicker/sputter/chase/steps/dead/warm; LD_U/LD_GLSL/NIGHT (gain 4 for neon lights)/ldSurface(map); Transformer. API in its header; EDIT.md › A summarises.
- `heroes/ld-night.ts` THE NIGHT: set roof mirror, props, city with sash windows (windowRnd hash), towers + frames (ladder/foot/danger above the plates), row/forest/centre layouts (+ near spots, carve, towerBuilding for E), rain streaks + lens drops that bokeh, sky/cloud, levelShot, view(), makeTower(), SET/ROW/CENTRE/STREET/TOWER.
- `sections/intro.ts` (S1–S6), `sections/v1.ts` (F1–F5 + F3b), `sections/a-time.ts`, copy.ts `A_INTRO` / `A_V1`, EDIT.md › A.
- Agreements: tower i wears SHARED.companies[i]; the hero ladder is row tower 3 (AI CORP.); hook 1 inherits rung 1, PAYOUT 1, TOP RUNG? 1, tag 1, `$` 1 lit and the climber on rung 1.

## State (2026-10-05): ready for director review
- QA: qa-fit clean for intro (0–31.6) and v1 (56.5–68.7) in 16:9 and 9:16; qa-contact clean (intro/climber min 35 mm, v1/near-climber min 35 mm, 0 interpenetrations).
- Director notes done: the 68.66 seam (v1 lyric leaves from the top), 9:16 v1 opening along the three nearest labs, the opening 1–5 s lifted; payoutGlass 4 (no extrapolated numerals as unlit glass); the blocky-squares artifact (ldSurface grit) fixed kit-wide.
- Final frames: scratchpad `ld-a/final` (16:9) and `ld-a/final-p` (9:16), plus `ld-a/grit` (the fix checks).

## Next (if more rounds)
- v1 F3's hand macro reads as a neon hook: a more hand-like silhouette would need C's figure (ask ld-c).
- The forest's far labs are small in 16:9 F1; more towers nearer the lens would densify it.

## Commands
- `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- frames: `npx tsx render/frames.ts --video ladder-3d --at 2,5,7.9 --out <scratch>/ld-a/rN --sheet` (+ `--w 1080 --h 1920`)
- tsc: `npx tsc --noEmit -p .` (slow under load: run in the background)
- copy.ts: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/ladder/copy.ts "// ============================================================== A · INTRO + V1 (builder A)" "\n// =+ B · " <files>`; EDIT.md: start "## A · INTRO + V1 (builder A)", end "\n## ".
