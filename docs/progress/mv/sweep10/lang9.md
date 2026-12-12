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
(results filled in below as they land)

## RESUME HERE
