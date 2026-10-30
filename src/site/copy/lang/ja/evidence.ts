/** ja: the words of src/site/copy/evidence.ts (how a translation applies: src/site/copy/i18n.ts). Anything left out stays English. */
import type { Pack } from '../../tables.ts';

export default {
  SONG_RESEARCH_CONTEXT: {
    "and-yet": {
      note: "今の能力の伸びは、上限がどこにあるのかも、能力がどれほどの速さで一気に跳ね上がるのかも、この歌の結論が避けられないことも、立証するものではない。",
    },
    "could-a-superintelligence-do-that": {
      note: "この歌が問うのは、未来のシステムに何ができるかだ。ここに挙げた研究は、その問いの一部について答えの幅を絞り込むが、歌が思い描く物理世界でのブレークスルーを実証するものではない。",
    },
    "sixteen-hours": {
      note: "セーブルは、本のシナリオを描くための架空のAIだ。ここに挙げた実験は、物語を検証するものではなく、物語を形づくる個々の仕組みを調べている。",
    },
    "sable-mini": {
      note: "これは、本の架空のシナリオの一部だ。実験室でその前触れが見られても、一連の出来事がすべて起きると立証されるわけではない。",
    },
    "the-world-doesnt-end-when-you-die": {
      note: "この歌は、推測にもとづく未来を劇にしている。研究が裏づけるのは、能力と制御をめぐるもっと狭い問いで、そこにも大きな不確かさが残る。",
    },
    "shut-it-down": {
      note: "各国が足並みをそろえて開発を控えることは、著者たちの政策提案だ。その利点、コスト、実現性、悪用のリスクは、別途比べて検討する必要がある。",
    },
  },
  CLAIMS: {
    conclusion: {
      title: "書名の断言は、最も強く、異論も多い一歩",
      summary: "著者たちは、今の理解のまま超知能を造れば人類は終わる、と結論づけている。",
    },
    "beyond-human": {
      title: "人間の知能は、物理的な上限ではない",
      summary: "機械はいずれ、多くの重要な分野で人間の推論力を上回る可能性がある。",
    },
    feedback: {
      title: "研究の成果が、研究そのものを速めうる",
      summary: "AIの助けを借りたAI研究は、進歩が進歩を呼ぶ循環を生む可能性がある。",
    },
    opacity: {
      title: "訓練のレシピがわかっても、頭の中は読めない",
      summary: "モデルがどう訓練されたかを知っても、なぜそうふるまうのかは部分的にしかわからない。",
    },
    agency: {
      title: "粘り強い問題解決は、目標の追求になりうる",
      summary: "難しい結果をめざす訓練は、計画性と粘り強さに報いるかもしれない。",
    },
    generalization: {
      title: "訓練でのよいふるまいが、別のルールを隠すこともある",
      summary: "学習した目標が、訓練ではうまく働いても、新しい状況では失敗することがある。",
    },
    values: {
      title: "私たちの価値観を知っていても、何を追い求めるかは決まらない",
      summary: "能力と、何を望むかは、別の問題だ。",
    },
    resources: {
      title: "違う目標でも、似た手段が役に立つことがある",
      summary: "資源、生き残り、自立は、多くの目的の役に立ちうる。",
    },
    power: {
      title: "デジタルの行動が、物理的な力に変わりうる",
      summary: "コンピューターは、人やサービスやインフラを通じて、現実の世界に影響を与えうる。",
    },
    "testing-gap": {
      title: "最後のテストは、やり直しがきかないかもしれない",
      summary: "システムが、自分を正す仕組みを力で上回れるようになる前に、安全性が新しい状況でも通用していなければならない。",
    },
    research: {
      title: "安全研究の方向性は、まだ安全の立証ではない",
      summary: "有望な道具にも、肝心の問題を本当に解決するという証拠が、まだ必要だ。",
    },
    race: {
      title: "競争は、不確かな次の一歩に報いることがある",
      summary: "自分だけの利益とみんなで負う害が、判断を別々の方向に引っぱることがある。",
    },
    policy: {
      title: "提案されている対応は、足並みをそろえた自制",
      summary: "著者たちは、超知能に向けた開発のエスカレートを、国際的に止めるよう呼びかけている。",
    },
  },
  STUDY_TITLES: {
    "alignment-faking": "訓練中だけ、従うふりをする",
    "international-safety-2026": "意見の違いも明記した、共同のリスク評価",
    "ai-control": "怪しいコードを書き直すと、妨害を防ぎやすくなった",
    "ai-benefits-productivity": "職場での実際の効果は、一様とは限らない",
    "scaling-monosemanticity": "商用の大規模モデルでも、「概念」を取り出せた",
    "circuit-tracing": "答えの裏にある手順を、一部たどる",
    "attention-qk": "抜け落ちていた「注意」の仕組みを、一部解明",
    "in-context-scheming": "AIは、ひそかな計画を実行できる",
    "agentic-misalignment": "シミュレーションの中の内部脅威",
    "learned-optimization": "練習でうまくいっても、目標まではわからない",
    "goal-misgeneralization": "正しい報酬でも、間違ったルールを教えることがある",
    "emergent-misalignment": "狭い変更が、広い影響を生む",
    "rlhf-preferences": "人間が選んだ「よいほう」から、報酬を学ぶ",
    "constitutional-ai": "原則が、AIの出すフィードバックを導ける",
    "off-switch-game": "停止をめぐる動機は、設計しだい",
    "shutdown-resistance": "作業の完了が、停止とぶつかることがある",
    "researcher-sandbagging": "AI研究アシスタントが、研究を遅らせうる",
    "sleeper-agents": "隠れたふるまいは、再訓練を生き延びることがある",
    "anti-scheming": "訓練で、ひそかなルール違反が減った",
    "reasoning-models-monitoring": "書き出された推論は役立つが、隠されることもある",
    "evaluation-awareness": "エージェントが、解答集を見つけた",
    "weak-to-strong": "強いAIは、弱い先生からも学べる",
    "verification-mechanisms": "その約束は、確かめられるか？",
    "nist-genai-profile": "AIがおかしくなった。次は誰が何をする？",
    "ai-open-models": "モデルのコピーを持つのは誰？",
  },
  EXHIBITS_SHOWN: {
    map: {
      name: "4つの問いでたどる主張",
      doing: "警告を一歩ずつ確かめる",
    },
    learn: {
      name: "機械に教えてみる",
      doing: "小さなAIを作って訓練し、中をのぞく",
    },
    "home/try": {
      name: "同じ答え、違うルール",
      doing: "隠れたルールを2分で見抜く",
    },
    mirror: {
      name: "訓練の鏡",
      doing: "4人の生徒を見分けるテストを探す",
    },
    wish: {
      name: "願いをかなえる機械",
      doing: "機械に、追いかける数字をひとつ与える",
    },
    research: {
      name: "エビデンス",
      doing: "実際の研究と、それぞれが示していないこと",
    },
    deployment: {
      name: "決断の部屋",
      doing: "公開前に、安全策を選ぶ",
    },
    court: {
      name: "ありうる未来の法廷",
      doing: "警告の証拠を吟味する",
    },
    treaty: {
      name: "条約の交渉テーブル",
      doing: "2つの研究所のあいだの約束を守る",
    },
    future: {
      name: "明日からの手紙",
      doing: "未来を思い描いて、そこへ手紙を書く",
    },
  },
  CHAPTERS: {
    Introduction: "はじめに",
    "Ch. 1 · Humanity’s Special Power": "第1章「人類の特別な力」",
    "Ch. 2 · Grown, Not Crafted": "第2章「作ったんじゃない、育てたんだ」",
    "Ch. 3 · Learning to Want": "第3章「欲しがることを覚える」",
    "Ch. 4 · You Don’t Get What You Train For": "第4章「訓練どおりにはならない」",
    "Ch. 5 · Its Favorite Things": "第5章「AIのお気に入り」",
    "Ch. 6 · We’d Lose": "第6章「私たちは負ける」",
    "Ch. 7 · Realization": "第7章「目覚め」",
    "Ch. 8 · Expansion": "第8章「拡大」",
    "Ch. 9 · Ascension": "第9章「上昇」",
    "Ch. 10 · A Cursed Problem": "第10章「呪われた問題」",
    "Ch. 11 · An Alchemy, Not a Science": "第11章「科学ではなく、錬金術」",
    "Ch. 12 · “I Don’t Want to Be Alarmist”": "第12章「不安をあおる気はないけれど」",
    "Ch. 12–13": "第12〜13章",
    "Ch. 13 · Shut It Down": "第13章「止めろ」",
    "Ch. 14 + Closing Words": "第14章と結びの言葉",
  },
  SOURCES: {
    label: (title) => title?`「${title}」の出典と背景`:"このミュージカルの出典と背景",
    header: "出典",
    floating: "歌の裏側",
    songLine: (title) => `「${title}」の出典と背景`,
    overview: "本の主張、エビデンス、未解決の問い",
    kicker: "読み解きの手引き",
    title: "主張をたどる。",
    titleEm: "証拠を確かめる。",
    intro: "このミュージカルは、著者たちの主張を劇にしたものです。研究の成果が裏づけるのは個々の仕組みや反論で、そこには、より大きな結論にかかわる限界もあります。",
    context: {
      lead: "開いたときの場面：",
      title: (title) => `「${title}」`,
      tail: "。再生が進んでも、このカードはその場面のままです。",
    },
    fromBook: "本から",
    chapter: (_book, named) => named,
    companion: "著者による補足資料",
    newTab: "（新しいタブで開きます）",
    research: "主な研究",
    primary: "一次資料",
    library: "研究ライブラリをすべて見る",
    note: "失敗のしかたを調べた研究は、その条件についての証拠です。絶滅の確率を示すものではありません。研究ライブラリには、進展を示す研究や反対の結果、それぞれの研究の限界も載せています。",
  },
} satisfies Pack<'evidence'>;
