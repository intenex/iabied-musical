/** zh-Hans: the words of src/site/copy/credits.ts (how a translation applies: src/site/copy/i18n.ts). Anything left out stays English. */
import type { Pack } from '../../tables.ts';

export default {
  CREDITS: {
    kicker: "节目单的最后一页",
    title: "致谢",
    deck: "十九部短片，从画面到动作都由代码完成，改编自一本把道理讲透的书。演出中还用到了许多人的作品：他们是谁、以什么条款分享作品，都列在这里。",
    indexLabel: "本页内容",
    count: {
      book: () => "一本书",
      films: (models, films) => `${models}个模型，${films}部短片`,
      sound: (n) => `${n}项`,
      type: (n) => `${n}款字体`,
      code: (n) => `${n}项`,
      tools: (n) => `${n}个工具`,
      notices: (n) => `${n}份许可协议`,
    },
    book: {
      title: "原书",
      kicker: "改编自",
      by: (names) => ({ before: "作者", names: names.join("、"), after: "" }),
      line: "这部音乐剧把原书的论证拆成一首首歌，每首讲一个观点：书里的各章、书中的寓言，还有一个名叫Sable的AI的故事。歌词是音乐剧原创的；凡是引用原书的字句，都很简短，并注明了出处。",
      site: "原书官网",
    },
    films: {
      title: "短片素材",
      lede: "画面上几乎所有东西都是用代码画出来的。其中三部短片还用到了其他艺术家制作的真实3D模型，它们以Creative Commons许可协议分享，任何人只要注明出处就能使用。每一行都写明了短片对模型做了哪些改动。",
      cutFrom: "预告片和首页上的动态画面都剪自这些短片，因此以上致谢同样适用于它们。",
      by: "作者：",
      basedOn: "原始模型：",
      changed: "改动：",
      sourceGone: "原页面已删除",
      song: (n, title) => ({ n: `第${n}首`, title }),
    },
    sound: {
      title: "音乐与人声",
      lede: "根据为这部音乐剧写的词，用AI工具制作而成。",
    },
    type: {
      title: "字体",
      lede: "免费字体，用在本站，也用在短片里的文字上。",
      and: "、",
    },
    code: {
      title: "代码与数据",
      lede: "本站运行所用的开源软件，以及站内展示的开放数据。",
    },
    tools: {
      title: "制作工具",
      lede: "制作过程中用到的工具，都不随网站发布。",
    },
    notices: {
      title: "许可声明",
      lede: "上文提到的每一份许可协议的全文，以及其中部分协议要求我们转载的声明。",
      full: "阅读声明",
    },
    top: "回到顶部",
  },
  SOUND: [
    {
      what: "歌曲",
      line: "音乐和演唱由AI音乐工具Suno根据音乐剧的歌词生成。",
    },
    {
      what: "对白场景",
      line: "琼、费利克斯和奥卡福先生用的是ElevenLabs的现成音色，背景是ElevenLabs的音效和环境声。每场戏结束时，乐队会奏起下一首歌的开头几小节，取自那首歌自己的录音。",
    },
    {
      what: "预告片配乐",
      line: "用ElevenLabs的音乐模型为预告片专门创作，围绕歌曲本身编排。",
    },
    {
      what: "预告片旁白",
      line: "用的是各首歌里原有的讲述者的声音，经ElevenLabs的人声分离工具处理干净。其中一句“Nobody knows how the numbers make it talk”（没人知道那些数字怎么让它说话），是用第10首《十六小时》讲述者的声音，在ElevenLabs里做出来的。",
    },
  ],
  FONTS: [
    {
      where: "本站和短片里的标题与歌词",
    },
    {
      where: "本站和短片里的正文",
    },
    {
      where: "标签和读数",
    },
    {
      where: "短片里的大号大写字母",
    },
    {
      where: "日文歌词和页面（来自Google Fonts）",
    },
    {
      where: "日文标签（来自Google Fonts）",
    },
    {
      where: "中文歌词和页面（来自Google Fonts）",
    },
    {
      where: "舞台招牌上的歌词",
    },
  ],
  CODE: [
    {
      what: "页面",
      line: "搭建本站的每一个页面。",
    },
    {
      what: "3D画面",
      line: "绘制每一部短片并让它动起来，也负责后台的3D展品。",
    },
    {
      what: "视频流",
      line: "根据你的网速，以合适的画质播放短片。",
    },
    {
      what: "3D文字",
      line: "排出短片里的3D文字，同时用到bidi-js和webgl-sdf-generator。",
    },
  ],
  DATA: [
    {
      what: "口型同步",
      line: "Carnegie Mellon University。提供每个单词的读音，让对白场景里角色的嘴型能对上台词。",
    },
    {
      what: "近看蛋白质",
      line: "Google DeepMind与EMBL-EBI。后台展品里那个人类溶菌酶的预测结构。",
    },
  ],
  TOOLS: [
    {
      what: "听清歌词",
      line: "逐一听写每一版录音，让屏幕上的每个字都落在对应的音节上；同时用到torchaudio的强制对齐工具，节拍则交给librosa。",
    },
    {
      what: "分离人声与伴奏",
      line: "把歌手的声音从乐队里分离出来：一是用于给歌词定时，二是为了在歌与歌之间单独放出乐队的演奏。",
    },
    {
      what: "渲染",
      line: "在浏览器里以全画质逐帧运行短片。",
    },
    {
      what: "编码",
      line: "把一帧帧画面和歌曲合成你在线观看的短片。",
    },
    {
      what: "构建网站",
      line: "配合TypeScript和esbuild使用。",
    },
  ],
  MODEL_WORDS: {
    tiger: {
      what: "老虎",
      where: ["伏在草丛里、猛地扑向孔雀的老虎（第二段主歌）"],
      changes: "为扑击动作用代码调整了朝向和大小，并摆出姿势；加上琥珀色的虹膜；重新布光。",
    },
    neanderthal: {
      what: "围着篝火的早期人类",
      where: ["从外星人的望远镜里看到的、围着火堆的狩猎采集者（第一段主歌）"],
      changes: "用代码摆出姿势（原模型没有动画）；复制成四个，画成边缘映着火光的黑色剪影。",
    },
    stork: {
      what: "白鹳",
      where: ["衔着布包、飞到写着“NO DELIVERIES”（谢绝投递）的门前的鹳（第二段主歌）"],
      changes: "飞行和姿势用代码实现；在喙上挂了一个布包；重新布光。",
    },
    bird: {
      what: "麻雀",
      where: [
        "开场时从月亮前飞过的鸟群（约0:09至0:11），首页的动态画面里也能看到",
      ],
      changes: "身体做了平滑处理，羽毛重新着色；飞行、滑翔和落地动作都用代码实现。",
    },
    dove: {
      what: "红腹灰雀",
      where: ["片中两位鸟族主角，以及开场之后出现的所有其他鸟"],
      changes: "用代码摆出栖息、啄食和指点的姿势（原模型只有一段飞行动画）；雄鸟胸羽染成橙红色，雌鸟染成灰黄色；加了一层淡淡的光泽；喙改为闭合。",
    },
    "draft-horses": {
      what: "两匹套着挽具的挽马",
      where: ["把马车拉上舞台、随后被卸下的那对马（第一段主歌）"],
      changes: "颜色调深，重新布光；隐藏了一个多余的部件。",
    },
    carriage: {
      what: "19世纪的马车",
      where: ["马匹拉着的那辆马车（第一段主歌）"],
      changes: "重新着色，重新布光。",
    },
    "model-t": {
      what: "Ford Model T（福特T型车）",
      where: ["突突突开上台、取代了马匹的汽车（第一段主歌）"],
      changes: "重新着色（保留黄铜部分），重新布光；车轮用代码转动。",
    },
    wolf: {
      what: "灰狼",
      where: ["悄悄潜上台、后来变成狗的狼（第三段主歌）"],
      changes: "重新布光；用代码加上步态，让它走起来（原模型只有一段待机动画）。",
    },
    labrador: {
      what: "拉布拉多犬",
      where: ["狼变成的那条狗，腿上沾满泥的那条（第三段主歌）"],
      changes: "重新布光；在腿上画了泥，并用代码加上步态。",
    },
    ant: {
      what: "蚂蚁",
      where: ["列队开进一座小宫殿的蚂蚁（第四段主歌）"],
      changes: "重新布光；复制出许多只，用代码让它们沿着一条路线行进。",
    },
    cat: {
      what: "猫",
      where: ["蜷在坐垫上的猫（第三段主歌）"],
      changes: "重新布光，并用代码摆出姿势。",
    },
    desk: {
      what: "古董书桌",
      where: ["办公室正中的那张书桌，几乎贯穿全片"],
      changes: "重新着色，重新布光。",
    },
    globe: {
      what: "古董地球仪",
      where: ["转动起来、冒出工厂、最后过热的地球仪（间奏）"],
      changes: "重新布光；用代码加上了工厂、烟雾和热浪。",
    },
    lamp: {
      what: "银行家台灯",
      where: ["照亮办公室的绿色台灯，几乎贯穿全片"],
      changes: "重新着色，重新布光。",
    },
    stamp: {
      what: "维多利亚时代的橡皮图章",
      where: ["在每张卡片上重重盖下裁决的图章"],
      changes: "调整了大小，重新布光；用代码让它的按压柄动起来。",
    },
    orrery: {
      what: "黄铜太阳系仪（一种发条驱动的太阳系模型）",
      where: ["行星按真实质量膨胀起来的太阳系仪（第四段主歌）"],
      changes: "按黄铜和珐琅的质感重新布光；用代码调整了行星大小。",
    },
    barometer: {
      what: "时钟气压计桌面摆件",
      where: ["摆件上的温度计，一路升过100°C（间奏）"],
      changes: "只显示其中一种表面处理，重新布光；用代码新做了温度计的液柱和刻度。",
    },
    "top-hat": {
      what: "大礼帽",
      where: ["那位绅士的大礼帽（第四段主歌）"],
      changes: "重新着色，重新布光。",
    },
    gentleman: {
      what: "维多利亚时代的绅士",
      where: ["在画出来的书房里伏案的绅士，只见背影（第四段主歌）"],
      changes: "调暗成窗前的一个人影；用代码做出捧腹大笑的动画。",
    },
  },
} satisfies Pack<'credits'>;
