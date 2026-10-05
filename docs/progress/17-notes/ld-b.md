# ld-b (builder B: hook1 + hook2, THE LADDER) — working note

Brief: `docs/progress/17-ladder-in-the-dark-briefs.md` › Every builder + ld-b. Node 22 first:
`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Done
- `src/cinema/heroes/ld-ladder.ts` (API in its header; EDIT.md › B has a summary): the ladder on A's neon kit
  (rungs and rails as argon tubes; THE RUNG PLATES with PAYOUT numerals sized to their number, the `$` crest,
  the bulb border, TOP RUNG? with the sputtering `??`; SMARTER AI tags; ×5 arrows; cage; ldSurface steel);
  `boom()`; frames (rungFrame(i, x), plateFrame, payoutSpan, flagFrame(i, side, k), ringFrame); framings
  (climb, plates, dark) and `darkShot()` (D's loop uses it on rung 6); THE WORLD LADDER (`world: true,
  width: 7.5`: mid-rails, one tube per bay, PAYOUT numbers wrapping the corner from rung 5); keep 'all' |
  list, keepGain. Scale: rung pitch 1.0 m (rung i at y = i), rails 1.4 m; tower i wears companies[i].
- `sections/hook1.ts` (9 shots), `sections/hook2.ts` (11 shots), `b-hook.ts` (choreography), `b-time.ts`
  (word times by text). Both aspects framed; EDIT.md › B shot tables; copy.ts › B (`LADDER_COPY.x5`).
- Shared-file notes sent: A fixed the cloud's light under NIGHT.gain, moved the DANGER plate above the plates
  (y 12) and cleared props from towers 3–4's plate zone.

## Next
1. qa-contact (hooks' climbs, both aspects) and qa-fit again after the tag resize; final full-size review frames
   in both aspects; rubric scores in the report to the director.
2. Remove hook1's look-dev flag (`?bworld=1`) before sign-off.
3. Anything ld-d / ld-e still need from the world ladder (they build on `{ world: true, width: 7.5 }`).

## Commands
- frames: `npx tsx render/frames.ts --video ladder-3d --at 33.8,45.3 --out <scratch>/ld-b/rN` (+ `--w 1080 --h 1920`)
- commit copy block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/ladder/copy.ts "// ============================================================== B · HOOK1 + HOOK2 (builder B)" "\n// =+ C · " <files>`
- commit EDIT block: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/ladder/EDIT.md "## B · HOOK1 + HOOK2 (builder B)" "\n## " <files>`
