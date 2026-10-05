# sd-c · builder C (pre1 + v2 + rules + pre2; the scoreboard, the seat card)

Brief: `docs/progress/18-shut-it-down-briefs.md` › Every builder + sd-c. Node 22 for everything
(`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`). My preview port 5243. Scratch frames go to the
launching session's scratchpad (`<scratch>/sd-c/…`).

## Done
- `heroes/sd-board.ts` THE SCOREBOARD (2a0ee1fd, eb85044e, 9101ee57): API in its header and in EDIT.md › C. Stands on
  A's `boardFrame` by default. Slots head / line1 / line2 / nameL [numL] nameR [numR] / cap / next (hung panel).
  Word boards tip in (`drop`) or a row is pushed in (`slide`); plates `hang` with a swing (`lift` time option);
  `count(fn, t0, t1)`; `clock(t, {turns})`. Matte paint; lamps 30 cd (A's floods are the key).
- `heroes/sd-seatcard.ts` THE SEAT CARD + YOUR HANDS (eda57442): hero seat, stunt card (stencil), the slip (front
  and head-to-foot back), ay-hand grips (thumb pose solved offline: `out/sd-c/grip.ts`, GRIP.thumb), poses hands /
  pick / lift / lap / turn / underline / flip.
- copy.ts › C_SEATCARD.
- `sections/c-time.ts`: every hit by line and word text.

## Next
1. `sections/c-world.ts` (stadium + cards + board + seat card + people) and `c-pics.ts` (WHEN? WHO? US, the Earth
   with one gap, WWII planes, the 100 sections, the 1% section, racks, the garage, the journal + stamp).
2. pre1 → v2 → rules → pre2 on the real heroes (replace the look-dev harnesses in pre1.ts and v2.ts).
3. The operator's hands at the board's windows (E's 0 close-up), the hands' look (skin under floods), board polish.
4. EDIT.md › C block, qa-fit both aspects, 3+ review rounds both aspects.

## Commands
- frames: `npx tsx render/frames.ts --video shut-3d --at 40.5,41.9 --out <scratch>/sd-c/rN --sheet` (+ `--w 1080 --h 1920`)
- commit copy.ts: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/shut/copy.ts "// ============================================================== C · PRE1 + V2 + RULES + PRE2 (builder C)" "\n// =+ D · " <files>`
