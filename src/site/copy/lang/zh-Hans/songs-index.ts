/** zh-Hans: the words of src/site/copy/songs-index.ts (how a translation applies: src/site/copy/i18n.ts). Anything left out stays English. */
import type { Pack } from '../../tables.ts';

/** small counts as Chinese says them ("两首歌", not "二首歌") */
const NUMBER_WORDS = ['零', '一', '两', '三', '四', '五', '六', '七', '八', '九'];

export default {
  SONGS_PAGE: {
    kicker: "今晚节目单",
    title: "19首歌，一夜唱完。",
    deck: "每首歌都是一部独立短片，各有各的世界，而且每首都自带解释：不需要任何技术背景。任选一首，或者按顺序看完整晚。",
    watchAll: "看完整晚",
    length: (min) => `约${Math.round(min/5)*5}分钟，含歌曲与故事`,
    seen: "已看",
    seenCount: (n, total) => n===total?`${total}首你全看过了。`:`你已看过${n}首，共${total}首。`,
    seenNote: "看过的已用琥珀色标出。",
    runningOrder: "演出顺序",
    filterLegend: "按观点浏览",
    filterHint: "整晚只讲一个论证，一步一步来。选一步，看看讲这一步的歌。",
    all: "全部19首",
    allLine: "整晚按顺序，从序曲到终曲。",
    count: (n) => `讲这一步的歌有${NUMBER_WORDS[n]??n}首。`,
    stepLabel: (n) => n?`第${n}步，共6步`:"总论点",
    intermission: "幕间休息",
    curtainKicker: (clock) => `落幕 · ${clock}`,
    curtainTitle: "整晚就到这里。",
    curtainLine: "19首歌和串起它们的故事，从午夜到日出。一口气看完，或者看看你能做些什么。",
    curtainShow: "看完整晚",
    curtainNow: "现在怎么办",
  },
  IDEA_FILTERS: [
    {
      label: "总论点",
      line: "若有人用类似今天的方法，造出比我们所有人都聪明的AI，人人都会死。",
    },
    {
      label: "演化出来的",
      line: "没人知道今天的AI内部在发生什么。它不是造的，是演化出来的。",
    },
    {
      label: "学会了想要",
      line: "训练一台机器去赢，它就会学着想要一些谁也没选过的东西。",
    },
    {
      label: "聪明不等于善良",
      line: "聪明，不等于在乎我们在乎的东西。",
    },
    {
      label: "没有公平较量",
      line: "比我们聪明得多的头脑，要赢我们根本用不着公平较量。",
    },
    {
      label: "只有一次机会",
      line: "面对这样的机器，我们只有一次机会。",
    },
    {
      label: "有办法阻止",
      line: "还没有人造出它，而且有办法阻止它。",
    },
  ],
} satisfies Pack<'songs-index'>;
