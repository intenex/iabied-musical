# Sweep 10 round 9: ja and zh-Hans on-screen text (language fixer)

Branch `mv10-lang` (worktree `out/wt-mv10-lang`, from origin/main 0042ae09d). Only language tables changed
(`public/i18n/films/{ja,zh-Hans}/*.json`); no layout, section, shared or copy.ts file.

What was read: every film's ja and zh-Hans table, key by key, against the English (a dump of all 19 films);
handoff item 8 (the 17 small language defects) checked against the tables, the last audit reports and the
`note gate` lines in `out/queue/rolling.log`. `tools/i18n/check.ts`: 1197/1197 lines translated in both
languages (3 known short units: and-yet #56, grown #1, go-hard #0, as before).

## Handoff item 8: status on main before this round

Fixed earlier (tables and later reports agree): No. 01 ja 1 YEAR; No. 12 ja 1 MACHINE; No. 04 source line
(both tables carry "src: ... Jul {n}"); No. 07 ja coda art; No. 14 "95"; No. 10 four figures and missing strings;
No. 11 missing strings (stale lists, rescanned); No. 15 ja 18 feet; No. 16 zh 沉 / 这艘船; No. 02 labels (round 5);
No. 05 "re"/"retu" (a false alarm: the code stays English). Still open at the last gates: No. 18 chant, No. 13 zh
hook, No. 12 cartouche (below).

## Per film

### No. 18 Shut It Down (shut-3d)
- ja, 9:16, the chant card (chorus 1 ~52-58, chorus 2 ~104-110, also 11.8-17, 157-172): "ろ！" inked 8 px past the
  456x432 card canvas (`sd-cards-picture.ts` text()). **fixed** by wording: "ろ！" -> "ろ!" (half-width !,
  narrower line, centred inside). zh-Hans same, 7 px: "它！" -> "它!". Typographic compromise (a Latin ! after
  kana/hanzi), noted. Gate: see below.
- ja and zh: four new split keys (HID|DEN, RE|CIPE, SMAR|TER, PUB|LISH) had no entry. **fixed**: ja `keep`,
  zh identity entries, as the table's other split keys. Nothing drawn changes.
- left: zh "SEND ROBOTS, NOT PEOPLE" 前线上该是 机器人，不是人 (correct, matches the placard; a snappier
  派机器人上阵，别派人 is not clearly better). zh "FINE" 没事 beside "8 = FINE" 8颗＝合法: different cards, both read.

changed: ja and zh-Hans, 9:16 (and 16:9, same card): 11.5-18.0, 51.5-68.0, 103.5-120.0, 157.0-174.0 (the chant's DOWN! card).

### No. 13 First Try (try-3d)
- zh-Hans, 16:9, the ransom hook tiles (~35.7-48, 82-95, 149-163): the "！" tile inked 31 px past its 256x320
  tile. **fixed** by wording: "FIRST TRY!" 一次成功！ -> 一次成功! (a half-width ! tile; ransom letters are
  mixed sources anyway). ja 一発勝負！ had no overflow; left.
- left: ja "${n}M" -> {n}百万ドル (stiff accounting style but correct; 億 wording risks width); zh 真刀真枪
  (an earlier reader's native-reader item).

changed: zh-Hans, both aspects: 35.5-49.0, 82.0-95.5, 149.5-164.0 (the hook's ! tile).

### No. 12 The World Doesn't End When You Die (world-3d)
- ja, v2 ~68-80: "NOW WRITTEN, NOT GROWN" 今度は書いた、育てずに -> 今度は 育てずに 書いた, and "NOW CRAFTED,
  NOT GROWN" 今度は作った、育てずに -> 今度は 育てずに 作った (the old order read as a translation). **fixed**.
- ja, View 1's title (cartouche, intro to v2): "MORNING, AFTER YOU" あなたの亡き朝 (ungrammatical) ->
  あなた亡き朝. **fixed** (shorter).
- ja 9:16 br ~211: "FIREWORKS FOR NO ONE" 見る人なき花火 crossed the cartouche's drawn border by 25 px; zh
  没人看的烟花 by 17 px (Nov 21 reports). The slip's column is sized to the column's thickness
  (`cartouche()` drawCol, maxSize = column width x 0.95 in `heroes/wd-print.ts`): CJK ink fills the em where Latin
  caps do not, so a shorter wording does not help. Gate result below; if still failing it is a **code item**
  for the No. 12 builder (a smaller maxSize for CJK in drawCol, 9:16, br 205-215).
- left: ja 畑減る / 陽炎 etc. (print titles in a terse print-series voice, intended).

changed: ja, both aspects: 0-89.4 (View 1's cartouche from the intro through v2; the crafted line in v2 61.5-89.4).

### No. 15 Lead into Gold (gold-3d)
- zh-Hans, the riffle of trials (final, ~196-210.5): "{s} No. {n}" -> "{s} 第{n}首" drew "试验 第3首"
  (trial song 3). **fixed**: 第{n}号 (both keys, "No." and "NO."). ja 第{n}番 is right.

changed: zh-Hans, both aspects: 196.0-210.5.

### No. 14 Prompt Critical (pc-3d)
- zh-Hans, the manual FIG. 3 loop (~117-129): "WATER BOILS" 水烧干 (boils dry) -> 水沸腾, as in Nos. 07 and 12
  and as the physics (steam voids). **fixed**.

changed: zh-Hans, both aspects: 117.0-129.5.

### No. 11 Sable-mini (mini-3d)
- ja, the rack card (~25.4-32): "{n}% OF THE {n} IT TRAINED ON" 訓練に使った{2}基の{1}%: 基 is the counter for
  machines, not chips (the table counts chips with 個 everywhere else). **fixed**: 個.
- left: zh contact-list names shortened (麦克 for Max, 奥马 for Omar, 艾瑞 for Iris): a tight list, readable.

changed: ja, both aspects: 25.0-33.0.

### No. 06 Correct Nest (nest-3d)
- zh-Hans, intro ~14.8 into D: the "prime" note 质数：摆不成 每行一样多的几行 (machine-sounding) ->
  质数：没法 平均分成几排. **fixed** (shorter).

changed: zh-Hans, both aspects: 14.5-22.0.

## Judgement calls left alone (all films)
and-yet HARD CALL zh 说不准; quiz SEALED CASE ja 密閉太郎 / zh 姓名：封死 (the x-ray name-label joke works);
sixteen zh's mix of 想法/念头/思考 for "thought" (each fits its card); sixteen zh "= PROVED" = 证明完成 (fine);
grown zh 研究者 看了 一个小AI的 内部 (plain, readable; a longer wording risks the fit); alarmist zh SINKING 下沉;
FOG?{n} half-width in both (code-like on purpose); earlier native-reader items still open for a human reader:
07 馬刺し, 19's bomb lines, 08 相棒, 03 演化的, 15's classical Chinese, 13 真刀真枪. Names are consistent: ja
セーブル / セーブル・ミニ / ガルバニック, zh Sable / Sable-mini / Galvanic. No. 19 "Nobody has built a
superintelligence yet." is not on main (a stale scan record), so no entry was added.

## Gates (film-audit, `--step 1 --no-sheets`, one at a time, LOAD_CLASS=bulk)
All run on the tables at 5f2817d68 (unchanged since), dev server on 5630, `--step 1 --no-sheets`, both aspects:
- zh-Hans gold-3d: **ok** (13:15-15:38).
- zh-Hans nest-3d: **ok** (-17:20).
- zh-Hans pc-3d: **ok** (-17:55).
- ja mini-3d: **ok** (-18:15).
- ja world-3d: **FAIL 1**, the known one: 見る人なき花火 crosses a drawn border by 25 px in 9:16 (br ~211;
  now reported at `src/cinema/heroes/wd-print.ts:2243`, the deckle/slip drawing next to `SlipOpts`). Not caused by
  this round's edits; a wording can't fix it (see No. 12). **Code item for the No. 12 builder**: still
  `out/review/mv10/critic9/lang/world-ja/world-3d_0211.000.png` (the night print's cartouche, top right).

After the coordinator's note (the load gate's waiting line) the remaining whole-film audits were not started; the
worktree merged origin/main (821bc7b99: the gate's waiting line; nothing the dev server serves changed).
`film-audit.mts` has no time-range option (only `--step`, `--aspects`, `--cheap`, `--no-sheets`), and
`render/qa-fit.ts` (which has `--from/--to`) cannot set `lang`, so no range audit was possible without a code
change. Checked instead by stills (960x540 / 540x960, `out/review/mv10/critic9/lang/`):
- shut-3d ja 9:16 12.9, 16.5, 158.3 and zh-Hans 9:16 16.5: ろ! and 它! sit inside their seat block with margin.
- try-3d zh-Hans 16:9 47.2: the frame showed the lyric caption 一次成功！, not the ransom tiles; the hook tile is
  not verified by eye.
- world-3d zh-Hans 9:16 211: the cartouche is small at this size; the 17 px overflow is not judged by eye.

**Owed whole-film gates** (the release jobs run them anyway, GATE=warn): zh-Hans try-3d (the half-width ! tile:
expect the 31 px overflow gone), ja shut-3d and zh-Hans shut-3d (expect the 7-8 px gone), zh-Hans world-3d
(expect the known 17 px FIREWORKS overflow to remain: code item above).

## Code items for builders
- No. 12 (world): the night cartouche's FIREWORKS FOR NO ONE in CJK crosses its border in 9:16 (ja 25 px, zh 17
  px), br 205-215, `heroes/wd-print.ts` (the slip's column size: CJK ink fills the em). Suggest a smaller max size
  for CJK in that column.
- If the owed gates still flag No. 13 zh's ! tile or No. 18's chant, the fix is in `heroes/ft-chorus.ts` (the
  ransom tile's fit) or `heroes/sd-cards-picture.ts` text() (the card's fit box), not the tables.

Gated head: 5f2817d68 (tables); branch head after the merge and this record: see `git log mv10-lang`.

## RESUME HERE
Done: all 19 tables read; 11 strings fixed in 8 films (06 zh, 11 ja, 12 ja, 13 zh, 14 zh, 15 zh, 18 ja+zh, plus
18's split keys); record written; 5 gates run (4 ok, world ja the known code item). Verified: check.ts, the five
gates, the stills listed. Not verified: the four owed gates above. Next command (one at a time, when the slot is
free): `LOAD_CLASS=bulk nice -n 10 npx tsx tools/i18n/film-audit.mts --lang zh-Hans --video try-3d --aspects
landscape --step 1 --no-sheets --base http://127.0.0.1:<port>`, then shut-3d ja and zh-Hans `--aspects portrait`.
Left, ranked: (1) the owed gates; (2) No. 12 cartouche code item; (3) the native-reader items listed above.

## Missing strings (round 9, after wave 1 landed)

Worktree fast-forwarded to origin/main 231a1de27. `npx tsx tools/i18n/film-strings.mts --missing` (needs Node 22+:
`/opt/homebrew/bin` first on PATH; the nvm default 16 fails on `import.meta.dirname`) listed 2 ja and 6 zh-Hans.
Side effect, as the lander saw: each run rewrites `public/i18n/films/en/{hopes-and-copes,prompt-critical,
shut-it-down,where-theres-life}.json` (room and `via` from the scans); restored with `git checkout` after every run.

- **No. 18 (shut-3d), ja and zh-Hans: `{n} = FINE`** (`copy.ts` › `SHARED.rules.fine`, "8 = FINE"; rules R3, the
  garage: 9:16 band 0 under the shelf, 16:9 in the garage picture). Not really missing: both tables had the exact
  key "8 = FINE", which the page finds, but the report compares the list's `{n}` form. Now the template
  `{n} = FINE` -> `{n}＝合法` in both (was 8個＝合法 / 8颗＝合法: in 9:16 the seat block pressed the 8 against its
  left edge; without 個/颗 the line mirrors the English and reads wider). Stills 85.5 s: ja 9:16, zh-Hans 16:9, en
  9:16 for comparison: fits; the 8 still sits near the block's left edge in 9:16, as the English 8 does (layout,
  not the table). No English beside it.
  changed: ja and zh-Hans, both aspects: 84.0-87.2.
- **No. 04 (gohard-3d), zh-Hans: `{s} THAT STEERS SOMEWHERE THAN ONE`, `THAT STEERS {s}`, `{s} THAT STEERS`,
  `SOMEWHERE {s} WHERE`** (ch3 ~186, the coda card). Scan fragments: the card's four lines (`CHORUS.coda`) each have
  zh entries and draw whole. Added to zh-Hans `keep`, as ja's table has had them. Nothing drawn changes, no still.
  `origin/mv9-04` changes two other zh keys (test's apostrophe, "a library for AI"); no collision.
- **No. 19 (life-3d), ja and zh-Hans: "Nobody has built a superintelligence yet."** (`SHARED.panels.fall.label.lines[1]`).
  Stale: the Nov 6 scan holds it; copy.ts changed it on Nov 9 (b0d3cdb7b) to "Nobody has built a machine smarter
  than all of us yet.", which both tables translate. Not on screen; left. It leaves the report after a rescan:
  `nice -n 10 npx tsx tools/i18n/film-strings.mts --scan --rescan --base http://127.0.0.1:<port> life-3d` (owed;
  it rewrites the en list, a lander's commit).

Checks: `tools/i18n/check.ts ja zh-Hans` 1197/1197 in both (the 3 known short units). `--missing` after the fixes:
only No. 19's stale string in each language.

Gated head (missing strings): bcaa06b19 (tables); this record on top.
