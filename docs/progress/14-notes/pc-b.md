# pc-b · builder B notes (No. 14: def + hook + final, THE GAUGE)

Resumable state for another session. Brief: `docs/progress/14-prompt-critical-briefs.md` › Every builder + pc-b.

## Files (all mine)
- `src/cinema/heroes/pc-gauge.ts`: THE GAUGE hero (API in its header; summary in EDIT.md › B).
- `src/cinema/songs/pc/sections/hook-time.ts`: word times for def/hook/final.
- `hook-set.ts`: `buildSet(ctx)` = A's room + gauge (slot) + AI twin (slot) + the operating manual on the desk, and the
  ONE film-wide gauge/manual timeline (`schedule`, `scheduleManual`). pc-d (build) and pc-e (v3/outro) also use buildSet.
- `hook-shots.ts`: hook and final shots, camera, HUD (HAIR bracket, CALCULATED IN ADVANCE, the final's NO RED LINE callout), lyric looks.
- `hook.ts`, `final.ts`: thin sections over hook-shots.
- `def.ts`: def shots (manual, the curse lamp, the push onto the gauge).
- `def-manual.ts`: the operating manual (two-colour offset spread) and the slide rule.
- copy.ts block `B · DEF + HOOK + FINAL (builder B)`: PC_GAUGE, MANUAL, DEF, HOOK, FINAL.

## Agreements with peers
- pc-e: the gauge goes dark at the v3 start (blackout) and re-strikes at F.h1 − 0.6; the final opens on v3's last room
  state (lights 0, emergency 1, reactor lamps 0.92 ×4, extraPhrases 3, ai slide 1 power 0, off 1, specimen 1, chart light 1,
  crt power 0, gaugeLight 0); the dials light from within in the final (FINAL_BACKLIGHT).
- pc-d: the hook's SAFE span ends at the build's start; the build sets its own readings/lamps on its gauge instance.
- ROOM_SCALE = 0.015 (gauge 0.48 × 0.81 m on A's 0.62 × 0.86 plate).

## Commands (Node 22)
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx tsc --noEmit -p .
npx tsx render/frames.ts --video pc-3d --at 80.8,83.0,86.0,88.2,89.5,91.5 --out <scratch>/pc-b/d --sheet
npx tsx render/frames.ts --video pc-3d --at 93.2,95.5,97.3,99.5,102.6,103.8,106.0,108.5,110.5,112.5,114.8 --out <scratch>/pc-b/h --sheet
npx tsx render/frames.ts --video pc-3d --at 236.0,239.0,241.0,243.5,246.7,248.0,250.0,252.5,255.5,257.5,260.0,261.4 --out <scratch>/pc-b/f --sheet
# add --w 1080 --h 1920 for portrait
npx tsx render/qa-fit.ts --video pc-3d --from 80 --to 117   # and --from 235 --to 262, both aspects
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/pc/copy.ts "B · DEF + HOOK + FINAL (builder B)" "\n// =+ C · " <my files>
```

## Status
- Done (first passes, committed): gauge hero, hook, def, final, manual, slide rule.
- Next: bolder red line; F-SAFE framing; portrait pass on every shot; EDIT.md block; qa-fit; nixie/housing polish;
  a red paint pot by the AI twin in the final (nobody knows where to paint); 3 review rounds with rubric scores.
