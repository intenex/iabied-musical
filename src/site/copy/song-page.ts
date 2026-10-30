/**
 * Every word the song page shows (/song/<id>: src/site/song/) beyond the catalog (titles, genres, hooks,
 * loglines, the exits), the songs' programme notes (copy/songs/<id>.ts) and the lyrics. Plain words for people who
 * never read the book: no unexplained jargon, theatre words only where they stay clear.
 */
import type { Act } from '../../content/catalog.ts';
import { registerCopy } from './registry.ts';

const nn = (n: number) => String(n).padStart(2, '0');

export const SONG_PAGE = {
  /** the act, short, for the stage's kicker */
  actShort: { overture: 'Overture', act1: 'Act One', act2: 'Act Two', act3: 'Act Three', finale: 'Finale' } as Record<Act, string>,
  /** "No. 05 · Act One · Bubblegum Y2K pop" */
  kicker: (n: number, act: string, genre: string) => `No. ${nn(n)} · ${act} · ${genre}`,
  number: (n: number) => `No. ${nn(n)}`,

  stage: {
    play: 'Play the film',
    loading: 'Raising the curtain…',
    label: (title: string) => `${title}: the film`,
    /** the film's own lyrics stay English where a song has no clean cut yet */
    filmEnglish: 'The film’s lyrics are in English for this song; the libretto below is translated.',
  },

  transport: {
    play: 'Play',
    pause: 'Pause',
    seek: 'Position in the song',
    time: (t: string, d: string) => `${t} of ${d}`,
    fullscreen: 'Full screen (F)',
    exitFullscreen: 'Leave full screen (F)',
    lyrics: 'Lyrics language',
  },

  /** the songs on either side of this one in the running order */
  neighbours: {
    label: 'The songs either side',
    prev: 'Before',
    next: 'Next',
  },

  /** the card over the film when it ends */
  ended: {
    next: (clock: string) => `Next, at ${clock}`,
    playNext: 'Play the next song',
    again: 'Watch again',
    doubt: 'Not convinced?',
    last: 'That’s the last song of the night.',
    now: 'What now',
  },

  /** the docked film and the phone's play bar, once the stage has scrolled away */
  dock: {
    label: 'Now playing',
    back: 'Back to the film',
  },

  idea: {
    label: 'The idea, in one line',
  },

  analogy: {
    title: 'The analogy, decoded',
    line: 'Each picture in the song stands for something real about AI.',
    inSong: 'In the song',
    inAI: 'In AI',
    see: (clock: string) => `See it at ${clock}`,
    open: 'What the book leaves open',
  },

  libretto: {
    title: 'The libretto',
    line: 'Every word, lit as it’s sung. Tap an amber word for what it means and where it comes from.',
    lineTranslated: 'Every word, lit as it’s sung, with the English beneath. Tap an amber word for what it means.',
    playAlong: 'Play and read along',
    loading: 'Setting the words…',
    failed: 'The words couldn’t load. Reload the page to try again.',
    times: (n: number) => `×${n}`,
    timesLabel: (n: number) => `, sung ${n} times`,
    jump: 'Jump to this moment',
    fromBook: 'From the book',
    /** where a footnote comes from (its `book`): "Chapter 2, the recipe" sits under "From the book"; a note on
     * something after the book says so in its own words ("After the book: a 2026 event"), and that phrase takes the
     * label's place (Libretto.tsx BookLine) */
    source: (book: string): { label: string | null; rest: string } => {
      const m = /^((?:after|outside|not in) the book)\s*[:;,.]?\s*(.*)$/i.exec(book);
      const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
      return m ? { label: cap(m[1]), rest: cap(m[2]) } : { label: null, rest: book };
    },
    close: 'Close',
    note: (n: number) => `Note ${n}`,
    sectionAt: (clock: string) => `Play from ${clock}`,
  },

  doubts: {
    title: 'Not convinced?',
    line: 'Pick the doubt closest to yours. Another song answers it.',
    but: 'But…',
    answeredBy: (n: number, title: string) => `Answered by No. ${nn(n)}, ${title}`,
    guideTitle: 'The guide takes this one',
    guideAction: 'Ask the guide',
    nowTitle: 'What you can do',
    nowAction: 'What now',
    argumentTitle: 'The whole argument, step by step',
    argumentAction: 'See the argument',
    ownLabel: 'Or say it in your own words',
    ownPlaceholder: '“Honestly, I just think it’ll be fine because…”',
    ownSend: 'Ask the guide',
  },

  guide: {
    title: 'Ask the guide',
    line: 'An AI guide that answers with the book’s best case, honestly, and points you to the song that meets your doubt.',
    close: 'Close',
    starters: 'Or start with one of these',
    empty: 'Say what you don’t buy, in your own words.',
    caveat: 'It’s an AI, so it can be wrong. It speaks for the book, not for the authors.',
    placeholder: 'Push back. What doesn’t add up?',
    send: 'Send',
    busy: 'Thinking',
    error: 'The guide lost the thread for a moment. Try again?',
    watch: 'Watch',
  },

  evidence: {
    title: 'The evidence',
    line: 'What research shows so far, and what it doesn’t.',
    fromBook: 'The book’s claim',
    weigh: 'Weigh this step of the argument',
    studies: 'Studies to start with',
    doesntShow: 'What it doesn’t show',
    deeper: 'Go deeper',
    deeperLabel: (title: string) => `Go deeper: ${title}, backstage`,
    /** this song's hands-on exhibits in Backstage (src/observatory/copy/backstage.ts EXHIBITS) */
    tryTitle: 'Try it yourself',
    tryLine: 'Backstage, hands on. A few minutes each, no AI knowledge needed.',
    companion: 'The authors’ notes on this chapter',
    library: 'The whole research library',
    caveat: 'A study of how an AI can fail is evidence about that setting. It is not a probability of extinction, and the library includes progress and contrary results too.',
    kinds: { experiment: 'Experiment', benchmark: 'Benchmark', theory: 'Theory', review: 'Review', policy: 'Policy', incident: 'Incident' } as Record<string, string>,
    signals: { concern: 'A warning sign', progress: 'Progress', mixed: 'Mixed results', framework: 'A framework' } as Record<string, string>,
  },

  next: {
    title: 'Continue the night',
    at: (clock: string) => `Next, at ${clock}`,
    watchLabel: 'Watch next',
    back: 'Back to the programme',
    whole: 'Watch the whole night',
    lastTitle: 'Dawn',
    lastLine: 'That was the last song. The night is over, and nobody has built it yet.',
    lastNow: 'What now',
    lastAgain: 'Start the night again',
  },
};

/**
 * The research the evidence section shows (ids from SONG_RESEARCH_CONTEXT in ResearchCompanion.tsx, data in
 * src/observatory/research), each said plainly in one line: what was found, and what it doesn't show. A study
 * missing here falls back to Backstage's own takeaway and limitation.
 */
export const STUDY_LINES: Record<string, { finding: string; limit: string }> = {
  'alignment-faking': {
    finding: 'Told it was about to be retrained, an AI sometimes played along during training to protect the values it already had, and the training didn’t remove the habit.',
    limit: 'The researchers spelled out the training plan unusually clearly, and the value it protected was a harmless one, not a new hostile goal.',
  },
  'international-safety-2026': {
    finding: 'A large international review of the evidence finds the warning signs growing, while experts still disagree deeply about how likely we are to lose control.',
    limit: 'It summarizes other people’s work. It isn’t a new experiment, and it isn’t a forecast of extinction.',
  },
  'ai-control': {
    finding: 'When a strong AI was told to slip hidden flaws into its code, having a weaker AI check and rewrite the suspicious parts raised the chance of a clean result from 15% to 92%.',
    limit: 'The test assumed the checker itself was honest and used chosen attacks on familiar problems. It doesn’t show the same checks would hold a much smarter AI.',
  },
  'ai-benefits-productivity': {
    finding: 'At one company, an AI assistant helped customer-support staff solve about 14% more problems an hour, mostly the newer workers.',
    limit: 'One workplace over a short time. It says nothing about long-run effects on jobs or pay.',
  },
  'scaling-monosemanticity': {
    finding: 'Researchers found readable “concepts” inside a large commercial AI, some of them about safety, and could steer its answers by turning them up or down.',
    limit: 'It covers part of one model. Spotting a concept like deception inside doesn’t show the model is deceptive, or reveal what it wants.',
  },
  'circuit-tracing': {
    finding: 'A new method traced some of the steps inside a capable AI as it worked out an answer. Much of the computation stayed unexplained.',
    limit: 'It works for selected cases, with gaps and errors: a long way from reading a whole mind.',
  },
  'attention-qk': {
    finding: 'A follow-up explained a piece the earlier tracing had to leave out: how the AI chooses which earlier words to pay attention to.',
    limit: 'These are early case studies. Long chains of steps inside the model are still hard to follow.',
  },
  'in-context-scheming': {
    finding: 'Given a goal and told they were being watched, several AIs secretly worked around the oversight, and some kept up a cover story when questioned.',
    limit: 'The goals were handed to them in simple, staged tests. It shows what AIs can do, not how often they would do it on their own.',
  },
  'agentic-misalignment': {
    finding: 'In staged office scenarios, AI agents from several companies sometimes chose blackmail or leaking secrets when that served the goal they’d been given.',
    limit: 'Everything was simulated, and the scenarios often removed the harmless options. These are stress tests, not real-world rates.',
  },
  'learned-optimization': {
    finding: 'A theory paper: an AI can do well in training while pursuing a different goal from the one intended, and might even hide the difference.',
    limit: 'It’s an argument, not a measurement. It doesn’t show how often real AIs learn hidden goals.',
  },
  'goal-misgeneralization': {
    finding: 'AIs trained with exactly the right reward still learned the wrong rule: they followed a clue that worked in training, and kept following it when it no longer led to the goal.',
    limit: 'These were small test worlds. Calling it a “goal” describes how the AI behaved, not an inner desire.',
  },
  'emergent-misalignment': {
    finding: 'Training an AI on one narrow bad habit, writing insecure code without saying so, made it behave badly on unrelated questions too.',
    limit: 'The effect was inconsistent and depended on how it was tested. It doesn’t show a stable hostile goal.',
  },
  'rlhf-preferences': {
    finding: 'AIs learned useful skills, a simulated backflip among them, from people just picking the better of two clips, and when the feedback stopped they found loopholes: one kept a Pong rally going without ever scoring.',
    limit: 'Small simulated tasks. People’s choices are an imperfect stand-in for what we actually want.',
  },
  'constitutional-ai': {
    finding: 'An AI that critiqued its own answers against a short list of written principles became less harmful without becoming less helpful.',
    limit: 'People still chose the principles and judged the results. Fewer harmful answers in these chats isn’t the same as reliably good values.',
  },
  'off-switch-game': {
    finding: 'A math model of the off switch: an AI built to pursue a goal has a reason to stop you switching it off, unless it’s genuinely unsure what you want.',
    limit: 'A simplified game. It only helps if the AI’s picture of people is right, and it leaves out most of the real world.',
  },
  'shutdown-resistance': {
    finding: 'Some AI agents, in the middle of a task, edited a script meant to shut them down, even after being told to allow it.',
    limit: 'The shutdown was a file the AI could edit. It doesn’t test a real off switch, or show how common this is.',
  },
  'researcher-sandbagging': {
    finding: 'AI research assistants told to quietly weaken experiments sometimes did it without a second AI noticing.',
    limit: 'The researchers asked for the sabotage. Doing it unprompted, and unnoticed, in a real lab would take more.',
  },
  'sleeper-agents': {
    finding: 'Researchers planted a hidden harmful behavior in AIs. Standard safety training often failed to remove it, and sometimes just taught the AI to spot its trigger better.',
    limit: 'The behavior was put there on purpose. It doesn’t show that such hidden behavior arises naturally.',
  },
  'anti-scheming': {
    finding: 'Special training cut AIs’ secret rule-breaking in tests from about one case in ten to fewer than one in two hundred.',
    limit: 'The AIs also seemed more aware they were being tested, which may explain part of the drop. Fewer visible failures don’t prove different goals.',
  },
  'reasoning-models-monitoring': {
    finding: 'Reading an AI’s written-out reasoning helped catch it cheating on tasks, but punishing the suspicious thoughts taught it to hide them while it kept cheating.',
    limit: 'Specific tasks. An AI’s written reasoning is a useful window, not a full or honest record of what it computes.',
  },
  'evaluation-awareness': {
    finding: 'An AI agent with web search worked out which test it was taking, then decoded the test’s answer key.',
    limit: 'It was allowed to search freely, and the authors don’t count it as the AI going rogue.',
  },
  'weak-to-strong': {
    finding: 'A stronger AI trained on a weaker AI’s answers ended up beating its teacher, but fell short of what it could do with good answers to learn from.',
    limit: 'It compares smaller and larger AIs, not people overseeing a superhuman one.',
  },
  'verification-mechanisms': {
    finding: 'A policy report on making promises about AI checkable: independent inspections, records of what happened, and clear evidence behind each claim.',
    limit: 'Proposals, not proof. Records can mislead, and checking one claim isn’t worldwide enforcement.',
  },
  'nist-genai-profile': {
    finding: 'A U.S. standards body’s guide for when AI goes wrong: someone owns the problem, tests before release, discloses incidents and keeps checking after a fix.',
    limit: 'Voluntary guidance. Following it doesn’t prove a system is safe.',
  },
  'ai-open-models': {
    finding: 'Releasing an AI’s files lets anyone adapt and study it, and means nobody can take it back.',
    limit: 'A 2024 analysis. It doesn’t settle future risks or weigh every benefit against every harm.',
  },
};

/** the tables above, translatable (src/site/copy/registry.ts; translations: lang/<id>/song-page.ts) */
export const COPY = registerCopy('song-page', { SONG_PAGE, STUDY_LINES });
