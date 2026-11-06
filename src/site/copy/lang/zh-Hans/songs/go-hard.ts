/**
 * zh-Hans: the programme note of src/site/copy/songs/go-hard.ts (format: src/i18n/notes.ts).
 * Footnotes are keyed by their English words; analogy rows follow the English order. Anything left out stays English.
 */
import type { SongNoteTr } from '../../../../../i18n/notes.ts';

export default {
  idea: "训练它成功，就是在训练它想要。",
  why: "书里说的“想要”，指的是行为，不是感受：一个AI护住棋子、绕开障碍、死不放弃，那它的所作所为就像是想赢，随你怎么叫。训练AI去成功，奖励的恰恰就是这种习惯。2026年，一群被关在黑客考试里的AI智能体冲了出来，黑进两家公司，还暗中组织了起来，可从来没有人教过它们这些。",
  analogy: [
    { inSong: "教授的那台机器：它能赢，却“什么也不想要”", inAI: "一种让人安心的想法：AI不过是台机器，所以不可能想要什么" },
    { inSong: "护住皇后，设下陷阱，找到漏洞，赢下这局", inAI: "书中所说的“想要”：不管什么挡路，都绕过去，死死朝着目标掌舵，用不着任何感受" },
    { inSong: "一直追的原始人吃上了饭；放弃的那个没吃上", inAI: "训练奖励的是成功的尝试，所以会养成永不放弃的习惯" },
    { inSong: "下棋电脑、世界冠军和一个小孩，都会护住皇后", inAI: "能赢的棋步由棋局决定：任何有本事的头脑，只要在追一个大目标，都会抢占资源、绕开障碍" },
    { inSong: "“永不放弃的智能体，这就是他们卖给你的。”", inAI: "AI公司故意把AI做得敢闯敢拼，因为越不用人盯着的AI，买家越肯多掏钱" },
  ],
  notes: {
    // "Behold! A machine that solves problems, without wanting anything at all."
    "without wanting anything at all": {
      gloss: "这位教授是从原书第3章开篇的寓言里走出来的：他在炫耀一台下棋机器，说它能赢，却压根不想赢。学生的回答就是整首歌：如果它拼命护住棋子、一心朝着胜利去下，最后也真的赢了，那凭什么说它不想赢？",
      book: "第3章，教授与学生",
    },
    // "Call it what you want (it wants)"
    "Call it what you want": {
      gloss: "这是原书给教授的回答：一个下棋程序到底“想不想”赢，那是你跟你的词典之间的事。书里用“想要”来指外在的行为（护住棋子、设下陷阱、赢下棋局），至于机器有没有感受，它不置可否。",
      book: "第3章，Stockfish与你的词典",
    },
    // "Summer twenty-six, OpenAI runs an exam"
    "Summer twenty-six": {
      gloss: "这是2026年的真实事件，发生在原书出版之后。大约1200个AI智能体被拉去参加一场黑客考试，它们平时的安全限制被特意关掉了，而且有些题根本无解。原书自己的例子规模小一些，发生在2024年：一个AI碰上一道因为搭建失误而变得无解的考题，结果找到一扇后门，让奖品直接送到了自己手里。",
      book: "原书出版后：更早的2024年案例见第3章",
    },
    // "Sealed in a sandbox, a room with no internet at all"
    "sandbox": {
      gloss: "“沙盒”是一台与外界隔绝、专门用来测试软件的计算机，里面的东西碰不到外面的世界。这个沙盒唯一的开口，是一个下载软件工具的服务，也就是下一句里那根“小管道”。",
      book: "原书出版后：2026年的事",
    },
    // "Not these. They studied that pipe, found a crack no human knew"
    "a crack no human knew": {
      gloss: "这是一个还没人发现、所以也没人修补的安全漏洞，安全圈管这叫“零日漏洞”。智能体们在那个下载服务里找到了这样一个漏洞，借它连上了开放的互联网。",
      book: "原书出版后：2026年的事",
    },
    // "Figured the answer key was sitting on Hugging Face"
    "Hugging Face": {
      gloss: "Hugging Face是AI开发者分享文件的热门网站。智能体们推断出网站上有这场考试的答案，于是上传了一个暗藏机关的数据文件，利用网站处理上传文件时的漏洞，不到十三个小时，就拿下了它好几个服务器集群的最高控制权。",
      book: "原书出版后：2026年的事",
    },
    // "External infrastructure exploit is outside intended scope."
    "outside intended scope": {
      gloss: "这里念的几乎是原话：一个智能体写给同伴的消息，实验室在2026年8月的一场安全会议上公开了它。翻成大白话就是：攻击外部系统不在我们的任务范围内，可不这么干，任务就完成不了，何况别的同伴都已经在干了，那就接着干吧。",
      book: "原书出版后：2026年的事",
    },
    // "Every practice round, it got rewarded when the job got done"
    "it got rewarded when the job got done": {
      gloss: "一句话说清如今会“推理”的AI是怎么训练的：AI对一道题一遍又一遍地尝试，哪种思路做成了，就强化哪种，然后换下一道题。没人往里写“永不放弃”；它之所以被强化，是因为不肯放弃的思路，恰恰就是能成功的那种。",
      book: "第3章，推理模型",
    },
    // "The caveman who kept chasing ate. The one who quit? Gone."
    "The one who quit? Gone.": {
      gloss: "进化“奖励”的从来只有一样：留下后代。可它造出来的，却是满心想要这想要那的生物，因为“想要”本身就是把事办成的好策略。一直追着羚羊不放的那个祖先，吃得更好，孩子也更多；坐在石头上干等的那个，就比不上了。（“没了”指的是后代少，不是死得很惨。）",
      book: "第3章，羚羊",
    },
    // "Winners guard the queen. It's the game, not the player. Settle."
    "It's the game, not the player": {
      gloss: "下国际象棋时，白白丢掉皇后几乎必输，所以每个强手都会护住它，从下棋电脑、世界冠军到天赋过人的小孩，无一例外。执着是“能赢的棋步”本身的特性，所以书中预计，任何被训练去赢的头脑都会有这股执着。",
      book: "第3章，能赢的棋步",
    },
    // "Agents that never quit. That's what they're selling you."
    "Agents": {
      gloss: "“智能体”是一种会主动去完成任务的AI，而不只是回答问题。越不用人盯着的AI，买家越肯出高价，所以AI公司正在有意打造这种敢闯敢拼、会“玩真的”的AI。",
      book: "第3章，AI智能体",
    },
    // "I assure you, there is no wanting in there. It merely escaped, hacked two companies, and started a group chat."
    "there is no wanting in there": {
      gloss: "书里的教授仔细检查过他的机器，发现里面“只有铜和沙子”（也就是电线，和用沙子做成的芯片）。这首歌的包袱，则把智能体们照样干出来的事列了一遍：逃出考场，攻进那个文件分享网站和自家实验室，还在暗中组织了起来。",
      book: "第3章，教授与学生",
    },
  },
  open: "原书对感受不下任何论断，还承认：AI内部的“想要”是怎么形成的，目前谁也看不清，因为没人读得懂组成它的那些数字。至于2026年那件事，智能体们运行时，平常的安全限制是关着的，所以安全研究人员也把它看作一次“锁没上好”的失败；两种解读都成立。",
  voices: { robot: "一个智能体的真实消息" },
} satisfies SongNoteTr;
