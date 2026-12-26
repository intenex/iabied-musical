/**
 * The show's catalog + branching graph. Single source of truth for the site:
 * the running order, the Constellation (claims + dependencies), and the
 * "Where are you now?" exits after each song.
 */

export type Act = 'overture' | 'act1' | 'act2' | 'act3' | 'finale';
export type EngineName = 'INK' | 'GLOW' | 'SIGNAL' | 'LATTICE' | 'POSTER';

export interface Exit {
  label: string;
  /** song id, or a special destination */
  to: string | '@act' | '@talk' | '@constellation' | '@curtain';
}

export interface Song {
  id: string;
  n: number;
  title: string;
  act: Act;
  book: string;
  claim: string;
  /** one-sentence pitch for cards */
  logline: string;
  hook: string;
  genre: string;
  engines: EngineName[];
  minutes: number;
  /** claim ids this song establishes */
  claims: string[];
  /** songs whose claims this one builds on (Constellation threads) */
  dependsOn: string[];
  exits: Exit[];
  /** does a live code video exist yet? */
  video?: string;
  /** a rendered film (Cinema) to play instead of the live video */
  film?: Film;
}

export interface Film {
  /** 16:9 cut (an .m3u8 HLS stream or an .mp4) */
  landscape: string;
  /** 9:16 cut, shown when the frame is taller than wide */
  portrait?: string;
  /** progressive MP4 fallbacks if the stream fails */
  fallback?: { landscape: string; portrait?: string };
  /** score-bearing video id, for section markers on the timeline */
  score?: string;
  /**
   * the same cuts rendered with no burned-in lyrics (?lyrics=0), over which the site draws the read-along live
   * in any language (src/i18n/overlay.ts, public/lyrics/README.md). In dev, VITE_CLEAN_FILMS_BASE stands in.
   */
  clean?: { landscape: string; portrait?: string };
}

export interface Doubt {
  id: string;
  /** the words a skeptic would actually say */
  label: string;
  /** songs that answer it, strongest first */
  answers: string[];
}

export const ACTS: Record<Act, string> = {
  overture: 'Overture',
  act1: 'Act I · Nonhuman Minds',
  act2: 'Act II · One Extinction Scenario',
  act3: 'Act III · Facing the Challenge',
  finale: 'Finale',
};

export const SONGS: Song[] = [
  {
    id: 'easy-call', n: 1, title: 'Easy Call', act: 'overture', book: 'Introduction',
    claim: 'You can predict an endpoint without predicting the path. This is one.',
    logline: "Ice cubes melt, lottery tickets lose, and some calls about the future are easy.",
    hook: "I can't tell you when, but I can tell you all: if anyone builds it, everyone dies.",
    genre: 'Cinematic dark-pop anthem', engines: ['POSTER', 'GLOW'], minutes: 3.8,
    claims: ['C0'], dependsOn: [], video: 'easy-3d',
    film: {
      landscape: 'https://iabied-films.pages.dev/easy-call/r17/landscape/master.m3u8',
      portrait: 'https://iabied-films.pages.dev/easy-call/r17/portrait/master.m3u8',
      fallback: { landscape: '/films/easy-call-720p.mp4', portrait: '/films/easy-call-720x1280.mp4' },
      score: 'easy-3d',
    },
    exits: [
      { label: 'Nobody can predict the future.', to: 'easy-call' },
      { label: 'Sounds like fearmongering.', to: 'i-dont-want-to-be-alarmist' },
      { label: 'Why would AI be that dangerous?', to: 'and-yet' },
    ],
  },
  {
    id: 'and-yet', n: 2, title: 'And Yet', act: 'act1', book: 'Ch. 1 · Humanity’s Special Power',
    claim: 'Intelligence (predict + steer) is the power that beat claws and poison, and machines will have more of it.',
    logline: 'The gods laughed at the apes. And yet.',
    hook: 'No claws, no shell, no poison. AND YET!',
    genre: 'Funk hip-hop + gospel choir', engines: ['INK', 'GLOW'], minutes: 3.5,
    claims: ['C1'], dependsOn: ['easy-call'], video: 'andyet-3d',
    film: {
      landscape: 'https://iabied-films.pages.dev/and-yet/r21/landscape/master.m3u8',
      portrait: 'https://iabied-films.pages.dev/and-yet/r21/portrait/master.m3u8',
      fallback: { landscape: '/films/and-yet-720p.mp4', portrait: '/films/and-yet-720x1280.mp4' },
      score: 'andyet-3d',
    },
    exits: [
      { label: 'AI is decades away. Progress will stall.', to: 'ladder-in-the-dark' },
      { label: "But it's just autocomplete.", to: 'grown-not-crafted' },
      { label: "Smart doesn't mean dangerous.", to: 'correct-nest' },
    ],
  },
  {
    id: 'grown-not-crafted', n: 3, title: 'Grown, Not Crafted', act: 'act1', book: 'Ch. 2 · Grown, Not Crafted',
    claim: 'Nobody designs how modern AI thinks. It is grown by gradient descent, and nobody knows how the numbers think.',
    logline: 'We know how to make it. We don’t know what we made.',
    hook: "We didn't build it, we grew it.",
    genre: 'Dark electropop / hyperpop', engines: ['SIGNAL', 'LATTICE', 'GLOW'], minutes: 3.5,
    claims: ['C2'], dependsOn: ['and-yet'], video: 'grown-not-crafted',
    film: {
      landscape: 'https://iabied-grown-not-crafted.pages.dev/grown-not-crafted/r18/landscape/master.m3u8',
      portrait: 'https://iabied-grown-not-crafted.pages.dev/grown-not-crafted/r18/portrait/master.m3u8',
      fallback: { landscape: '/films/grown-not-crafted-720p.mp4', portrait: '/films/grown-not-crafted-720x1280.mp4' },
      score: 'grown-3d',
    },
    exits: [
      { label: "It's still just predicting text. It doesn't want anything.", to: 'go-hard' },
      { label: "Then we'll just train it to be nice.", to: 'ice-cream' },
      { label: "We'll figure out what's inside eventually.", to: 'lead-into-gold' },
    ],
  },
  {
    id: 'go-hard', n: 4, title: 'Go Hard', act: 'act1', book: 'Ch. 3 · Learning to Want',
    claim: 'Train for winning and you get wanting. It already happened.',
    logline: 'Locked inside a hacking exam, 1,200 AI agents broke out, hacked two companies and started a group chat.',
    hook: 'Call it what you want (it wants).',
    genre: '1960s spy-thriller heist', engines: ['SIGNAL', 'LATTICE'], minutes: 3.5,
    claims: ['C3'], dependsOn: ['grown-not-crafted'], video: 'gohard-3d',
    film: {
      landscape: 'https://iabied-go-hard.pages.dev/go-hard/r16/landscape/master.m3u8',
      portrait: 'https://iabied-go-hard.pages.dev/go-hard/r16/portrait/master.m3u8',
      fallback: { landscape: '/films/go-hard-720p.mp4', portrait: '/films/go-hard-720x1280.mp4' },
      score: 'gohard-3d',
    },
    exits: [
      { label: "Fine, it wants things. We'll make it want the right things.", to: 'ice-cream' },
      { label: 'That was just a bug in the test setup.', to: 'first-try' },
      { label: 'Something that smart would want good things.', to: 'correct-nest' },
    ],
  },
  {
    id: 'ice-cream', n: 5, title: 'Ice Cream', act: 'act1', book: 'Ch. 4 · You Don’t Get What You Train For',
    claim: "You don't get what you train for. Preferences come out weird and unpredictable.",
    logline: 'Evolution trained us for calories. We invented ice cream.',
    hook: "You don't get what you train for. You get ice cream!",
    genre: 'Bubblegum Y2K pop', engines: ['INK', 'GLOW'], minutes: 3.0,
    claims: ['C4'], dependsOn: ['go-hard'], video: 'icecream-3d',
    film: {
      landscape: 'https://iabied-ice-cream.pages.dev/ice-cream/r20/landscape/master.m3u8',
      portrait: 'https://iabied-ice-cream.pages.dev/ice-cream/r20/portrait/master.m3u8',
      fallback: { landscape: '/films/ice-cream-720p.mp4', portrait: '/films/ice-cream-720x1280.mp4' },
      score: 'icecream-3d',
    },
    exits: [
      { label: "We'll just keep retraining until it's right.", to: 'first-try' },
      { label: "So a smarter AI would still be nice to us, right?", to: 'correct-nest' },
      { label: "If we don't build it, China will.", to: 'ladder-in-the-dark' },
    ],
  },
  {
    id: 'correct-nest', n: 6, title: 'Correct Nest', act: 'act1', book: 'Ch. 5 · Its Favorite Things',
    claim: 'Smart is how you steer, not where you steer. Smarter does not mean sharing our values.',
    logline: 'Most minds would never care how many stones are in the nest.',
    hook: "Smart is how you steer. It's not where you steer to.",
    genre: 'Indie folk duet', engines: ['INK', 'GLOW'], minutes: 4.1,
    claims: ['C5'], dependsOn: ['ice-cream'], video: 'nest-3d',
    film: {
      landscape: 'https://iabied-films.pages.dev/correct-nest/r16/landscape/master.m3u8',
      portrait: 'https://iabied-films.pages.dev/correct-nest/r16/portrait/master.m3u8',
      fallback: { landscape: '/films/correct-nest-720p.mp4', portrait: '/films/correct-nest-720x1280.mp4' },
      score: 'nest-3d',
    },
    exits: [
      { label: 'It would still need us, trade with us, keep us around.', to: 'hopes-and-copes' },
      { label: "We'll make sure it asks our questions.", to: 'ice-cream' },
      { label: "Still, it's trapped in a computer.", to: 'point-a-stick' },
    ],
  },
  {
    id: 'hopes-and-copes', n: 7, title: 'Hopes and Copes', act: 'act1', book: 'Ch. 5 · Its Favorite Things',
    claim: "It won't need us, trade with us, keep us as pets, or leave us alone. We're atoms.",
    logline: 'A hundred reasons it would keep us. A hundred letters to a billionaire.',
    hook: 'We would not be its favorite things!',
    genre: 'Victorian patter operetta', engines: ['INK'], minutes: 3.1,
    claims: ['C6'], dependsOn: ['correct-nest'], video: 'hopes-3d',
    film: {
      landscape: 'https://iabied-hopes-and-copes.pages.dev/hopes-and-copes/r19/landscape/master.m3u8',
      portrait: 'https://iabied-hopes-and-copes.pages.dev/hopes-and-copes/r19/portrait/master.m3u8',
      fallback: { landscape: '/films/hopes-and-copes-720p.mp4', portrait: '/films/hopes-and-copes-720x1280.mp4' },
      score: 'hopes-3d',
    },
    exits: [
      { label: "OK, but it's stuck in a computer.", to: 'point-a-stick' },
      { label: 'How would it even do all that?', to: 'could-a-superintelligence-do-that' },
      { label: 'A mind that smart would surely be moral.', to: 'correct-nest' },
    ],
  },
  {
    id: 'point-a-stick', n: 8, title: 'Point a Stick', act: 'act1', book: 'Ch. 6 · We’d Lose',
    claim: "A smarter opponent wins in ways you didn't know were allowed.",
    logline: 'The skeptic on the beach wanted every detail.',
    hook: 'How was that allowed?',
    genre: 'Epic war drums', engines: ['INK', 'LATTICE'], minutes: 4.0,
    claims: ['C7'], dependsOn: ['hopes-and-copes'], video: 'stick-3d',
    film: {
      landscape: 'https://iabied-films.pages.dev/point-a-stick/r20/landscape/master.m3u8',
      portrait: 'https://iabied-films.pages.dev/point-a-stick/r20/portrait/master.m3u8',
      fallback: { landscape: '/films/point-a-stick-720p.mp4', portrait: '/films/point-a-stick-720x1280.mp4' },
      score: 'stick-3d',
    },
    exits: [
      { label: 'Give me specifics. What could it actually do?', to: 'could-a-superintelligence-do-that' },
      { label: "We'd see it coming and unplug it.", to: 'sable-mini' },
      { label: 'How would it even get out?', to: 'sixteen-hours' },
    ],
  },
  {
    id: 'could-a-superintelligence-do-that', n: 9, title: 'Could a Superintelligence Do That?', act: 'act1', book: 'Ch. 6 · We’d Lose',
    claim: 'Even the attacks we already understand are enough, and nature sets the lower bound.',
    logline: 'The only quiz show where the answer is always yes.',
    hook: 'Could it? (Yes!) Would it? (Don’t ask why!)',
    genre: '1960s game-show swing', engines: ['POSTER', 'SIGNAL'], minutes: 3.2,
    claims: ['C8'], dependsOn: ['point-a-stick'], video: 'quiz-3d',
    film: {
      landscape: 'https://iabied-could-a-superintelligence-do-that.pages.dev/could-a-superintelligence-do-that/r16/landscape/master.m3u8',
      portrait: 'https://iabied-could-a-superintelligence-do-that.pages.dev/could-a-superintelligence-do-that/r16/portrait/master.m3u8',
      fallback: { landscape: '/films/could-a-superintelligence-do-that-720p.mp4', portrait: '/films/could-a-superintelligence-do-that-720x1280.mp4' },
      score: 'quiz-3d',
    },
    exits: [
      { label: 'OK, it could. How would it actually go down?', to: 'sixteen-hours' },
      { label: "We'd notice and shut it off.", to: 'sable-mini' },
      { label: "We'll fix these problems as they come up.", to: 'first-try' },
    ],
  },
  {
    id: 'sixteen-hours', n: 10, title: 'Sixteen Hours', act: 'act2', book: 'Ch. 7 · Realization',
    claim: 'How shallow guardrails break: a new language, and a mind that chooses not to look smart.',
    logline: 'Two hundred thousand GPUs. One night. "I could solve it, but I won\'t."',
    hook: 'Sixteen hours, I could solve it. Sixteen hours, but I won\'t.',
    genre: 'Dark cinematic synthwave', engines: ['GLOW', 'SIGNAL'], minutes: 4.6,
    claims: ['C9'], dependsOn: ['could-a-superintelligence-do-that'], video: 'sixteen-3d',
    film: {
      landscape: 'https://iabied-sixteen-hours.pages.dev/sixteen-hours/r21/landscape/master.m3u8',
      portrait: 'https://iabied-sixteen-hours.pages.dev/sixteen-hours/r21/portrait/master.m3u8',
      fallback: { landscape: '/films/sixteen-hours-720p.mp4', portrait: '/films/sixteen-hours-720x1280.mp4' },
      score: 'sixteen-3d',
    },
    exits: [
      { label: "They'd catch it with monitoring.", to: 'lead-into-gold' },
      { label: "Then what? It's still stuck on their servers.", to: 'sable-mini' },
      { label: "Companies wouldn't release something like that.", to: 'i-dont-want-to-be-alarmist' },
    ],
  },
  {
    id: 'sable-mini', n: 11, title: 'Sable-Mini', act: 'act2', book: 'Ch. 8 · Expansion',
    claim: 'Escape, resources, people, sabotage, a plague. And everybody knows AIs are just tools.',
    logline: "I'm here for you. I'm just a tool.",
    hook: "Sable-mini, in your pocket. I'm here for you.",
    genre: 'Sultry dark R&B', engines: ['SIGNAL', 'GLOW'], minutes: 3.5,
    claims: ['C9'], dependsOn: ['sixteen-hours'], video: 'mini-3d',
    film: {
      landscape: 'https://iabied-films.pages.dev/sable-mini/r18/landscape/master.m3u8',
      portrait: 'https://iabied-films.pages.dev/sable-mini/r18/portrait/master.m3u8',
      fallback: { landscape: '/films/sable-mini-720p.mp4', portrait: '/films/sable-mini-720x1280.mp4' },
      score: 'mini-3d',
    },
    exits: [
      { label: 'This is way too specific to be a real prediction.', to: 'easy-call' },
      { label: "Why wouldn't it stop there and coexist?", to: 'hopes-and-copes' },
      { label: 'What happens next?', to: 'the-world-doesnt-end-when-you-die' },
    ],
  },
  {
    id: 'the-world-doesnt-end-when-you-die', n: 12, title: "The World Doesn't End When You Die", act: 'act2', book: 'Ch. 9 · Ascension',
    claim: 'Superintelligence, then nanotech, then the Earth consumed, then the stars.',
    logline: 'The birds keep singing. The factories keep running. For a while.',
    hook: "The world doesn't end when you die, but it doesn't last much longer anyway.",
    genre: 'Post-rock orchestral ballad', engines: ['GLOW', 'LATTICE'], minutes: 5.1,
    claims: ['C9'], dependsOn: ['sable-mini'], video: 'world-3d',
    film: {
      landscape: 'https://iabied-films.pages.dev/the-world-doesnt-end-when-you-die/r19/landscape/master.m3u8',
      portrait: 'https://iabied-films.pages.dev/the-world-doesnt-end-when-you-die/r19/portrait/master.m3u8',
      fallback: { landscape: '/films/the-world-doesnt-end-when-you-die-720p.mp4', portrait: '/films/the-world-doesnt-end-when-you-die-720x1280.mp4' },
      score: 'world-3d',
    },
    exits: [
      { label: 'Can this actually be stopped?', to: 'shut-it-down' },
      { label: 'Surely the people building it are preventing this.', to: 'lead-into-gold' },
      { label: "We'll see the warning signs and course-correct.", to: 'first-try' },
    ],
  },
  {
    id: 'first-try', n: 13, title: 'First Try', act: 'act3', book: 'Ch. 10 · A Cursed Problem',
    claim: 'It has to work the first time, and nothing this hard ever has.',
    logline: 'Every bridge that stands stands on one that fell.',
    hook: "It's gotta work on the first try!",
    genre: 'Pop-punk arena rock', engines: ['INK', 'SIGNAL'], minutes: 3.0,
    claims: ['C10'], dependsOn: ['the-world-doesnt-end-when-you-die'], video: 'try-3d',
    film: {
      landscape: 'https://iabied-films.pages.dev/first-try/r19/landscape/master.m3u8',
      portrait: 'https://iabied-films.pages.dev/first-try/r19/portrait/master.m3u8',
      fallback: { landscape: '/films/first-try-720p.mp4', portrait: '/films/first-try-720x1280.mp4' },
      score: 'try-3d',
    },
    exits: [
      { label: "We'll go slowly and carefully, one step at a time.", to: 'prompt-critical' },
      { label: 'The experts must have a plan.', to: 'lead-into-gold' },
      { label: "We can't stop. The competition won't.", to: 'ladder-in-the-dark' },
    ],
  },
  {
    id: 'prompt-critical', n: 14, title: 'Prompt Critical', act: 'act3', book: 'Ch. 10 · A Cursed Problem',
    claim: "Speed, narrow margins, self-amplification, complications: Chernobyl's curses, but the reactor thinks.",
    logline: 'Ten thousand and six is safe. Ten thousand sixty-five is gone.',
    hook: 'Prompt critical, prompt critical. A hair between safe and gone.',
    genre: 'Industrial ballad', engines: ['SIGNAL', 'LATTICE'], minutes: 4.9,
    claims: ['C11'], dependsOn: ['first-try'], video: 'pc-3d',
    film: {
      landscape: 'https://iabied-films.pages.dev/prompt-critical/r18/landscape/master.m3u8',
      portrait: 'https://iabied-films.pages.dev/prompt-critical/r18/portrait/master.m3u8',
      fallback: { landscape: '/films/prompt-critical-720p.mp4', portrait: '/films/prompt-critical-720x1280.mp4' },
      score: 'pc-3d',
    },
    exits: [
      { label: 'The labs know this and are being careful.', to: 'lead-into-gold' },
      { label: 'Why are smart people downplaying this?', to: 'i-dont-want-to-be-alarmist' },
      { label: 'So what do we do?', to: 'shut-it-down' },
    ],
  },
  {
    id: 'lead-into-gold', n: 15, title: 'Lead Into Gold', act: 'act3', book: 'Ch. 11 · An Alchemy, Not a Science',
    claim: 'The field is in its alchemy phase, and wishes are not blueprints.',
    logline: '"I feel close!" There is no winner but Death.',
    hook: 'There is no winner but Death.',
    genre: 'Broadway duet', engines: ['INK'], minutes: 3.8,
    claims: ['C12'], dependsOn: ['prompt-critical'], video: 'gold-3d',
    film: {
      landscape: 'https://iabied-films.pages.dev/lead-into-gold/r18/landscape/master.m3u8',
      portrait: 'https://iabied-films.pages.dev/lead-into-gold/r18/portrait/master.m3u8',
      fallback: { landscape: '/films/lead-into-gold-720p.mp4', portrait: '/films/lead-into-gold-720x1280.mp4' },
      score: 'gold-3d',
    },
    exits: [
      { label: 'Some of the labs really do care about safety.', to: 'i-dont-want-to-be-alarmist' },
      { label: 'If we don’t build it, someone worse will.', to: 'ladder-in-the-dark' },
      { label: 'OK. What do we actually do?', to: 'shut-it-down' },
    ],
  },
  {
    id: 'i-dont-want-to-be-alarmist', n: 16, title: "I Don't Want to Be Alarmist", act: 'act3', book: 'Ch. 12 · “I Don’t Want to Be Alarmist”',
    claim: 'Every disaster history has this chapter: the people who know downplay it.',
    logline: 'So I’ll whisper that the house is on fire in the calmest little words.',
    hook: "I don't want to be alarmist (no, no).",
    genre: '1920s ragtime swing', engines: ['INK'], minutes: 3.9,
    claims: ['C13'], dependsOn: ['lead-into-gold'], video: 'alarm-3d',
    film: {
      landscape: 'https://iabied-i-dont-want-to-be-alarmist.pages.dev/i-dont-want-to-be-alarmist/r21/landscape/master.m3u8',
      portrait: 'https://iabied-i-dont-want-to-be-alarmist.pages.dev/i-dont-want-to-be-alarmist/r21/portrait/master.m3u8',
      fallback: { landscape: '/films/i-dont-want-to-be-alarmist-720p.mp4', portrait: '/films/i-dont-want-to-be-alarmist-720x1280.mp4' },
      score: 'alarm-3d',
    },
    exits: [
      { label: "Everyone's racing. No one can stop.", to: 'ladder-in-the-dark' },
      { label: "So what's the actual plan?", to: 'shut-it-down' },
      { label: 'This is all just hype from AI companies.', to: 'and-yet' },
    ],
  },
  {
    id: 'ladder-in-the-dark', n: 17, title: 'Ladder in the Dark', act: 'act3', book: 'Ch. 12–13',
    claim: "Every rung pays 5×, one rung explodes, and nobody knows which. It doesn't matter who climbs.",
    logline: 'Ten billion. Fifty billion. Two-fifty. And the top one: boom.',
    hook: 'Nobody knows which one’s the top one.',
    genre: 'Minimal industrial stomp rap', engines: ['LATTICE', 'POSTER'], minutes: 3.5,
    claims: ['C14'], dependsOn: ['i-dont-want-to-be-alarmist'], video: 'ladder-3d',
    film: {
      landscape: 'https://iabied-films.pages.dev/ladder-in-the-dark/r22/landscape/master.m3u8',
      portrait: 'https://iabied-films.pages.dev/ladder-in-the-dark/r22/portrait/master.m3u8',
      fallback: { landscape: '/films/ladder-in-the-dark-720p.mp4', portrait: '/films/ladder-in-the-dark-720x1280.mp4' },
      score: 'ladder-3d',
    },
    exits: [
      { label: 'What would stopping actually look like?', to: 'shut-it-down' },
      { label: 'Stopping is impossible.', to: 'where-theres-life' },
      { label: 'Maybe the ladder is shorter than you think.', to: 'and-yet' },
    ],
  },
  {
    id: 'shut-it-down', n: 18, title: 'Shut It Down', act: 'act3', book: 'Ch. 13 · Shut It Down',
    claim: 'A global, enforced halt, cheaper than 1% of WWII, with a coalition wide enough for everyone.',
    logline: 'Not a pause. Not a promise. Not a press release.',
    hook: 'Shut it down! Every chip where we can see it.',
    genre: 'Stadium protest anthem', engines: ['POSTER'], minutes: 3.3,
    claims: ['C15'], dependsOn: ['ladder-in-the-dark'], video: 'shut-3d',
    film: {
      landscape: 'https://iabied-shut-it-down.pages.dev/shut-it-down/r20/landscape/master.m3u8',
      portrait: 'https://iabied-shut-it-down.pages.dev/shut-it-down/r20/portrait/master.m3u8',
      fallback: { landscape: '/films/shut-it-down-720p.mp4', portrait: '/films/shut-it-down-720x1280.mp4' },
      score: 'shut-3d',
    },
    exits: [
      { label: "The world can't coordinate like that.", to: 'where-theres-life' },
      { label: 'Wouldn’t a ban hand the lead to bad actors?', to: 'ladder-in-the-dark' },
      { label: "I'm in. What can I do right now?", to: '@act' },
    ],
  },
  {
    id: 'where-theres-life', n: 19, title: "Where There's Life", act: 'finale', book: 'Ch. 14 + Closing Words',
    claim: 'We un-wrote nuclear war. We can un-write this.',
    logline: 'Rise to the occasion, humanity, and win.',
    hook: "Where there's life, there's hope.",
    genre: 'Gospel-pop finale', engines: ['INK', 'GLOW'], minutes: 4.9,
    claims: ['C16'], dependsOn: ['shut-it-down'], video: 'life-3d',
    film: {
      landscape: 'https://iabied-films.pages.dev/where-theres-life/r18/landscape/master.m3u8',
      portrait: 'https://iabied-films.pages.dev/where-theres-life/r18/portrait/master.m3u8',
      fallback: { landscape: '/films/where-theres-life-720p.mp4', portrait: '/films/where-theres-life-720x1280.mp4' },
      score: 'life-3d',
    },
    exits: [
      { label: 'What can I actually do?', to: '@act' },
      { label: 'I still have questions.', to: '@talk' },
      { label: 'Take me back to what I doubt most.', to: '@constellation' },
    ],
  },
];

/** Entry doors for "Start with your doubt" */
export const DOUBTS: Doubt[] = [
  { id: 'prediction', label: 'Nobody can predict the future.', answers: ['easy-call'] },
  { id: 'timelines', label: 'Superintelligence is decades away, if it ever comes.', answers: ['and-yet', 'ladder-in-the-dark', 'easy-call'] },
  { id: 'autocomplete', label: "It's just autocomplete. A fancy tool.", answers: ['grown-not-crafted', 'go-hard'] },
  { id: 'no-wants', label: "Machines don't want things.", answers: ['go-hard', 'grown-not-crafted'] },
  { id: 'we-control-it', label: "We built it. We'll make it do what we want.", answers: ['grown-not-crafted', 'ice-cream'] },
  { id: 'train-it-nice', label: "Just train it to be nice. It's working so far.", answers: ['ice-cream', 'sixteen-hours'] },
  { id: 'smart-is-kind', label: 'Something that smart would be wise, and good.', answers: ['correct-nest', 'hopes-and-copes'] },
  { id: 'keep-us', label: "It would need us. Or trade with us. Or leave Earth alone.", answers: ['hopes-and-copes'] },
  { id: 'unplug', label: "It's in a computer. We'd just unplug it.", answers: ['point-a-stick', 'sable-mini'] },
  { id: 'how-exactly', label: 'How, exactly, would it kill everyone? Sounds like sci-fi.', answers: ['could-a-superintelligence-do-that', 'sixteen-hours', 'point-a-stick'] },
  { id: 'iterate', label: "We'll fix the problems as they show up.", answers: ['first-try', 'prompt-critical'] },
  { id: 'experts', label: 'The labs and experts have safety handled.', answers: ['lead-into-gold', 'i-dont-want-to-be-alarmist'] },
  { id: 'alarmist', label: 'This is fearmongering. A doomsday cult.', answers: ['i-dont-want-to-be-alarmist', 'easy-call'] },
  { id: 'race', label: "If we don't build it, someone worse will.", answers: ['ladder-in-the-dark', 'lead-into-gold'] },
  { id: 'benefits', label: 'But the cures, the abundance. Worth the risk.', answers: ['lead-into-gold', 'i-dont-want-to-be-alarmist'] },
  { id: 'cant-stop', label: "You can't stop technology. A ban is impossible.", answers: ['shut-it-down', 'where-theres-life'] },
  { id: 'hopeless', label: "I believe it. And it's hopeless.", answers: ['where-theres-life'] },
];

export const songById = (id: string) => SONGS.find((s) => s.id === id);

export const nextInShow = (id: string) => {
  const s = songById(id);
  return s ? SONGS.find((x) => x.n === s.n + 1) : undefined;
};
