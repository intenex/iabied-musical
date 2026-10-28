/**
 * Every word Backstage's own frame shows: its name and promise, the exhibits (each with the song it belongs to),
 * the exhibits menu, the room skeleton and the footer. Backstage is the musical's hands-on side, reached from the
 * header's "Go deeper" (/explore/). The rooms' own words still live in their components.
 *
 * Each exhibit belongs to one song (the songs' ids are in src/content/catalog.ts). Its `line` follows
 * "From <song>:" at the top of the exhibit, so it reads as one plain sentence; keep it faithful to the song's
 * brief (docs/book/NN-slug.md). The song page imports `exhibitsForSong` to link back.
 */
import type { Section } from '../routing.ts';

export const BACKSTAGE = {
  name: 'Backstage',
  /** the one-line promise, under the name */
  promise: 'Try the ideas behind the songs with your own hands.',
  /** the facts line, like the homepage's */
  facts: 'Each exhibit takes a few minutes. No AI knowledge needed.',
  /** the tab title's description, and the link preview's */
  description: 'Hands-on exhibits behind the songs of If Anyone Builds It, Everyone Dies: The Musical. Teach a tiny AI, test a hidden rule, run a greenhouse, judge the evidence.',
  skip: 'Skip to the exhibit',
  /** the bar under the header */
  barLabel: 'Backstage',
  home: 'Backstage, all exhibits',
  allExhibits: 'All exhibits',
  /** "From Grown, Not Crafted: …" */
  from: 'From',
  songNo: (n: number) => `No. ${String(n).padStart(2, '0')}`,
  watch: (title: string) => `Watch ${title}`,
};

/** Backstage's start page (/explore/). */
export const HOME = {
  title: 'The ideas behind the songs,',
  titleEm: 'in your hands.',
  lede: 'Each song in the musical makes one claim about AI. Backstage lets you test it yourself: teach a tiny machine, catch a hidden rule, run a greenhouse, put the evidence on trial.',
  facts: 'A few minutes each. No technical background needed.',
  startKicker: 'Start here · two minutes',
  startTitle: 'Same answer,',
  startTitleEm: 'different rules.',
  toAll: 'Or see every exhibit',
  programmeTitle: 'The exhibits, song by song',
  programmeLine: 'In the order of the night. Each one hangs at its song’s hour, and each takes a few minutes.',
  open: 'Open',
  tryHere: 'Try a small version here',
  tryHereClose: 'Close the small version',
  alsoTitle: 'Also backstage',
};

/** "Talk it through" (#/guide): the written walkthrough here, and the musical's one guide for questions in your own words. */
export const GUIDE = {
  title: 'A question is',
  titleEm: 'a place to begin.',
  lede: 'Walk through the argument here, one step at a time, with no AI involved. Or ask the musical’s guide in your own words.',
  switchLabel: 'Choose how to talk it through',
  walk: 'Walk through it',
  ask: 'Ask the guide',
  askTitle: 'Ask the guide in your own words.',
  askBody: 'The musical has one guide: an AI that answers from the book’s argument, says plainly what’s still uncertain, and points you to the song that meets your question. It opens on a song’s page with your question ready.',
  questionLabel: 'Your question or doubt',
  placeholder: 'The part I don’t buy is…',
  songLabel: 'Start from a song',
  songAny: 'Let the guide pick (The Argument)',
  go: 'Take it to the guide',
  note: 'Nothing is sent until you press Send there. Your private notes never leave this browser.',
  starters: 'Or start from one of these',
  walkInvite: 'Want to ask in your own words?',
  walkInviteBody: 'The musical’s guide answers questions in your own words, on the page of the song that fits.',
  walkInviteButton: 'Ask the guide',
};

/** Each argument claim's song: where the guide should start when a question is about it. */
export const CLAIM_SONG: Record<string, string> = {
  'beyond-human': 'and-yet', feedback: 'and-yet', opacity: 'grown-not-crafted', agency: 'go-hard', generalization: 'ice-cream',
  values: 'correct-nest', resources: 'hopes-and-copes', power: 'point-a-stick', 'testing-gap': 'first-try', research: 'lead-into-gold',
  race: 'ladder-in-the-dark', policy: 'shut-it-down', conclusion: 'easy-call',
};

/** The musical's guide, with a question waiting in its box (the visitor still presses Send). Song pages and The
 * Argument both take one; the guide reads at most 300 characters. */
export function guideHref(question: string, songId?: string): string {
  const q = encodeURIComponent(question.trim().slice(0, 300));
  return songId ? `/#/song/${songId}/show?ask=${q}` : `/#/argument/ask/${q}`;
}

/** The Argument (the musical's page, /#/argument) is the canonical map and doubt page; Backstage's atlas and doubts point to it. */
export const ARGUMENT = {
  href: '/#/argument',
  mapLine: 'This is the hands-on side of the argument. The whole argument, step by step, with the song that makes each step, is on',
  doubtsLine: 'These are the harder objections, taken apart one at a time. The everyday doubts, each answered by a song, are on',
  page: 'The Argument',
  card: 'The everyday version, and the song that answers it',
  cardSong: (title: string) => `The everyday version, answered by ${title}`,
};

/** Backstage's objections that have an everyday twin among The Argument's doubts (its ids: /#/argument/<id>). */
export const ARGUMENT_DOUBT: Record<string, string> = {
  'scaling-ceiling': 'timelines', 'physical-friction': 'how-exactly', 'goals-not-random': 'train-it-nice', 'bounded-agency': 'no-wants',
  'moral-learning': 'smart-is-kind', 'trade-preservation': 'keep-us', shutdown: 'unplug', 'layered-control': 'we-control-it',
  'deception-evidence': 'no-motive', iteration: 'iterate', certainty: 'prediction', coordination: 'cant-stop', benefits: 'benefits',
};

/** The evidence room's three ways in, each from its own song (ResearchStartingPoints). */
export const RESEARCH_QUESTIONS: Record<'work' | 'stop' | 'discover', { song: string; line: string }> = {
  work: { song: 'sixteen-hours', line: 'a mind can choose not to look smart. Can a simple check tell when work was done badly on purpose?' },
  stop: { song: 'point-a-stick', line: '“we’d just unplug it” assumes it lets us. See what a real test of switching AI off found.' },
  discover: { song: 'and-yet', line: 'intelligence is the power that built everything we have. See what AI is already helping scientists find.' },
};

/** A study's own page names the song it stands behind (mirrors the songs' sources in src/site/ResearchCompanion.tsx). */
export const STUDY_SONG: Record<string, string> = {
  'alignment-faking': 'sixteen-hours', 'researcher-sandbagging': 'sixteen-hours', 'international-safety-2026': 'easy-call', 'ai-control': 'point-a-stick',
  'ai-benefits-productivity': 'where-theres-life', 'scaling-monosemanticity': 'grown-not-crafted', 'circuit-tracing': 'grown-not-crafted',
  'attention-qk': 'grown-not-crafted', 'in-context-scheming': 'go-hard', 'agentic-misalignment': 'go-hard', 'learned-optimization': 'correct-nest',
  'goal-misgeneralization': 'ice-cream', 'emergent-misalignment': 'ice-cream', 'rlhf-preferences': 'ice-cream', 'constitutional-ai': 'correct-nest',
  'off-switch-game': 'hopes-and-copes', 'shutdown-resistance': 'hopes-and-copes', 'sleeper-agents': 'first-try', 'anti-scheming': 'first-try',
  'reasoning-models-monitoring': 'prompt-critical', 'evaluation-awareness': 'prompt-critical', 'weak-to-strong': 'lead-into-gold',
  'verification-mechanisms': 'shut-it-down', 'nist-genai-profile': 'shut-it-down', 'ai-open-models': 'shut-it-down',
};
export const STUDY_LINE = 'one of the real studies behind the song, with what it found and what it doesn’t show.';

export const RESEARCH = {
  study: 'The real study behind this example',
  open: 'Open the full study',
  limit: 'What this study doesn’t show',
  original: 'Read the original study',
  toCollection: (n: number) => `See all ${n} studies, tests and incidents`,
  connections: 'How the studies connect',
};

/** The exhibits menu: Backstage's programme, over the night sky. */
export const MENU = {
  label: 'Backstage: all exhibits',
  kicker: 'Backstage',
  title: 'The exhibits',
  line: 'Each one hangs at its song’s hour of the night.',
  close: 'Close',
  more: 'Also backstage',
};

/** While a room's code arrives: the designed placeholder, never a bare status line. */
export const SKELETON = {
  /** read by screen readers only */
  status: (name: string) => `Opening ${name}…`,
  slow: 'Still setting up this exhibit. A slow connection can take a few seconds.',
};

export const FOOTER = {
  credit: 'Inspired by the book If Anyone Builds It, Everyone Dies. An independent, non-commercial adaptation.',
  navLabel: 'More backstage',
  musical: 'Back to the musical',
  argument: 'The Argument',
  sources: 'Sources and how we use them',
  notes: 'Your private notes',
};

export const ERROR = {
  title: 'This exhibit couldn’t open.',
  body: 'Reloading usually fixes it. Notes and practice saved in this browser stay saved; anything you typed only on this page may be lost, so copy it first.',
  notes: 'Open your notes',
  practice: 'Open your practice record',
  reload: 'Reload this exhibit',
};

export type Exhibit = {
  /** the route section and, when the exhibit is one part of a room, its id */
  section: Section;
  id?: string;
  /** what it's called on its page and in menus */
  name: string;
  /** the song it belongs to (catalog id) */
  song: string;
  /** after "From <song>:", one plain sentence: what the song says, then what you do here */
  line: string;
  /** for menus and the song page: what you do, in a few words */
  doing: string;
  /** a thirty-second version that can open on the start page (HomeRouteIllustration's kind) */
  preview?: 'build' | 'test' | 'decide' | 'challenge' | 'imagine';
};

/** The exhibits, in the order of their songs. */
export const EXHIBITS: Exhibit[] = [
  { section: 'map', name: 'The argument, in four questions', song: 'easy-call',
    line: 'the whole warning rests on four questions. Test each one before you decide.',
    doing: 'Test each step of the warning', preview: 'challenge' },
  { section: 'learn', name: 'Teach a machine', song: 'grown-not-crafted',
    line: 'nobody writes an AI’s rules by hand. Try teaching one.',
    doing: 'Build a tiny AI, train it, look inside', preview: 'build' },
  { section: 'home', id: 'try', name: 'Same answer, different rules', song: 'ice-cream',
    line: 'right answers can hide the wrong rule. Change one detail and watch three programs split.',
    doing: 'Catch a hidden rule in two minutes' },
  { section: 'mirror', name: 'The training mirror', song: 'ice-cream',
    line: 'you don’t get what you train for. Four pupils ace the same lessons; find out what each one really learned.',
    doing: 'Find the test that tells four pupils apart', preview: 'test' },
  { section: 'wish', name: 'The wish machine', song: 'correct-nest',
    line: 'a cleverer machine gets better at its goal, not kinder about yours. Give a greenhouse one number to chase.',
    doing: 'Give a machine one number to chase', preview: 'decide' },
  { section: 'research', name: 'The evidence', song: 'sixteen-hours',
    line: 'a mind can choose not to look smart. See what real tests have caught so far, and what each one doesn’t show.',
    doing: 'Real studies, and what each one doesn’t show' },
  { section: 'deployment', name: 'The decision room', song: 'first-try',
    line: 'some mistakes only show up after launch. Pick the safeguards and see which ones catch them.',
    doing: 'Choose the safeguards before launch' },
  { section: 'court', name: 'The court of possible futures', song: 'i-dont-want-to-be-alarmist',
    line: 'the people who know say it softly. Put the evidence on trial and judge the warning yourself.',
    doing: 'Weigh the evidence for the warning' },
  { section: 'treaty', name: 'The treaty table', song: 'shut-it-down',
    line: 'a halt only holds if everyone can check on everyone. Keep the deal or race ahead, for six rounds.',
    doing: 'Keep a promise between two labs' },
  { section: 'future', name: 'A letter from tomorrow', song: 'where-theres-life',
    line: 'nobody has built it yet, so tomorrow is still ours to write. Picture one worth keeping.',
    doing: 'Imagine a future, and write to it', preview: 'imagine' },
];

/** Backstage's other rooms: tools, not exhibits (no song line). */
export const ROOMS: Partial<Record<Section, { name: string; doing: string }>> = {
  home: { name: 'Backstage', doing: 'All the exhibits, song by song' },
  objections: { name: 'Your doubts', doing: 'The strongest objections, taken seriously' },
  guide: { name: 'Talk it through', doing: 'Walk through a question, one step at a time' },
  sources: { name: 'Sources and method', doing: 'Where every claim here comes from' },
  notebook: { name: 'Your notes', doing: 'Private notes, kept in this browser' },
  progress: { name: 'Your practice', doing: 'Short questions to check what stuck' },
  journey: { name: 'Guided paths', doing: 'Five stops on one question' },
};

/** the exhibit at a route, if it is one */
export function exhibitAt(section: Section, id?: string): Exhibit | undefined {
  return EXHIBITS.find((e) => e.section === section && (e.id === undefined || e.id === id))
    ?? (section === 'home' ? undefined : EXHIBITS.find((e) => e.section === section));
}

/** the page name at a route: an exhibit's, a room's, or Backstage's */
export function nameAt(section: Section, id?: string): string {
  return exhibitAt(section, id)?.name ?? ROOMS[section]?.name ?? BACKSTAGE.name;
}

/** Backstage's href for an exhibit, from inside Backstage */
export const exhibitHref = (e: Exhibit) => (e.section === 'home' && !e.id ? '#/' : `#/${e.section}${e.id ? `/${e.id}` : ''}`);

/** For the song page: the exhibits that belong to a song, with links that work from the musical's pages. */
export function exhibitsForSong(songId: string): (Exhibit & { href: string })[] {
  return EXHIBITS.filter((e) => e.song === songId).map((e) => ({ ...e, href: `/explore/${exhibitHref(e)}` }));
}
