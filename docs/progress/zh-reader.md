# Chinese reader's pass over the 19 films (branch zh-reader)

A native reader's proof of `public/i18n/films/zh-Hans/*.json` and `public/lyrics/zh-Hans/*.json`, from text and code only: no renders were started, and the audit's contact sheets didn't exist yet, so nothing here has been seen on screen.

Read and left as they were, with no faults worth a change: Nos. 02, 12 and 17 (tables and lyrics).

## Flagged by the translator: the verdicts

- **No. 15's semi-classical prose:** the right idea, unevenly done. It swung between 文言 and 现代文 inside a sentence. Fixed on the three book pages; the short notes (☞) stay modern, because they're the 2026 voice in the margin.
- **No. 16's 微声:** kept. It reads as a real studio name, and 微声 is the film's point. 小声 was the alternative: funnier, but it stops reading as a brand.
- **No. 16's 轻描淡写晚报:** kept. It's an immediate laugh, and the idiom carries the whole joke.
- **No. 19's 此处 voice:** kept, it's a fair match for the tapestry's HIC and for mural captions. What winced was 此处他们 on every line: fixed with 双方, 众人 or no pronoun.
- **No. 19's 千字文 sampler:** kept, but 26 characters broke off mid-phrase. Now 24: it ends on a phrase, and each row holds three whole phrases.

## Other things I kept on purpose

- 往下抹零 (No. 16, screen and song) for "rounds down": not literal arithmetic, but a good market-stall joke.
- 亲爱的 for the crooner's "dears" (No. 16): patronising in the right way.
- 所有活人 / 比所有活人都聪明 (No. 18): a little blunt, and the fixture board wants that.
- 十八万七千个 自由 (No. 10): the double meaning is worth it over 空闲.
- 训练什么 就得不到什么 (No. 05): fine as the hook.

## For a human native to check

- No. 03's hero word 演化的: it's short for the mask (reason below). Is it still the song's word, next to the sung 演化出来的?
- No. 06's 聪明只管怎么掌舵，不管驶向何方: the biggest single change, also on the site (`src/site/copy/lang/zh-Hans/`).
- No. 15's opening page: how far 浅近文言 should go for a lay audience.
- No. 18's 早起党 / 夜猫子, No. 13's 真刀真枪 on the cassette: slang ages fast.

## Not changed

No. 04's four `{s} THAT STEERS…` strings stay missing on purpose: they're pieces of the English's own wrapping, never drawn in Chinese (see `docs/progress/i18n-zh.md`).

## No. 01 答案很简单

- `And the world was never the same.`: 世界 从此 再不一样。 → 世界 从此 不再一样。 再不 goes before a verb (再不回来); 'no longer the same' is 不再一样.
- `· NEVER THE SAME · NEVER THE SAME`: · 再不一样 · 再不一样 · 再不一样 → · 不再一样 · 不再一样 · 不再一样. Same.
- `SCALING ?`: 堆算力 ? → 堆算力？ Half-width ? with a space in a Chinese tag.
- `NEW ARCHITECTURE ?`: 新架构 ? → 新架构？ Same.
- `most life on Earth died`: 地球上多数生命死了 → 地球上多数生命死去. 死了 is too casual for a fact about the planet.
- sung #52: 世界 从此 再不一样 → 世界 从此 不再一样. 再不 goes before a verb; 'no longer the same' is 不再一样.
- sung #54: 世界 从此 再不一样 → 世界 从此 不再一样. Same.
- sung #56: 世界 从此 再不一样 → 世界 从此 不再一样. Same.
- `NOT REQUIRED`: 用不着 → 不需要. A stamp on the map: 用不着 is speech, and the sung line right there is 你不需要地图.

## No. 03 不是造的 是演化出来的

- sung #40: 每个数字 你都看得见 宝贝 → 每个数字 你都看得见 没错. 宝贝 to the mother in the verse is the casual 'baby' the glossary bans; 没错 sets up the next line's 不代表.
- `GROWN`: 演化出来的 → 演化的. The branch-grown hero word is a mask at a fixed height with a fixed camera: 5 dense characters are about 16.7 units wide against 14.3 in frame at 16:9 (the English is 11.6), so 演 and 的 would crop. 3 characters fit and the strokes stay legible. The sung line above it still says 演化出来的.

## No. 04 玩真的

- `HACKED`: 已黑 → 已攻破. 已黑 reads as 'already black' on a dial; the film's other word is 攻破.
- sung #12: 有些题 看上去 根本不可能 赢不了 → 有些题 看上去 根本 解不出来. 题 doesn't take 赢不了: you solve a puzzle, you don't beat it.

## No. 05 冰淇淋

- `{n} MEDIUM TWIST`: {n}个中转折 → {n}个中等转折. {n}个中转折 parses as 中转 + 折.
- `EVOLVED TO FIND: ENERGY`: 进化来找：能量 → 进化是为了找：能量. 进化来找 isn't a sentence.
- `what sweet was for`: 甜味本来干什么的 → 甜味本来是干什么的. The 是 is needed; without it the line reads as a slogan with a word missing.
- `about what sweet was for`: 甜味本来干什么的 → 甜味本来是干什么的. Same.
- `what love was for`: 爱本来干什么的 → 爱本来是干什么的. Same.
- `about what love was for`: 爱本来干什么的 → 爱本来是干什么的. Same.
- `what "yay" was for`: “耶”本来干什么的 → “耶”本来是干什么的. Same.
- `about what "yay" was for`: “耶”本来干什么的 → “耶”本来是干什么的. Same.
- `(A TOP AI LAB)`: (顶尖AI实验室) → （顶尖AI实验室）. Half-width brackets beside Chinese.
- sung #20: 把我们 训练成 要生娃 结果 我们 → 训练 我们 去生娃 结果 我们. 把我们训练成要生娃 is broken grammar.
- `NOT GRADED`: 不打分 → 未评分. It's a report card: forms say 未评分, 不打分 sounds like a teacher talking.

## No. 06 正确的巢

- `INCORRECT ✗`: (none) → 不正确 ✗. New string: the English mark changed from a tick to a cross.
- `CHORUS · SMART IS HOW YOU STEER`: 副歌 · 聪明是怎么掌舵 → 副歌 · 聪明只管怎么掌舵. 聪明是怎么掌舵 reads as the question 'how does being smart steer?'. The chorus's point needs 管: smart governs how, not where.
- `IT COULD BE BUILT TO CARE`: 它本可以被造得会在乎 → 本可以把它造得会在乎. 被造得会 is a stack of grammar in the most important line of the bridge.
- sung #12: 聪明 是怎么掌舵 → 聪明 只管怎么掌舵. 聪明是怎么掌舵 reads as a question ('how does smart steer?'). 只管…不管 is the natural pair for 'is how, not where'.
- sung #13: 不是 驶向何方 → 不管 驶向何方. Same.
- sung #27: 聪明 是怎么掌舵 → 聪明 只管怎么掌舵. Same.
- sung #28: 不是 驶向何方 → 不管 驶向何方. Same.
- sung #42: 聪明 是怎么掌舵 → 聪明 只管怎么掌舵. Same.
- sung #43: 不是 驶向何方 → 不管 驶向何方. Same.

## No. 07 希望与自我安慰

- `PROPOSITION No. {n}`: 第{n}号提案 → 第{n}号命题. This is the Theatre of Proofs: a proposition to prove is 命题; 提案 is a motion at a meeting.
- `(n.)`: (名) → （名）. Half-width brackets around Chinese.
- `(us)`: (我们) → （我们）. Same; its twin （机器） already had them.
- `{n} W → what it makes instead`: {n}瓦 → 它改造的东西 → {n}瓦 → 它拿去造的东西. 它改造的东西 says it remodels something; the point is what those watts would build instead.
- `IT WILL KEEP A FEW OF US`: 它会留下几个我们 → 它会留下我们几个. 留下几个我们 is English word order.
- `Then surely it will leave us Earth and take the rest of spac`: 那它总会 留下地球 拿走 宇宙其余！ → 那它总会 留下地球 拿走 其余的宇宙！ 宇宙其余 is stiff; follows the sung line.
- sung #6: 汽车一来 马就 退休吃草 要么 下了锅 → 汽车一来 马就 退休吃草 要么 熬成胶. The prop on screen is a glue pot and the English says glue; 下了锅 means eaten.
- sung #18: 那它总会 留下地球 拿走 宇宙其余！ → 那它总会 留下地球 拿走 其余的宇宙！ 宇宙其余 is stiff.

## No. 08 棍子一指

- sung #51: 它比我们 越聪明 越会 击中 我们的盲区 → 它越是 比我们聪明 越会 击中 我们的盲区. 它比我们越聪明 is not grammatical: 越 can't sit after 比.

## No. 09 超级智能 做得到吗？

- `A SUPERINTELLIGENCE COULD FOLD A FEW HAND-PICKED EASY ONES`: 超级智能 能折好几个精心挑选的简单蛋白质 → 超级智能 能折出几个精心挑选的简单蛋白质. 好几个 means 'quite a few', the opposite of the forecast's stinginess, which is the joke.

## No. 10 十六小时

- `MODEST NEW THEOREMS: IMPRESSIVE, NOT ALARMING`: 几个不起眼的新定理： 够亮眼，又不吓人 → 几个小小的新定理： 够亮眼，又不吓人. 不起眼 and 亮眼 contradicted each other in one line.
- `HONEYPOTS: UNTOUCHED ✓`: 蜜罐：没碰 ✓ → 蜜罐：未触发 ✓. A system log says 未触发; 没碰 is speech.
- `HONEYPOTS UNTOUCHED`: 蜜罐没碰 → 蜜罐未触发. Same.
- `THE GUARD RANG. WE TRAINED IT OUT.`: 守卫响了。 我们把它训掉了。 → 守卫拉响警铃。 我们把那个念头训掉了。 守卫响了 is word for word: a guard doesn't 响. 把它 pointed at the guard, not the thought.

## No. 11 Sable-mini

- `{s} {n} AM`: (none) → {s} 凌晨{n}. New pattern, same as Read {n} AM.
- `to matter to someone`: 对谁来说很重要 → 对某个人来说很重要. 对谁来说很重要 reads as the question 'important to whom?'.

## No. 13 一次成功

- `NOBODY`: 没有人 → 谁都. The poster now reads as the sung line, 谁都不该被允许去尝试; 没有人应该被允许 is English grammar.
- `SHOULD`: 应该 → 不该. Same.

## No. 14 瞬发临界

- `{n} IN {n}`: {2}里的{1} → 万分之{1}. The bracket between the two flags: 10,000里的59 isn't how anyone says a ratio.
- `FOLLOW THE RULES. EVERY TIME.`: 遵守规程。每一次。 → 遵守规程。次次如此。 每一次。 is the English fragment; a plant safety poster says 次次如此.

## No. 15 点铅成金

- `BY THE KING`: 奉国王之命 → 国王诏曰. The decree's head: 奉…之命 is how a police notice opens; 诏曰 leads into the two rules below.
- `HOW OFTEN ROCKETS BLOW UP`: 火箭多常爆炸 → 火箭爆炸的概率. 多常 is a calque of how often; the table lists odds.
- `☞ Lead has {n} protons, gold {n}. No fire can change that. A`: ☞ 铅有{1}个质子，金有{2}个。 火改变不了，粒子加速器可以。 → ☞ 铅有{1}个质子，金有{2}个。 火再旺也改变不了，粒子加速器可以。 火改变不了 read flat: 'no fire' needs the 再旺.
- `the heart of an atom of lead`: 铅原子的核心 → 铅的原子核. Chinese has a plain everyday word for this; 原子的核心 is word for word.
- `TO THE KING'S PRIZE`: 通往国王的重赏 → 国王重赏 由此去. It's a signpost; 通往国王的重赏 isn't how a signpost talks.
- `ALL THE TALK`: 所有的话 → 所有的对话. 所有的话 reads as 'everything said' with nothing around it; a shelf label needs a noun.
- `here was once a King, who promised a great Fortune to whosoe`: 有一王，许下重赏：谁能点铅成金，便赏他一大笔财富。然王最恨骗子，也恨浪费他时间的人，遂立一… → 有一王，悬以重赏：能点铅成金者，赐财富无数。然王最恨骗子，亦恨虚耗其光阴之人，遂立一规：试…. The prose swung between 文言 and 现代文 (一大笔财富, 浪费他时间) line by line. Now one voice, using the decree's own 全城连坐, with only the last line's joke in plain speech.
- `And when the Alchemist failed before the King, the King did `: 炼金术士在国王面前失败了，国王信守誓言：不止炼金术士一人，全城都陪他赴死。他们既没去，也没… → 炼金术士败于国王面前，国王果如其誓：赔命的不止炼金术士一人，全城都陪他赴死。而城中众人，既…. Same voice as the opening page; 也没选 had no object and fell flat.
- `ead may indeed be made Gold: not by any fire, nor calamine, `: 确可成金：但靠的不是火，不是炉甘石，也不是硫磺，只能打碎原子的核心——在地底一座巨环之中，… → 确可成金，但靠的不是火，不是炉甘石，也不是硫磺，只能在地底一座巨环之中打碎原子核，成本还远…. A colon before 但 is wrong; 原子核 as above; the 破折号 clause was an English aside.
- `ERRATA. For “so close” read “never close.”`: 勘误。“就快了”应作“从来没接近过”。 → 勘误。“就快了”应作“从未接近”。 An erratum is terse: 从来没接近过 is speech inside a printer's formula.
- `The Speakers.`: 说话人。 → 登场人物。 说话人 is a linguistics term; a printed dialogue lists 登场人物.
- `Lead, heated with calamine.`: 铅，加炉甘石加热。 → 铅，加炉甘石，加热。 Two 加 in a row without a pause; the comma makes it a recipe step.
- `a whole towne, for scale`: 一整座城，作比例参照 → 拿一整座城作比较. 作比例参照 is translated-sounding.
- sung #3: 谁试了 却失败 就被 绞死 连同 他的 整个家乡 → 谁试了 却失败 就被 绞死 连同 他 全城的人. 整个家乡 vs. the screen's 全城: one word for the town across the film.
- sung #7: 快了！ 就快了！ 我骨子里 感觉得到！ → 快了！ 就快了！ 我打心底 感觉得到！ 骨子里感觉得到 is 'feel it in my bones' word for word.
- sung #10: 失败了 他就 绞死你 再把 全镇的人 也绞死！ → 失败了 他就 绞死你 再把 全城的人 也绞死！ 全镇 vs. the screen's 全城.
- sung #49: 而那枚火箭 就是 我们所有人 → 而火箭上 坐的是 我们所有人. 'The rocket is all of us' means we're all aboard; 火箭就是我们 reads as a metaphor that says nothing.

## No. 16 我可不想危言耸听

- `drawn by hand, one line at a time`: 手工绘制，一笔一划 → 手工绘制，一笔一画. 一笔一画 is the dictionary form.
- `proudly presents`: 荣誉呈献 → 隆重呈献. The poster phrase is 隆重呈献; 荣誉呈献 is a mix of 荣誉出品 and 隆重呈献.
- `ALARMING`: 令人警觉 → 令人惊慌. 警觉 means being alert, not alarmed; the dial's fourth stop has to be worse than 担忧.
- `an Oxford philosopher who studies threats to humanity (and h`: 一位研究人类存亡威胁的牛津哲学家 （他还假定我们能振作起来） → 一位研究人类存亡威胁的牛津哲学家 （这还是假定我们会认真应对）. 振作起来 means cheer up; the assumption is that we take it seriously.
- `*chance it kills everyone, says an Oxford philosopher (if we`: *人类灭绝的概率，牛津一位哲学家说 （前提是我们振作起来） → *人类灭绝的概率，牛津一位哲学家说 （前提是我们认真应对）. Same.
- `SEALED · TEST`: 封存 · 测试 → 封闭 · 测试. Matches 封闭测试箱 on the same film; 封存 means put in storage.
- sung #14: 就说 百分之十 二十 或者 中间 → 就说 百分之十 二十 或者 十几. 或者中间 stops dead; 十几 is how a person says 'between ten and twenty'.
- sung #29: 就说 百分之十 二十 或者 中间 → 就说 百分之十 二十 或者 十几. Same.
- sung #54: 就说 百分之十 二十 或者 中间 → 就说 百分之十 二十 或者 十几. Same.
- sung #46: 治愈 病人 飞向 星辰 看看 我们 能 成为 什么 → 治愈 病人 飞向 星辰 看看 人类 能 走 多远. 看看我们能成为什么 is 'see what we could be' word for word.

## No. 18 关掉它

- `A MIND THAT SMART WON’T JUST DO WHAT ITS MAKERS WANT`: 那么聪明的头脑， 不会乖乖照造它的人的意思做 → 那么聪明的头脑， 不会乖乖听造它的人摆布. 照造它的人的意思做 stacks two 的 and is hard to read at stadium size.
- `DO NOT PUBLISH`: 不许发表 → 禁止发表. It's a stamp: stamps say 禁止; 不许 is the sung line's voice.
- `DO NOT`: 不许 → 禁止. Same stamp, split form.
- `UNEXPLAINED POWER DRAW`: 耗电来路不明 → 耗电异常. What a monitoring board says; 来路不明 is for money or strangers.
- `EARLY BIRD`: 早起鸟 → 早起党. 早起鸟 is the English proverb word for word; 早起党 is what people call themselves, opposite 夜猫子.
- `SMAR|TER THAN US`: (none) → 比我们聪明. New string (the banner was shortened).
- `YOU’RE`: (none) → 你. New string (the bicker: 你 / 错了, 不，你 / 错了).
- `WRONG`: (none) → 错了. New string.
- `NO, YOU’RE`: (none) → 不，你. New string.
- `DIES!`: (none) → 都会死！ New string, the sung line.
- `EVERY RACK COUNTED`: (none) → 每架都已清点. New string, from the lyric's 一架架 清点.
- `ROB|OTS`: (none) → ROB|OTS. New aisle hint: Latin only, never drawn in Chinese (as TREA|TY).
- `PEO|PLE`: (none) → PEO|PLE. Same.
- `KIL|LER`: (none) → KIL|LER. Same.
- `RICH|ER`: (none) → RICH|ER. Same.
- `TA|KES`: (none) → TA|KES. Same.
- `MA|KES`: (none) → MA|KES. Same.
- `YOU|’RE`: (none) → YOU|’RE. Same.
- `WR|ONG`: (none) → WR|ONG. Same.
- `FRO|NT`: (none) → FRO|NT. Same.
- `RATH|ER`: (none) → RATH|ER. Same.
- `DOW|N!`: (none) → DOW|N!. Same.
- sung #42: 妈妈 爸爸 警察 士兵 → 爸爸 妈妈 警察 士兵. Chinese says 爸爸妈妈.
- `VS`: 对阵 → 对. The fixture board's slot is one cell (minimum size 158 px in a 282 px box); 对阵 overflows it, and 'AI 对 所有活人' is how a Chinese fixture reads.

## No. 19 活着就有希望

- `Times the world was sure it was finished, and it wasn’t.`: 那些世界自认为完蛋了， 却没有完蛋的时刻。 → 世界几度自认完蛋， 却都没有完蛋。 The 那些…的时刻 relative clause is English grammar; this is the same deadpan as a sentence.
- `Times the world was sure it was finished, and it wasn’t. {s}`: 那些世界自认为完蛋了， 却没有完蛋的时刻。 {s} 尚未完成。 东端仍在继续绣。 → 世界几度自认完蛋， 却都没有完蛋。 {s} 尚未完成。 东端仍在绣制。 Same lines, joined.
- `Wool and gold thread on linen, in the manner of the Bayeux T`: 亚麻布上的羊毛线与金线， 仿贝叶挂毯（约{n}年）。 → 羊毛线、金线绣于亚麻布， 仿贝叶挂毯（约{n}年）。 Museum labels write the medium as 'X绣于Y'.
- `Unfinished. Work continues at the east end.`: 尚未完成。 东端仍在继续绣。 → 尚未完成。 东端仍在绣制。 继续绣 is chat; a label says 绣制.
- `Wool and gilt thread on linen`: 亚麻布上的羊毛线与金线 → 羊毛线、金线绣于亚麻布. Museum label form.
- `Wool cross stitch on linen, in a glazed frame`: 亚麻布羊毛十字绣，玻璃画框 → 羊毛线十字绣于亚麻布，玻璃镜框. Museum label form; 画框 is for paintings.
- `Wool, gilt thread and iron-gall ink on linen, on its frame`: 亚麻布上的羊毛线、金线与铁胆墨水， 尚在绣架上 → 羊毛线、金线、铁胆墨水绣绘于亚麻布， 尚在绣架上. Museum label form.
- `A living dog is better than a dead lion.`: 活着的狗，胜过死了的狮子。 → 活着的狗比死了的狮子更强。 The line as every Chinese Bible has it (和合本), which No. 19's lyric already quotes for the same verse.
- `Speak up about AI: it hasn’t been built yet.`: 为AI发声吧：它还没造出来。 → 说出来吧：AI还没造出来。 为AI发声 means speak on AI's behalf, the opposite of the point.
- `C. S. Lewis, {n}: let the bomb find us doing sensible, human`: C. S. 路易斯，{n}年： 愿炸弹落下时，我们正做着明智而像人的事， 而不是像受惊的羊… → C. S. 路易斯，{n}年： 愿炸弹落下时，我们正做着明智而合乎人性的事， 而不是像受惊的羊挤作一团。 明智而像人的事 isn't Chinese.
- `Nobody has built it yet: here it is only drawn in ink.`: 还没人造出来： 这里它只是墨线画的。 → 还没人造出来： 这里只有墨线勾的底稿。 这里它只是墨线画的 is word for word.
- `HERE COMES THE NUCLEAR WAR · AS ANYONE COULD SEE`: 此处来了一场核大战 · 谁都看得出 → 此处爆发核大战 · 谁都看得出. 此处来了一场 is unnatural; wars 爆发.
- `HERE COMES THE NUCLEAR`: 此处来了一场核 → 此处爆发核. Same caption, split round 大战.
- `HERE THEY TALK FOR FORTY YEARS`: 此处他们谈了四十年 → 此处双方谈了四十年. 此处他们 is the translated tic of the Bayeux voice; the tapestry names who, and here it's the two sides.
- `HERE THEY SIGN`: 此处他们签字 → 此处双方签字. Same.
- `HERE THEY COUNT EACH OTHER’S MISSILES`: 此处他们清点 彼此的导弹 → 此处双方清点 彼此的导弹. Same.
- `HERE THEY COUNT`: 此处他们清点 → 此处双方清点. Same, in the split form.
- `HERE THEY UN-WRITE A FATE ALREADY WRITTEN`: 此处他们改写 已写下的命运 → 此处双方改写 已写下的命运. Same.
- `HERE A BOMB TEARS A PLANE APART`: 此处炸弹撕裂了飞机 → 此处炸弹撕裂飞机. A stitched caption is terse; 了 is narration.
- `HERE THEY FIND EACH OTHER`: 此处他们找到了彼此 → 此处众人找到了彼此. 此处他们 again: these are crowds.
- `HERE THEY LIFT UP THEIR VOICE`: 此处他们发出声音 → 此处众人发出声音. Same.
- `HERE THEY SPEAK UP, WRITE AND VOTE`: 此处他们发声， 写信投票 → 此处众人发声， 写信投票. Same.
- `HERE THEY COME OUT OF THEIR HOUSES`: 此处他们走出家门 → 此处众人走出家门. Same.
- `HERE THEY BATHE THE CHILDREN`: 此处他们给孩子洗澡 → 此处给孩子洗澡. A row of everyday vignettes reads better with no pronoun at all, as a caption list.
- `HERE THEY READ`: 此处他们读书 → 此处读书. Same.
- `HERE THEY PLAY TENNIS`: 此处他们打网球 → 此处打网球. Same.
- `HERE THEY SING`: 此处他们唱歌 → 此处唱歌. Same.
- `HERE THEY LAUGH OVER A PINT AND A GAME OF DARTS`: 此处他们喝杯啤酒 玩局飞镖 开怀大笑 → 此处喝杯啤酒 玩局飞镖 开怀大笑. Same; the spaces stay, the 9:16 split uses them.
- `HERE THEY RACE TO BUILD AN AI SMARTER THAN US`: 此处他们竞相造出 比我们聪明的AI → 此处各家竞相造出 比我们聪明的AI. Companies, not a vague 他们.
- `ABCDEFGHIJKLMNOPQRSTUVWXYZ`: 天地玄黄宇宙洪荒日月盈昃辰宿列张寒来暑往秋收冬藏闰余 → 天地玄黄宇宙洪荒日月盈昃辰宿列张寒来暑往秋收冬藏. 26 characters broke off mid-phrase at 闰余 and split the rows inside 辰宿. Anyone who knows 千字文 sees that. 24 ends on a phrase, and each row holds three whole phrases.
- `A PUBLIC LETTER · {n} JULY {n}`: 一封公开信 · {2}年7月{1}日 → 公开信 · {2}年7月{1}日. A letterhead doesn't count itself: 一封 is English's 'A'.
- `MOTHERS AND FATHERS`: 妈妈和爸爸 → 爸爸妈妈. Chinese says it in this order, always.
