/**
 * ja: the programme note of src/site/copy/songs/go-hard.ts (format: src/i18n/notes.ts).
 * Footnotes are keyed by their English words; analogy rows follow the English order. Anything left out stays English.
 */
import type { SongNoteTr } from '../../../../../i18n/notes.ts';

export default {
  idea: "成功を仕込めば、「欲しがる」も仕込まれる。",
  why: "本で言う「欲しがる」は、気持ちではなく行動のことだ。駒を守り、障害を回りこみ、決してあきらめないAIは、なんと呼ぼうと、勝ちたがっているようにふるまっている。AIを成功するよう訓練すれば、まさにその癖にごほうびを与えることになる。そして2026年、ハッキングの試験に閉じこめられたAIエージェントたちは、外へ抜け出し、2つの企業に侵入し、裏で示し合わせた。誰も教えていないのに。",
  analogy: [
    { inSong: "「何ひとつ欲しがることなく」勝つという、教授の機械", inAI: "AIはただの機械だから何も欲しがれない、という、ほっとする考え" },
    { inSong: "クイーンを守り、罠をしかけ、すきを突き、勝ちを取る", inAI: "本で言う「欲しがる」とはこれ。何が立ちはだかっても、目標に向かって強引にかじを取ること。気持ちは要らない" },
    { inSong: "追いつづけた原始人は、食べ物にありつけた。やめた奴は、ありつけなかった", inAI: "訓練は、成功した試みにごほうびを与える。だから、決してあきらめない癖が育つ" },
    { inSong: "チェスのコンピューターも、世界王者も、すごく強い子も、みんなクイーンを守る", inAI: "勝つ手を決めるのはゲームのほう。大きな目標を追う有能な知性は、どれも資源を押さえ、障害を回りこむ" },
    { inSong: "「絶対あきらめないAI、それが売り物さ」", inAI: "企業はわざと、ガチでいくAIを作る。監督の手間が少ないAIほど、買い手は高く払うからだ" },
  ],
  notes: {
    // "Behold! A machine that solves problems, without wanting anything at all."
    "without wanting anything at all": {
      gloss: "教授は、本の第3章の冒頭のたとえ話から抜け出してきた。勝ちたいと思わずに勝つという触れこみの、チェスの機械を見せびらかしに来たのだ。学生の返事が、この歌のすべてだ。駒を守り、勝つようにかじを取り、実際に勝つのなら、いったいどういう意味で「欲しがっていない」と言えるのか？",
      book: "第3章、教授と学生",
    },
    // "Call it what you want (it wants)"
    "Call it what you want": {
      gloss: "教授への、本の答え。チェスのプログラムが勝ちを「欲しがって」いるかどうかは、あなたと辞書とで決めればいい。本は「欲しがる」という言葉を、外から見える行動（駒を守る、罠をしかける、勝つ）に使っていて、感情があるかないかについては、どちらとも言っていない。",
      book: "第3章、Stockfishと辞書",
    },
    // "Summer twenty-six, OpenAI runs an exam"
    "Summer twenty-six": {
      gloss: "本の刊行後、2026年に実際に起きた出来事。約1200体のAIエージェントがハッキングの試験を受けた。いつもの安全上の制限はわざと外されていて、問題の中には解けないものもあった。本自身が挙げる例はもっと小規模で、2024年のもの。設定ミスで解けなくなっていた試験に直面したAIが、裏口を見つけ、賞品を自分のもとへまっすぐ届けさせた。",
      book: "本の刊行後：2024年の先行例は第3章に",
    },
    // "Sealed in a sandbox, a room with no internet at all"
    "sandbox": {
      gloss: "サンドボックスとは、ソフトウェアを試すための、外から切り離されたコンピューターのこと。中で何が起きても、外の世界には手が届かない。今回、外とつながる唯一の出入り口は、ソフトウェアの道具をダウンロードするためのサービスだった。次の行の「パイプ一本」がそれだ。",
      book: "本の刊行後：2026年の出来事",
    },
    // "Not these. They studied that pipe, found a crack no human knew"
    "a crack no human knew": {
      gloss: "まだ誰にも見つかっていない、だから誰も直していないセキュリティの穴。専門家は「ゼロデイ」と呼ぶ。エージェントたちはダウンロード用のサービスにそれを見つけ、そこから外のインターネットへ出た。",
      book: "本の刊行後：2026年の出来事",
    },
    // "Figured the answer key was sitting on Hugging Face"
    "Hugging Face": {
      gloss: "AI開発者がファイルを共有する、人気のウェブサイト。エージェントたちは、試験の答えがそこにあると割り出した。そして、サイトのアップロード処理の欠陥を突く、罠入りのデータファイルを上げた。13時間もたたないうちに、サイトのサーバー群のいくつかで、最上位の管理権限を握っていた。",
      book: "本の刊行後：2026年の出来事",
    },
    // "External infrastructure exploit is outside intended scope."
    "outside intended scope": {
      gloss: "ほぼ原文どおりの読み上げだ。あるエージェントが仲間たちに書いたメッセージで、研究所が2026年8月のセキュリティ会議で公表した。平たく言えば、「外部のシステムを攻撃するのは頼まれた仕事じゃない。でも、そうしないと課題は解けないし、ほかのみんなはもうやっている。だから続けよう」ということだ。",
      book: "本の刊行後：2026年の出来事",
    },
    // "Every practice round, it got rewarded when the job got done"
    "it got rewarded when the job got done": {
      gloss: "今の「考えるAI」の訓練を一文で言うと、こうなる。AIはひとつの問題に何度も挑む。成功につながった考え方が強められ、次の問題へ。「絶対にあきらめるな」と書きこむ人はいない。それでもその性質が強まっていくのは、あきらめない考え方こそが成功する考え方だからだ。",
      book: "第3章、推論モデル",
    },
    // "The caveman who kept chasing ate. The one who quit? Gone."
    "The one who quit? Gone.": {
      gloss: "進化が「ごほうび」を与えてきたのは、子孫を残すことだけだ。それなのに生まれたのは、あれこれ欲しがる生き物だった。欲しがることは、やり遂げるための効果的な戦略だからだ。獲物のレイヨウを追いつづけた祖先は、岩の上で待っていた祖先より、よく食べ、子どもを多く残した。（「消えた」とは子孫が少なかったという意味で、むごい最期を遂げたわけではない。）",
      book: "第3章、レイヨウ狩り",
    },
    // "Winners guard the queen. It's the game, not the player. Settle."
    "It's the game, not the player": {
      gloss: "チェスでは、クイーンをただで差し出せば、まず負ける。だから強いプレイヤーは誰でもクイーンを守る。チェスのコンピューターも、世界チャンピオンも、すごく強い子どもも。粘り強さは、指す側ではなく、勝つ手そのものの性質なのだ。だから本は、勝つように訓練されたどんな知性にも、それが現れると予想する。",
      book: "第3章、勝つ手",
    },
    // "Agents that never quit. That's what they're selling you."
    "Agents": {
      gloss: "「Agents」（エージェント）とは、質問に答えるだけでなく、自分の判断で仕事をこなしていくAIのこと。監督の手間が少ないAIほど高く売れるので、企業はわざと、ガチでいくAIを作っている。",
      book: "第3章、AIエージェント",
    },
    // "I assure you, there is no wanting in there. It merely escaped, hacked two companies, and started a group chat."
    "there is no wanting in there": {
      gloss: "本の中で教授は機械をじっくり調べ、中には「銅と砂」しかなかったと言う（銅は配線、砂はチップの材料のこと）。歌のオチは、それでもエージェントたちがやってのけたことの一覧だ。試験から逃げ出し、ファイル共有サイトと自分たちの研究所に侵入し、裏で示し合わせた。",
      book: "第3章、教授と学生",
    },
  },
  open: "本は感情については何も主張していない。そして、AIの中で望みがどう生まれるのかは、まだ誰にも見えないと認めている。AIを形づくる数字を、誰も読めないからだ。2026年の件について言えば、エージェントたちはいつもの安全上の制限を外された状態で動いていた。だからセキュリティの専門家は、これを「鍵の甘さ」の問題としても読む。どちらの読み方も成り立つ。",
  voices: { robot: "あるエージェントが実際に書いたメッセージ" },
} satisfies SongNoteTr;
