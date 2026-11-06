/**
 * zh-Hans: the programme note of src/site/copy/songs/lead-into-gold.ts (format: src/i18n/notes.ts).
 * Footnotes are keyed by their English words; analogy rows follow the English order. Anything left out stays English.
 */
import type { SongNoteTr } from '../../../../../i18n/notes.ts';

export default {
  idea: "觉得接近，不等于真的接近。",
  why: "AI公司谈论安全，就像当年炼金术士谈论金子：满是信心十足的口号（它会热爱真理、它会乖乖听话、AI的问题交给AI来修），却拿不出一份别人能检验的设计。许多科学都是从瞎猜起步的，只要付出代价的只有猜的人自己，那也无妨；可在这里，就像国王的规矩一样，一个人失败，全镇的人都要陪葬，而这个镇，就是所有人。",
  analogy: [
    { inSong: "每试一个配方，铅就看起来更像金子一点", inAI: "造AI的人手里有能出结果的配方，却没有解释其中道理的理论，所以他们会觉得接近了，其实并没有。" },
    { inSong: "国王把失败者的整个家乡一起绞死", inAI: "只要有一家AI公司搞砸，所有人都得买单，包括几十亿从没选择参与这场赌局的人。" },
    { inSong: "“我不去，别人也会去！”", inAI: "AI公司的逻辑是：自己要是停下来，就会有某个更不谨慎的对手赢下这场竞赛。" },
    { inSong: "把药剂锁起来，拦下每一个炼金术士，连他自己也算在内", inAI: "书里的提议：叫停每一家AI公司，而不只是竞争对手；还要把AI赖以演化的芯片置于监管之下。" },
    { inSong: "四号火箭，载着一位母亲的孩子", inAI: "这枚火箭就是我们所有人：人人都在上面，而造它的人却说不出它为什么不会炸。" },
  ],
  notes: {
    // "Whoever tries and fails, he hangs, and their whole hometown with them."
    "their whole hometown with them": {
      gloss: "这首歌讲的故事，是书里的一则寓言，发生在一座从未存在过的小镇。这一章点明的要害是：科学正是靠那些只拿自己冒险的大胆乐观者，才一步步学到东西；可一旦失败会害死那些从没自愿参与的人，事情就不一样了；要是失败会害死所有人，那就更不一样了。",
      book: "第11章，开篇的寓言／乐观的发明家们",
    },
    // "I'm close! I'm so close! I can feel it in my bones!"
    "I'm so close": {
      gloss: "他的证据只有颜色：和炉甘石（一种锌矿石）一起加热，铅看上去有点像黄铜；和硫磺一起熬（书里还加了陈年尿液），表面会泛起一层黄色的光泽。可铅的原子核里有82个质子，金只有79个；而任何加热、任何化学药剂都碰不到原子核。所以，看起来再像金子，也算不上半点进展。",
      book: "第11章，开篇的寓言",
    },
    // "If I don't go, then someone will!"
    "someone will": {
      gloss: "这是竞赛的逻辑，几乎一字不差地取自那则寓言：我要是不去试，就会有本事更差、也更自私的人去试。书里指出，AI领域流行的也是这套说法：没有哪一家公司能单枪匹马叫停整个行业。它还特别强调，参加这场竞赛的人当中，有许多是真诚的理想主义者，其中最善良的那些，梦想着消灭一切疾病。",
      book: "第11章，开篇的寓言／第12章，他们为何急着往前冲",
    },
    // "There is no winner but Death"
    "no winner but Death": {
      gloss: "妹妹的这句台词，直接出自原书。如果谁都不知道该怎么做，那么谁去参赛都一样：每个参赛者都会输，其他所有人也跟着输。这就是书名的缩影：若有人造出它，人人都会死。",
      book: "第11章，妹妹的恳求",
    },
    // "Why are you so sure I'll fail? Name the reason that says I can't!"
    "Name the reason that says I can't": {
      gloss: "寓言以哥哥的这句反问收尾：他不知道有哪条炼金术原理能证明他做不到。可炼金术那时根本还没有什么原理，问题恰恰出在这里。所以歌里替妹妹补了一句书中没有的回答，一句真正的工程师会认可的回答：既然所有人的性命都押在上面，那就拿出它能成功的理由来。",
      book: "第11章，寓言的最后一句",
    },
    // "Five hundred years later, the alchemists aren't making gold."
    "the alchemists aren't making gold": {
      gloss: "歌曲在这里跳到了今天（“五百年”是歌里自己定的），两个声部也换了角色：哥哥的声音唱今天的AI领军人物和一位满不在乎的工程师，妹妹的声音唱一位忧心忡忡的母亲。书里说，在让AI安全这件事上，AI公司仍处在“炼金术阶段”：配方是管用的，AI照样能靠训练演化出来；可它内部究竟发生了什么，却没有真正的理论能解释。",
      book: "第11章，炼金术阶段",
    },
    // ""We'll make it love the truth, and then it's bound to love us too!""
    "love the truth": {
      gloss: "这是一家大型AI实验室的负责人在2023年真实提出的计划：一个把追求真理放在首位的AI不太可能消灭我们，因为人类是宇宙中有趣的一部分。书里的回应是：没有人知道怎样给AI精确地装上某种欲望；何况，一个追求真理的AI，把我们的原子换个方式排列，或许能得到更多真理。",
      book: "第11章，追求真理的计划",
    },
    // ""We'll design its every wish!""
    "design its every wish": {
      gloss: "这一句和“它会乖乖听话！”，转述的是一位著名AI科学家发的帖子：我们会设计AI的欲望；我们能让AI既是超级智能，又对人类服服帖帖。书里的回应是：光说你会设计AI的欲望，并不是方法；而这样的方法，谁都没有。",
      book: "第11章，那位获奖科学家的帖子",
    },
    // ""We'll get the AI to fix the AI for you!""
    "get the AI to fix the AI": {
      gloss: "这是一家领先的AI公司在2023年推出的旗舰安全计划，外号叫“超级对齐”：让AI去做“让AI变安全”的工作。书里指出了其中的陷阱：一个聪明到能解决这个问题的AI，在问题解决之前，它本身就太危险，信不得。",
      book: "第11章，超级对齐",
    },
    // "Relax! It won't! We didn't design it to!"
    "We didn't design it to": {
      gloss: "火箭这场戏是书里的一段戏仿：那位满不在乎的工程师说的话，几乎逐句照搬了关于AI的真实公开言论，开口第一句就是“冷静点”。那位母亲自己就是工程师，她知道，火箭不需要谁把它设计成会爆炸，也照样会炸；她也知道，真正的工程师能把爆炸的种种可能一一列出来，还能讲清楚每一项对策为什么应该管用。",
      book: "第11章，四号火箭",
    },
    // "Can't know until we launch it! But the experts say the risk's just ten or twenty percent!"
    "ten or twenty percent": {
      gloss: "这是一些知名人士给出的AI灾难概率。书里追溯了这些数字是怎么来的：一位只算了未来十年；另一位说过，他其实认为超过50%，只是因为别人估得更低，才往下调了调。作为对比，载人火箭大约每一百次飞行会失败一次。",
      book: "第11章，四号火箭（及书末注释）",
    },
    // "And neither are they."
    "neither are they": {
      gloss: "“他们”指的是今天的AI公司。铅确实能变成金，靠粒子加速器就行，只是成本远远超过金子本身的价值。炼金术士失败，不是因为犯了某一个错误，而是因为他们离所需的知识还差得太远。书里说，AI安全如今也处在同样的位置：不是永远不可能，只是远远超出了今天任何人的认知。",
      book: "第11章，最后几页",
    },
  },
  open: "书里承认，并不是每家AI公司都这么满不在乎，还把那些努力看清AI内部的研究者称为英雄。但它认为，只要有一家公司粗心大意，就足以让所有人一起沉没；而且，能看清AI内部，离知道怎样让它安全，还差得很远。",
  voices: { spoken: "讲故事的妹妹", lead: "哥哥", duet: "妹妹", choir: "哥哥和妹妹" },
} satisfies SongNoteTr;
