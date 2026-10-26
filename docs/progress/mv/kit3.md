# mv-kit3: the read-along's unsung words, balanced line breaks, panel hand-offs (round 3, windows 3-4)

The director's grant: `src/cinema/kit/lyrics.ts` and check scripts under `tools/mvqa/kit3/`. Worktree `out/wt-mv-kit3`
(branch `next-mv-kit3`, dev server :5297).

## RESUME HERE
- **Step 1 (unsung words) LANDED on main** (135630bb, see Landed). **Trying now:** step 2, balanced line breaks (`WRAP`,
  `wrapStarts` in kit/lyrics.ts; draft in the builder's scratch, re-derive from the Approach if lost).
- **Next command:** `KIT3_S=<scratch> PORT=5297 KINDS="u w" bash tools/mvqa/kit3/shoot.sh after <videos>` with the
  worktree's lyrics.ts at the new version (the "before" set is shot from origin/main's lyrics.ts the same way with
  `before`), then `KIT3_S=<scratch> python3.14 tools/mvqa/kit3/cmp.py <video>` and Read the pairs (small).
- Steps: (1) contrast -> land; (2) balanced wrap (`WRAP`, `wrapStarts`) + the QA hook `window.__lyricRows`
  (`tools/mvqa/kit3/wraps.mts` dumps every line's rows, `wrapdiff.py` compares two dumps) -> land; (3) panel hand-offs
  (extend the outgoing panel line to the successor's drawn appear + FIRED_HANDOFF, sticky clearFirst shift, handsAt =
  drawn appear) and the 9:16 stack gap -> land.

## Approach
1. **Unsung words.** Each theme gets its own unsung ink (`UNSUNG`): opaque and raised on free-floating light themes
   (night, blue, red, fire, gold, film, orb), on a soft dark rim (`UNSUNG_RIM`) like the sung serif's drop shadow;
   raised ink (~0.6) on the paper themes and every panel (slip, scroll, plate, card, tube, tape). The old `dim` field
   is gone from PAL.
2. **Balanced breaks.** The fewest rows (as greedy), broken to even the rows out, preferring phrase ends (`WRAP`).
3. **Hand-offs.** README queue › kit2b's "What's left".

## Landed (shas checked on origin/main)
- **135630bb** the unsung words (`UNSUNG`, `UNSUNG_RIM`): before/after frames over all 19 films x both aspects at the
  windows.json moments (u, w): every reviewed washout reads (02 ch3 tiles and gold board, 04 red stage, 06 compass and
  hologram, 07 coda, 09 gold curtain, 10 pale art, 12 dark plates, 13 graph paper, 14 printout, 15 banner, 16 radio, 17
  neon, 18 card backs); No. 19 identical (its needlework ink unchanged). Clip pairs `out/review/mv/{04,13,15}-kit3-{before,after}.mp4`.

## Check moments
`tools/mvqa/kit3/windows.json` (u = unsung contrast, w = widows, h = hand-offs at 30 fps), times from review-c and
the README queue. `times.py` snaps each u time to the line on screen (first word + 0.15 s).
