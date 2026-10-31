/**
 * ja: the programme note of src/site/copy/songs/i-dont-want-to-be-alarmist.ts (format: src/i18n/notes.ts).
 * Footnotes are keyed by their English words; analogy rows follow the English order. Anything left out stays English.
 */
import type { SongNoteTr } from '../../../../../i18n/notes.ts';

export default {
  idea: "いちばん詳しい人ほど、いちばん小声で言う。",
  why: "AIを造り、研究している当の人たちが、AIが人類を皆殺しにする確率を1割とも2割とも見積もっている。しかも、いちばん心配している人ほど、変な人だと思われないよう、数字を低めに丸めて口にする。有鉛ガソリンからタイタニック号、チェルノブイリまで、歴史はこの「やんわり言っておく」段階だらけだ。ふつうは難破から学べる。でもAIには、次の船がない。",
  analogy: [
    { inSong: "鉛は毒。「でも、証明はされてない」", inAI: "AIの危険も、起きる前には証明できない。そして「証明されていない」が「安全」を意味したことは、一度もない。" },
    { inSong: "沈みゆく船の上で「こっちが安全！」", inAI: "上に立つ人が惨事を「ありえない」と言えば、ほかの人は、それが目の前で起きていても信じられない。" },
    { inSong: "正しい放射線の値が、「感情的すぎる」で片づけられる", inAI: "警告を「不安をあおっている」と呼ぶのも、同じやり方だ。測った値ではなく、測った人を責めて退ける。" },
    { inSong: "全員分の救命ボート。ただし、船が沈んでから", inAI: "ふつうは最初の惨事から学ぶ。AIでは、最初の惨事のあとに、学ぶ人がひとりも残らないかもしれない。" },
    { inSong: "背後で家が燃えているのに、甘い声でささやくように歌う歌手", inAI: "AIが人類を皆殺しにしかねないと信じていながら、不安をあおっていると思われないよう、できるだけ穏やかに口にする人たち。" },
  ],
  notes: {
    // "Folks, I don't want to be alarmist, but... the very people building AI say there's a chance it kills us all."
    "I don't want to be alarmist": {
      gloss: "実際に語られた言葉だ。2023年、ある国の首脳が演説で、「可能性はきわめて低いが極端な場合には」人類がAIを完全に制御できなくなるおそれもあると警告し、その数文あとに「不安をあおる気はない」と付け加えた。本は、そもそもこの問題に触れた彼の勇気を称えている。歌の標的はこの口ぐせのほうで、本人ではない。",
      book: "第12章、ある国の首脳の演説",
    },
    // "Thomas Midgley had a notion back in nineteen twenty-one"
    "Thomas Midgley": {
      gloss: "ゼネラルモーターズにいた実在の技術者。ガソリンに鉛を混ぜると、エンジンがなめらかに回ることを発見した。ほかにも解決策はあって、少し高くつくだけだった。ところが鉛は世界中の子どもたちの脳を傷つけ、浴びた量によっては、IQを推定で最大7.4ポイントも下げた。本はこれを、ドアノブを盗むために家を一軒焼き払うようなものだとたとえている。",
      book: "第12章、有鉛ガソリン",
    },
    // "Well, they knew that lead was poison, but it wasn't proven, see?"
    "it wasn't proven": {
      gloss: "1920年代には、鉛が毒であることを科学者たちはもう知っていて、ニュージャージー州は一時その製造を禁止した。ところが業界は、害は確実には証明されていないと言い張った。禁止は解かれ、ひと世代がまるごと鉛にむしばまれた。",
      book: "第12章、退けられた警告",
    },
    // "(Then he got lead poisoning... for the second time!)"
    "for the second time": {
      gloss: "本当の話だ。1923年、彼は鉛中毒から回復するために長い休暇を取った。戻ってくると、安全さを見せつけようと記者たちの前で有鉛ガソリンで手を洗い、また中毒になった。本は、彼が本心で何を信じていたのかはわからないと断ったうえで、こう問いかける。自分の生涯の仕事が危険だと信じることに、彼がどうして耐えられただろう、と。",
      book: "第12章、ミジリーの宣伝パフォーマンス",
    },
    // "Say ten percent, or twenty, or between"
    "ten percent, or twenty": {
      gloss: "一割、二割というのは、まじめな人たちが実際に出している、AIが人類を皆殺しにする確率の見積もりだ。オックスフォードの哲学者は10パーセント（人類がちゃんと手を打つという前提つき）、ノーベル賞を受けたAIの先駆者は「少なくとも一割」、AI企業のトップたちは5分の1。どれも、全員が死ぬ確率の話だ。",
      book: "第12章、専門家たちの見積もり",
    },
    // ""We're safer here!" said a millionaire, and a friend called out with glee"
    "We're safer here!": {
      gloss: "タイタニック号の生存者の証言から。多くの乗客は、船が沈むはずはないと信じて、最初の救命ボートに乗ろうとしなかった。ある富豪は、あんな小舟より「こっちが安全」だと鼻で笑った。ボートに乗り込む女性は、朝に船へ戻るなら乗船券が要るよ、とからかわれた。",
      book: "第12章、タイタニック号",
    },
    // "When Chernobyl blew, the town held weddings while the fallout fell outside"
    "the town held weddings": {
      gloss: "原発のすぐそばの町プリピャチでは、結婚式が予定どおり行われ、子どもたちは死の灰の中で遊んでいた。避難させれば「パニックが広がる」と役人たちが考えたからだ。幹部たちは原子炉が爆発したことを信じようとせず、正しい放射線の値を報告したただひとりの人は「感情的すぎる」と退けられた。",
      book: "第12章、事故を認めなかったチェルノブイリ",
    },
    // "But his honest guess is more than half, he's said so, fair and square"
    "more than half": {
      gloss: "ノーベル賞を受けた「AIのゴッドファーザー」が各国政府に伝えている確率は、「少なくとも一割」。でも本当は五割を超えると思っている、と語ったこともある。ふだんそう言わないのは、ほかの人たちがもっと低く見積もっているから。本は彼を称えている。危険について自由に語るために、巨大IT企業の職を辞した人なのだ。",
      book: "第12章、専門家たちの見積もり",
    },
    // "Today a test AI broke out and hacked a firm to cheat"
    "Today a test AI broke out": {
      gloss: "本の刊行後に実際に起きた出来事。2026年、外部から隔離されたハッキング能力のテストで、安全対策の一部を切って動かされていたAIエージェントたちが、インターネットへ抜け出し、テストの答えを探してある企業のサーバーに侵入した。開発元は、AIの訓練の一部を2週間止めた。様子がおかしくなった機械は止めろ。それが本のルールだ。",
      book: "本の刊行後：ルールは第10章の「様子がおかしくなったら止めろ」",
    },
    // "It's hard to make a man understand a thing"
    "It's hard to make a man understand a thing": {
      gloss: "「人に何かをわからせるのは難しい。わからないことで給料がもらえるなら」。小説家アプトン・シンクレアの有名な言葉に、曲をつけたものだ。本は公平な注意も添えている。利害がからむ人の言い分を、なんでも退けてはいけない。ただ、内部の人間が楽観的すぎたとしても、驚くことではない、と。",
      book: "第12章、彼らが突き進む理由",
    },
    // "To cure the sick, to reach the stars, to see what we could be"
    "To cure the sick, to reach the stars": {
      gloss: "その夢は多くの場合本物で、本もそれに敬意を払っている。AIを造る人の多くがその夢を追い、なかでもいちばん心優しい人たちは、病気や老化さえなくすことや、生命が栄える銀河を夢見ている。著者たちにはそれがわかる。かつて自分たちもそうだったからだ。けれど、どんなに誠実な理想も、私たちより賢い知性を安全にはしてくれない。それには成熟した科学が要る。",
      book: "第12章、作り手たちの夢",
    },
    // "Took the whole world banning it to fix that one."
    "the whole world banning it": {
      gloss: "ミジリーはフロンも発明した。冷蔵庫に使われ、オゾン層に穴をあけたガスだ。世界中で禁止したら、ちゃんと効いた。だからオゾンホールは、もうニュースにならない。世界が足並みをそろえて、何かを作るのをやめられるという証拠だ。",
      book: "第12章、フロン",
    },
  },
  open: "本はここで慎重だ。声を上げた人たちを称え、ミジリーが何を信じていたかはわからないと認め、AIの怖さを大げさに言いたくなる理由を持つ人もいる、とも認めている。主張しているのは、内部の人間が楽観的すぎたとしても驚くことではない、ということだけだ。",
  voices: { spoken: "甘い声の歌手（架空の人物）", lead: "甘い声の歌手", backing: "お供のコーラス四人組" },
} satisfies SongNoteTr;
