# On-screen words in Japanese (branch i18n-ja)

Tables: `public/i18n/films/ja/<song-id>.json`. Binding terms: `docs/i18n/glossary.md`. How the tables work: `docs/progress/i18n-films.md`.

## RESUME HERE

**Done:** all 19 films, pushed to `origin/i18n-ja`. 3583 strings translated, 158 kept on purpose, 45 code ids skipped, out of 3786. No string that the scans saw drawn is untranslated.

**Next:** merge into the release base with `i18n-films`, audit with `--lang ja`, read the sheets. These tables have never been rendered. Nothing has been read by a native speaker yet.

**To change a table:** edit the JSON directly. A film's own table wins over `_common.json`.

## Conventions

- **Song numbers:** 第N曲, as the site's Japanese says. Nos. 01-09 are written out (第1曲) because `{n}` carries the leading zero. The audit warns "{n} dropped" on those, which is expected.
- **Separators:** ・ for ` · `, ： after a label, 「」 for quotes, 『』 for book titles. A space marks an allowed line break.
- **Big numbers are converted to Japanese units, written out where they never change:** 8.2 billion = 82億, 2.5 billion years = 25億年, 86 billion = 860億, 18 billion billion = 千八百京 (the lyric's word), 300 ft = 百メートル (the lyric's word). A few use the digits with a suffix: `{n}0億` (No. 15's francs, No. 17's `$nB`), `{n}00万` (Nos. 14, 18).
- **Odds:** `1 IN 5` is `{2}分の{1}`.
- **Pre-chorus / chorus / bridge slates:** サビ前 / サビ / Cメロ. Verse numbers are `{n}番`.
- **Words the song sings are taken from its lyric,** so 爪なし, ハズレ, 欲しがってる, セーフ / アウト, ちょっぴり, 一発勝負, かじ取り and the rest match the read-along.

## Choices a native reader may want to look at first

- **No. 01:**
  - The monumental board reads もし 誰かが / 造れば … / みんな / 死ぬ. もし fills IF's cells; IT had to be non-empty, so it's an ellipsis.
  - EASY CALL is 答えは簡単, HARD CALL 答えは難しい (not in the glossary).
  - The cover is むかし / むかし, and the storybook drop cap is む.
- **No. 02:** the cards' `NO` is 無 over 爪 / 殻 / 毒, because the lines stack NO first and 爪なし would read backwards. `OBJECTION` is 異議あり.
- **No. 03:** the code joke is `function 知能() {`, and the grep searches for "脅し". The typed line ONCE UPON A TIM stays Latin because the verse is about letters turning into numbers.
- **No. 05:** the capsule machine is 進化ガチャ. KNOW / CARE is 知る / 構う. A+ is ◎.
- **No. 07:**
  - Every hope opens きっと.
  - The stamp `NO` is 却下.
  - GLUE is 馬刺し, because the lyric sings it (a pot labelled horse sashimi, on purpose).
  - GRANTED is 成就.
  - Hotdogs are 腸詰, to fit the ledger's column.
- **No. 09:** the X-ray's "SEALED, C." is 密閉太郎. The paper is 毎朝否定新聞. HELLO is もしもし.
- **No. 12:** the print series is 電線七景 (after the 八景 tradition), with 其のN, publisher 電線屋 and HEAT HAZE as 陽炎. Latin plate names and the star atlas's Latin stay, with Japanese glosses beside them, as the English has.
- **No. 15:** headings use katakana okurigana (王ノ布告, 死ノ舞踏) in place of the English's VV and Towne. Captions stay in plain modern Japanese. MAKE HASTE SLOWLY is 急がば回れ.
- **No. 16:** TEENY-TONE is チョッピリトーン. THE TRANQUIL is 平穏座. KNOCK-OUT stays as ノックアウト燃料, which keeps the pun.
- **No. 18:** the chant splits 止 / め / ろ！ across SHUT / IT / DOWN!.
- **No. 19:** the Bayeux idiom "HERE..." is ここに…, in a light classical voice. The officer's NO is 否.

## Puns rewritten

- RE-ADMIT ONE stays literal (再乗船券).
- "All the news we doubt" becomes 疑わしい / ニュースを全部.
- "VIEWS OF THE SAME WIRE" becomes 電線七景.
- "SEALED, C." becomes a patient called 密閉太郎.
- Ice Cream's "Sound made-up?" sticker back is 架空.
- `IT WENT / HARD` becomes こいつは / ガチだ.

## For the film code (tables can't fix these)

- **No. 01, set cells:** EVERYONE and DIES (cells 1-9, 10-13) leave a gap, みんな      死ぬ. DEPARTURES and `· THE FUTURE` do the same. The padded header `EASY CALL` sits about two cells left of centre.
- **No. 07, hero type:** `OH,`, `US,`, `RUN`, `PLANTS!`, `BUT`, `WAY`, `THAT`, `DO!`, `THEN`, `PETS,`, `CATS!`, `TAKE`, `SPACE!` are the English clock's words on the proposition card. They're in `keep` so the gate passes, and the card stays English until `filmLine` is wired in (`i18n-films.md` › Film code). `copeNo` needs its fix there too.
- **No. 11, timing keys:** `V2.money.notes[].word` (`crypto`, `lobbyist`, `freelance`) are looked up in the timing table (`v2-money.ts:238`). They must never be translated, so they're in `keep`.
- **No. 15, drop caps:** the table has three keys that aren't in the English list: `T` → 昔, `F` → 五, `L` → 鉛. They're the drop caps (`textCap`, `initial`), and the body text starts after them. Without them the page opens on a Latin initial.
- **No. 19, sampler:** the alphabet row stays Latin, per `i18n-films.md`.

## Skipped: code ids, not words

- **and-yet:** `tiger`, `tools`, `scorpion`, `stamp`, `redwood`, `bacteria`, `cascade`, `flask`, `atom`, `medicine`, `rocket`, `wheat`, `wheel`, `dam`, `hive`, `houses`, `smallpox`, `eradicated`, `whale`, `wiring`, `human`, `growth`, `hand`, `forecasts`
- **shut-it-down:** `ANY|ONE`, `ANY|WHERE`, `EVERY|ONE`, `EVERY|WHERE`, `TREA|TY`, `PROM|ISE`, `CARE|FUL`, `IM|ME|DI|ATE`, `RE|LEASE`, `SOM|BER|LY`, `WRIT|TEN`, `LET|TER`, `PAU|SED`
- **sixteen-hours:** `capability`
- **where-theres-life:** `PINT`, `UP`, `THEM`, `line{n}`, `act`, `title`, `sub`

Also in `keep`, as layout artefacts that can't appear in Japanese: `nce` (No. 01), `He` (No. 02), `{s} THAT STEERS...` (No. 04), `ATTENTION. {s}` and `SHAPE ✓` (No. 10), `PAU`, `SED` (No. 18), `US ALL · {s}`, `planned. {s}` (No. 16).
