# ld-a (builder A) · No. 17 intro + v1, the neon kit, the night

Brief: `docs/progress/17-ladder-in-the-dark-briefs.md` › Every builder + ld-a. Scratchpad renders: the session's scratchpad `/ld-a/`.

## Done
- `src/cinema/heroes/ld-neon.ts` v0 (ece3a2af): NeonSign (tubes with core/halo/glass, gases, legs, electrodes, standoffs, blacked-out jumpers; block + script lettering fitted to a box; backer/raceway/wire; light()), behaviours, LD_U/LD_GLSL/NIGHT/ldSurface. API in its header. ld-b, ld-c, ld-d are on it.
- `src/cinema/heroes/ld-night.ts` v0 (d9054dc5) + v1 (823e3ca5): set roof (Reflector mirror, puddles, ripples), props, city blocks with window hash, towers with ladderFrame/footFrame/dangerFrame, rain, sky/cloud, levelShot, view(); v1: row towers 2–5 on the set roof at z −6, centre tower (0, 3, −40) across a 13 m street, carve/towerBuilding for ld-e, city toggle.
- Agreements: hero ladder = row tower 3 (x −8), company 0 'AI CO.'; ld-b's "(climb)" echo on tower 4. At 31.57 tower 3 has rung 1, PAYOUT 1, TOP RUNG? 1, tag 1, `$` crest 1 lit; the climber on rung 1. D's RegisterSign for v1's "money ring".

## Next
1. The intro proper (`sections/intro.ts`, `a-time.ts` word times, copy.ts block A, EDIT.md block A).
2. v1.
3. Kit refinements: electrode glow (+ ask ld-d for a `warm` input on CompanySign), Transformer prop (SHARED.danger.voltage stencil, pilot lamp), outline lettering, windows API for ld-e (it needs none for the canyon), forest density/perf.
4. Review rounds at the brief's times in both aspects; qa-fit both aspects.

## Commands
- `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`
- frames: `npx tsx render/frames.ts --video ladder-3d --at 2,5,7 --out <scratch>/ld-a/rN --sheet` (+ `--w 1080 --h 1920`)
- tsc: `npx tsc --noEmit -p .`
