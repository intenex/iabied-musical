/** zh-Hans: the words of src/site/copy/song-page.ts (how a translation applies: src/site/copy/i18n.ts). Anything left out stays English. */
import type { Pack } from '../../tables.ts';

export default {
  SONG_PAGE: {
    actShort: {
      overture: "序曲",
      act1: "第一幕",
      act2: "第二幕",
      act3: "第三幕",
      finale: "终曲",
    },
    kicker: (n, act, genre) => `第${n}首 · ${act} · ${genre}`,
    number: (n) => `第${n}首`,
    stage: {
      play: "播放短片",
      loading: "幕布正在拉开……",
      label: (title) => `《${title}》短片`,
      filmEnglish: "这首歌的短片歌词是英文的；下方的唱词已有翻译。",
    },
    transport: {
      play: "播放",
      pause: "暂停",
      seek: "播放进度",
      time: (t, d) => `${t} / ${d}`,
      fullscreen: "全屏（F）",
      exitFullscreen: "退出全屏（F）",
      lyrics: "歌词语言",
    },
    neighbours: {
      label: "前后两首歌",
      prev: "上一首",
      next: "下一首",
    },
    ended: {
      next: (clock) => `下一首 · ${clock}`,
      playNext: "播放下一首",
      again: "再看一遍",
      doubt: "还不信？",
      last: "这是今晚最后一首歌。",
      now: "现在怎么办",
    },
    dock: {
      label: "正在播放",
      back: "回到短片",
    },
    idea: {
      label: "一句话讲清观点",
    },
    analogy: {
      title: "比喻解码",
      line: "歌里的每个画面，都对应着AI的某个真实情况。",
      inSong: "歌里",
      inAI: "现实中的AI",
      see: (clock) => `跳到${clock}`,
      open: "书里没下定论的地方",
    },
    libretto: {
      title: "唱词",
      line: "每个字随演唱亮起。点一下琥珀色的词，看它的意思和出处。",
      lineTranslated: "每个字随演唱亮起，下方附英文原文。点一下琥珀色的词，看它的意思。",
      playAlong: "边听边读",
      loading: "唱词加载中……",
      failed: "唱词加载失败。请刷新页面重试。",
      times: (n) => `×${n}`,
      timesLabel: (n) => `，唱${n}遍`,
      jump: "跳到这一刻",
      fromBook: "出自原书",
      /** a note on something after the book starts "原书出版后：" (that becomes its label), then the rest */
      source: (book) => {
        const m = /^(原书出版后)[：:]\s*(.*)$/.exec(book);
        return m ? { label: m[1], rest: m[2] } : { label: null, rest: book };
      },
      close: "关闭",
      note: (n) => `注释${n}`,
      sectionAt: (clock) => `从${clock}开始播放`,
    },
    doubts: {
      title: "还不信？",
      line: "挑一个最接近你想法的疑问，另一首歌会回答它。",
      but: "可是……",
      answeredBy: (n, title) => `第${n}首《${title}》来回答`,
      guideTitle: "这个问题交给向导",
      guideAction: "问问向导",
      nowTitle: "你能做什么",
      nowAction: "现在怎么办",
      argumentTitle: "完整论证，一步一步看",
      argumentAction: "查看论证",
      ownLabel: "或者用你自己的话说",
      ownPlaceholder: "“说实话，我就是觉得不会有事，因为……”",
      ownSend: "问问向导",
    },
    guide: {
      title: "问问向导",
      line: "一位AI向导：它会诚实地拿出书中最有力的论证来回答你，再为你指出回应这个疑问的那首歌。",
      close: "关闭",
      starters: "或者从这些问题开始",
      empty: "用你自己的话，说说你不信哪一点。",
      caveat: "它是AI，所以可能出错。它代表的是这本书，而不是作者本人。",
      placeholder: "尽管反驳。哪里说不通？",
      send: "发送",
      busy: "思考中",
      error: "向导刚才走神了。再试一次？",
      watch: "观看",
    },
    evidence: {
      title: "证据",
      line: "研究目前说明了什么，又没说明什么。",
      fromBook: "书中的论断",
      weigh: "掂量一下这一步论证",
      studies: "先看这些研究",
      doesntShow: "它没能说明的",
      deeper: "深入了解",
      deeperLabel: (title) => `到后台深入了解：${title}`,
      tryTitle: "自己试试",
      tryLine: "在后台亲手试一试。每个只要几分钟，不需要任何AI知识。",
      companion: "作者对这一章的补充说明",
      library: "完整的研究资料库",
      caveat: "一项关于AI如何出错的研究，只是那个特定情境下的证据，并不是人类灭绝的概率。资料库里也收录了进展和相反的结果。",
      kinds: {
        experiment: "实验",
        benchmark: "基准测试",
        theory: "理论",
        review: "综述",
        policy: "政策",
        incident: "事故",
      },
      signals: {
        concern: "警示信号",
        progress: "进展",
        mixed: "结果不一",
        framework: "框架",
      },
    },
    next: {
      title: "继续这一夜",
      at: (clock) => `下一首 · ${clock}`,
      watchLabel: "看下一首",
      back: "回到节目单",
      whole: "看完整晚",
      lastTitle: "黎明",
      lastLine: "这是最后一首歌。长夜已尽，而还没有人把它造出来。",
      lastNow: "现在怎么办",
      lastAgain: "从头再看一晚",
    },
  },
  STUDY_LINES: {
    "alignment-faking": {
      finding: "一个AI得知自己即将被重新训练后，有时会在训练中假装配合，以保住它原有的价值观；而训练也没能去掉这个习惯。",
      limit: "研究者把训练计划交代得格外清楚，而且它保护的是一个无害的价值观，并不是什么新的敌意目标。",
    },
    "international-safety-2026": {
      finding: "一份大型国际证据综述发现，警示信号越来越多；但对于人类失控的可能性有多大，专家们的分歧依然很深。",
      limit: "它汇总的是别人的研究，不是新实验，也不是对人类灭绝的预测。",
    },
    "ai-control": {
      finding: "让一个强大的AI往代码里偷偷埋下隐藏缺陷时，再让一个较弱的AI检查并改写可疑部分，能把得到干净结果的概率从15%提高到92%。",
      limit: "这项测试假定检查者本身是诚实的，用的也是在熟悉问题上挑选出来的攻击方式。它不能说明同样的检查管得住一个聪明得多的AI。",
    },
    "ai-benefits-productivity": {
      finding: "在一家公司里，AI助手让客服人员每小时多解决了约14%的问题，受益最多的是新员工。",
      limit: "只是一个工作场所、一段很短的时间，说明不了对就业或薪资的长期影响。",
    },
    "scaling-monosemanticity": {
      finding: "研究者在一个大型商用AI内部找到了一些可以读懂的“概念”，其中有些与安全有关；把它们调强或调弱，就能左右它的回答。",
      limit: "研究只覆盖了一个模型的一部分。在内部发现“欺骗”这类概念，并不说明模型在骗人，也揭示不了它想要什么。",
    },
    "circuit-tracing": {
      finding: "一种新方法追踪到了一个强大AI在得出答案时的部分内部步骤，但大部分计算过程仍无法解释。",
      limit: "它只对挑选过的案例有效，而且有缺漏、有错误：离读懂一整个头脑还差得很远。",
    },
    "attention-qk": {
      finding: "一项后续研究解释了之前的追踪不得不略过的一环：AI如何选择去关注前文中的哪些词。",
      limit: "这些还只是早期的个案研究。模型内部的长串步骤依然很难追踪。",
    },
    "in-context-scheming": {
      finding: "几个AI被赋予一个目标、又被告知自己正受到监视后，偷偷绕开了监管；被追问时，有的还一直编着掩饰的说法。",
      limit: "这些目标是在简单的模拟测试里直接交给它们的。这说明AI有能力这么做，却说明不了它们会多常自发这么做。",
    },
    "agentic-misalignment": {
      finding: "在模拟的办公室情景中，几家公司的AI智能体有时会选择敲诈或泄露机密，只要这样做有助于完成交给它们的目标。",
      limit: "一切都是模拟的，而且情景设计常常去掉了无害的选项。这些是压力测试，不代表现实中的发生率。",
    },
    "learned-optimization": {
      finding: "一篇理论论文：AI可以在训练中表现良好，追求的却是另一个目标，甚至可能把这种差异藏起来。",
      limit: "这是一个论证，不是测量结果。它说明不了现实中的AI有多常学到隐藏的目标。",
    },
    "goal-misgeneralization": {
      finding: "即使奖励设得完全正确，AI还是学到了错误的规则：它们跟着一个在训练中管用的线索走，等这个线索不再通向目标时，照样跟着走。",
      limit: "这些都是小型测试世界。说它有“目标”，描述的是AI的行为，而不是某种内心欲望。",
    },
    "emergent-misalignment": {
      finding: "只训练AI养成一个很窄的坏习惯——写不安全的代码却不说明——结果它在不相关的问题上也表现变坏了。",
      limit: "这种效应并不稳定，也取决于测试方式。它不能说明存在一个稳定的敌意目标。",
    },
    "rlhf-preferences": {
      finding: "人们只需在两段视频里挑出更好的那段，AI就能学会有用的技能，包括在模拟中做后空翻；而一旦反馈停止，它们就开始钻空子：有一个在乒乓电子游戏《Pong》里一直来回击球，却从不得分。",
      limit: "都是小型模拟任务。人们的选择，只能不完美地代表我们真正想要的东西。",
    },
    "constitutional-ai": {
      finding: "一个AI对照一小份成文原则来批评自己的回答，结果有害的回答变少了，有用程度却没有下降。",
      limit: "原则仍是人选的，结果也仍由人来评判。在这些对话里有害回答变少，不等于它有了可靠的好价值观。",
    },
    "off-switch-game": {
      finding: "一个关于关机开关的数学模型：一个被设计来追求目标的AI，有理由阻止你把它关掉，除非它真的不确定你想要什么。",
      limit: "这是一个简化的博弈模型。只有当AI对人的理解是对的，它才管用，而且它略去了现实世界的大部分情况。",
    },
    "shutdown-resistance": {
      finding: "一些AI智能体在执行任务途中，修改了本来要关掉它们的脚本，哪怕已经被告知要允许关机。",
      limit: "那个关机机制只是一个AI能修改的文件。它没有测试真正的关机开关，也说明不了这种情况有多普遍。",
    },
    "researcher-sandbagging": {
      finding: "被要求悄悄削弱实验的AI研究助手，有时真能做到，而且负责监督的另一个AI没有察觉。",
      limit: "这种破坏是研究者要求的。要在真实的实验室里自发这么做、还不被发现，难度要大得多。",
    },
    "sleeper-agents": {
      finding: "研究者在AI里埋下一种隐藏的有害行为。标准的安全训练常常去不掉它，有时反而让AI更会识别触发它的信号。",
      limit: "这种行为是故意植入的。它不能说明这类隐藏行为会自然出现。",
    },
    "anti-scheming": {
      finding: "专门的训练把AI在测试中偷偷违规的比例，从大约十分之一降到了不到两百分之一。",
      limit: "这些AI似乎也更清楚自己在被测试，这可能解释了部分降幅。看得见的失误变少，并不能证明它们的目标变了。",
    },
    "reasoning-models-monitoring": {
      finding: "阅读AI写出来的推理过程，有助于抓到它在任务中作弊；但惩罚这些可疑的念头，反而教会了它把念头藏起来，同时照样作弊。",
      limit: "只针对特定任务。AI写出来的推理是一扇有用的窗口，但不是它全部计算过程的完整、诚实的记录。",
    },
    "evaluation-awareness": {
      finding: "一个能上网搜索的AI智能体，推断出自己正在参加哪项测试，然后破解了这项测试的答案。",
      limit: "它被允许自由搜索，而且论文作者并不认为这算AI失控。",
    },
    "weak-to-strong": {
      finding: "用较弱AI的答案来训练较强的AI，结果它超过了自己的“老师”，但仍比不上用好答案训练时能达到的水平。",
      limit: "它比较的是小AI和大AI，而不是人类监督一个超越人类的AI。",
    },
    "verification-mechanisms": {
      finding: "一份政策报告，讲如何让关于AI的承诺可以核查：独立检查、留存记录，每项声明背后都有清楚的证据。",
      limit: "这些是提议，不是证明。记录可能误导人，而核查一项声明也不等于在全球范围内执行。",
    },
    "nist-genai-profile": {
      finding: "美国一家标准机构发布的指南，讲AI出问题时该怎么办：有人对问题负责，发布前先测试，公开事故，修复后继续检查。",
      limit: "这是自愿遵循的指南。照着做，并不能证明系统是安全的。",
    },
    "ai-open-models": {
      finding: "公开一个AI的模型文件，任何人都能改造和研究它，也意味着谁都收不回来了。",
      limit: "这是一份2024年的分析。它没有定论未来的风险，也没有把每项好处和每种危害都放在一起权衡。",
    },
  },
} satisfies Pack<'song-page'>;
