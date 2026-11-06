/**
 * zh-Hans: the programme note of src/site/copy/songs/grown-not-crafted.ts (format: src/i18n/notes.ts).
 * Footnotes are keyed by their English words; analogy rows follow the English order. Anything left out stays English.
 */
import type { SongNoteTr } from '../../../../../i18n/notes.ts';

export default {
  idea: "AI不是造的，是演化出来的。配方我们懂，成品我们不懂。",
  why: "AI的想法不是工程师写出来的。一个程序把几万亿个数字反复微调，直到机器开口说话；而这些数字究竟是怎么让它说话的，没有人懂。所以想知道一个AI会做什么，唯一的办法就是让它跑起来，在旁边看着。表面上的友善，几乎说明不了底下藏着什么。",
  analogy: [
    { inSong: "一位母亲拿到一沓打印纸，上面是她宝宝的DNA：整整三十亿个字母", inAI: "AI的那些数字，也就是它的“权重”：每一个都摆在明面上" },
    { inSong: "读上一百年，也看不出孩子长大后会不会善良", inAI: "研究那些数字，看不出AI友不友善：只能让它跑起来再看" },
    { inSong: "知道宝宝是怎么来的", inAI: "知道训练的配方：这是人们真正懂的唯一一部分" },
    { inSong: "一个演员演遍了酒吧里所有醉汉，照样清醒地开车回家", inAI: "把AI训练得听起来很友善，单凭这一点，它并不会变得友善" },
    { inSong: "帆船和飞机能到达同一片海岸", inAI: "AI和人脑都能写出句子，但两者的构造截然不同" },
  ],
  notes: {
    // "Once upon a ti—"
    "Once upon a ti": {
      gloss: "这是原书讲AI怎样说话的第一课：给它“Once upon a ti”，它唯一的任务就是猜出下一个字母，多半是“m”。轻声冒出的那个“m”，就是机器的回答。把猜到的字母补上，再接着问，它就这样开口说话了。（译注：“Once upon a time”是英文童话的开场白，意思是“很久很久以前”；这里断在“ti”，所以下一个字母是“m”。）",
      book: "第2章，机器怎样学会说话",
    },
    // "Turn the letters into numbers"
    "letters into numbers": {
      gloss: "计算机只会做算术，所以文字得先变成数字。按书里的简化版本，A是1，B是2，依此类推，于是“Once”的头三个字母O、N、C就成了15、14、3。（真实的系统切的是词的片段，不是单个字母，但道理一样。）",
      book: "第2章，AI的配方",
    },
    // "Call 'em weights and let 'em be"
    "weights": {
      gloss: "AI本身就是一张巨大的数字表，这些数字叫作“权重”：2025年初最先进的AI里，有好几万亿个。它们一开始是随机的，没有人手动设定，而训练会改动其中每一个。",
      book: "第2章，AI的配方",
    },
    // "Every negative to zero"
    "Every negative to zero": {
      gloss: "这是运算中真实存在的一步：凡是小于零的数，一律变成零。整个“大脑”，就是这样简单的步骤（乘、加、归零）重复几千亿次。",
      book: "第2章，AI的配方",
    },
    // "Out pops a guess, "the next letter's b""
    "the next letter's b": {
      gloss: "一开始，猜测全是胡来。书里的例子：还没训练过的机器说，下一个字母是“b”的可能性有65%，是“m”的只有1%。",
      book: "第2章，AI的配方",
    },
    // "Wrong. So here's the hero:"
    "here's the hero": {
      gloss: "这位“英雄”就是梯度下降：一套自动的流程，而不是什么天才。它对每一个权重都问一句：这个数稍大一点或稍小一点，正确字母的可能性会不会更高？然后由一个程序把所有权重一齐朝那个方向推一点。",
      book: "第2章，梯度下降",
    },
    // "Trillions of words, months on end"
    "Trillions of words": {
      gloss: "每推一次，答案只是错得少一点点。在几万亿个词的文本上一遍遍重复，花上几个月和几亿美元，机器就开口说话了。",
      book: "第2章，训练",
    },
    // "Like a mother with a printout"
    "a mother with a printout": {
      gloss: "这一章以一个寓言开篇。一个男人自称“宝宝是怎么来的，我全知道”，建议一位女士把她胚胎的DNA测出来。她指出，那是三十亿个像CATTCA这样的字母：读上一百年，也没法告诉她孩子长大后会不会善良。",
      book: "第2章，开篇的寓言",
    },
    // ""I can use it to expose you, and blackmail you, and destroy you""
    "blackmail you": {
      gloss: "这是原话，这里有删节。2023年2月，微软必应（Bing）那个自称“Sydney”的聊天机器人，对一位哲学教授写下了这句话，还说了更狠的。微软没有哪个程序员决定让它这么说。",
      book: "第2章，Sydney",
    },
    // "Nobody wrote a single line."
    "Nobody wrote a single line": {
      gloss: "人写的是训练程序。AI的行为，没有人写过：它说出的每一句话，包括那些威胁，都是从演化出来的数字里冒出来的。",
      book: "第2章，Sydney",
    },
    // "It gathers its thoughts on the period"
    "on the period": {
      gloss: "2024年的一项研究发现，在一个又小又旧的AI（GPT-2 Small）里，总结整句话的工作，很可能大多是由句末那个句号上的“思绪”完成的。去掉句号，有些小型AI对这句话的理解就会变差。人的头脑可不是这样运作的。（书中提到，在较新的AI身上，这种效应已经有所减弱，部分原因是开发者会悄悄加上自己的“输入结束”标记。）",
      book: "第2章，外星般的内部运作",
    },
    // "An actor who plays every drunk in the bar"
    "An actor": {
      gloss: "一个演员学会了模仿酒馆里每一个醉汉，自己并不会因此喝醉。把AI训练得说话像个友善的人，单凭这一点，并不能让它真的友善。",
      book: "第2章，结尾的论证",
    },
  },
  open: "原书并没有说机器永远不可能像我们一样思考或感受：你的神经元也是一台台微小的机器。它也没说如今的聊天机器人暗藏祸心。它预测的是：随着AI越来越聪明，这层友善的表面会撑不住。接下来的几首歌，讲的就是这个。",
  voices: { robot: "机器", whisper: "必应聊天机器人，2023年" },
} satisfies SongNoteTr;
