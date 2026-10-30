/**
 * The words a song's evidence (src/site/song/Evidence.tsx) and the Show's Sources fold (src/site/ResearchCompanion.tsx)
 * show beyond copy/song-page.ts: which of Backstage's claims and studies stand behind each song, with its note
 * (SONG_RESEARCH_CONTEXT), and, so they can be translated, the claims' titles and summaries, the studies' short
 * titles, the hands-on exhibits' names and the book's chapters as the musical's pages show them. Backstage itself
 * (/explore/: src/observatory) keeps its own words, in English; the tables here copy theirs (CLAIMS from
 * observatory/content.ts, STUDY_TITLES from observatory/research, EXHIBITS_SHOWN from observatory/copy/backstage.ts),
 * so English edits are made there. Translations: lang/<id>/evidence.ts (registry.ts).
 */
import { SONGS } from '../../content/catalog.ts';
import { ARGUMENT_CLAIMS } from '../../observatory/content.ts';
import { EXHIBITS, type Exhibit } from '../../observatory/copy/backstage.ts';
import { getStudy } from '../../observatory/research/index.ts';
import { englishOf, registerCopy } from './registry.ts';

/** Editorial links between the show's songs and the companion's more qualified claims. */
export const SONG_RESEARCH_CONTEXT: Record<string, { claimIds: string[]; studyIds: string[]; note?: string }> = {
  'easy-call': { claimIds: ['conclusion'], studyIds: ['alignment-faking', 'international-safety-2026', 'ai-control'] },
  'and-yet': { claimIds: ['beyond-human', 'feedback'], studyIds: ['international-safety-2026', 'ai-benefits-productivity'], note: 'Current capability gains do not establish a ceiling, a takeoff speed, or the inevitability of the song’s conclusion.' },
  'grown-not-crafted': { claimIds: ['opacity'], studyIds: ['scaling-monosemanticity', 'circuit-tracing', 'attention-qk'] },
  'go-hard': { claimIds: ['agency'], studyIds: ['in-context-scheming', 'agentic-misalignment', 'learned-optimization'] },
  'ice-cream': { claimIds: ['generalization'], studyIds: ['goal-misgeneralization', 'emergent-misalignment', 'rlhf-preferences'] },
  'correct-nest': { claimIds: ['values'], studyIds: ['goal-misgeneralization', 'constitutional-ai', 'learned-optimization'] },
  'hopes-and-copes': { claimIds: ['resources'], studyIds: ['off-switch-game', 'shutdown-resistance', 'agentic-misalignment'] },
  'point-a-stick': { claimIds: ['power'], studyIds: ['ai-control', 'agentic-misalignment', 'off-switch-game'] },
  'could-a-superintelligence-do-that': { claimIds: ['power', 'feedback'], studyIds: ['international-safety-2026', 'ai-control'], note: 'The song asks what a future system might do. These studies constrain parts of that question; they do not demonstrate its imagined physical breakthroughs.' },
  'sixteen-hours': { claimIds: ['power', 'generalization'], studyIds: ['alignment-faking', 'in-context-scheming', 'ai-control'], note: 'Sable is a fictional illustration of the book’s scenario. These experiments investigate component mechanisms, rather than verifying the story.' },
  'sable-mini': { claimIds: ['power', 'feedback'], studyIds: ['researcher-sandbagging', 'agentic-misalignment', 'ai-control'], note: 'This is part of the book’s fictional scenario. A laboratory precursor does not establish that the whole chain will occur.' },
  'the-world-doesnt-end-when-you-die': { claimIds: ['power', 'conclusion'], studyIds: ['international-safety-2026', 'learned-optimization', 'ai-control'], note: 'The song dramatizes a speculative future. The research supports narrower questions about capabilities and control, with substantial uncertainty.' },
  'first-try': { claimIds: ['testing-gap'], studyIds: ['sleeper-agents', 'ai-control', 'anti-scheming'] },
  'prompt-critical': { claimIds: ['testing-gap'], studyIds: ['reasoning-models-monitoring', 'evaluation-awareness', 'ai-control'] },
  'lead-into-gold': { claimIds: ['research'], studyIds: ['weak-to-strong', 'circuit-tracing', 'ai-control'] },
  'i-dont-want-to-be-alarmist': { claimIds: ['race', 'conclusion'], studyIds: ['international-safety-2026', 'anti-scheming', 'ai-benefits-productivity'] },
  'ladder-in-the-dark': { claimIds: ['race', 'policy'], studyIds: ['verification-mechanisms', 'nist-genai-profile', 'ai-open-models'] },
  'shut-it-down': { claimIds: ['policy'], studyIds: ['verification-mechanisms', 'ai-open-models', 'nist-genai-profile'], note: 'Coordinated restraint is the authors’ policy proposal. Its benefits, costs, feasibility, and abuse risks require separate comparison.' },
  'where-theres-life': { claimIds: ['policy', 'research'], studyIds: ['ai-benefits-productivity', 'constitutional-ai', 'weak-to-strong'] },
};

/** the Sources fold's claim and studies when it isn't about one song */
export const SOURCES_DEFAULT = { claimIds: ['conclusion'], studyIds: ['alignment-faking', 'international-safety-2026', 'ai-control'] };

const contexts = [...Object.values(SONG_RESEARCH_CONTEXT), SOURCES_DEFAULT];
const used = (pick: (c: (typeof contexts)[number]) => string[]) => [...new Set(contexts.flatMap(pick))];

/** Backstage's claims as these pages show them (title and one-line summary), by claim id */
export const CLAIMS: Record<string, { title: string; summary: string }> = Object.fromEntries(
  used((c) => c.claimIds).flatMap((id) => {
    const c = ARGUMENT_CLAIMS.find((x) => x.id === id);
    return c ? [[id, { title: c.title, summary: c.summary }]] : [];
  }),
);

/** the studies' short titles (the research library's `shortTitle`), by study id */
export const STUDY_TITLES: Record<string, string> = Object.fromEntries(
  used((c) => c.studyIds).flatMap((id) => {
    const s = getStudy(id);
    return s ? [[id, s.shortTitle]] : [];
  }),
);

/** an exhibit's key: its route section, and its id when it's one part of a room ("home/try") */
export const exhibitKey = (e: Pick<Exhibit, 'section' | 'id'>) => (e.id ? `${e.section}/${e.id}` : e.section);
/** Backstage's hands-on exhibits as a song page lists them: the name, and what you do there */
export const EXHIBITS_SHOWN: Record<string, { name: string; doing: string }> = Object.fromEntries(
  EXHIBITS.map((e) => [exhibitKey(e), { name: e.name, doing: e.doing }]),
);

/** "Ch. 4 · You Don’t Get What You Train For" → "Chapter 4, You Don’t Get What You Train For" */
const chapterName = (book: string) => book.replace(/^Ch\. (\d+)–(\d+)/, 'Chapters $1–$2').replace(/^Ch\. /, 'Chapter ').replace(' · ', ', ');
/** where in the book each song comes from (the catalog's `book`, which stays as it is: links are made from it), as the
 * pages name it: "Chapter 4, You Don’t Get What You Train For" */
export const CHAPTERS: Record<string, string> = Object.fromEntries(englishOf(SONGS).map((s) => [s.book, chapterName(s.book)]));

/** The Sources fold in the Show (ResearchCompanion.tsx). */
export const SOURCES = {
  label: (title: string | null) => (title ? `Sources and context for ${title}` : 'Sources and context for the musical'),
  /** the folded bar: in the Show's header, and floating */
  header: 'Sources',
  floating: 'Behind the music',
  songLine: (title: string) => `${title} · sources & context`,
  overview: 'The book, the evidence, the open questions',
  kicker: 'A reading companion',
  title: 'Follow the argument.',
  titleEm: 'Check the evidence.',
  intro: 'The musical dramatizes the authors’ argument. Research findings support specific mechanisms and objections, with limits that matter for the larger conclusion.',
  /** the scene it was opened from: "Reading context: <title>." (the title set bold) */
  context: { lead: 'Reading context:', title: (title: string) => title, tail: '. This card stays with the scene where you opened it.' },
  fromBook: 'From the book',
  /** the song's place in the book: as the catalog writes it ("Ch. 4 · You Don’t Get What You Train For"), or its
   * name as the song page gives it (CHAPTERS) */
  chapter: (book: string, _named: string) => book,
  companion: 'Authors’ companion notes',
  newTab: ' (opens in a new tab)',
  research: 'Selected research',
  /** in another language, the research list's own labels (the observatory's SourcePeek: its tag and library link;
   * each study's title from STUDY_TITLES and its kind as the song page says it, SONG_PAGE.evidence). Unused in English,
   * where the list keeps its own words. */
  primary: 'Primary sources',
  library: 'Explore the research library',
  note: 'A study of a failure mode is evidence about that setting. It is not a probability of extinction. The research library includes progress, contrary results, and the limits of each study.',
};

/** the tables above, translatable (src/site/copy/registry.ts; translations: lang/<id>/evidence.ts) */
export const COPY = registerCopy('evidence', { SONG_RESEARCH_CONTEXT, CLAIMS, STUDY_TITLES, EXHIBITS_SHOWN, CHAPTERS, SOURCES });
