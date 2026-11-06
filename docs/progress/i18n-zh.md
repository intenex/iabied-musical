# The films' on-screen words in Chinese (branch i18n-zh)

The tables are `public/i18n/films/zh-Hans/<song>.json`. The rules are in `docs/i18n/glossary.md`; the mechanics are in `docs/i18n-add-a-language.md`.

## RESUME HERE
All 19 films are translated. The final pass ran against the scanned English lists on `origin/i18n-films` (the room data, the new keys, and a consistency read across films).

Nothing has been checked in a render: the audit's sheets are the next step, and they belong to i18n-films.

To change or add a word, edit the film's JSON by its key. The English lists change order, so never work by position.

## Conventions

| English | Chinese | Note |
|---|---|---|
| No. 07 (a song) | 第07首 | a plaque or trial stays 第{n}号 or {n}号 |
| continued in No. 12 | 下接第12首 | |
| EASY CALL / HARD CALL | 答案很简单 / 说不准 | the verdict chips; from the lyric's 答案很简单 and 我说不准 |
| UNDERSTOOD | 看懂的 | No. 03's joke, repeated in Nos. 12, 13, 14 |
| PLATE, FIG. | 图版, 图 | |
| the separator · | " · " | the Chinese middle dot with spaces, never ・ (that one reads as Japanese) |
| pre-chorus, chorus, verse, bridge | 导歌, 副歌, 主歌, 桥段 | |
| sparks (No. 14) | 火花 | safe / gone = 安全 / 完蛋, from the lyric |
| HERE … (No. 19, the Bayeux voice) | 此处… | a deadpan museum voice |
| the printed book (No. 15) | semi-classical prose | the ☞ reader's notes stay in plain modern Chinese, so a lay viewer follows the mapping to AI |

## Puns and jokes rewritten

**No. 01**
- FORK, DETOUR and the other towns became 岔口, 绕道, 哪边走, 回头弯, 绕远路, 没捷径, 九曲, 这边？
- A DREAM became 托梦.
- NO REFUNDS · PLAY RESPONSIBLY became 概不退款 · 理性购彩, the real slogan on Chinese lottery tickets.
- The bonus row PB became 蓝, after the blue ball in China's own lottery.

**No. 02**
- INVENTORY became 家当清单.
- `art` and `icon` ids are mapped to themselves. It's harmless now that copy.ts lookups match exactly.

**No. 03**
- The newsletter line became 订阅我们的公众号.
- The grep searches for "勒索".
- `function 智能() {`
- The English typed line and its letters (Once upon a ti, m, b, 15 14 3) stay Latin, because the joke is predicting the next letter.

**No. 04**
- WHO'S REAL? and IMPOSTOR? became 谁是真的？ and 有内鬼？
- AGENTS IN ON THE HEIST became 入伙的智能体.
- The drawer letter W became X, for 想 (xiǎng).

**No. 05**
- THE WISH THAT BACKFIRED became 许愿翻车记.
- THE EVIL CEO became 邪恶总裁.

**No. 06**
- The double word RIGHT became 对, with ¹ 说得对 and ² 做得对. 对 carries both senses, so the footnotes still work.

**No. 07**
- Lowtechnia and Hightechistan became 低科技尼亚 and 高科技斯坦.
- THE DEBUNKER became 打假人.

**No. 09**
- The Morning Naysayer became 唱衰晨报.
- All the news / we doubt became 所有新闻 / 我们怀疑.
- ANSWERED INSTANTLY became 秒答.
- The X-ray's patient label "SEALED, C." became 姓名：封死.

**No. 10**
- PRIORITY: HYPE became 优先级：炒作.

**No. 11**
- we should hang out sometime! became 改天一起吃饭啊！
- You were added to a group became 你被拉进了一个群.
- BANK OF SMALL FAVOURS became 小恩小惠银行.

**No. 12**
- At the sign of the wire became 电线堂, an old printer's hall name.
- The series is 同一根电线诸景.
- GENERALIZING became 举一反三.

**No. 15**
- MAKE HASTE SLOWLY became 欲速则不达.
- Drop capitals are re-split (T + "here was once" became 昔 + 有一王…).

**No. 16**
- THE TRANQUIL became 安宁大戏院.
- TEENY-TONE became 微声.
- THE EVENING UNDERSTATEMENT became 轻描淡写晚报.
- Bless This House became 家宅平安.

**No. 18**
- WATCHED / UNWATCHED became 有人盯 / 没人盯, from the lyric's 没人盯着.

**No. 19**
- The sampler's alphabet became the first 24 characters of 千字文 (天地玄黄…), which end on a phrase. That is what a Chinese sampler would stitch, and it fills the same two rows.

## Numbers written into the translation

If copy.ts changes one of these figures, change the table too. `{n}` can't carry them, because the Chinese unit is different.

| Film | Key | Chinese |
|---|---|---|
| 01 | {n} BILLION YEARS AGO | 25亿年前 |
| 01 | ≈ {n} BILLION PEOPLE… | 82亿 |
| 01 | {n} BILLION NEURONS… | 860亿 |
| 02 | {n} FT | 90米 (as the lyric sings it) |
| 02 | PLAYING FOR {n} BILLION YEARS | 35亿年 |
| 09 | VOL. LXI | 第61卷 |
| 13 | $813M, $327M, $110M, $610M | 亿美元 |
| 13 | {n} BILLION BILLION | 一千八百亿亿 |
| 15 | over {n} billion Swiss francs | 40亿 |
| 16 | VOL. LXXI | 第71卷 |
| 17 | $10B to $19,531.25T | 亿 and 万亿 |
| 18 | {n}–{n} MILLION MOBILIZED | 6000万–8000万 |

`{n} MILLION YEARS AGO` in No. 14 is `{n}00万年前`, which works for its values 1, 2 and 3.

## Left in Latin on purpose (`keep`)

- **Letters that are the point:** No. 03's letters and base pairs, the typewriter, the code on the canyon walls and in the corpus.
- **Fine print that is its own joke:** the Latin on No. 12's plates and atlas, with Chinese glosses beside them. No. 13's banderoles (ANNO MC, PRIMO CONATU). No. 10's German Riemann page, with Chinese captions under it.
- **Serials and notation:** hex bytes, file names (No. 11), formulas, Roman star-chart numerals, SM serials, LP-132, Rx-style ids, SFO.
- **Names:** Sable, Mink, Galvanic, Hugging Face, OpenAI, METR, Anthropic, AlphaFold, ChatGPT, GPT-3, @Truth_Terminal, the URL IfAnyoneBuildsIt.com/act.
- **No. 18's SEC, ROW and SEAT:** the shader's glyph atlas holds only those letters.

## Not translated

- **No. 07's lyric-clock words:** OH, US, RUN, PLANTS! BUT WAY THAT DO! THEN PETS, CATS! TAKE SPACE! These are drawn word by word from the English clock. i18n-films is fixing them at the source, so the whole line gets translated.
- **Debug strings and ids:** He (typed partial, No. 02), nce (drop-cap remainder, No. 01), Gg (font measure, No. 15), PAU and SED, ANY|ONE and the other aisle splits (No. 18), PINT, UP and THEM, line1, act, title and sub (No. 19), and SM serials.
- **Four line-wrap fragments in No. 04's closing card** (`{s} THAT STEERS SOMEWHERE THAN ONE`, `THAT STEERS {s}`, `{s} THAT STEERS`, `SOMEWHERE {s} WHERE`): pieces of the English's own wrapping, which mean nothing alone. The card's four lines translate before they wrap, so these never get drawn in Chinese.
- **The other `{s}` patterns** are filled, though most never fire: their parts come from copy.ts already translated. A few join with a half-width colon or dot, such as 图版二. 诏书. The audit's sheets will show them.

## Words the English lists miss

These are drawn at draw time but sit in fields that `NOT_WORDS` skips (`key`, `file`, `src`, `source`, `id`), so the tables add them by hand:
- No. 04: the dictionary card's `src` lines, `file: DATASET…`, `source`
- No. 05: `key: TRAIN`, `source`
- No. 11: `file: FILE…`, `id: CASE 0214`, `source`
- No. 12: `key: EACH STEP UP`
- No. 13: `source`
- No. 14: `key: ONE DIAL…`
- No. 15: `A_TOWN.key`, `wishes.key`

## To check in a render

Read in the code only, not seen on screen.

- **No. 01:** the monumental board's fixed cells (`monoWords`, and `everyone` at cell 1 with `dies` at cell 10) leave gaps around the shorter Chinese words.
- **No. 03:** the branch-grown GROWN mask is 演化的 (`docs/progress/zh-reader.md`): 演化出来的 was five dense characters, too wide for the fixed camera.
- **No. 18:** the card-stunt words (`standWords`) set letters around aisles using Latin splits, and they have to read at seat-grid resolution.
- **No. 19:** stitched captions and the cross-stitch sampler in CJK at their stitch resolution.
- **Any `split(' ')` film** (34 places, such as No. 01's storybook pages): spaces in a Chinese line mark the inked units, and may draw as gaps.
