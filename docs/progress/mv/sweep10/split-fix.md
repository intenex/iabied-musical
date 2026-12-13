# Split fix (sweep 10, round 10): props that cut a translated string in code

Work list: `out/review/mv10/critic10/split-audit.md` (9 BROKEN, 9 ODD, 1 CANNOT TELL), plus the director's No. 01 flap-board note
(`glyph-audit.md`, No. 01). Branch `mv10-splitfix` (worktree `out/wt-cjkpins`). English is byte-identical: only ja/zh-Hans
table entries changed, plus one code line in No. 13's own section file (`sections/v2.ts › report`, English path unchanged).

Gated head: eb51e9a13 (tsc 0; all 38 film tables valid JSON; `film-strings.mts --missing --lang ja,zh-Hans` over the 11
films: 1 missing in each language, the pre-existing No. 19 "Nobody has built a superintelligence yet." from a stale scan,
0 new; the scan's rewrite of `public/i18n/films/en/where-theres-life.json` reverted). Merged origin/main 50ce054cd first.

Pairs: `out/review/mv10/split/<site>/director-pair.jpg` (main checkout). Tiles left to right: EN | ja before | ja after |
zh-Hans before | zh-Hans after (befores only for the BROKEN sites and No. 01; ODD rows: EN | ja | zh-Hans after).

## The table

| film | site | time | before ja / zh | after ja / zh | why this wording |
|---|---|---|---|---|---|
| 16 alarm | FREON! arc + ribbon (`e-curtain-art.ts:980/990`, split on ASCII `!`) | 210.3 | `フロン！ 奇跡の冷媒` / `氟利昂！神奇制冷剂`: whole string on the arc + a stray `!`, ribbon blank | `フロン! 奇跡の冷媒` / `氟利昂! 神奇制冷剂` | the code draws part 0 + `!`: the arc reads フロン! / 氟利昂!, the ribbon 奇跡の冷媒 / 神奇制冷剂 (the translator's words) |
| 17 ladder | APPLICANTS ALIVE plate + Nixie (`bridge.ts:259`, `lastIndexOf(':')`) | 146.6 | `存命の応募者：{n}` / `在世应聘者：{n}`: plate blank, 7-8 Nixie tubes | `存命の応募者: {n}` / `存活的应聘者: {n}` | the plate keeps the colon as English does; Nixie a lone 0. zh 存活的 reads as the plain stat ("applicants surviving") where 在世 was stiff |
| 09 quiz | Nobel medal, three bands (`br2-medal.ts:111`) | 143.6 | `ノーベル化学賞` / `诺贝尔化学奖`: all in the top band | `ノー ベル · 化学賞` / `诺 贝尔 · 化学奖` | bands = words 0-1 / word 2 / rest: ノーベル (the space between CJK is drawn as nothing) / small `·` / 化学賞: reads as the prize's real name ノーベル化学賞 / 诺贝尔化学奖, the two big bands balanced |
| 18 shut | CARDS UP board (`quarter.ts:503`, split `': '`) | 143.2, 147.5 | `カードを掲げた人：{n}%` / `举牌：{n}%`: all on the name panel, number window blank | `カードを掲げた人: {n}%` / `举牌: {n}%` | translator's words; name panel + 25% / 100% window |
| 18 shut | WE'D RATHER LIVE stands (`d-pics.ts:691`) | 139.3 | `生きたい` / `我们想活下去`: lower band plain red | `私たちは 生きたい` / `我们 想活下去` | two bands; 生きたい and 活下去 are the sung lyric's words (ただ 生きたい / 只要 都想 活下去) |
| 18 shut | SHUT IT DOWN! chant, reveal wide (`d-pics.ts:711`, words 0-1 / rest) | 146.3 | `止めろ！` / `关掉它！`: lower band empty | `今 すぐ 止めろ！` / `现在 就 关掉它！` | the lyric's 止めろ！ / 关掉它！ whole on the lower band, 今すぐ / 现在就 ("right now", a natural protest chant) on the upper; the code needs three words, and a cut inside the lyric word (止め / ろ！) reads broken on one horizontal band. The space inside 今 すぐ shows as a slight gap on the stand (acceptable). `SHARED.chant` is drawn only here |
| 08 stick | knowledge tag + sub (`br2.ts:699`, split `' ('`) | 204.6 | full-width `（`: title is the whole sentence, sub a lone `(` | `かもしれないし、違うかも (ルールを知らないから)` / `也许能，也许不能 (这些规则我们不懂)` | ASCII space + parentheses (the code prepends an ASCII `(`); translator's words |
| 13 try | header PROJECT / WITNESSED BY (`ft-page.ts:546`, `indexOf(':')`) | 7.5 | `案件：すべて`, `立会人：失敗すれば誰もいない` / `项目：一切`, `见证人：要是出错，没有人`: the whole string in the printed label, the pen writes nothing | `案件: すべて`, `立会人: 失敗すれば誰もいない` / `项目: 一切`, `见证人: 要是出错，没有人` | labels 案件 / 立会人 / 项目 / 见证人 printed, the jokes written by the pen; the chorus copy's whole-string draw (`ft-chorus.ts:400`) reads normally with `: ` |
| 13 try | FIRST TRY! hook (`ft-chorus.ts:323`, first space) | 37.8 | `一発勝負！` / `一次成功!`: nothing on "first" | `一発 勝負！` / `一次 成功！` | the lyric's 一発勝負！ / 一次成功！: 一発 / 一次 slam on "first", the rest on "try!"; 9:16 F5 stacks on the space |
| 13 try | typed cause printed twice (`v2.ts:246`, ODD; the one code fix) | 63.0 | `原因：推定原因：緩やかな…` | regex second branch `[^:：]{1,12}?：` (full-width colon only, so no English string can match it): `推定原因：` label + value once | code, film's own section file; English path unchanged |
| 01 easy | monumental flap board, "IT" (`chorus.ts:534`, cell 7; `…` is not on the drum) + the ODD gap row | 59.5, 199.0 | ja `造れば` (cells 0-2) + four blanks + a blank flap on "it" | ja BUILDS `AIを造れば`, IT `必ず`, BUILDS IT (monoRows) `AIを造れば 必ず` | every glyph on the drum (A, I, を, CJK); the row sits in the English cells exactly (6 + gap + 2), no gap, no blank landing: もし誰かが / AIを造れば 必ず / みんな / 死ぬ ("if anyone builds AI, surely everyone dies"): names what "it" is for a lay viewer; 必ず is the board's only addition. zh unchanged (`造出` + gap + `它`: fine, ODD gap left, needs the column code) |
| 04 gohard | dataset tag sub, two halves by word (ODD, zh) | 91.2 | `谁都能上传的数据文件` (upper line only) | `谁都能上传的 数据文件` | two lines as English |
| 05 icecream | packet kcal, number / unit (ODD, zh) | 56.4 | `0千卡` all in the numeral | `{n} 千卡` | 0 big, 千卡 small in the unit slot |
| 19 life | 9:16 caption halves, speak (ODD, ja) | 193.8 | `ここに語り、書き、` / `投票す` | `ここに語り、 書き、投票す` | "write" now over the letter, with the ballot |
| 19 life | 9:16 pub caption (ODD, zh) | 208.7 | `…玩局飞镖` over the table, `开怀大笑` over the board | `此处喝杯啤酒开怀大笑， 玩局飞镖` | darts phrase over the dartboard; 16:9 reads the reordered sentence whole |
| 19 life | 9:16 finds caption (ODD, ja) | 212.5 | `ここに人間らしき` / `営みのさなか` | `ここに見いだす、 人間らしき営みのさなか` | restores "it finds" (見いだす), keeps the sampler's ここに… register; 16:9 shows the new whole sentence |
| 06 nest | 9:16 far note (ODD) | 7.6 | ja `地球からの便り` / `も届かない遠さ`; zh cut "any / message" | `地球からの便りも 届かない遠さ` / `远到地球发的 任何消息都到不了` | each line a whole phrase under 12 characters (no break marks) |
| 07 hopes | BEST IN SHOW rosette (CANNOT TELL) | 64.9 | `最優秀賞` / `全场最佳` | unchanged | FINE: one line, shrunk by `inkText`'s maxW to sit inside the centre button (pair `07-rosette`) |

## ODD rows left

- 01 easy `CHORUS.monoWords` gap in zh-Hans (`造出` then blanks then `它`): the columns are in code (`chorus.ts:534`), the audit's
  `c0 = prevEnd + 1` for solid scripts; ja is solved by the table above.
- 01 easy `V2.quote` zh pieces: left. The read-along shows the lyric `“人类 再过一千年 也飞不上天”` at the same moment; any cut that
  puts 一千 年 on the big pieces 4-5 must reorder the sentence and would contradict the lyric on screen. The current pieces are the
  lyric's words in its order.
- 13 try `v2.ts:246`: fixed (above).

## changed:

Both aspects unless noted. Ranges are film time, from the prop's first frame to its last, generous.

- 16 i-dont-want-to-be-alarmist: ja 207.0–234.6; zh-Hans 207.0–234.6
- 17 ladder-in-the-dark: ja 137.22–153.18; zh-Hans 137.22–153.18
- 09 could-a-superintelligence-do-that: ja 140.5–145.5; zh-Hans 140.5–145.5
- 18 shut-it-down: ja 135.0–157.59; zh-Hans 135.0–157.59
- 08 point-a-stick: ja 202.9–206.8; zh-Hans 202.9–206.8
- 13 first-try: ja 0–179.97 (whole film: the notebook page's header is printed on every shot of the page, the hook in every chorus, the typed reports 56.6–82.2); zh-Hans 0–179.97
- 01 easy-call: ja 57.5–61.0, 197.0–201.0 (the monumental board); zh-Hans none
- 04 go-hard: zh-Hans 90.0–94.0; ja none
- 05 ice-cream: zh-Hans 31.06–94.34, 126.94–169.79 (every shot that can show a sweetener packet's front); ja none
- 19 where-theres-life: ja 190.88–216.72; zh-Hans 190.88–216.72
- 06 correct-nest: ja 9:16 6.4–9.2; zh-Hans 9:16 6.4–9.2 (16:9 draws the note whole on one line: the same glyphs)
- 07 hopes-and-copes: none

## Landing review (Opus, 2026-12-13)

Ticket: `out/review/mv10/critic10/split-review.md` (main checkout). HOLD on one site only: No. 01 ja's flap board
(`BUILDS` / `IT` / `BUILDS IT` = `AIを造れば` / `必ず` / `AIを造れば 必ず`) reads "if anyone builds AI, everyone surely
dies", which misstates the book (it = superintelligence; this film's own table says `それ＝超知能`, No. 18 says nobody gives
up their AI apps). Reword to `それを造れば` / `必ず` / `それを造れば 必ず` (same cells, glyphs already on the drum), or revert
the three entries to main. Every other entry checked by hand against its cut, by 9:16 frames (ja and zh-Hans), and lands.
Ranges that grow: No. 09 140.5–152.0 (the medal hangs in frame to br2's end), No. 01 ja 57.5–78.62, 121.4–138.38,
197.0–218.08 (the monumental board is in ch1's and ch2's call3 pull backs, ch2 has its own mono shot, ch3's call3
re-lands `monoRows`). Hashes: No. 13 English at 60.0 and 70.0 in both aspects equal to main; No. 16 ja 206.9 and No. 18 ja
134.9 equal to main; No. 18 ja 157.69 equal on fresh pages (a second frame on a page differs by up to 2/255 in the sky with
the frames before it: No. 18 is not frame-pure there, pre-existing). Gates: tsc 0; i18n check ja and zh-Hans 1200/1200;
missing scan 1 per language (the old No. 19 label), 0 new; the scan's rewrite of the English No. 19 list reverted.
- Hold resolved at fc99fa5f9 (director's decision): ja easy-call BUILDS / IT / BUILDS IT = それを造れば / 必ず / それを造れば 必ず; ja shut-it-down WE’D RATHER LIVE = ただ 生きたい (the lyric line 39, ただ 生きたい それだけは 同じ…). ja frames 59.9, 213.8 (No. 01) and 139.3 (No. 18), both aspects: whole, no blank cell. Check 1200/1200, missing 0 new. Ticket now READY TO LAND.
