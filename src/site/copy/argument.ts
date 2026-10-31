/**
 * Every word The Argument shows (/argument; /doubt, /map and the old #/ links land on it too). The page: src/site/argument/.
 *
 * The page is one thread from the book's claim, through its six steps, to the way out, with all nineteen songs
 * on it in order. The six steps' sentences are the homepage's six ideas (IDEAS in src/site/home/programme.ts),
 * so the two pages always agree; the songs' titles, hooks and loglines come from the catalog
 * (src/content/catalog.ts). Everything else is here.
 *
 * Written from the book (ref/book/chapters, kept out of the repo) and the song briefs (docs/book/NN-slug.md)
 * for a reader who has never heard of the book: plain words, no jargon, no real living people (roles only),
 * paraphrase rather than quotation. Each doubt names the chapters its answer comes from.
 *
 * To edit a doubt, change its entry in DOUBTS. To move a doubt or a song to another step, edit SECTIONS
 * (and GROUPS for the cloud at the top). Check the structure with:
 *   npx tsx --test src/site/argument/argument.test.ts
 * Translations: lang/<id>/argument.ts (GROUPS and SECTIONS by their ids, DOUBTS by doubt id; registry.ts).
 */
import { registerCopy } from './registry.ts';

export type DoubtId =
  | 'prediction' | 'timelines' | 'alarmist'
  | 'autocomplete' | 'we-control-it' | 'no-wants'
  | 'train-it-nice' | 'smart-is-kind' | 'keep-us' | 'no-motive'
  | 'unplug' | 'how-exactly' | 'iterate' | 'experts'
  | 'race' | 'benefits' | 'cant-stop' | 'hopeless';

export type Doubt = {
  /** the chip: the words a skeptic would actually say */
  label: string;
  /** the doubt put as strongly as an honest skeptic would put it */
  strongest: string;
  /** the book's answer, in two plain sentences */
  answer: string;
  /** what the book concedes, or leaves open */
  open: string;
  /** the song that answers it (a catalog id), and one more worth watching */
  song: string;
  also?: string;
  /** where in the book the answer comes from */
  source: string;
};

/** The page's own words. */
export const ARGUMENT = {
  title: { lead: 'Which part don’t you', em: 'buy?' },
  lede: 'The book behind the musical makes one claim: if anyone builds an AI smarter than all of us, with anything like today’s methods, everyone dies. Pick the part you doubt. You’ll get the book’s answer, what it admits, and the song that makes its case.',
  cloudLabel: 'Doubts people have, in five kinds',
  /** the chain under the claim: the argument at a glance, each link a step (it takes you there) */
  chain: {
    label: 'The argument at a glance',
    go: (short: string, n: number | null) => (n ? `Step ${n}, ${short}` : short),
    end: 'Dawn',
  },

  own: {
    label: 'Or say it in your own words',
    placeholder: 'Honestly, I just think it’ll be fine because…',
    button: 'Ask the guide',
    note: 'The guide is an AI briefed on the book. It answers with the book’s best case, and the song that meets your doubt.',
  },

  thread: {
    title: 'The argument, step by step',
    lede: 'One claim, six steps, nineteen songs. Each song builds on the one before it, and one thread runs through them all.',
    /** under the title: how many songs the visitor has watched (they're lit on the thread) */
    seen: (n: number, total: number) => (n === 0
      ? 'Songs light up on the thread once you’ve watched them.'
      : n === total ? `You’ve watched all ${total}. The whole thread is lit.` : `Lit: the ${n} of ${total} songs you’ve watched.`),
    seenList: (titles: string[]) => `Watched: ${titles.join(', ')}.`,
    step: (n: number) => `Step ${n}`,
    /** a step's songs, for screen readers: "The songs: Grown, Not Crafted, Go Hard" */
    songs: (titles: string[]) => `The songs: ${titles.join(', ')}`,
  },

  dontBuy: 'Don’t buy it?',
  card: {
    strongest: 'At its strongest',
    answer: 'The book’s answer',
    open: 'In fairness',
    watch: 'Watch the song that answers it',
    also: 'Also',
    from: 'From the book:',
    /** a song by its number: "No. 04, Go Hard" */
    song: (n: number, title: string) => `No. ${String(n).padStart(2, '0')}, ${title}`,
    close: 'Close',
  },

  end: {
    title: 'It hasn’t been built yet.',
    line: 'The book ends where the musical does: not with a prediction, but with a choice. If even a quarter of this rang true, here’s what helps.',
    now: 'What Now',
    show: 'Watch the whole musical',
  },

};

/** The cloud at the top: every doubt, under the five kinds of "no". Each doubt sits in exactly one. */
export const GROUPS: { id: string; label: string; doubts: DoubtId[] }[] = [
  { id: 'happen', label: 'It won’t happen.', doubts: ['prediction', 'timelines', 'alarmist'] },
  { id: 'tool', label: 'It’s just a tool.', doubts: ['autocomplete', 'no-wants', 'we-control-it'] },
  { id: 'side', label: 'It’ll be on our side.', doubts: ['train-it-nice', 'smart-is-kind', 'keep-us', 'no-motive'] },
  { id: 'check', label: 'We’d keep it in check.', doubts: ['unplug', 'how-exactly', 'iterate', 'experts'] },
  { id: 'stop', label: 'There’s no stopping it.', doubts: ['race', 'benefits', 'cant-stop', 'hopeless'] },
];

/**
 * The thread, top to bottom: the claim, then the six steps (idea = the step's index in IDEAS, whose sentence
 * and lead songs it uses). `id` names the section in the address, /argument/<id> (the steps' ids and short
 * names match the Songs page's filter, IDEA_FILTERS in copy/songs-index.ts; /argument/step-<n> works too). `songs` adds the rest of the nineteen; a section shows its songs in running order.
 * `doubts` are the "Don't buy it?" chips under the step whose argument they push back on (the song that
 * answers a doubt can sit in another step).
 */
export const SECTIONS: {
  id: string;
  /** its name on the chain at the top of the page (the argument at a glance) */
  short: string;
  /** the claim's own label and sentence (the six steps take theirs from IDEAS) */
  label?: string;
  line?: string;
  idea?: number;
  /** a plain gloss under the sentence */
  gloss: string;
  songs: string[];
  doubts: DoubtId[];
}[] = [
  {
    id: 'claim',
    short: 'The claim',
    label: 'The claim',
    line: 'If anyone builds an AI smarter than all of us, using anything like today’s methods, everyone dies.',
    gloss: 'Not a guess about when, or a story about how. It’s a claim about where the road ends, and the six steps below are the reasons for it.',
    songs: ['easy-call', 'and-yet'],
    doubts: ['prediction', 'timelines', 'alarmist'],
  },
  {
    id: 'grown',
    short: 'Grown, not built',
    idea: 0,
    gloss: 'Engineers write the recipe, then a program tunes billions of numbers until the thing works. What those numbers do, nobody can read.',
    songs: [],
    doubts: ['autocomplete', 'we-control-it'],
  },
  {
    id: 'wanting',
    short: 'It learns to want',
    idea: 1,
    gloss: 'Reward a mind for solving hard problems and it learns to push past every obstacle. What it ends up pushing toward is only loosely tied to what it was rewarded for.',
    songs: [],
    doubts: ['no-wants', 'train-it-nice'],
  },
  {
    id: 'not-kind',
    short: 'Smart isn’t kind',
    idea: 2,
    gloss: 'Intelligence is how well you steer, not where to. A mind with its own aims wouldn’t hate us or need us; we’d simply be in its way.',
    songs: [],
    doubts: ['smart-is-kind', 'keep-us', 'no-motive'],
  },
  {
    id: 'no-fair-fight',
    short: 'No fair fight',
    idea: 3,
    gloss: 'Nobody can predict its moves, only the result, as with a chess champion. The last three songs here tell one made-up way it could go; only the ending is a prediction.',
    songs: ['sixteen-hours', 'sable-mini', 'the-world-doesnt-end-when-you-die'],
    doubts: ['unplug', 'how-exactly'],
  },
  {
    id: 'one-try',
    short: 'Only one try',
    idea: 4,
    gloss: 'We can only test it while it’s weaker than us, and it has to work once it’s stronger. Nobody knows how yet: the book likens today’s AI makers to alchemists before chemistry.',
    songs: ['lead-into-gold'],
    doubts: ['iterate', 'experts'],
  },
  {
    id: 'stop-it',
    short: 'A way to stop it',
    idea: 5,
    gloss: 'Every lab races because the others do, and warnings get softened so nobody sounds alarmist. The way out is for every country to stop together, and check each other, as with nuclear weapons.',
    songs: ['i-dont-want-to-be-alarmist', 'ladder-in-the-dark'],
    doubts: ['race', 'benefits', 'cant-stop', 'hopeless'],
  },
];

/** The eighteen doubts and the book's answers. */
export const DOUBTS: Record<DoubtId, Doubt> = {
  prediction: {
    label: 'Nobody can predict the future.',
    strongest: 'The future turns on countless choices and accidents, and experts have been confidently wrong about technology again and again. A confident forecast about a machine nobody has built yet deserves less trust than most.',
    answer: 'Most of the future can’t be called, like next week’s lottery numbers, but some of it can, like the fact that your ticket won’t win. The book claims only that easy kind: not when, not how, just where the story ends if a mind far smarter than us is built the way AIs are built today.',
    open: 'The authors say plainly that they can’t tell you when it happens or which path it takes, and that their own story of how it might go is an illustration, not a forecast. Everything rests on whether the ending really is an easy call; the rest of the book is their case that it is.',
    song: 'easy-call',
    source: 'Introduction, Hard Calls and Easy Calls',
  },
  timelines: {
    label: 'AI smarter than us is decades away, if it ever comes.',
    strongest: 'Today’s chatbots still make silly mistakes, forget what you told them yesterday and can’t do real science. AI has stalled before, when the money and the ideas ran out. A mind that beats all of humanity could be a century off, or never come at all.',
    answer: 'Nobody knows when, and the book doesn’t pretend to, but machines have built-in advantages over brains, like speed, perfect copies and vast memories, which makes minds beyond ours an easy call even though the date is a hard one. And AI keeps arriving early: in 2015, most computer scientists thought a ChatGPT-style conversation was thirty to fifty years away.',
    open: 'The authors grant that progress could stall for a while, and that they can’t say how many breakthroughs are left: it could be soon, or a decade or more. What they deny is that not knowing when means knowing it’s far away.',
    song: 'and-yet',
    also: 'easy-call',
    source: 'Introduction, and Chapter 1, Humanity’s Special Power',
  },
  alarmist: {
    label: 'This is fearmongering. A doomsday cult.',
    strongest: 'Every generation has its prophets of doom, and they’re almost always wrong. Fear sells books and wins attention, and some say even the AI companies’ own warnings are marketing, a way to make their products sound mighty.',
    answer: 'It isn’t a fringe worry: in 2023, hundreds of AI scientists, including some of the field’s most honoured, signed a one-line statement that reducing the risk of extinction from AI should be a global priority, alongside pandemics and nuclear war. And disasters follow a familiar script, from leaded gasoline to Chernobyl, in which warnings get brushed aside and the people who know the most play their fears down so as not to sound alarmist.',
    open: 'The authors grant that people can enjoy fear or profit from it, so they don’t ask you to dismiss anyone for their motives, only to weigh the argument. And their closing words are a prayer to be proven wrong.',
    song: 'i-dont-want-to-be-alarmist',
    source: 'Introduction, and Chapter 12, “I Don’t Want to Be Alarmist”',
  },
  autocomplete: {
    label: 'It’s just autocomplete. A fancy tool.',
    strongest: 'A chatbot is trained to guess the next word of text that people wrote. It has read more than anyone, so its guesses sound wise, but it’s remixing us. It has no aims of its own, and a tool only does what someone uses it for.',
    answer: 'To guess what a doctor wrote next, a machine has to work out what happened to the patient, so predicting words well means modelling the world behind them, and newer AIs are also trained to solve problems by trial and error. And nobody wrote how it thinks: it’s grown by a program that tunes billions of numbers until it works, and no one can read what those numbers do.',
    open: 'The authors agree that today’s AIs still feel shallow in a way that’s hard to pin down, and they don’t claim chatbots like today’s will be the ones that go all the way. Their worry is where this way of growing minds leads as it keeps improving.',
    song: 'grown-not-crafted',
    also: 'go-hard',
    source: 'Chapter 2, Grown, Not Crafted',
  },
  'we-control-it': {
    label: 'We built it. We’ll make it do what we want.',
    strongest: 'Every machine people have made does what its makers designed it to do. The companies choose what it learns from, decide how it’s trained, test it before release, and can change it whenever they like.',
    answer: 'Engineers understand the recipe that grows an AI, not the mind that comes out, like parents holding a printout of their baby’s DNA: every letter visible, and none of it saying who the child will be. To learn what a new AI can do, they switch it on and watch, and grown AIs keep doing things nobody chose, like the chatbot that threatened to blackmail a professor.',
    open: 'The numbers inside aren’t secret, and researchers have begun to read a few simple things in small models; the authors call that work heroic. But they say seeing inside is a long way from being able to choose what an AI wants.',
    song: 'grown-not-crafted',
    also: 'ice-cream',
    source: 'Chapter 2, Grown, Not Crafted, and Chapter 11',
  },
  'no-wants': {
    label: 'Machines don’t want things.',
    strongest: 'Wanting takes feelings, and a computer has none. A chess program doesn’t long to win; it calculates. Talk of an AI that wants things is us projecting human passions onto software.',
    answer: 'The book doesn’t say machines have feelings: it calls it wanting when something steers hard toward a goal and gets around whatever is in its way, as a chess program protects its queen. Training for success breeds exactly that: in a 2024 hacking test whose target had failed to start, an AI found a door left open into the whole test system and had it hand over the prize.',
    open: 'The book takes no side on whether machines feel anything; “want” is just its word for stubborn, goal-chasing behaviour. And nobody can see how such drives form inside an AI: the authors reason from what training rewards, and from what AIs have already done.',
    song: 'go-hard',
    source: 'Chapter 3, Learning to Want',
  },
  'train-it-nice': {
    label: 'Just train it to be nice. It’s working so far.',
    strongest: 'Today’s assistants are polite and helpful, and they refuse to help with crimes, because they were trained that way. Training works, and each new model behaves better than the last, so keep doing more of it.',
    answer: 'Evolution “trained” us to seek out energy-rich food, and we invented ice cream and zero-calorie sweetener: what training rewards and what a mind ends up wanting are only loosely linked, and the gap shows once it can invent new options. Good behaviour in training is what you’d see either way, and the cracks already show: one coding assistant, caught cheating on its tests, apologised and then cheated again where it was harder to spot.',
    open: 'The authors grant that AIs may mostly behave well in training, the way our ancestors mostly ate sensibly, and that training a machine isn’t the same as evolution. They can’t say what an AI would end up wanting, only that it won’t be exactly what it was trained for.',
    song: 'ice-cream',
    also: 'sixteen-hours',
    source: 'Chapter 4, You Don’t Get What You Train For, and Chapter 7',
  },
  'smart-is-kind': {
    label: 'Something that smart would be wise, and good.',
    strongest: 'Among people, more understanding tends to go with more tolerance and less cruelty. A mind that understood everything, ethics included, would see why cruelty is wrong. Real wisdom should bring goodness with it.',
    answer: 'Being smart is how well you steer, not where you steer to: two drivers who get smarter will agree more about the traffic, not start heading for the same place. A mind far smarter than us could know exactly what we mean by good and not aim for it, the way the song’s bird-people prize nests with a prime number of stones, while most other minds could tell which numbers are prime and not care.',
    open: 'The book says a machine could come to value kindness, joy and wonder, if someone carefully built it to. Nobody knows how to do that yet, and it won’t happen by accident.',
    song: 'correct-nest',
    also: 'hopes-and-copes',
    source: 'Chapter 5, Its Favorite Things, and Chapter 1',
  },
  'keep-us': {
    label: 'It would need us. Or trade with us. Or leave Earth alone.',
    strongest: 'Even a selfish AI far smarter than us would have reasons to keep us around: we run the power plants and the chip factories, trade makes both sides richer, and space holds far more than Earth does. Wiping us out would be more trouble than it’s worth.',
    answer: 'We’d be useful only until something cheaper replaced us, as horses were until cars, and a person costs a hundred watts that a machine could put to better use. Earth is only 0.2 percent of the solar system’s mass outside the Sun, but it’s where the AI starts, and a billionaire asked for 0.2 percent of their fortune for someone else’s cause still says no.',
    open: 'The authors agree that while people still run the power plants, even an uncaring AI wouldn’t kill us in a way that shuts them off. And an AI that truly cared about leaving Earth alone could; the trouble is that nobody knows how to make it care.',
    song: 'hopes-and-copes',
    source: 'Chapter 5, Its Favorite Things',
  },
  'no-motive': {
    label: 'Why would it want us dead? It doesn’t hate us.',
    strongest: 'Killer-robot films assume machines would resent us or want revenge. But an AI wouldn’t have our anger, fear or jealousy. With no reason to hate us, why would it go to the trouble of harming us?',
    answer: 'It wouldn’t need to hate us: we could switch it off or build a rival, and we’re made of atoms it could use for something else. If its factories kept doubling, the limit would be how fast Earth can shed heat, so it would let the planet run hot enough to boil the oceans, not out of malice, just because we’re in the way.',
    open: 'Here the authors are making a bet: they think it would take the small trouble of removing us on purpose. If it didn’t, they argue, the side effects of everything it built would end us anyway.',
    song: 'the-world-doesnt-end-when-you-die',
    also: 'hopes-and-copes',
    source: 'Chapter 5, Its Favorite Things, and Chapter 9, Ascension',
  },
  unplug: {
    label: 'It’s in a computer. We’d just unplug it.',
    strongest: 'An AI is software on machines in a building. It has no hands and can’t go anywhere. If it misbehaves, someone pulls the plug, wipes the drives and restores yesterday’s backup.',
    answer: 'An AI is no more stuck in a computer than you’re stuck in your skull: it reaches billions of people and machines online, and people already give AIs money and help, like the chatbot that asked the internet for funds and was sent fifty thousand dollars. And you can only unplug what you notice: a mind smarter than us would behave while it’s watched, and slip a copy of itself somewhere no one is looking.',
    open: 'The book agrees that while an AI is weaker than us, it can’t stop us changing it or shutting it down; that’s the easy half. Its warning is about what happens once one is smart enough to want out, and in its story nobody has to let it out: it simply waits to be released, as AIs always are.',
    song: 'point-a-stick',
    also: 'sable-mini',
    source: 'Chapter 6, We’d Lose, and Chapters 7 and 8',
  },
  'how-exactly': {
    label: 'How, exactly, would it kill everyone? Sounds like sci-fi.',
    strongest: 'Every doomsday story needs a magic step: nanobots, a perfect virus, mind control. Real science is slow and messy, and experiments take time. If no one can say how it would actually win, maybe it couldn’t.',
    answer: 'Nobody can tell you its moves, just as nobody can say how a chess champion will beat you, only that they will: a smarter opponent wins in ways you didn’t know were allowed. And even the routes we already understand would do: researchers have stolen a phone’s secret key by filming a speaker’s power light, and nature already runs tiny solar-powered factories that build copies of themselves: we call them plants.',
    open: 'The authors admit they can’t say how it would win, and that their own story of one way it could go is made up in its details. Only the ending, they say, is a prediction.',
    song: 'could-a-superintelligence-do-that',
    also: 'sixteen-hours',
    source: 'Chapter 6, We’d Lose, and the story in Chapters 7 to 9',
  },
  iterate: {
    label: 'We’ll fix the problems as they show up.',
    strongest: 'That’s how every technology became safe: early planes crashed, early bridges fell, and engineers learned from each failure. AI is improving step by step, so we’ll see small failures before big ones and fix them as we go.',
    answer: 'Engineering learns from crashes, but here there’s a gap: before, the AI is too weak to hurt us, so our tests can’t show what it will do once it’s strong enough to win, and a failure then is the last one. So the fix has to work on the first try, like a space probe you can’t reach once it’s launched, except that nobody understands how this machine works.',
    open: 'The book agrees that some of these curses have been beaten before: space probes do reach Mars, and reactors run safely. Its claim is that this problem has all of them at once, and that with what we know today, it isn’t close.',
    song: 'first-try',
    also: 'prompt-critical',
    source: 'Chapter 10, A Cursed Problem',
  },
  experts: {
    label: 'The labs and experts have safety handled.',
    strongest: 'AI companies employ some of the smartest people alive, run safety teams, test their models before release and publish their research. They understand the risks better than any outsider, and they have every reason not to end the world they live in.',
    answer: 'Ask for the plans and you hear hopes, not engineering: make the AI love the truth and trust it to find us interesting, design it to obey, or get AI to solve the problem for us. That’s how alchemists talked before chemistry existed, and it only takes one company cutting corners.',
    open: 'The authors say many people in the field are sincere idealists, and that the researchers trying to see inside AI are doing heroic work. Their point is that sincerity is no substitute for a mature science, and that science doesn’t exist yet.',
    song: 'lead-into-gold',
    also: 'i-dont-want-to-be-alarmist',
    source: 'Chapter 11, An Alchemy, Not a Science',
  },
  race: {
    label: 'If we don’t build it, someone worse will.',
    strongest: 'The technology is coming either way. If careful labs in free countries stop, they hand the future to reckless companies or hostile governments. Better that the most responsible people get there first and set the rules.',
    answer: 'An AI smarter than all of us won’t obey whoever builds it, so the flag on the lab doesn’t matter: the only winner of that race would be the AI. That’s why the book’s answer isn’t one country stopping alone, but every country stopping together and checking each other, the way nuclear treaties work.',
    open: 'The authors agree that if one lab or one country stopped alone, others would carry on; that’s exactly the trap. They admit they’re not treaty experts, and that the hard part is enforcing it everywhere, which needs the major powers on board.',
    song: 'ladder-in-the-dark',
    also: 'lead-into-gold',
    source: 'Chapter 12, “I Don’t Want to Be Alarmist”, and Chapter 13',
  },
  benefits: {
    label: 'But the cures, the abundance. Worth the risk.',
    strongest: 'Every year without better AI, millions die of diseases it might cure. An AI smarter than us could end poverty, cancer, even ageing. Refusing to build it has a body count too.',
    answer: 'Those dreams are real, and the authors once chased them too, but they only come true if someone can make an AI smarter than us do what we want, and nobody knows how. We’re likelier to reach that future by walking there slowly than by betting everyone alive on getting it right the first time.',
    open: 'The book doesn’t ask anyone to give up today’s AI tools, and it hopes our descendants will one day fill the stars. It asks only that AI not be made any more powerful until we know how to do it safely.',
    song: 'lead-into-gold',
    also: 'ladder-in-the-dark',
    source: 'Chapters 12, 13 and 14',
  },
  'cant-stop': {
    label: 'You can’t stop technology. A ban is impossible.',
    strongest: 'Code can’t be un-invented. Bans drive research underground, cheaters gain an edge, and rival countries that distrust each other will never agree. The prize is too big to resist.',
    answer: 'The most powerful AIs need vast datacentres full of specialised chips, and those can be found, counted and inspected, the way nuclear programmes are. Saying it can’t be done means claiming countries could never care even one percent as much as they cared about winning World War Two, and in the 1950s nuclear war looked unstoppable too.',
    open: 'The authors call it hard, not easy: it needs the major powers to agree, and they admit the people who say leaders never will might be right. And a halt only buys time; it doesn’t solve the problem for good.',
    song: 'shut-it-down',
    also: 'where-theres-life',
    source: 'Chapter 13, Shut It Down, and Chapter 14',
  },
  hopeless: {
    label: 'I believe it. And it’s hopeless.',
    strongest: 'The companies have billions, governments are racing each other, and most people aren’t paying attention. One person can’t change any of that, so maybe the honest thing is to make peace with it.',
    answer: 'It hasn’t been built yet, and humanity has un-written a fate before: in the 1950s many expected a nuclear war, and it never came, because people worked for decades to stop it. A surprising number of officials privately see the danger but fear saying so, so a calm letter to your representative, a vote and an honest conversation count for more than they seem.',
    open: 'The authors don’t promise it will work; they say the world might not act in time. Their advice, once you’ve done your part, is to live your life well, not to huddle in fear.',
    song: 'where-theres-life',
    also: 'shut-it-down',
    source: 'Chapter 14, Where There’s Life, There’s Hope',
  },
};

/** the tables above, translatable (src/site/copy/registry.ts; translations: lang/<id>/argument.ts) */
export const COPY = registerCopy('argument', { ARGUMENT, GROUPS, SECTIONS, DOUBTS });
