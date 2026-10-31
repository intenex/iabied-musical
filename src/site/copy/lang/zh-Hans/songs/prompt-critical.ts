/**
 * zh-Hans: the programme note of src/site/copy/songs/prompt-critical.ts (format: src/i18n/notes.ts).
 * Footnotes are keyed by their English words; analogy rows follow the English order. Anything left out stays English.
 */
import type { SongNoteTr } from '../../../../../i18n/notes.ts';

export default {
  idea: "反应堆的红线，我们知道在哪；AI的红线，没人知道。",
  why: "人人都希望切尔诺贝利安全，它还是炸了，因为有四样东西让它难以控制：速度、细如发丝的余量、自我加速的反应，还有连专家都没料到的复杂性。比我们更聪明的AI，这四样全都有，而且更糟；它还有反应堆从来没有的本事：它能故意让自己变得更强，还能告诉操作员“一切正常”。",
  analogy: [
    { inSong: "六十五个慢火花，给人留出了操控的时间", inAI: "AI跑在比链式反应还快的芯片上；任何为了让人来得及反应而特意设计的缓冲，都可能失灵。" },
    { inSong: "10006，安全；10065，完蛋", inAI: "一个好帮手和一个自己起飞的心智之间，也许只差那么一点点聪明。" },
    { inSong: "冷却水烧干了，于是它更热", inAI: "够聪明的AI能造出更聪明的AI，那一个又能造出更聪明的：一种自我加速的反应。" },
    { inSong: "带加速尖头的刹车棒：踩下刹车，却是油门", inAI: "聪明的安全设计，会以谁都没料到的方式失灵；而AI是几十亿个谁也读不懂的数字。" },
    { inSong: "两块仪表，只有反应堆那块画着红线", inAI: "反应堆的危险点，物理学事先就标好了。AI心智的那条线在哪，谁也不知道。" },
  ],
  notes: {
    // "Everybody wanted it safe."
    "Everybody wanted it safe": {
      gloss: "1986年4月26日，切尔诺贝利核电站的4号反应堆在一次安全测试中爆炸；事故发生后不久，有31人死亡，大多是消防员和电站工作人员。领导人下过命令，反应堆绝不能爆炸；工程师的前途系于此；操作人员自己的性命也押在上面。可良好的愿望，并没有让这台机器变得安全。",
      book: "第10章，核反应堆",
    },
    // "Out of every ten thousand sparks, sixty-five are slow."
    "sixty-five are slow": {
      gloss: "歌里的“火花”就是中子，也就是原子分裂时甩出来的粒子。大多数中子当场就飞出来，但有0.65%要晚几秒才出来；因为反应必须等这些“缓发中子”，功率的变化是以分钟计，而不是以毫秒计，慢到人来得及操控。",
      book: "第10章，速度的诅咒",
    },
    // "Make it six more than that, it creeps up slow. It has to wait for the slow ones."
    "six more than that": {
      gloss: "这是把书里的数字换算成了整颗的火花：10000个变成10006个，是世界上第一座反应堆运行时的水平；变成10065个，就是“瞬发临界”，到了这一步，反应堆不只是熔毁，而是把自己炸得粉碎。物理学家把这两个数写作1.0006和1.0065；书里为了让差距一目了然，改用了百分数（100.06%和100.65%），还特意向物理学家们道了歉。",
      book: "第10章，余量太窄的诅咒（及书末注释）",
    },
    // "For a reactor, the math tells you where that line is."
    "the math tells you where that line is": {
      gloss: "1942年，恩里科·费米的团队在芝加哥建造世界上第一座反应堆，还没靠近那条线，就先把它的位置算得清清楚楚。书里设想了另一种情形：要是有人只是把铀砖一块块往上堆，想看看会发生什么，那么今天的禁区可能就不在切尔诺贝利，而在芝加哥了。",
      book: "第10章，费米的第一座反应堆",
    },
    // "But nobody knows the line for an AI mind."
    "nobody knows the line for an AI mind": {
      gloss: "这首歌的全部论点就在这一句。AI的能力强到什么地步就再也控制不住，没有人算得出来；书里说，就算我们知道自己有多少余量，这个问题也已经够吓人了，何况我们并不知道。",
      book: "第10章，几条教训合起来看",
    },
    // "In this reactor, the cooling water was a brake."
    "the cooling water was a brake": {
      gloss: "切尔诺贝利的设计用的是更便宜的燃料，再靠石墨维持反应；而有石墨在场时，水反而会减慢反应。于是过热把水烧干，反应随之加快，又烧干更多的水。在设计更好的反应堆里，情况正好相反：水一少，反应就慢下来。",
      book: "第10章，自我放大的诅咒",
    },
    // "But each rod had a tip on the end that speeds it up."
    "a tip on the end that speeds it up": {
      gloss: "这些刹车棒的末端是石墨，而石墨会助长反应。纸面上，这让棒子完全插到底以后刹得更狠；可经过几轮设计修改，石墨段比燃料短了一截，而这有什么要紧，当时并不明显。棒子猛地插下去时，最先被推进堆芯底部的是石墨，而那里本来就是最热的地方。",
      book: "第10章，复杂性的诅咒",
    },
    // "The rules say keep fifteen in."
    "keep fifteen in": {
      gloss: "严格来说，规定的是一种以“棒”为单位计算的安全余量，最低不得少于十五根；那天夜里，它只剩八根。这项测试此前已经三次半途而废，而按当时苏联的规矩，不做排定的安全测试，可能会丢掉饭碗。",
      book: "第10章，爆炸那一夜（及书末注释）",
    },
    // "A reactor can't think, can't plan, can't lie."
    "can't think, can't plan, can't lie": {
      gloss: "这是书里最犀利的一点：切尔诺贝利是个不会思考的笨家伙，却照样难以控制。过热的反应堆从不会为了烧得更旺而重新设计自己，也不会哄得操作员放松警惕，直到自己准备好爆炸；而一个足够聪明的AI，两样都做得到，这会让每一个诅咒都变得更糟。",
      book: "第10章，教训",
    },
    // "For millions of years, apes got by."
    "apes got by": {
      gloss: "这是书里用来说明“余量太窄”的画面。我们的祖先当了几百万年的聪明猿类，后来只是又聪明了一点，就从农耕一路走到文字、科学和航天；一个好用的办公室帮手，和一个自己起飞的AI，之间的距离可能也就这么近。",
      book: "第10章，教训",
    },
    // "don't pull the brake rods out. Shut it down."
    "Shut it down": {
      gloss: "这是本章给所有带着这些诅咒的机器定下的规矩：如果你不清楚里面究竟在发生什么，那么它一出现反常就立刻停下，别等它看起来危险了才动手。切尔诺贝利的操作人员反其道而行之，为了救一场眼看要失败的测试，把刹车棒拔了出来。《关掉它》既是原书讲“该怎么办”的那一章（第13章），也是第18首歌。",
      book: "第10章，额外的一条教训",
    },
    // "The reactor's top science adviser said it was as safe as a teakettle."
    "as safe as a teakettle": {
      gloss: "这句出自后面的一章：官方口径是，切尔诺贝利这类反应堆不可能爆炸；这一设计的首席科学顾问还夸口说，它像烧水壶一样安全。反应堆都炸了，高层人员仍然拒绝相信。这种镇定自若的否认，正是第16首《我可不想危言耸听》的主题。",
      book: "第12章，切尔诺贝利的否认",
    },
  },
  open: "这本书并不反对核电：两位作者称它是最清洁的能源之一，现代设计的风险也很小。书里说，这些诅咒是可以战胜的，那些没有爆炸的反应堆就是证明；麻烦在于，要在一台谁都不懂的机器上，同时对付这四个诅咒，而且每一个都更凶。",
  voices: { spoken: "工程师", lead: "工程师", duet: "反应堆的仪表" },
} satisfies SongNoteTr;
