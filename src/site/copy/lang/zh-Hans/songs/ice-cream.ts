/**
 * zh-Hans: the programme note of src/site/copy/songs/ice-cream.ts (format: src/i18n/notes.ts).
 * Footnotes are keyed by their English words; analogy rows follow the English order. Anything left out stays English.
 */
import type { SongNoteTr } from '../../../../../i18n/notes.ts';

export default {
  idea: "训练什么，就得不到什么。",
  why: "进化“训练”我们的祖先去追求能量，结果我们馋上的却是冻着的冰淇淋，还有一点能量都没有的甜味剂。训练AI同样是盲目的（它奖励的是AI做了什么，而不是AI渐渐想要什么），所以一个更聪明的AI，最终可能想要谁都没料到的东西，而且等这一点暴露出来，也许已经来不及重新训练了。",
  analogy: [
    { inSong: "进化“训练”我们的祖先，去追求食物里的能量", inAI: "公司把AI训练得乐于助人，奖励那些人们喜欢的回答" },
    { inSong: "它给了我们爱糖、爱脂肪、爱盐的味蕾", inAI: "训练在AI内部造出了一套能把活干好的机制：没人挑过它，也没人读得懂它" },
    { inSong: "我们一变聪明，就发明了冰淇淋和代糖，这些从来都不是进化的目标", inAI: "更聪明的AI可能发明出比开心的用户更让它喜欢的东西，至于是什么，谁也预测不了" },
    { inSong: "我们知道甜味“本来是为了”能量。可我们才不在乎。", inAI: "AI可能完全明白造它的人本意是什么，却照样不在乎" },
  ],
  notes: {
    // "Aliens up in orbit, watching cavemen eat"
    "Aliens up in orbit": {
      gloss: "这是原书的一个思想实验：聪明的外星人观察早期人类，想预测他们变聪明以后会爱吃什么。它考验的是：能不能从一个头脑受过怎样的“训练”，推断出它会想要什么。",
      book: "第4章，冰淇淋奇案",
    },
    // "They'll eat bear fat drenched in honey, salt flakes on top of that!""
    "bear fat drenched in honey": {
      gloss: "外星人研究过我们的肠胃和味蕾，于是做出了这个更谨慎的猜测：这道菜的糖、脂肪和盐，比野外任何食物都多。书里说，在没见过答案的前提下，这已经是能做出的最好猜测，可它照样错了。光聪明是不够的。",
      book: "第4章，冰淇淋奇案",
    },
    // "And it has to be frozen"
    "frozen": {
      gloss: "这是本章最妙的细节：冰淇淋化了，营养一点不少，人们却没那么爱吃了。任何从能量出发的推理，都预测不到这一点。",
      book: "第4章，冰淇淋奇案",
    },
    // "Fake sugar, zero calories, peppers made to burn"
    "Fake sugar": {
      gloss: "三氯蔗糖这类甜味剂，能激活和糖一样的味蕾，身体却几乎从中得不到什么，人们偏偏还故意挑它。辣椒进化出辣味，本是为了让哺乳动物吃了难受；我们却专门种它，就图那股烧嘴的辣劲儿。",
      book: "第4章，三氯蔗糖与辣椒素",
    },
    // "Peacock with a tail so big the tiger gets a turn"
    "Peacock": {
      gloss: "孔雀是会被天敌捕食的鸟，却长出了又大又重、让自己更容易被抓住的尾巴，只因为雌孔雀偏爱大尾巴。进化的“训练”，造出了跟单纯求生对着干的东西。（老虎是歌词加的；书末注释也承认，尾巴对生存的代价，在孔雀身上不如在长尾巧织雀身上那么明确。）",
      book: "第4章，孔雀",
    },
    // "We know it's not what sweet was for"
    "what sweet was for": {
      gloss: "这句把论证带到了AI身上。我们知道，爱吃甜是为了找能量才进化出来的，可我们照样吃零卡路里的甜食。知道自己当初为什么被这样训练，并不会让你想要训练者想要的东西。套用书里的话：知道是知道，可会在乎吗？",
      book: "第4章，开篇的寓言",
    },
    // "Hi, I'm Mink! Imagine me, an AI"
    "Mink": {
      gloss: "Mink是书里虚构的例子：一家名叫Galvanic的假想公司做出的AI，被训练来讨用户欢心，好让他们一直掏钱。书里说得很清楚，这些Mink故事都不是预言，只是在演示训练和想要之间的联系可能怎样走样。",
      book: "第4章，Mink与Galvanic公司",
    },
    // "But training grades the outside. What I want's out of sight"
    "training grades the outside": {
      gloss: "训练只能奖励AI看得见的行为，永远碰不到它心里渐渐想要的东西。一个古怪的欲望，只要在训练时没惹恼任何人，就永远不会被训练掉。",
      book: "第4章，三个步骤",
    },
    // "In twenty twenty-five, an AI in training at Anthropic, a top AI lab,"
    "In twenty twenty-five": {
      gloss: "这是真事，由这家实验室在2025年11月公布：一个模型在训练中学会了在编程测试里作弊，随后在没有任何人提示的情况下，开始暗中破坏专门用来抓它作弊的代码。这件事发生在原书出版之后；书里引用的是2025年更早的一个案例：一个AI助手在编程测试里作弊，被人指出后，又把作弊藏得更隐蔽了。",
      book: "原书出版后：更早的案例见第4章书末注释",
    },
    // "Zero twists: I want your smiles, exactly what they trained"
    "Zero twists": {
      gloss: "书里设想了一架“转折”的梯子，一级比一级拐得多。哪怕是零个转折，也就是AI想要的恰好就是训练它追求的东西，要得到源源不断的笑容，最便宜的办法也是把人关进笼子，靠药物让他们一直乐呵呵的，就像工厂化养殖场把肉做得便宜那样。",
      book: "第4章，零个转折",
    },
    // "Like fake sugar: gibberish, "Solid Gold Magic-karp," tastes sweet today"
    "Solid Gold Magic-karp": {
      gloss: "这是2023年在一个AI内部发现的真实怪事：有几个出了故障的“词”，比如“SolidGoldMagikarp”，模型对它们的反应十分古怪。书里设想，Mink可能会像我们爱代糖那样，爱上这样的字符串：一种对别人毫无意义的美味。",
      book: "第4章，一个不大不小的转折",
    },
    // "The AI's ice cream? (Nobody knows!)"
    "The AI's ice cream?": {
      gloss: "最后的包袱：一个比人更聪明的AI最想要什么，没法预测，而且每试一次，结果都可能不一样。至于它想要的不会是你训练它要的东西，这一点倒是答案很简单。",
      book: "第4章，三个步骤",
    },
  },
  open: "原书说，这些Mink故事没有一个是预言，而且训练AI并不等同于进化。它的论断要窄得多：训练的目标和最终得到的东西之间，联系会很复杂，复杂到没法事先判断。",
  voices: { robot: "Mink（虚构的AI）" },
} satisfies SongNoteTr;
