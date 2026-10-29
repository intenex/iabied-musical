/** ja: the words of src/site/copy/site.ts (how a translation applies: src/site/copy/i18n.ts). Anything left out stays English. */
import type { Pack } from '../../tables.ts';
import { clockJa } from '../clock.ts';

export default {
  SITE: {
    name: "ミュージカル『誰かが造れば、みんな死ぬ』",
    short: "ミュージカル『誰かが造れば』",
    markTitle: "誰かが造れば",
    markSub: "ミュージカル",
    credit: "書籍『If Anyone Builds It, Everyone Dies』に着想を得た、非営利の自主制作による翻案です。",
    book: "『If Anyone Builds It, Everyone Dies』",
    quote: (line) => `「${line}」`,
    watch: "観る",
    /** the story's hours in this language (lang/clock.ts) */
    clock: clockJa,
    space: '',
  },
  PAGES: {
    home: {
      /** must stay exactly SITE.name: the home tab shows the name alone */
      title: "ミュージカル『誰かが造れば、みんな死ぬ』",
      description: "人間より賢いAIをめぐる開発競争。なぜそれが人類の終わりになりうるのか、そしてなぜ私たちにはまだ選ぶ道があるのか。全19曲、無料で観られます。",
    },
    show: {
      title: "本編",
      description: "ミュージカルを最初から最後まで通しで。全19曲と、そのあいだの物語を、真夜中から夜明けまで。無料で観られます。",
    },
    songs: {
      title: "曲一覧",
      description: "全19曲、それぞれが一本の短編映画。ダークポップ、スパイ映画風の潜入劇、早口歌、クイズ番組、ゴスペルまで。",
    },
    argument: {
      title: "主張",
      description: "どこが腑に落ちませんか？ 疑問を選ぶと、それに答える曲が観られます。",
    },
    credits: {
      title: "クレジット",
      description: "このミュージカルの原作の本と、映像に関わったすべての仕事。アーティスト、フォント、コード、ツールを、それぞれのライセンスとともに。",
    },
    now: {
      title: "今できること",
      description: "4分の1でも信じられたなら、できることがあります。落ち着いて、合法的に、具体的に。",
    },
  },
  SHARE: {
    songTail: (n, of) => `人間より賢いAIをめぐる競争を描いた無料のミュージカル、全${of}曲中の第${n}曲。`,
    songCardAlt: (title) => `「${title}」の映像の一場面（タイトル入り）`,
    siteCardAlt: "ミュージカル『誰かが造れば、みんな死ぬ』予告編の一場面",
  },
  LOAD_ERROR: {
    title: "このページを読み込めませんでした。",
    line: "接続を確かめて、もう一度お試しください。",
    retry: "もう一度試す",
    home: "トップページへ",
  },
  FILM_ERROR: {
    title: "この映像を読み込めませんでした。",
    line: "接続を確かめて、もう一度お試しください。",
    retry: "もう一度試す",
  },
} satisfies Pack<'site'>;
