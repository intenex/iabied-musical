# ld-b (builder B: hook1 + hook2, THE LADDER) — working note

Brief: `docs/progress/17-ladder-in-the-dark-briefs.md` › Every builder + ld-b. Node 22 first:
`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Done
- `src/cinema/heroes/ld-ladder.ts` v0 (fd627262): the ladder hero, API in its header. Scale: rung pitch 1.0 m
  (rung i at y = i), rails 1.4 m apart; PAYOUT plates on the left, TOP RUNG? on the right, 0.84 m tall.
  Agreed with ld-a (towers 16 m apart, ladderFrame = foot platform centre) and ld-c (rungFrame shape; feet on
  i, hands on i+2).
- `src/cinema/heroes/ld-ladder-neon.ts`: STAND-IN tubes with A's announced NeonSign API (delete when ld-neon lands).
- `sections/b-time.ts` (hook word times by text; hookTimes(ctx, 'hook1'|'hook2'|'hook3')),
  `sections/b-standin.ts` (stand-in night until ld-night lands), `sections/hook1.ts` v0 test scaffold.

## Next
1. Swap to `heroes/ld-neon.ts` (A) and `heroes/ld-night.ts` (A) when they land; C's figures (`ld-figures.ts`)
   on the rungs; D's enamel for hook 2's extrapolation plate.
2. Build hook1 shots (storyboard › HOOK 1) in `sections/hook1.ts` + `b-hook.ts` (shared choreography).
3. Build hook2 (the race: eight ladders, rungs 5–6, extrapolation plate, two "In the dark" lines).
4. Three review rounds per shot, both aspects; qa-fit; EDIT.md › B block; copy.ts › B block.

## Commands
- frames: `npx tsx render/frames.ts --video ladder-3d --at 33.8,45.3 --out <scratch>/ld-b/rN` (+ `--w 1080 --h 1920`)
- commit copy block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/ladder/copy.ts "// ============================================================== B · HOOK1 + HOOK2 (builder B)" "\n// =+ C · " <files>`
- commit EDIT block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/ladder/EDIT.md "## B · HOOK1 + HOOK2 (builder B)" "\n## " <files>`
