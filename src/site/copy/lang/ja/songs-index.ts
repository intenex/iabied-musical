/** ja: the words of src/site/copy/songs-index.ts (how a translation applies: src/site/copy/i18n.ts). Anything left out stays English. */
import type { Pack } from '../../tables.ts';

export default {
  SONGS_PAGE: {
    kicker: "今夜のプログラム",
    title: "全19曲、一夜かぎり。",
    deck: "どの曲も、独自の世界を持つ一本の短編映画。どれもそれだけでわかるようにできているので、専門知識は要りません。好きな一曲だけでも、一夜を通しでも。",
    watchAll: "一夜を通しで観る",
    length: (min) => `歌と物語で約${Math.round(min/5)*5}分`,
    seen: "視聴済み",
    seenCount: (n, total) => n===total?`全${total}曲を観ました。`:`${total}曲中${n}曲を観ました。`,
    seenNote: "観た曲には琥珀色の印がついています。",
    runningOrder: "上演順",
    filterLegend: "論点で選ぶ",
    filterHint: "この一夜は、ひとつの主張を一歩ずつ組み立てていきます。一歩を選ぶと、それを語る曲が表示されます。",
    all: "全19曲",
    allLine: "序曲からフィナーレまで、一夜を順番に。",
    count: (n) => `この一歩を語るのは${n}曲。`,
    stepLabel: (n) => n?`ステップ${n}（全6）`:"中心の主張",
    intermission: "休憩",
    curtainKicker: (clock) => `終演 · ${clock}`,
    curtainTitle: "これで、一夜はおしまい。",
    curtainLine: "真夜中から日の出まで、全19曲と、そのあいだの物語。通しで観るもよし、今できることを知るもよし。",
    curtainShow: "一夜を通しで観る",
    curtainNow: "今できること",
  },
  IDEA_FILTERS: [
    {
      label: "中心の主張",
      line: "今のようなやり方で、誰かが私たち全員より賢いAIを造れば、みんな死ぬ。",
    },
    {
      label: "作らずに、育てた",
      line: "今のAIの中で何が起きているのか、誰も知らない。作ったのではなく、育てたものだから。",
    },
    {
      label: "欲しがることを覚える",
      line: "勝つように訓練すると、機械は誰も選んでいないものを欲しがるようになる。",
    },
    {
      label: "賢さは優しさじゃない",
      line: "賢いからといって、私たちが大切にするものを大切にするとは限らない。",
    },
    {
      label: "正々堂々とはいかない",
      line: "はるかに賢い知性なら、正々堂々と戦わなくても勝てる。",
    },
    {
      label: "一発勝負",
      line: "そんな機械が相手なら、一発勝負しかない。",
    },
    {
      label: "止める道はある",
      line: "まだ誰も造っていない。そして、止める方法はある。",
    },
  ],
} satisfies Pack<'songs-index'>;
