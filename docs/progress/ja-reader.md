# Japanese reader's pass over the 19 films (branch ja-reader)

Read every string in `public/i18n/films/ja/` against the English and `copy.ts`, and every line in `public/lyrics/ja/`. Only No. 13 had audit sheets (`out/i18n/audit/ja/try-3d/`); those were read too, and no fault came from them. No other film has been seen rendered in Japanese, so room was checked in the drawing code, not on screen.

The translator's work held up: most films needed a handful of changes. Only faults are listed here.

## RESUME HERE

**Done:** all 19 films and all lyrics. `npx tsx tools/i18n/check.ts ja` passes (the 3 short units it lists were there before). `film-strings.mts --missing --lang ja` reports 0.

**Next:** merge `ja-reader` to main, and re-render the films that changed. When audits exist for the others, read the sheets for the items under "Check on screen".

## The translator's flags: decisions

| Film | Item | Decision |
|---|---|---|
| 01 | The board: もし 誰かが / 造れば … / みんな / 死ぬ | Keep. It reads as the title with a dramatic pause. |
| 02 | 無 over 爪 / 殻 / 毒 | Keep. It reads as 無爪, terse and clean; 爪なし would stack backwards. |
| 07 | The pot labelled 馬刺し | Keep. No Japanese idiom sends horses to the glue factory, and the lyric's 馬刺し gets the laugh. 膠 on the pot is accurate, but it wouldn't match the read-along and many won't know it. The brush in a pot of sashimi is odd, but funny. |
| 07 | 腸詰 for hotdogs | Keep. It's old-fashioned, which suits the Victorian ledger. ソーセージ or ホットドッグ would overflow the column (`inkText` has no `maxW` there). |
| 08 | 姉さん | **Changed to 相棒.** A Japanese reader takes 姉さん as a literal elder sister, and 姐さん would be a yakuza or bar address. 相棒 has the same four morae, no kin and no rank. |
| 15 | Katakana headings (王ノ布告, 死ノ舞踏) | Keep. They read as Meiji official prose, and the body text stays modern. No changes in this film. |
| 19 | ここに… | Keep. Two endings were modern among classical ones, and both are fixed below. |

## Changes

**No. 01**
- `WHEN DOES NOT MATTER`: 「いつ」は関係ない. いつかは関係ない read as "someday doesn't matter".
- `lift: ⅓…`: 計算表の ⅓しか 出ない. 計算表の約束の⅓ was word for word.
- `O₂ · NEW WASTE GAS`: 新しい排ガス. 廃棄ガス isn't the word.
- `MEGA DRAW`: ジャンボ宝くじ, what a Japanese lottery calls itself.
- `GOOD LUCK!`: 当たりますように, which now sets up the stamp 当たりません.
- `ALL ROADS → THE SEA`: すべての道は海に通ず, keeping the "all roads lead to Rome" echo.
- `ODDS OF THE JACKPOT`: 1等, as on the rest of the ticket.

**No. 02**
- Sung かじ取り is now 舵取り, as in the film, Nos. 06 and 12, and the glossary. The subtitle and the song notes changed with it.

**No. 03**
- Lyric #34: プリントを 抱えた 母親. 印刷を抱えた isn't Japanese.

**No. 04**
- `THAT MADE THEM`: （彼らの生みの親）. The nameplate joins `THE LAB` + this, so it read 研究所彼らを造った, backwards and run together. `THE LAB` must stay 研究所, because it's also a label on its own.

**No. 05**
- KNOW / CARE: 知識 / 関心, with notes 甘さの目的, 恋の目的, 「わーい」の目的. 構う + 〜を isn't idiomatic, and 気にする is too wide for the card (`ic-knowcare.ts`).

**No. 06**
- New string: `INCORRECT ✗`.

**No. 07**
- 惑星の大きさは 実際の質量に比例, for a caption that didn't parse.
- 同じひとかけら. ひとかけ is for garlic.
- `not kept`: 用済み, as sung.
- 両国が存続する前提. 存続し続ける is redundant.
- `TOO BUSY IN SPACE`: 構ってこない. 構わない read as "I don't mind".

**No. 08**
- Lyric #7: 相棒 (above). The glossary is updated.
- `COMPUTER`: マシン, as sung. 計算機 reads as a calculator.

**No. 10**
- 見張りが鐘を鳴らした. A guard can't 鳴る.
- ひとかけら, as in No. 07.

**No. 11**
- ＋ロビイスト. ＋ロビー reads as a hotel lobby.
- ＋仮想通貨, as sung and elsewhere in the film.
- New pattern: `{s} {n} AM`.

**No. 12**
- `TO CELLS WHAT AIRPLANES ARE TO BIRDS`: 鳥から飛行機へ。 細胞から、これへ。 The に対する version was translationese.

**No. 13**
- Failure reports: 緩やかな燃料漏れ, 着地と誤認. じわじわ and 勘違い were the wrong register for a report.
- The tape: 録り直し. 撮り直し is for cameras.

**No. 14**
- The teakettle quote as sung: やかん並みに.
- ブレーキを踏む.
- ランプは真実を告げていた. 本当を告げた isn't Japanese.

**No. 16**
- Quotes as sung: 安全そのもの, こっちが安全, やかん並みに.
- The poster: ほんの / ちょっぴり / AIが / みんなを殺すかも. Without かも it stated the killing as fact.
- `A TEENY CHANCE`: ちょっぴりの確率で, so it reads in order above "AIがみんなを殺す".

**No. 18**
- New strings: the bicker (そっちが / 間違い / いや、そっちが), the finish banner 人より賢い, 死ぬ！, ラックを全部数える.
- The aisle-split marks (`ROB|OTS`…) go in `keep`, like the existing ones.

**No. 19**
- `HERE TWO BOMBS END A WAR`: ここに 爆弾二発落ち、 戦終わる. The caption: 二発の原爆が投下され、第二次大戦は終わった. "The bombs ended the war" is a charged framing in Japan; this gives the sequence and keeps the fact.
- 声を上ぐ, よく生く, for classical endings among classical ones.
- `A prayer…`: AIの危険を訴えた人々. AIを警告した is ungrammatical.
- `marches`: デモ行進. 行進 alone sounds like a school parade.
- The treaty line: 各国が「誰も造らない」と合意する道は、まだある.

## Check on screen

These got longer than the room the scan measured. The code shrinks or centres them, but nobody has seen them:
- No. 01: 当たりますように (22 px centred on the ticket), ジャンボ宝くじ.
- No. 04: （彼らの生みの親） on the map and the nameplate.
- No. 16: みんなを殺すかも on the poster.

## For a human native

- No. 07's 馬刺し pot.
- No. 19's two bomb lines.
- 相棒 in No. 08.
