# mv-kit3: the read-along's unsung words, balanced line breaks, panel hand-offs (round 3, windows 3-4)

The director's grant: `src/cinema/kit/lyrics.ts` and check scripts under `tools/mvqa/kit3/`. Worktree `out/wt-mv-kit3`
(branch `next-mv-kit3`, dev server :5297).

## RESUME HERE
- **Landed:** step 1 (the unsung words, 1c16e70d) and the current-word lift (d591e2e7). See Landed.
- **Trying now:** step 2, balanced line breaks (`WRAP`, `WRAP_LEAN`, `wrapStarts()` in kit/lyrics.ts, plus the QA hook
  `window.__lyricRows` and `Laid.maxW`). WIP is committed on `origin/next-mv-kit3` (lyrics.ts uncommitted parts are
  pushed there as "WIP" commits; check `git log origin/next-mv-kit3`).
- **Next commands:** dump every line's rows with the WIP (`tools/mvqa/kit3/wraps.mts`, both aspects, all 19 films), set
  `WRAP.balance = false` and dump again (greedy), then `python3 tools/mvqa/kit3/wrapdiff.py greedy.jsonl balanced.jsonl`
  per film/aspect: read every changed line (phrasing OK? no lone word?), tune WRAP's costs if needed, check the
  film-local widths still look right (02 `CH12_LYRIC_W`/`LYRIC_W_L`, 10 `lyric-width.ts`, 13 `CHORUS_LYRIC_W`), frames at
  the `w` moments (shoot.sh KINDS=w), qa-fit on a window per film, land; clip pairs 10/12 widows.
- **Then step 3** (panel hand-offs, kit2b's "What's left" in the README queue): in `drawLyricsNow`, `win()` extends a
  panel line's vanish to its same-call panel successor's drawn appear (+CLEAR_FIRST under clearFirst) + FIRED_HANDOFF
  when the successor arrives before it leaves; the clearFirst shift becomes sticky (shift a line whose predecessor's
  window covered its appear, even after the predecessor has gone); `handsAt` = the drawn appear; the 9:16 stack gap
  (`+ 12` in four places) checked at 02 158.1-158.7 P, 16 82.0 / 120.7 P. Check windows `h` in windows.json (30 fps).
- Scratch helpers (not in git): a before/after swap of lyrics.ts; the before set is origin's pre-kit3 lyrics.ts
  (`git show 3df102b9~2:src/cinema/kit/lyrics.ts`).

## Approach
1. **Unsung words.** Each theme gets its own unsung ink (`UNSUNG`): opaque and raised on free-floating light themes
   (night, blue, red, fire, gold, film, orb), on a soft dark rim (`UNSUNG_RIM`) like the sung serif's drop shadow;
   raised ink (~0.6) on the paper themes and every panel (slip, scroll, plate, card, tube, tape). The old `dim` field
   is gone from PAL.
2. **Balanced breaks.** The fewest rows (as greedy), broken to even the rows out, preferring phrase ends (`WRAP`).
3. **Hand-offs.** README queue › kit2b's "What's left".

## Landed (shas checked on origin/main)
- **1c16e70d** the unsung words (`UNSUNG`, `UNSUNG_RIM`): before/after frames over all 19 films x both aspects at the
  windows.json moments (u, w): every reviewed washout reads (02 ch3 tiles and gold board, 04 red stage, 06 compass and
  hologram, 07 coda, 09 gold curtain, 10 pale art, 12 dark plates, 13 graph paper, 14 printout, 15 banner, 16 radio, 17
  neon, 18 card backs); No. 19 identical (its needlework ink unchanged). Clip pairs `out/review/mv/{04,13,15}-kit3-{before,after}.mp4`.
- **d591e2e7** the word being sung stands out again (the director's check of 13-kit3 at 3.0 s): its onset flash (the
  chromatic split) is drawn over the unsung ink, and its unswept letters are lifted `CURRENT_LIFT` 0.4 toward the sung
  colour, so a line steps sung > being sung > unsung. Checked at mid-word frames in 02, 04, 13, 15 (before / 1c16e70d / now).

## Check moments
`tools/mvqa/kit3/windows.json` (u = unsung contrast, w = widows, h = hand-offs at 30 fps), times from review-c and
the README queue. `times.py` snaps each u time to the line on screen (first word + 0.15 s).
