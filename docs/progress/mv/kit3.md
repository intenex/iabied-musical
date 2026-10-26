# mv-kit3: the read-along's unsung words, balanced line breaks, panel hand-offs (round 3, windows 3-4)

The director's grant: `src/cinema/kit/lyrics.ts` and check scripts under `tools/mvqa/kit3/`. Worktree `out/wt-mv-kit3`
(branch `next-mv-kit3`, dev server :5297).

## RESUME HERE
- **Landed on main:** 1c16e70d the unsung words (UNSUNG); d591e2e7 the word being sung lifted (CURRENT_LIFT); 023ff607
  balanced line breaks (WRAP); 7d846aa5 the opt-in `LyricLook.goneBy` (for No. 01's intro cut at 7.2: mv-01s sets it).
- **WIP (step 3, panel hand-offs):** not applied to lyrics.ts yet; the patch is `tools/mvqa/kit3/step3-patch.py` on
  `origin/next-mv-kit3` (`python3 tools/mvqa/kit3/step3-patch.py src/cinema/kit/lyrics.ts`): panel lines held to the
  successor's drawn appear + FIRED_HANDOFF, sticky clearFirst, handsAt = drawn appear, 9:16 STACK_GAP (+0.25 em).
- **Next:** apply it, tsc, shoot the `h` windows before/after (`KIT3_S=<scratch> KINDS=h bash tools/mvqa/kit3/shoot.sh
  <ver> andyet-3d mini-3d pc-3d gold-3d alarm-3d ladder-3d shut-3d life-3d`, then cmp.py), check no empty panel frame at
  18 184.1, 15 38.48, 19 45.06, 11 42.96 and the 9:16 stacks at 02 158.4, 16 82.0/120.7; controls 07/13 identical; land.

## Approach
1. **Unsung words.** Each theme gets its own unsung ink (`UNSUNG`): opaque and raised on free-floating light themes
   (night, blue, red, fire, gold, film, orb), on a soft dark rim (`UNSUNG_RIM`) like the sung serif's drop shadow;
   raised ink (~0.6) on the paper themes and every panel (slip, scroll, plate, card, tube, tape). The old `dim` field
   is gone from PAL.
2. **Balanced breaks.** The fewest rows (as greedy), broken to even the rows out, preferring phrase ends (`WRAP`).
3. **Hand-offs.** README queue › kit2b's "What's left".

## Landed (shas checked on origin/main)
- **023ff607** balanced line breaks (`WRAP`, `WRAP_LEAN`, `wrapStarts`): replayed over every sung line of all 19 films in
  both aspects (`wraps.mts` dump + `wrapsim.py`): one-word rows 173 -> 3 (the 3 left: lines too narrow for any other
  break, 11's ticker and "ANOTHER YEAR PASSES.", 19's "You have cancer."); costs tuned on that set (plain 0.62, clause
  0.05, lean 0.25, lone 0.5); frames at every `w` moment (10, 12, 13 P, 14, 15, 17, 18); qa-fit clean (15 5-8 L, 14 94-101 P).
- **7d846aa5** `LyricLook.goneBy` (opt-in; tested on 01's intro with 7.2 via a temporary patch: gone at the cut).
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
