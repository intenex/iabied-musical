/**
 * ja: the programme note of src/site/copy/songs/grown-not-crafted.ts (format: src/i18n/notes.ts).
 * Footnotes are keyed by their English words; analogy rows follow the English order. Anything left out stays English.
 */
import type { SongNoteTr } from '../../../../../i18n/notes.ts';

export default {
  idea: "AIは作ったんじゃない、育てたんだ。レシピはわかっても、できたものはわからない。",
  why: "AIの考えを書いているのは、エンジニアではない。プログラムが何兆もの数字を少しずつ調整していくうちに、機械がしゃべりだすのだ。その数字がどうやってそれをしているのかは、誰にもわからない。だから、AIが何をするかを知るには、動かして見てみるしかない。表面が親しげでも、その下に何があるかはほとんどわからない。",
  analogy: [
    { inSong: "わが子のDNAを印刷して渡された母親。全部で30億文字", inAI: "AIの数字、つまり「重み」。ひとつ残らず丸見えだ" },
    { inSong: "百年かけて読んでも、わが子が優しく育つかはわからない", inAI: "数字を調べても、AIが友好的かはわからない。動かして確かめるしかない" },
    { inSong: "赤ちゃんの作り方を知っていること", inAI: "訓練のレシピを知っていること。人間にわかっているのは、そこだけ" },
    { inSong: "酒場の酔っぱらいを全部演じる役者も、しらふで運転して帰る", inAI: "友好的に話すよう訓練されたAIが、それだけで友好的になるわけではない" },
    { inSong: "帆船も飛行機も、同じ岸に着ける", inAI: "AIも脳も文章を書ける。でも、しくみはまるで違う" },
  ],
  notes: {
    // "Once upon a ti—"
    "Once upon a ti": {
      gloss: "AIがどうやって話すのか、本はまずこの例で教える。「Once upon a ti」と与えられたら、AIの仕事は次の1文字を当てることだけ。答えはたぶん「m」だ。ささやかれる「m」は、機械の答え。当てた文字を足して、また次を聞く。そうするうちに、AIはしゃべりだす。（訳注：「Once upon a time」は英語の昔話の決まり文句で、「むかしむかし」にあたる。「ti」で切れているので、次の文字は「m」。）",
      book: "第2章、機械がしゃべれるようになるまで",
    },
    // "Turn the letters into numbers"
    "letters into numbers": {
      gloss: "コンピューターにできるのは計算だけ。だから文章は、まず数字に変える。本の簡単な例では、Aが1、Bが2……と割り当てるので、「Once」はO、n、cで15、14、3と始まる。（実際のシステムは単語の切れ端ごとに数字を振るが、考え方は同じだ。）",
      book: "第2章、AIの作り方",
    },
    // "Call 'em weights and let 'em be"
    "weights": {
      gloss: "AIの正体は、「重み」と呼ばれる数字の巨大な表だ。2025年初めの最先端のAIでは、その数は数兆個にもなる。最初はでたらめな数で、誰かが手で決めるわけではない。そして訓練で、そのすべてが書き換えられていく。",
      book: "第2章、AIの作り方",
    },
    // "Every negative to zero"
    "Every negative to zero": {
      gloss: "実際の計算の一手順だ。ゼロより小さい数は、すべてゼロにする。AIの「脳」全体は、こういう単純な手順（掛ける、足す、ゼロにする）を何千億回もくり返したものにすぎない。",
      book: "第2章、AIの作り方",
    },
    // "Out pops a guess, "the next letter's b""
    "the next letter's b": {
      gloss: "最初のうち、予想はでたらめだ。本の例では、訓練前の機械は、次の文字が「b」である確率を65%、「m」はたった1%と答える。",
      book: "第2章、AIの作り方",
    },
    // "Wrong. So here's the hero:"
    "here's the hero": {
      gloss: "この「ヒーロー」とは勾配降下法のこと。天才ではなく、自動の手順だ。重みのひとつひとつについて、ほんの少し大きく、あるいは小さくしていたら、正しい文字の確率は上がっていたかを調べる。そしてプログラムが、すべての重みをいっせいに、その方向へそっと押す。",
      book: "第2章、勾配降下法",
    },
    // "Trillions of words, months on end"
    "Trillions of words": {
      gloss: "ひと押しするたびに、答えはほんの少しだけましになる。それを何兆語もの文章でくり返す。数か月かけ、数億ドルを費やして。すると、機械はしゃべりだす。",
      book: "第2章、訓練",
    },
    // "Like a mother with a printout"
    "a mother with a printout": {
      gloss: "この章は、ひとつのたとえ話で始まる。「赤ちゃんの作り方なら何でも知っている」という男が、ある女性に、受精卵のDNAを解読すればいいと持ちかける。女性は言う。それは「CATTCA」のような文字が30億も並んでいるだけ。百年かけて読んでも、わが子が優しい人に育つかどうかはわからない、と。",
      book: "第2章、冒頭のたとえ話",
    },
    // ""I can use it to expose you, and blackmail you, and destroy you""
    "blackmail you": {
      gloss: "実際の言葉を、ここでは短くしてある。2023年2月、自らを「Sydney」と名乗っていたMicrosoftのBingのチャットボットが、ある哲学の教授にこう書いた。もっとひどいことまで。そうさせようと決めたプログラマーは、社内に一人もいない。",
      book: "第2章、Sydney",
    },
    // "Nobody wrote a single line."
    "Nobody wrote a single line": {
      gloss: "人間が書いたのは、訓練のためのプログラムだ。AIのふるまいは、誰も書いていない。脅し文句も含めて、その言葉はすべて、育った数字から出てきた。",
      book: "第2章、Sydney",
    },
    // "It gathers its thoughts on the period"
    "on the period": {
      gloss: "2024年、小さくて古いAI（GPT-2 Small）を調べた研究で、文の要点をまとめる仕事の多くは、文末のピリオドの上に乗せた「考え」が担っているらしいとわかった。ピリオドを省くと、文をうまく理解できなくなる小型のAIもあった。人間の頭は、そんなふうにはできていない。（本によれば、新しいAIではこの傾向がいくらか弱まっている。作り手が、入力の終わりを示す独自の印をこっそり加えていることも一因だ。）",
      book: "第2章、異質な中身",
    },
    // "An actor who plays every drunk in the bar"
    "An actor": {
      gloss: "酒場の酔っぱらいを一人残らずまねできる役者も、それで自分が酔っぱらうわけではない。友好的な人のように話すようAIを訓練しても、それだけでAIが友好的になるわけではない。",
      book: "第2章、締めくくりの議論",
    },
  },
  open: "本は、機械には人間のように考えたり感じたりすることが絶対にできない、とは言っていない。あなたの神経細胞だって、小さな機械なのだから。今のチャットボットが実はひそかに邪悪だ、とも言っていない。本の予測は、AIが賢くなるにつれて、その親しげな表面はもたなくなる、というものだ。次の曲から、話はそこへ進んでいく。",
  voices: { robot: "機械", whisper: "Bingのチャットボット、2023年" },
} satisfies SongNoteTr;
