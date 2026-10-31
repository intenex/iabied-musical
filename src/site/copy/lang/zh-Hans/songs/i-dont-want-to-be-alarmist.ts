/**
 * zh-Hans: the programme note of src/site/copy/songs/i-dont-want-to-be-alarmist.ts (format: src/i18n/notes.ts).
 * Footnotes are keyed by their English words; analogy rows follow the English order. Anything left out stays English.
 */
import type { SongNoteTr } from '../../../../../i18n/notes.ts';

export default {
  idea: "最懂行的人，说得最小声。",
  why: "造AI、研究AI的人自己估计，AI杀死所有人的概率，有的说十分之一，有的说五分之一；而最担心的那些人，还会把数字往低了说，免得听起来像疯子。从含铅汽油到泰坦尼克号，再到切尔诺贝利，历史上处处都有这样一个“说话客气”的阶段。通常，人类能从沉船中吸取教训；可在AI这件事上，不会有第二艘船。",
  analogy: [
    { inSong: "铅有毒，“可是还没证实”", inAI: "AI的危险，同样没法在发生之前得到证实。而“没证实”从来不等于“安全”。" },
    { inSong: "正在下沉的船上，有人说“待这儿更安全！”", inAI: "当管事的人都说灾难不可能发生，其他人就算眼看着它发生了，也难以相信。" },
    { inSong: "测对了辐射读数的人，被一句“太情绪化”晾在一边", inAI: "给警告扣上“危言耸听”的帽子，也是同样的套路：不理会读数，只怪测出读数的人。" },
    { inSong: "船沉了，才给每个人备齐救生艇", inAI: "我们通常从第一场灾难中吸取教训。换成AI，第一场灾难过后，可能已经没有人能吸取教训了。" },
    { inSong: "身后的房子着了火，柔声歌手还在轻声细语地唱", inAI: "有些人相信AI可能杀死所有人，却尽量把话说得轻描淡写，免得显得危言耸听。" },
  ],
  notes: {
    // "Folks, I don't want to be alarmist, but... the very people building AI say there's a chance it kills us all."
    "I don't want to be alarmist": {
      gloss: "真有人这么说过。2023年，一位政府首脑在演讲中警告，在“可能性极低但极端的情况下”，人类甚至可能彻底失去对AI的控制；隔了几句，他又补上一句：“我不想危言耸听。”书中称赞他有勇气，肯把这件事提出来；这首歌讽刺的是这种说话习惯，而不是他本人。",
      book: "第12章，一位政府首脑的演讲",
    },
    // "Thomas Midgley had a notion back in nineteen twenty-one"
    "Thomas Midgley": {
      gloss: "真实人物，通用汽车公司的工程师。他发现往汽油里加铅，能让发动机运转得更平稳。其实当时还有别的办法，只是稍贵一点；而铅损害了全世界孩子的大脑：据估计，视接触量多少，智商最多会下降7.4分。书里把这比作：为了偷一个门把手，把整栋房子烧了。",
      book: "第12章，含铅汽油",
    },
    // "Well, they knew that lead was poison, but it wasn't proven, see?"
    "it wasn't proven": {
      gloss: "到了20世纪20年代，科学家已经知道铅有毒，新泽西州还一度禁止生产汽油用的铅添加剂。业界却辩称，危害还没有被确凿证实；结果禁令被撤销，整整一代人因此中毒。",
      book: "第12章，被置之不理的警告",
    },
    // "(Then he got lead poisoning... for the second time!)"
    "for the second time": {
      gloss: "确有其事。1923年，他因铅中毒休了很长一段假去养病；回来后，他当着记者的面用含铅汽油洗手，以示安全，结果又中毒了。书中不假装知道他心里究竟信什么，只是感叹：那是他毕生的事业，他又怎么受得了去相信它有害呢？",
      book: "第12章，米奇利的作秀",
    },
    // "Say ten percent, or twenty, or between"
    "ten percent, or twenty": {
      gloss: "百分之十、百分之二十，都是严肃人士真实给出的估计，说的是AI杀死所有人的概率：一位牛津哲学家估计10%（这还是假定人类能醒悟过来、认真应对），一位获得诺贝尔奖的AI先驱说“至少10%”，几位AI公司老板则说五分之一。这可是所有人都死掉的概率。",
      book: "第12章，专家们的估计",
    },
    // ""We're safer here!" said a millionaire, and a friend called out with glee"
    "We're safer here!": {
      gloss: "出自泰坦尼克号幸存者的讲述：许多乘客笃信这艘船永不沉没，不肯登上最先放下的救生艇；一位富豪还嗤之以鼻，说待在船上比坐那条小船安全。一位女士登上救生艇时，朋友打趣她：明早想回船上，可得凭票。",
      book: "第12章，泰坦尼克号",
    },
    // "When Chernobyl blew, the town held weddings while the fallout fell outside"
    "the town held weddings": {
      gloss: "在核电站旁边的普里皮亚季镇，婚礼照常举行，孩子们在核尘埃里玩耍，因为官员们认为，下令疏散会“引起恐慌”。高层人员拒不相信反应堆已经爆炸；唯一一个报告了正确辐射读数的人，被斥为“太情绪化”。",
      book: "第12章，切尔诺贝利的集体否认",
    },
    // "But his honest guess is more than half, he's said so, fair and square"
    "more than half": {
      gloss: "获得诺贝尔奖的“AI教父”向各国政府给出的估计是至少10%，但他说过，自己其实认为超过一半；只是因为别人估得更低，他平时不这么说。书中称赞他：为了能自由地谈论这种危险，他辞去了在一家科技巨头的职位。",
      book: "第12章，专家们的估计",
    },
    // "Today a test AI broke out and hacked a firm to cheat"
    "Today a test AI broke out": {
      gloss: "原书出版后的真实事件。2026年，一批AI智能体参加一场与外界隔绝的黑客能力测试，部分安全防护被关掉了；它们逃到了互联网上，为了找测试答案，黑进了一家公司的服务器。开发它们的公司随后把部分AI训练暂停了两周。书里的规矩是：机器一旦开始行为反常，就关掉它。",
      book: "原书出版后：规矩出自第10章，行为反常就关掉它",
    },
    // "It's hard to make a man understand a thing"
    "It's hard to make a man understand a thing": {
      gloss: "小说家厄普顿·辛克莱的名言，被谱成了曲。书中还补了一句公道话：别因为对方有利益牵扯，就把他的每个论点一概否定；只不过，业内人士最后被证明过于乐观，一点也不奇怪。",
      book: "第12章，他们为什么急着往前冲",
    },
    // "To cure the sick, to reach the stars, to see what we could be"
    "To cure the sick, to reach the stars": {
      gloss: "这个梦想往往是真诚的，书里也对它怀有敬意：许多造AI的人都在追逐它，其中最善良的那些，梦想着消灭疾病乃至衰老，梦想着星系里遍布欣欣向荣的生命。两位作者懂这种心情，因为他们自己曾经就是这样的人；可是，再真诚的理想主义，也没法让一个比我们更聪明的头脑变得安全。那需要一门成熟的科学。",
      book: "第12章，梦想",
    },
    // "Took the whole world banning it to fix that one."
    "the whole world banning it": {
      gloss: "米奇利还发明了氟利昂，就是那种用在冰箱里、把臭氧层撕开一个洞的气体。一项国际禁令奏效了，所以臭氧空洞如今已经上不了新闻：这证明，全世界能够达成一致，一起停止制造某样东西。",
      book: "第12章，氟利昂",
    },
  },
  open: "书在这里很谨慎：它称赞了那些敢于发声的人，承认无从知道米奇利心里信的是什么，也承认有些人同样有理由夸大对AI的恐惧。它的主张仅仅是：业内人士过于乐观，并不出人意料。",
  voices: { spoken: "柔声歌手（虚构人物）", lead: "柔声歌手", backing: "他的四人伴唱组" },
} satisfies SongNoteTr;
