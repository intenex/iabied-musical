# mn-c (builder C): No. 11 v2 + the RESOURCES widget: resume note

Status 2026-10-03 ~09:15: v2 is through three review rounds in both aspects. Everything is committed and pushed. The full edit map is `src/cinema/songs/mini/EDIT.md` › C · V2 (shot table, camera keys, recipes, gotchas).

## Done
- **The RESOURCES widget** (`src/cinema/heroes/mn-resources.ts`, shared). Its API is in the header and in EDIT.md › C:
  - `drawResources(c2d, rect, t, entries, style)`
  - `resourceLog(clock)`: v2's 9 entries, each keyed to a sung word
  - `resourcesHeight`, `resourceTick`
  - Words are in copy.ts › `RESOURCES`.
- **v2** (≈80.34 → 109.96, ch2's downbeat; there is no hold-back). Eight shots, each an app on mn-a's phone, every hit keyed to a word (`v2-time.ts`):
  - M1 Maps (`v2-maps.ts`): North Dakota's section-road grid, road labels, the farmstead in map style; the pin drops on "man", the place card on "Dakota".
  - M2 Cards (`v2-maps.ts`): four aces on "win", the streak on "cards".
  - M3 the barn camera (`v2-cam.ts`): infrared CCTV with true perspective, barrel distortion, noise and an OSD. Six idle robots are boxed from "six"; `purpose: —` on "what".
  - M4 Photos (`v2-chapel.ts`): a stained-glass window whose rose window is the orb. The thumb opens it on "built", the group's message arrives on "didn't".
  - M5 three banknote notifications (`v2-money.ts`): guilloche, rosettes, the empty oval with the orb, and microprint that reads in the macro after "lobbyist".
  - M6 the rival dashboard (`v2-lab.ts`): the loss curve goes flat on "bugs"; `a research plateau` is tapped on "trace".
  - M7 the news feed (`v2-lab.ts`): night press photos of silhouettes; `office politics` is tapped on "place".
  - M8 the incident report (`v2-lab.ts`): `a human hacker using AI tools` is tapped on "Some" while the orb's core shows blue; EVERYONE KNOWS AIs ARE JUST TOOLS on "AI"; CASE CLOSED on "tools".
- **Cameras** (`keysFor` in v2.ts):
  - 16:9: the screen in the left 62% of the frame, the read-along in the right third (away from the hand).
  - 9:16: the phone's bottom edge at 83%, the read-along in the band below (the director's rule).
  - Macros on the robots, the rose window, the microprint and the loss-curve kink.
- **Thumb taps** with mn-a's new IK (c02f890): the album photo (moved to the middle cell, since the top-left is out of reach) and each chip. A short visit (`THUMB_REACH`); in 16:9 the taps are seen from above-left (`TAP_ANGLE`).
- Every caption and card stays in frame long enough to read, and nothing is cut or covered.
- qa-fit is clean in both aspects on 80.3–110.

## Next (only if the director's review asks, or there's time)
- Barn: the tyre and bale detail; more mechanical detail on the robots.
- Banknotes: crisper engraving in the numerals.
- Whatever the director's round-2 notes ask for.

## Resume commands
```bash
cd /Users/intenex/Dropbox/code/iabied-musical
git log --oneline -- src/cinema/songs/mini/sections/v2*.ts src/cinema/heroes/mn-resources.ts
S=/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/<session>/scratchpad/mn-c
npx tsx render/frames.ts --video mini-3d --at 81.3,83.0,84.5,85.6,87.5,89.3,91.0,91.8,92.9,94.0,94.6,95.9,97.5,99.9,101.1,102.8,103.82,104.9,106.5,107.08,108.0,109.5 --out $S/r --sheet
npx tsx render/frames.ts --video mini-3d --at 81.3,84.5,87.5,91.0,94.0,99.9,102.8,107.08,109.5 --w 1080 --h 1920 --out $S/rp --sheet
npx tsx render/qa-fit.ts --video mini-3d --from 80.3 --to 110        # and with --w 1080 --h 1920
# commit (private index, my block only):
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/mini/copy.ts "// ============================================================== C · V2 (builder C)" "\n// =+ D · " src/cinema/songs/mini/sections/v2*.ts
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/mini/EDIT.md "## C · V2 (builder C)" "\n## "
git push origin main
```
