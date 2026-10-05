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

## Status (2026-10-05, end of session's work)
- All four sections built on the real heroes and reviewed in both aspects (3+ rounds each): pre1 8995ea8d…6a285b2a,
  v2 9c4a144e…, rules 0714f57c…9a676d87, pre2 b904123f…; portrait pass 98c82787; polish 8585d3b7.
- qa-fit 40.2–104 clean in 16:9 and 9:16.
- Board: operator rebuilt at man scale behind each window, hauling plates on a rope (c2e0796d); plates 2.75 × 2.35 m.
- Seat card: stencil one line across the top, slip below (76a7c4b7); hands' skin relief, knit cuff.

## Round 2 (director's notes, 2026-10-05) — done in ec830b35
- Whole words: every word/shape laid inside the span its band covers from the lens (c-pics › bandSpans/spanCells);
  FINE and all 9:16 words lettered in seat space (a-font › seatWords via c-pics › seatWordFn).
- 9:16 framing on A's portrait camera (a-cams › framed/aislePos via c-pics › portraitView) for the stand shots.
- 1% section: one bold picture (red 1% in a four-nation ring), board in frame. 9:16 board at 93.0 whole.
- pre2 sitters lift on "you" (SIT.card 1.2), fans at the lens cleared (c-world › seatsNear).
- Checked frames: scratch `n3-*`, `n4-*`, `n6-*` (both aspects). qa-fit 40.2–104 step 1 was running (both aspects)
  when this note was written: re-run it to confirm (commands below).

## Next (if a new session resumes me)
1. Re-run qa-fit (both aspects) over 40.2–104 on a snapshot (port 5243) and fix any overflow.
2. Polish, if time: the POV hands' skin; depth in the wide money shots; pre1 gap shot closer.
3. Answer any director notes; keep EDIT.md › C current.

## Earlier plan
1. `sections/c-world.ts` (stadium + cards + board + seat card + people) and `c-pics.ts` (WHEN? WHO? US, the Earth
   with one gap, WWII planes, the 100 sections, the 1% section, racks, the garage, the journal + stamp).
2. pre1 → v2 → rules → pre2 on the real heroes (replace the look-dev harnesses in pre1.ts and v2.ts).
3. The operator's hands at the board's windows (E's 0 close-up), the hands' look (skin under floods), board polish.
4. EDIT.md › C block, qa-fit both aspects, 3+ review rounds both aspects.

## Commands
- frames: `npx tsx render/frames.ts --video shut-3d --at 40.5,41.9 --out <scratch>/sd-c/rN --sheet` (+ `--w 1080 --h 1920`)
- commit copy.ts: `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/shut/copy.ts "// ============================================================== C · PRE1 + V2 + RULES + PRE2 (builder C)" "\n// =+ D · " <files>`
