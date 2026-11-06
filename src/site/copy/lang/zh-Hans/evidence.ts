/** zh-Hans: the words of src/site/copy/evidence.ts (how a translation applies: src/site/copy/i18n.ts). Anything left out stays English. */
import type { Pack } from '../../tables.ts';

export default {
  SONG_RESEARCH_CONTEXT: {
    "and-yet": {
      note: "眼下的能力提升，既说明不了上限在哪里，也说明不了能力会以多快的速度腾飞，同样证明不了这首歌的结论必然成真。",
    },
    "could-a-superintelligence-do-that": {
      note: "这首歌问的是，未来的系统可能做到什么。这些研究能为这个问题的某些部分划出边界，但并没有证明歌里设想的那些物理突破。",
    },
    "sixteen-hours": {
      note: "Sable是书中情景的一个虚构示例。这些实验研究的是构成这个情景的个别机制，而不是在验证这个故事。",
    },
    "sable-mini": {
      note: "这是书中虚构情景的一部分。实验室里出现的先兆，并不能证明整条链条都会发生。",
    },
    "the-world-doesnt-end-when-you-die": {
      note: "这首歌演绎的是一个推测中的未来。研究能支撑的，是关于能力和控制的一些更窄的问题，而且仍有很大的不确定性。",
    },
    "shut-it-down": {
      note: "协调一致的克制，是两位作者提出的政策主张。它的好处、代价、可行性以及被滥用的风险，都需要另行比较。",
    },
  },
  CLAIMS: {
    conclusion: {
      title: "书名的笃定，是话说得最满、也有争议的一步",
      summary: "两位作者的结论是：以目前的认识去造超级智能，会终结人类。",
    },
    "beyond-human": {
      title: "人类智能并不是物理上限",
      summary: "机器终有一天可能在许多重要领域超越人类的推理能力。",
    },
    feedback: {
      title: "研究成果可能反过来给研究者提速",
      summary: "借助AI来做AI研究，可能形成一个反馈循环。",
    },
    opacity: {
      title: "训练配方不等于读得懂的头脑",
      summary: "知道一个模型是怎么训练出来的，对它为什么会这样表现，也只能了解一部分。",
    },
    agency: {
      title: "锲而不舍地解决问题，可能变成追求目标",
      summary: "为难以达成的结果而训练，可能会奖励规划和坚持。",
    },
    generalization: {
      title: "训练中表现好，可能藏着另一条规则",
      summary: "学到的目标可能在训练中表现良好，到了新环境却失灵。",
    },
    values: {
      title: "懂得我们的价值观，不等于决定了要追求什么",
      summary: "能力和偏好，是两个不同的问题。",
    },
    resources: {
      title: "不同的目标，可能偏爱相似的手段",
      summary: "资源、生存和独立，对许多目标都可能有帮助。",
    },
    power: {
      title: "数字世界的行动，可能变成现实中的力量",
      summary: "计算机可以通过人、各种服务和基础设施来影响世界。",
    },
    "testing-gap": {
      title: "最后那场考验，可能难以挽回",
      summary: "在系统强大到能压倒纠错机制之前，它的安全表现就必须在新情况下也站得住。",
    },
    research: {
      title: "有了安全研究的方向，还不等于有了安全论证",
      summary: "有前景的工具，仍需要证据证明它们能解决相应的问题。",
    },
    race: {
      title: "竞争可能奖励迈出没把握的下一步",
      summary: "私人的收益和大家共担的危害，可能把决策往不同的方向拉扯。",
    },
    policy: {
      title: "提出的对策是协调一致的克制",
      summary: "两位作者呼吁国际社会叫停向超级智能的升级。",
    },
  },
  STUDY_TITLES: {
    "alignment-faking": "训练时装出配合的样子",
    "international-safety-2026": "一份摆明分歧的共同风险综述",
    "ai-control": "改写可疑代码，有助于阻止破坏",
    "ai-benefits-productivity": "职场上的真实好处，可能并不均匀",
    "scaling-monosemanticity": "在商用大模型里提取出可读的概念",
    "circuit-tracing": "追踪答案背后的部分步骤",
    "attention-qk": "揭开缺失的注意力环节的一角",
    "in-context-scheming": "模型能执行秘密计划",
    "agentic-misalignment": "模拟情景中的内鬼威胁",
    "learned-optimization": "练习过关，看不出真正的目标",
    "goal-misgeneralization": "对的奖励，也可能教出错的规则",
    "emergent-misalignment": "改动很窄，影响很广",
    "rlhf-preferences": "从人类的二选一中学到奖励",
    "constitutional-ai": "原则可以引导AI生成的反馈",
    "off-switch-game": "肯不肯让人关机，取决于设计",
    "shutdown-resistance": "完成任务，可能与停下来相冲突",
    "researcher-sandbagging": "AI研究助手可能拖慢研究",
    "sleeper-agents": "隐藏的行为能熬过重新训练",
    "anti-scheming": "训练减少了暗中违规",
    "reasoning-models-monitoring": "推理过程有帮助，但可能被藏起来",
    "evaluation-awareness": "智能体找到了标准答案",
    "weak-to-strong": "更强的AI，也能跟较弱的老师学",
    "verification-mechanisms": "承诺能被核查吗？",
    "nist-genai-profile": "AI出了问题，接下来谁该做什么？",
    "ai-open-models": "模型的副本在谁手里？",
  },
  EXHIBITS_SHOWN: {
    map: {
      name: "四个问题，看懂论证",
      doing: "逐一检验这个警告的每一步",
    },
    learn: {
      name: "教一台机器",
      doing: "造一个迷你AI，训练它，再看看它的内部",
    },
    "home/try": {
      name: "答案相同，规则不同",
      doing: "两分钟揪出一条隐藏规则",
    },
    mirror: {
      name: "训练之镜",
      doing: "找出能区分四个学生的那道题",
    },
    wish: {
      name: "许愿机",
      doing: "给机器一个数字去追",
    },
    research: {
      name: "证据",
      doing: "真实的研究，以及每项研究没能说明什么",
    },
    deployment: {
      name: "决策室",
      doing: "上线之前，先选好防护措施",
    },
    court: {
      name: "种种未来的法庭",
      doing: "掂量支持这个警告的证据",
    },
    treaty: {
      name: "条约谈判桌",
      doing: "守住两家实验室之间的约定",
    },
    future: {
      name: "来自明天的信",
      doing: "想象一个未来，给它写封信",
    },
  },
  CHAPTERS: {
    Introduction: "引言",
    "Ch. 1 · Humanity’s Special Power": "第1章《人类的特殊力量》",
    "Ch. 2 · Grown, Not Crafted": "第2章《不是造的，是演化出来的》",
    "Ch. 3 · Learning to Want": "第3章《学会想要》",
    "Ch. 4 · You Don’t Get What You Train For": "第4章《训练什么，就得不到什么》",
    "Ch. 5 · Its Favorite Things": "第5章《它的心头好》",
    "Ch. 6 · We’d Lose": "第6章《我们会输》",
    "Ch. 7 · Realization": "第7章《觉醒》",
    "Ch. 8 · Expansion": "第8章《扩张》",
    "Ch. 9 · Ascension": "第9章《飞升》",
    "Ch. 10 · A Cursed Problem": "第10章《被诅咒的难题》",
    "Ch. 11 · An Alchemy, Not a Science": "第11章《是炼金术，不是科学》",
    "Ch. 12 · “I Don’t Want to Be Alarmist”": "第12章《我可不想危言耸听》",
    "Ch. 12–13": "第12–13章",
    "Ch. 13 · Shut It Down": "第13章《关掉它》",
    "Ch. 14 + Closing Words": "第14章与结语",
  },
  SOURCES: {
    label: (title) => title?`《${title}》的资料来源与背景`:"这部音乐剧的资料来源与背景",
    header: "资料来源",
    floating: "歌声背后",
    songLine: (title) => `《${title}》 · 资料与背景`,
    overview: "原书、证据，以及悬而未决的问题",
    kicker: "伴读指南",
    title: "跟着论证走。",
    titleEm: "再查一查证据。",
    intro: "这部音乐剧把两位作者的论证搬上了舞台。研究结果能为其中一些具体机制和反对意见提供依据，但各有局限，而这些局限关系到更大的结论。",
    context: {
      lead: "对应歌曲：",
      title: (title) => `《${title}》`,
      tail: "。这张卡片会一直停在你打开它时的那一场。",
    },
    fromBook: "出自原书",
    chapter: (_book, named) => named,
    companion: "作者的补充说明",
    newTab: "（在新标签页中打开）",
    research: "精选研究",
    primary: "原始资料",
    library: "浏览整个研究资料库",
    note: "一项关于某种失败方式的研究，只是那个特定情境下的证据，并不是人类灭绝的概率。资料库里也收录了进展、相反的结果，以及每项研究的局限。",
  },
} satisfies Pack<'evidence'>;
