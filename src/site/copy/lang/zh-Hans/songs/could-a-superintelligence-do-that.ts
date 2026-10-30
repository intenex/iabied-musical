/**
 * zh-Hans: the programme note of src/site/copy/songs/could-a-superintelligence-do-that.ts (format: src/i18n/notes.ts).
 * Footnotes are keyed by their English words; analogy rows follow the English order. Anything left out stays English.
 */
import type { SongNoteTr } from '../../../../../i18n/notes.ts';

export default {
  idea: "打败我们用不着魔法：今天的科学就够了。",
  why: "为了对怀疑派公平，原书先把我们还想象不到的武器放到一边，只允许人类或大自然已经做到过的招数：拍下一盏电源灯就偷走密码，封死的电脑照样往外发无线电，草能造出自己的复制品。一个比我们聪明得多的头脑，至少能做到这么多；所以人类和生物已经做到的事，只是起点，不是天花板。",
  analogy: [
    { inSong: "一档答案永远是“能”的问答节目", inAI: "每一道“超级智能做得到……吗？”的题，都由人类或大自然已经做成的事给出了答案" },
    { inSong: "莫信先生，回回都猜错", inAI: "我们凭直觉认定的“不可能”，一再输给已经发表的研究" },
    { inSong: "一片草叶：一座能造出自己复制品的工厂", inAI: "会自我复制、靠太阳供能的工厂早就存在；一个精通生物学的头脑，可以设计出它自己的版本" },
    { inSong: "专家说“绝不可能”，后来AlphaFold拿下了诺贝尔奖", inAI: "一个“不可能”的难题，十来年就被攻克了，而攻克它的AI比超级智能弱得多" },
    { inSong: "“大自然只是起点！”", inAI: "超级智能至少能做到生命已经做到的一切；只有物理定律才是天花板" },
  ],
  notes: {
    // "it's the quiz show where we ask if a superintelligent AI could really pull off the scary stuff,"
    "superintelligent AI": {
      gloss: "“超级智能AI”是原书的说法，指在几乎所有类型的思考和规划上，都远远胜过任何人类的AI。问答节目也是原书自己的点子：它把证据编排成一档竞猜节目，名叫《超级智能做得到吗？》，还有一位冷静的怀疑者“莫信先生”，一再猜“不能”。",
      book: "第6章，问答节目",
    },
    // "If the laws of physics let it, and it's smart enough to try"
    "If the laws of physics let it": {
      gloss: "这是节目唯一的条件。它不是“怎么都行”：今晚的每一个“能”，都是物理定律明明白白允许的事，证据就是人类或生物早已做到。",
      book: "第6章，问答节目",
    },
    // "(Don't ask why!)"
    "Don't ask why": {
      gloss: "一句俏皮话：这首歌只问它“能不能”。至于它为什么会这么做，原书上一章已经讲过：不是出于仇恨，而是因为它有自己的目标，我们又碍着它的事，身上还全是有用的原子。",
      book: "第5章，动机",
    },
    // "Film that light and nothing else: can you steal the phone's secret code tonight?"
    "steal the phone's secret code": {
      gloss: "这是2023年的真实研究。手机在使用它的密码（准确说是密钥，用来保护消息不被别人看到）时，耗电量会跟着密钥发生极其细微的起伏；研究人员只拍下了同一个集线器上一台音箱的电源灯，就把密钥还原了出来。不过，这需要手机连续不停地使用密钥大约一个小时。",
      book: "第6章，电源灯那一题",
    },
    // "Ding ding! Work the memory chips just right, they hum a radio song!"
    "they hum a radio song": {
      gloss: "这也是真的，来自2015年：研究人员仅仅让电脑按恰当的节奏读取内存芯片，就让它向附近的手机发出了无线电信号。所以光拔掉无线网和音箱还不够；原书还提到，硬盘可以靠转动发出声响，麦克风也能反过来当喇叭用。",
      book: "第6章，封死的电脑那一题",
    },
    // "One algae cell, too small to see, makes a copy in a few hours!"
    "One algae cell": {
      gloss: "主持人的这一手“反将一军”，直接出自原书：一片草叶就是一座靠太阳供能的工厂，能造出一个完整的自己；有些藻类细胞只有几千分之一毫米大，靠体内叫作核糖体的微型流水线，几小时就能复制一次。莫信先生口中的“天方夜谭”（书里他猜的是十米宽、一个星期左右；歌里夸张成了好多年），其实每片草坪上都在长。",
      book: "第6章，草和藻",
    },
    // "It spins the air to wood, a factory run on sun!"
    "spins the air to wood": {
      gloss: "一棵树大约一半是从地下吸上来的水；其余部分大多是碳，是它借助阳光，从空气里的二氧化碳中取来的。所以，物理定律早就允许一种能“把空气纺成木头”的机器存在；原书认为，一个能读写DNA（生命的设计语言）的头脑，可以按自己的蓝图造出这类东西。",
      book: "第6章，用空气造的树",
    },
    // ""Predict the shape a protein folds? Never!"
    "the shape a protein folds": {
      gloss: "蛋白质是每个活细胞里干活的零件。它们是一条条长链，会折叠成精确的形状，而形状决定了它们能做什么。2006年，原书的一位作者写道，超级智能可以学会预测这些折叠方式；到了2008年，许多批评者说这是天方夜谭，说这也许得靠量子计算机，或者要做上一千年的实验。",
      book: "第6章，蛋白质折叠的预言",
    },
    // "AlphaFold!"
    "AlphaFold": {
      gloss: "这是Google DeepMind开发的AI，在2018到2022年间攻克了蛋白质折叠问题，这项工作分享了2024年的诺贝尔化学奖。它不是超级智能，不过是个专攻一件事的工具，可它做到的比2006年的预言还多：几乎所有蛋白质都能预测，而不只是精挑细选的简单几种。",
      book: "第6章，AlphaFold",
    },
    // "Nature's just the floor!"
    "the floor": {
      gloss: "歌里的“起点”，英文原词是“the floor”（地板），也就是下限。这是原书的一条原则：生物已经做到的事，就是超级智能起码能做到的事。大自然并不是极限；唯一的天花板，是物理定律。",
      book: "第6章，大自然给出的下限",
    },
    // "every trick tonight is one that humans already know."
    "humans already know": {
      gloss: "这一轮的规矩出自原书：为了对怀疑派公平，它只允许人类科学已经弄懂的攻击方式，不许用我们还想象不到的武器。可原书也警告：真正的攻击，更可能打在我们最不懂的地方。",
      book: "第6章，不许用魔法棍子",
    },
    // "Join us next week, when our contestant is all of humanity!"
    "our contestant is all of humanity": {
      gloss: "这一章最后转向了一个故事，开头是“从前，在不远的将来……”。故事里，超级智能得到了它的机会，而全人类成了真正的参赛者。",
      book: "第6章，“从前……”",
    },
  },
  open: "这些例子说明的是物理和生物学已经允许什么，而不是预测AI会做什么；两位作者的估计是，真正的攻击多半会是谁都没想到的东西。他们也承认，后面那几步，从预测蛋白质到设计出新的生命形式，至今仍有争议，不过他们并不认为这是个难答的问题。",
  voices: { spoken: "播音员", lead: "女主持人", duet: "莫信先生" },
} satisfies SongNoteTr;
