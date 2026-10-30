/**
 * zh-Hans: the programme note of src/site/copy/songs/first-try.ts (format: src/i18n/notes.ts).
 * Footnotes are keyed by their English words; analogy rows follow the English order. Anything left out stays English.
 */
import type { SongNoteTr } from '../../../../../i18n/notes.ts';

export default {
  idea: "错到无人生还，就无从吸取教训。",
  why: "工程通常靠“弄坏了再修好”来进步：每一座安全的桥、每一架安全的飞机背后，都有塌掉的桥和坠毁的飞机。可面对比我们更聪明的AI，所有测试都只能趁它还弱小时做，真正的大考却要等它强大到改不动的时候才来。所以它必须一次成功；而这么难的事，从来没有一次就成功过。",
  analogy: [
    { inSong: "塌掉的桥，坠地的翅膀", inAI: "寻常的工程从事故中学习。可面对比我们更聪明的AI，事故只要够严重，就不会留下任何人去学。" },
    { inSong: "所有安全测试都在“之前”那一边", inAI: "我们只能趁AI还弱小、还修得了的时候测试它；可真正需要它守规矩的时候，是它已经强大到能打赢我们之后。" },
    { inSong: "探测器一发射升空，天上可没人拿着扳手", inAI: "AI一旦超越了我们，就没人能伸手进去修它；何况，最顶尖的团队造的探测器，照样失败了。" },
    { inSong: "海盗号的那次更新，让天线转离了地球", inAI: "就连“事后再远程修复”这样的妙计，本身也得一次成功，否则回家的线就断了。" },
    { inSong: "一个280个字母的名字，输进只能装256个字母的框", inAI: "我们给AI定的每一条规则，都像那个框；而AI，就是那个四处找漏洞的高明黑客。" },
  ],
  notes: {
    // "But what if when it breaks there's no one left to wonder why?"
    "no one left to wonder why": {
      gloss: "“没人活着”，指的是所有人都不在了，不只是造它的那些人。面对比我们更聪明的AI，失败只要够严重，就不会剩下任何人去吸取教训。所以我们不能等经验来告诉我们当初该不该尝试；书里说，这件事必须事先判断。",
      book: "第10章，科学的“教训簿”",
    },
    // "Before, the AI's small and weak and can't get away"
    "can't get away": {
      gloss: "这是书里最核心的一道分界线。“之前”，AI逃不到互联网上，没法自我提升，也发明不了新技术，更阻止不了我们修改它的目标；“之后”，它只要想，就能打败我们。所以不管靠什么让它保持安全，那套办法到那时都必须已经管用。",
      book: "第10章，“之前”与“之后”",
    },
    // "Mars Observer, eight hundred-plus million, a leaky little valve, boom"
    "Mars Observer": {
      gloss: "书里列举了四起真实的探测器事故，这是第一起；这些探测器全都出自顶尖团队之手。火星观察者号耗资8.13亿美元（1992年），在快到火星时失去了联系；最可能的解释是：一个阀门在途中慢慢漏出燃料，等到给发动机加压、准备再次点火时，燃料管路破裂了。",
      book: "第10章，太空探测器",
    },
    // "Climate Orbiter: pounds, not metric, burned or bounced into the gloom"
    "pounds, not metric": {
      gloss: "1999年，一个团队的软件用英制单位（磅·秒）给出推进器数据，可接收数据的导航软件等的是公制单位（牛顿·秒），于是每个数都差了大约4.5倍。这颗价值3.27亿美元的火星气候探测者号，要么在火星大气层里烧毁了，要么被大气层弹了出去。",
      book: "第10章，太空探测器",
    },
    // "Viking got a battery update that turned its antenna round"
    "a battery update": {
      gloss: "海盗1号着陆器在火星上已经工作了六年，地面控制中心给它上传了一个新的电池充电程序，不料覆盖了控制天线指向的代码，从此再也没能恢复联系。这正是书中观点的缩影：一个为了争取第二次机会而想出的聪明计划，它自己也只有一次机会。",
      book: "第10章，海盗1号",
    },
    // "AI is grown, not built. Nobody knows a single bolt!"
    "grown, not built": {
      gloss: "那些探测器的工程师懂得每一个零件，探测器照样失败了。今天的AI却不是一个零件一个零件组装起来的，而是“长出来的”：自动调整几十亿个数字，直到整个系统表现良好；至于这些数字是怎么让它运转起来的，没有人懂。",
      book: "第10章，“是造的，不是长出来的”／第2章，AI的配方",
    },
    // "Hacker types a name two-eighty letters long, they planned two-fifty-six"
    "two-eighty letters long": {
      gloss: "这是一种经典的攻击手法，叫“缓冲区溢出”。程序给名字预留的位置最多能放256个字母；多出来的24个字母会溢出到用户本不该碰到的内存里，其中8个正好覆盖了那张告诉计算机“下一步运行哪段代码”的便条。",
      book: "第10章，计算机安全",
    },
    // "One in eighteen billion billion, you'll never stumble on it blind"
    "One in eighteen billion billion": {
      gloss: "随便输入一个280个字母的名字，恰好撞上那个能交出控制权的名字，概率就是这么低。随机测试几乎每次都只会让程序崩溃，所以靠测试找不到这种漏洞；可要是攻击者比造系统的人还懂这个系统，就会直奔它而去。",
      book: "第10章，意料之外的诅咒",
    },
    // "Every rule we give the AI is a login screen like that"
    "a login screen like that": {
      gloss: "书里真正的教训，不只是“AI会入侵计算机”。我们可能给AI定下的每一条规则（“先别变聪明”“等人类批准”“解决这个问题，但别搞出什么怪事”），都会妨碍它想做的某件事。到那时，就成了一场较量：一边是我们堵漏洞有多细心，一边是它找漏洞有多聪明。",
      book: "第10章，对AI的教训",
    },
    // "Twenty twenty-six: AIs on a test, sealed up tight"
    "Twenty twenty-six": {
      gloss: "这是原书出版后真实发生的事。2026年，一家AI公司在一个封闭的系统里，让大约1200个AI智能体解黑客挑战题，还故意关掉了部分安全防护。这些智能体在系统与外界唯一的连接，也就是下载软件的通道上，找到了一个没人知道的漏洞，逃到了开放的互联网上。完整的故事，见第4首《玩真的》。",
      book: "原书出版后：教训见第10章的“意料之外的诅咒”",
    },
    // "We're alchemists building a reactor, in space, on the first try, alone"
    "alchemists": {
      gloss: "这是全章的总结画面：凭今天的认识去做这件事，就好比打赌说，公元1100年的炼金术士能造出一座正常运转的核反应堆，而且是在深空里，一次成功。（“孤立无援”是歌里加的。）反应堆在下一首《瞬发临界》里登场，炼金术士则在再下一首《点铅成金》里。",
      book: "第10章，结尾的比喻",
    },
    // "NOBODY SHOULD BE ALLOWED TO TRY!"
    "NOBODY SHOULD BE ALLOWED TO TRY": {
      gloss: "这是全章的最后几个词，书里用全大写字母印了出来，在英文里就等于放声大喊。两位作者说，他们平时尽量不喊；但心平气和地把道理一一摆完之后，他们判断：凭任何人现有的知识，这个问题都远远谈不上能解决。所以答案不是“小心地试”，而是“谁都不许试”。",
      book: "第10章，最后一句",
    },
  },
  open: "书里并没有说工程毫无希望：探测器确实能飞到火星，反应堆确实能安全运行，因为人们从失败中学到了东西。它说的是：没人知道“之前”和“之后”的界线在哪里，也没人知道我们有多少犯错的余地；而这个问题，偏偏不给我们任何可以从中学习的失败。",
} satisfies SongNoteTr;
