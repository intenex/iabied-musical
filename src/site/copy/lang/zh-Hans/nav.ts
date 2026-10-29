/** zh-Hans: the words of src/site/copy/nav.ts (how a translation applies: src/site/copy/i18n.ts). Anything left out stays English. */
import type { Pack } from '../../tables.ts';

export default {
  NAV: {
    navLabel: "主导航",
    skip: "跳到正文",
    homeLabel: "音乐剧《若有人造出它，人人都会死》首页",
    menu: "菜单",
    close: "关闭",
    menuLabel: "今晚节目单",
    menuKicker: "今晚节目单",
    resumeKicker: "上次看到这里",
    resume: (what) => `接着看：${what}`,
    resumeAt: (clock) => `故事里的${clock}`,
    more: "更多",
    mapLabel: "论证全图",
    mapLine: "看这些歌的论点如何一环扣一环。",
    creditsLabel: "致谢",
    creditsLine: "原著，以及短片背后的艺术家、工具和授权许可。",
  },
  DOORS: {
    show: {
      label: "演出",
      line: "按顺序看完整晚：19首歌，和串起它们的故事。",
    },
    songs: {
      label: "歌曲",
      line: "19部短片，任选一部。",
    },
    argument: {
      label: "论证",
      line: "哪一点你不信？找到回答它的那首歌。",
    },
    now: {
      label: "现在怎么办",
      line: "哪怕你只信了四分之一，也有你能做的事。",
    },
  },
  DEEPER: {
    label: "深入了解",
    line: "可以亲手体验的展品，和这些歌背后的研究。",
  },
  LANG_UI: {
    label: "语言",
    lyrics: "歌词语言",
    notYet: "这首歌暂不支持",
  },
} satisfies Pack<'nav'>;
