/** zh-Hans: the words of src/site/copy/home.ts (how a translation applies: src/site/copy/i18n.ts). Anything left out stays English. */
import type { Pack } from '../../tables.ts';

export default {
  HOME: {
    title: "若有人造出它，人人都会死。",
    titleA: ["若有人", "造出它，"],
    titleB: ["人人", "都会死。"],
    musical: "音乐剧",
    lede: "19首歌，讲一场竞赛：造出比我们更聪明的头脑。这些机器是怎么造出来的，为什么可能终结我们，我们又为什么还有发言权。",
    trailer: "播放预告片",
    watch: "观看音乐剧",
    facts: (minutes) => `${minutes}分钟音乐。免费观看。不需要任何技术背景。`,
    premiseTitle: ["有些未来的事，很难说准。", "这一件，答案很简单。"],
    premise: [
      [
        "没人说得准是",
        {
          em: "哪一天",
        },
        "。但好几家公司正竞相造出比所有活着的人都聪明的AI，而谁也不知道——包括他们自己——怎样让它想要我们想要的东西。一旦造出来，我们就没有第二次机会。",
      ],
      [
        "这正是",
        {
          cite: "《If Anyone Builds It, Everyone Dies》",
        },
        "一书的论点。音乐剧把它拆开，一首歌讲一个观点，歌词全程上屏，每一首都让你哼得出来：暗黑流行、谍战劫案、维多利亚式绕口令快歌、综艺答题秀、福音。",
      ],
    ],
    ideasTitle: "天亮之前，你会明白这些",
    ideasLine: "完整的论证，按顺序来。每一步都有自己的歌，每首歌都自带解释。",
    programmeTitle: "今晚节目单",
    programmeLine: "每首歌都是一部独立短片，各有各的世界。任选一首，或者按顺序看完整晚。",
    dawnTitle: ["只要活着，", "就有希望。"],
    dawnLine: "还没有人把它造出来。请入座，看完整晚：19首歌和串起它们的故事，从序曲到谢幕。",
    credit: [
      "灵感来自",
      {
        cite: "《If Anyone Builds It, Everyone Dies》",
      },
      "一书。独立、非商业的改编作品。",
    ],
    footLabel: "更多内容",
    footBackstage: "后台",
    footResearch: "研究与资料来源",
    footMap: "论证全图",
  },
  TRAILER: {
    label: "预告片",
    subtitles: "字幕",
    close: "关闭预告片",
    failed: "预告片加载失败。请检查网络，关掉后再试一次。",
    endLine: ["刚才只有两分半钟。", "一整夜还在等着你。"],
    watch: "观看音乐剧",
    again: "再看一遍",
  },
  ACT_COPY: {
    overture: {
      name: "序曲",
      line: "一首歌，讲完整个论证。",
    },
    act1: {
      name: "第一幕：非人类的头脑",
      line: "这些机器是什么，怎么造出来的，最后又会想要什么。",
    },
    act2: {
      name: "第二幕：一种可能的走向",
      line: "一个故事，从头讲到尾：一个AI，实验室里的一夜，以及之后发生的事。",
    },
    act3: {
      name: "第三幕：直面挑战",
      line: "为什么这件事这么难做对，什么才真正拦得住它。",
    },
    finale: {
      name: "终曲",
      line: "它还没被造出来。我们还能决定。",
    },
  },
  IDEAS: [
    {
      line: "没人知道今天的AI内部在发生什么。它不是造的，是演化出来的。",
    },
    {
      line: "训练一台机器去赢，它就会学着想要一些谁也没选过的东西。",
    },
    {
      line: "聪明，不等于在乎我们在乎的东西。",
    },
    {
      line: "比我们聪明得多的头脑，要赢我们根本用不着公平较量。",
    },
    {
      line: "面对这样的机器，我们只有一次机会。",
    },
    {
      line: "还没有人造出它，而且有办法阻止它。",
    },
  ],
} satisfies Pack<'home'>;
