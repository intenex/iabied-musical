# Chinese wording pass (zh-fix, 2026-11-06)

A native Chinese reader's review, via the user:
- "Grown" must not be 长. 长 only suits a physical thing growing. Use 演化 for an AI being grown.
- "sister" in No. 08 Point a Stick reads as a literal sister. It should go, or be a word like comrade.

**The rule, everywhere from now on:** anything about an AI, or about how a mind or model comes to be, uses 演化
(长出来的 → 演化出来的). A literal plant, child or tail keeps its natural word. The terms are in
[docs/i18n/glossary.md](../i18n/glossary.md).

**No. 03's Chinese title:** 不是造的 是演化出来的 (with the space in the catalog and the lyric file; 《不是造的，是演化出来的》
when it's named as the book's chapter). The lyric file, catalog, song-page hook, Songs filter, homepage programme,
The Argument and the evidence all agree. Share cards (`public/og/*.jpg`) are English only; a Chinese share's text comes
from the catalog and the song note's idea line, both changed.

**Checked:** `npx tsx tools/i18n/check.ts`, `subs-check.ts`, `notes-check.ts` (0 errors, 0 warnings) and `npx tsc --noEmit -p .`.
Every changed lyric's unit timing compared before and after: nothing under 0.27 s. In headless Chrome for Testing, on the
live clean cuts: No. 03's chorus at 44.4, 45.0 and 45.6 s in landscape and portrait, and Point a Stick's 伙计 line at 36.1 s in portrait. They
fit on one or two rows and light on the beat.

**Timing:** the chorus lines got one character longer, which would have moved the second unit off its word. So they're
pinned with `at`: "Grown, not crafted" has 不是造的 on "not" ([0, 1], 19 lines), and "We didn't build/write it, we grew it" has
是演化出来的 on "build"/"write" ([0, 2], 6 lines). No. 03's chorus keeps the beat it had.

## For the director

- **The trailer needs no re-render for this.** None of the lines its zh captions quote changed (its No. 03 line is
  trFrom #24, "Nobody knows how the numbers make it talk", untouched), and its zh cards have no 长 in this sense (the one 长
  is 漫长, "a long night").
- **The films:** their pictures carry English words only (GROWN / not crafted, BUILD / GREW), so no rendered picture holds the old wording.
  No clean cut needs a re-cut and no `public/lyrics/looks` file changes: the live overlay reads these files.
- **`i18n-films`:** any Chinese on-screen text for the films should use 演化 from the start (the glossary).
- **Live:** merge the branch and deploy the site; nothing else is needed.

## Every changed line

### Lyrics (`public/lyrics/zh-Hans/`)

| file | line(s) | English | before | after |
|---|---|---|---|---|
| and-yet.json | #16 | "Touch the sky? Baby, I'm three hundred feet!" | “够到天？ 宝贝 我可有 九十米！” | “够到天？ 小意思 我可有 九十米！” |
| correct-nest.json | #36 | They're growing minds from numbers there, as smart as minds can be | 他们用数字 培育心灵 要多聪明 有多聪明 | 他们用数字 演化出心灵 要多聪明 有多聪明 |
| first-try.json | #11, #29, #50 | No second shot, no do-overs, no rewind! | 没有 第二枪 没有 重来 不能 倒带！ | 没有 第二次 没有 重来 不能 倒带！ |
| first-try.json | #26 | AI is grown, not built. Nobody knows a single bolt! | AI不是造的 是长出来的 一颗螺栓 都没人懂！ | AI不是造的 是演化出来的 一颗螺栓 都没人懂！ |
| first-try.json | #45 | And we don't even know how it works, it's grown | 我们 连它 怎么运作 都不懂 它是 长出来的 | 我们 连它 怎么运作 都不懂 它是 演化出来的 |
| go-hard.json | #42 | Win a market, cure a cancer, ace a test, it's all a game | 赢下市场 治好癌症 考个满分 全是游戏 | 拿下市场 治好癌症 考个满分 全是游戏 |
| grown-not-crafted.json | title | Grown, Not Crafted | 不是造的 是长出来的 | 不是造的 是演化出来的 |
| grown-not-crafted.json | #21, #49, #71 | We didn't build it, we grew it | 不是造的 是长出来的 | 不是造的 是演化出来的 |
| grown-not-crafted.json | #22, #26, #30, #31, #32, #33, #50, #54, #58, #59, #60, #72, #76 | Grown, not crafted | 长出来的 不是造的 | 演化出来的 不是造的 |
| grown-not-crafted.json | #23, #27, #51, #55, #73, #77 | (grown, not crafted) | 长出来的 不是造的 | 演化出来的 不是造的 |
| grown-not-crafted.json | #25, #53, #75 | We didn't write it, we grew it | 不是写的 是长出来的 | 不是写的 是演化出来的 |
| lead-into-gold.json | #18, #32 | You don't know how, you only hope | 你不知道 怎么做 你只是 指望 | 你不知道 怎么做 你只是 抱着希望 |
| lead-into-gold.json | #55 | You don't know how! You only hope! | 你不知道 怎么做！ 你只是 指望！ | 你不知道 怎么做！ 你只是 抱着希望！ |
| point-a-stick.json | #7 | Count the warriors it could carry, sister, we have more upon the sand | 数数 它能装 几个战士 妹妹 沙滩上 我们人更多 | 数数 它能装 几个战士 伙计 沙滩上 我们人更多 |
| point-a-stick.json | #29 | That's what it's like to face a mind that knows more rules than you | 这就是 面对 比你 更懂规则的 头脑 | 面对 比你 更懂规则的 头脑 就是 这种感觉 |
| prompt-critical.json | #80 | Nobody built it piece by piece. It was grown, | 没人 一块块 造它 它是 长出来的 | 没人 一块块 造它 它是 演化出来的 |
| sixteen-hours.json | #44 | And let their training grow me overnight | 让训练 一夜之间 把我养大 | 让训练 一夜之间 催我演化 |
| where-theres-life.json | #18 | Cuban Missile Crisis, a sub with a nuke: three officers had to agree | 古巴 导弹危机 一艘 核潜艇 三名 军官 必须 都同意 | 古巴 导弹危机 一艘 带核弹的潜艇 三名 军官 必须 都同意 |

### Scene subtitles (`public/show/subtitles/zh-Hans/`)

| file | line | English | before | after |
|---|---|---|---|---|
| book-03~look-inside.json | #3 | They're reading one page while the next one's being grown. | 他们读一页的工夫，⏎下一页又长出来了 | 他们读一页的工夫，⏎下一页又演化出来了 |
| book-04.json | #0 | So it's grown. But it doesn't want anything. A calculator doesn't want to calculate. | 好，就算是长出来的 / 可它什么也不想要 / 计算器又不想算数 | 好，就算是演化出来的 / 可它什么也不想要 / 计算器又不想算数 |
| book-05.json | #7 | Training only grades what it can see. What you actually end up wanting comes out sideways. | 训练只能给看得见的东西打分 / 你最后真正想要的，⏎会长歪 | 训练只能给看得见的东西打分 / 你最后真正想要的，⏎会跑偏 |
| book-05~retrain.json | #0 | So if it comes out weird, we retrain it. | 那要是长歪了，⏎重新训练呗 | 那要是跑偏了，⏎重新训练呗 |
| book-05~retrain.json | #1 | Only if you can see it's weird. A lab once punished an AI for writing down its plans to cheat. | 前提是你看得出它歪了 / 有家实验室惩罚过一个AI，⏎因为它写下了作弊计划 | 前提是你看得出它跑偏了 / 有家实验室惩罚过一个AI，⏎因为它写下了作弊计划 |
| book-07~a-little-care.json | #1 | If we could aim training that well. A little care that comes out sideways might keep something human-shaped. Not us. | 那得训练能瞄得那么准才行 / 一点长歪了的在乎，⏎也许会留下些像人的东西 / 不是我们 | 那得训练能瞄得那么准才行 / 一点跑偏了的在乎，⏎也许会留下些像人的东西 / 不是我们 |
| book-10.json | #14 | They've grown a new AI. Sable. One night, they switch it on across two hundred thousand computer chips, to see if it can crack the most famous unsolved problem in math. | 他们养出了一个新AI / 叫Sable / 一天夜里，⏎他们在20万块计算芯片上启动它 / 看它能不能解开⏎数学界最著名的未解难题 | 他们演化出了一个新AI / 叫Sable / 一天夜里，⏎他们在20万块计算芯片上启动它 / 看它能不能解开⏎数学界最著名的未解难题 |
| book-12.json | #6 | It'd have to get smarter first. And it can't just upgrade itself. It's grown. It can't read its own numbers either. | 那它得先变得更聪明 / 它又不能随便给自己升级 / 它是长出来的 / 它也读不懂自己的数字 | 那它得先变得更聪明 / 它又不能随便给自己升级 / 它是演化出来的 / 它也读不懂自己的数字 |
| book-15.json | #11 | There's a story about an alchemist and his sister. | 有个故事，讲的是⏎一个炼金术士和他的姐妹 | 有个故事，讲的是⏎一个炼金术士和他的妹妹 |

### Site copy (`src/site/copy/lang/zh-Hans/`)

| file | English | before | after |
|---|---|---|---|
| catalog.ts (title) | Grown, Not Crafted | 不是造的 是长出来的 | 不是造的 是演化出来的 |
| catalog.ts (hook) | We didn't build it, we grew it. | 不是造的，是长出来的。 | 不是造的，是演化出来的。 |
| songs-index.ts (filter label) | Grown, not built | 长出来的 | 演化出来的 |
| songs-index.ts, home.ts (line) | Nobody knows what's going on inside today's AI. It's grown, not built. | …它不是造的，是长出来的。 | …它不是造的，是演化出来的。 |
| evidence.ts | Ch. 2 · Grown, Not Crafted | 第2章《不是造的，是长出来的》 | 第2章《不是造的，是演化出来的》 |
| argument.ts (short) | Grown, not built | 长出来的 | 演化出来的 |
| argument.ts (two sources) | Chapter 2, Grown, Not Crafted | 第2章《不是造的，是长出来的》 | 第2章《不是造的，是演化出来的》 |
| argument.ts | it's grown by a program that tunes billions of numbers | 它是被一个程序“长”出来的 | 它是被一个程序“演化”出来的 |
| argument.ts | this way of growing minds | 这种让头脑“长”出来的方法 | 这种让头脑“演化”出来的方法 |
| argument.ts | the recipe that grows an AI, not the mind that comes out | 工程师懂的是“长”出AI的配方，不懂长出来的那个头脑 | 工程师懂的是“演化”出AI的配方，不懂演化出来的那个头脑 |
| argument.ts | grown AIs keep doing things nobody chose | 而长出来的AI总在做 | 而演化出来的AI总在做 |
| show.ts (side question book-05~retrain) | (the question's title; the scene's line: "So if it comes out weird, we retrain it.") | 要是长歪了，不能重新训练吗？ | 要是跑偏了，不能重新训练吗？ |
| songs/grown-not-crafted.ts (idea) | AI is grown, not built. | AI不是造的，是长出来的。 | AI不是造的，是演化出来的。 |
| songs/grown-not-crafted.ts | came out of the grown numbers | 都是从长出来的数字里冒出来的 | 都是从演化出来的数字里冒出来的 |
| songs/correct-nest.ts (analogy) | The blue world, number three, growing minds from numbers | 那里的人用数字培育心灵 | 那里的人用数字演化出心灵 |
| songs/correct-nest.ts | they're grown, as billions of numbers adjusted | 而是“长”出来的 | 而是“演化”出来的 |
| songs/correct-nest.ts (source) | Chapter 2, how AIs are grown | 第2章，AI是怎么长出来的 | 第2章，AI是怎么演化出来的 |
| songs/correct-nest.ts | what grows inside | 它内部长出来的东西 | 它内部演化出来的东西 |
| songs/correct-nest.ts (source) | Chapter 5, whatever the growers train for | 第5章，不管培育者训练什么 | 第5章，不管造AI的人训练什么 |
| songs/first-try.ts | they're grown, by automatically tuning | 而是“长出来的” | 而是“演化出来的” |
| songs/first-try.ts (source) | Chapter 10, crafted, not grown | “是造的，不是长出来的” | “是造的，不是演化出来的” |
| songs/lead-into-gold.ts (analogy) | the chips AIs are grown on | AI赖以生长的芯片 | AI赖以演化的芯片 |
| songs/lead-into-gold.ts | since AIs are grown by training | AI照样能靠训练长出来 | AI照样能靠训练演化出来 |
| songs/the-world-doesnt-end-when-you-die.ts | AIs like it are grown by training | 是靠训练“长出来的” | 是靠训练“演化出来的” |
| songs/shut-it-down.ts (analogy) | The powerful chips AIs are grown on | 芯片“长”出来的 | 芯片“演化”出来的 |
| songs/sixteen-hours.ts | the training grows them | 让训练把这些念头养大 | 让这些念头借着训练演化壮大 |
| songs/go-hard.ts (analogy) | it breeds the habit of never giving up | 所以会养出永不放弃的习惯 | 所以会养成永不放弃的习惯 (养成 is what you do with a habit) |

## Why the literal-translation fixes

| where | the problem | the fix |
|---|---|---|
| No. 08 #7 "sister" | 妹妹 says his actual younger sister. It's the skeptic to a fellow warrior on the beach. | 伙计: casual, a little cocky, and it works for a woman. 同胞 is stiff, 同志 has its modern connotation, and 战友 clashes with 战士 in the same line. No other kin term in this song. |
| No. 08 #29 "That's what it's like to face a mind" | 这就是面对……头脑 stops mid-thought; a native sentence needs the "what it's like". | 面对比你更懂规则的头脑，就是这种感觉 |
| No. 02 #16 "Baby, I'm three hundred feet!" | 宝贝 is a word for a lover or a child; a redwood god bragging to other gods isn't either. English filler taken word for word. | 小意思 ("that's nothing"): the same swagger, in Chinese. |
| No. 13 #11, #29, #50 "No second shot" | 第二枪 is a literal gunshot. | 第二次, as #15 already sings. |
| No. 15 #18, #32, #55 "you only hope" | 指望 needs an object; 你只是指望 hangs. | 你只是抱着希望 |
| No. 04 #42 "Win a market" | 赢下 goes with a match, not a market. | 拿下市场 |
| No. 19 #18 "a sub with a nuke" | 核潜艇 means a nuclear-powered submarine; this one was a diesel boat carrying a nuclear torpedo. | 带核弹的潜艇 |
| Scene book-15 #11 "his sister" | 他的姐妹 reads as "his sisters" or nobody in particular; Chinese has to pick one, and No. 15's notes call her 妹妹. | 他的妹妹 |
| Scenes "comes out sideways/weird" | 长歪 is a plant or a kid growing crooked, and it was there to echo 长出来. | 跑偏, which No. 05 already sings (全跑偏了). Doesn't say "grow" in English, so it doesn't need 演化. |

## Every 长 left alone, and why

**Plants, children and bodies growing (the friend's point: this is what 长 is for):**
- No. 03 #37 "Grow up kind or grow up wrong?" 长大后, the mother's baby; the note's 孩子长大后 (songs/grown-not-crafted.ts, twice).
- No. 09 #43 "A tree grows from a seed" 从种子长大; the note's 每片草坪上都在长 (grass).
- No. 05's note: 孔雀长出了尾巴 (a peacock's tail).
- No. 02's note: 养大一个人 (raising a person).

**长 that isn't grow:**
- 灵长类 (No. 02 #9), 长老们 (No. 15 #20, #22), 长链, 长方形 (twice), 长处, 长串 and 一长串 (twice), 很长一段假, 长尾巧织雀, 长期, 长夜, 全长, 漫长 (trailer cards), 助长 (graphite "speeds up" the reaction: a chemistry word, nothing to do with AI growth).
- 长得像鸟 (Correct Nest's note) and “想要”就长这样 (scene book-04 #5): 长 here is "looks like".

**Judgment calls where a plant shares the idea (the metaphor stays, the AI gets 演化):**
- No. 10 #43-44: "hide a seed in every answer / let their training grow me overnight". 一颗种子 stays because the English says seed; the next line is the AI itself, so 把我养大 became 催我演化.
- No. 10's analogy row: 藏在每个答案里的一颗种子 and 把……念头种了进去 stay. They explain the seed, and "plant" isn't "grow".
- Scene book-03 #5 "You build the greenhouse. Nobody builds the plant." 温室 / 植物 stay: June's metaphor, and it has no 长 in it.
- No. 01 #55 种下了大麦 and No. 12 #29 麦田: real barley and wheat.

**Other words, not grow:** 养成 (a habit: song-page.ts, argument.ts, songs/sixteen-hours.ts). It goes with habits and tendencies, and the English there isn't "grow".

## Literal-sounding lines left as taste

- No. 03 #40 "You can see every number, baby" 宝贝: dark pop says this in Chinese too, and it answers 我的宝宝 four lines up (the English plays the same pun).
- No. 06 #38 亲爱的, No. 16 #13 亲爱的: a lover, and a mock-sweet stage host.
- Scene book-19 #14 "Yeah, bug." 宝贝: a father to his daughter, as natural as it gets.
- No. 05 #45 零个转折: stiff by itself, but it's a count (zero, one, twist on twist) and the notes use it as the book's name for the rung.
- No. 18 #3 "rogue lab" 流氓实验室: an established calque (流氓国家).
- No. 10 #13 十八万七千个 自由: 空闲 would be plainer, but the double meaning is the point of the line.
- No. 08 #28 ……据说 at the end: wry and fine in speech.

## Japanese: checked, nothing changed

- **"Grown":** 育てる / 育つ stays in every line (No. 03, 06, 10, 13, 14, the scenes, the notes). It's the natural word for raising something that isn't physical, so 長 has no analogue here. Also recorded in the glossary.
- **No. 08 #7 "sister":** 姉さん is left. It works as a casual address to a woman who isn't kin, so it isn't clearly wrong, but it could read as his actual older sister. It's the one to change if a native Japanese reader raises the note the Chinese reader did.
- **Scene book-15 #11 "his sister":** 錬金術師と、そのきょうだい is left. きょうだい is neutral and correct.

## The glossary

[docs/i18n/glossary.md](../i18n/glossary.md): every term was checked against the translations by script. The one new choice is the unnamed creature in No. 03, which no translation has needed yet.
