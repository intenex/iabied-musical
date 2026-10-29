/** zh-Hans: the words of src/site/copy/site.ts (how a translation applies: src/site/copy/i18n.ts). Anything left out stays English. */
import type { Pack } from '../../tables.ts';
import { clockZh } from '../clock.ts';

export default {
  SITE: {
    name: "音乐剧《若有人造出它，人人都会死》",
    short: "音乐剧《若有人造出它》",
    markTitle: "若有人造出它",
    markSub: "音乐剧",
    credit: "灵感来自《If Anyone Builds It, Everyone Dies》一书。独立、非商业的改编作品。",
    book: "《If Anyone Builds It, Everyone Dies》",
    quote: (line) => `“${line}”`,
    watch: "观看",
    /** the story's hours in this language (lang/clock.ts) */
    clock: clockZh,
    space: '',
  },
  PAGES: {
    home: {
      title: "音乐剧《若有人造出它，人人都会死》",
      description: "19首歌，讲人类竞相造出比自己更聪明的AI：它为什么可能终结我们，我们又为什么还有发言权。免费观看。",
    },
    show: {
      title: "演出",
      description: "一次看完整部音乐剧：19首歌和串起它们的故事，从午夜到黎明。免费观看。",
    },
    songs: {
      title: "歌曲",
      description: "19首歌，每首都是一部独立短片：暗黑流行、谍战劫案、绕口令快歌、综艺答题秀、福音……",
    },
    argument: {
      title: "论证",
      description: "哪一点你不信？挑出你的疑问，看那首回答它的歌。",
    },
    credits: {
      title: "致谢",
      description: "这部音乐剧依据的原著，以及短片里每一份别人的心血：艺术家、字体、代码与工具，附各自的授权许可。",
    },
    now: {
      title: "现在怎么办",
      description: "哪怕你只信了四分之一，这些事也有用：冷静、合法、具体。",
    },
  },
  SHARE: {
    songTail: (n, of) => `免费音乐剧第${n}首，共${of}首。全剧讲的是人类竞相造出比自己更聪明的AI。`,
    songCardAlt: (title) => `《${title}》：歌曲短片中的一帧画面，配有歌名`,
    siteCardAlt: "音乐剧《若有人造出它，人人都会死》预告片画面",
  },
  LOAD_ERROR: {
    title: "这个页面没有加载出来。",
    line: "请检查网络连接，然后重试。",
    retry: "重试",
    home: "返回首页",
  },
  FILM_ERROR: {
    title: "这部短片没有加载出来。",
    line: "请检查网络连接，然后重试。",
    retry: "重试",
  },
} satisfies Pack<'site'>;
