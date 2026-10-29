/** ja: the words of src/site/copy/nav.ts (how a translation applies: src/site/copy/i18n.ts). Anything left out stays English. */
import type { Pack } from '../../tables.ts';

export default {
  NAV: {
    navLabel: "メイン",
    skip: "本文へスキップ",
    homeLabel: "ミュージカル『誰かが造れば、みんな死ぬ』ホーム",
    menu: "メニュー",
    close: "閉じる",
    menuLabel: "今夜のプログラム",
    menuKicker: "今夜のプログラム",
    resumeKicker: "前回の続き",
    resume: (what) => `${what}から再開`,
    resumeAt: (clock) => `物語の${clock}`,
    more: "その他",
    mapLabel: "主張の全体図",
    mapLine: "各曲の主張が、どう積み重なっていくか。",
    creditsLabel: "クレジット",
    creditsLine: "原作の本と、映像を支えるアーティストやツール、そのライセンス。",
  },
  DOORS: {
    show: {
      label: "本編",
      line: "一夜を通しで。全19曲と、そのあいだの物語。",
    },
    songs: {
      label: "曲一覧",
      line: "19本の短編映画から、好きな一本を。",
    },
    argument: {
      label: "主張",
      line: "どこが腑に落ちませんか？ その疑問に答える曲が見つかります。",
    },
    now: {
      label: "今できること",
      line: "4分の1でも本当だと思えたなら、できることがあります。",
    },
  },
  DEEPER: {
    label: "もっと深く",
    line: "体験型の展示と、歌の裏にある研究。",
  },
  LANG_UI: {
    label: "言語",
    lyrics: "歌詞の言語",
    notYet: "この曲はまだ対応していません",
  },
} satisfies Pack<'nav'>;
