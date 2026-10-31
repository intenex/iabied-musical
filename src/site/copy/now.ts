/**
 * Every word What Now (/now, also /act) shows: the morning after the show. Written from the book's closing
 * chapters (13 Shut It Down, 14 Where There's Life, There's Hope, and the Closing Words; the briefs are
 * docs/book/18-shut-it-down.md and 19-where-theres-life.md): what the book actually asks of people who aren't
 * politicians or journalists, calm and lawful, with one concrete next step each. Nothing on the page sends
 * or submits anything; the visitor copies, pastes and shares themselves.
 * Song titles and lengths come from the catalog and home/programme.ts. No living person is named.
 */
import { registerCopy } from './registry.ts';

/** The book's own site and the two pages it prints in Chapter 14 (the resources for writing, and the marches). */
export const BOOK_SITE = {
  home: 'https://ifanyonebuildsit.com',
  homeLabel: 'IfAnyoneBuildsIt.com',
  act: 'https://ifanyonebuildsit.com/act',
  actLabel: 'IfAnyoneBuildsIt.com/act',
  march: 'https://ifanyonebuildsit.com/march',
  /** for screen readers, after every link that opens a new tab */
  newTab: '(opens in a new tab)',
};

/** The opening, at sunrise: the homepage's last words, now the first. */
export const DAWN = {
  /** the night clock: the curtain call is at 7:02 AM, and this is the minute after */
  kicker: '7:03 AM · After the curtain',
  title: ['Where there’s life,', 'there’s hope.'],
  deck: 'If you believe even a quarter of it, here’s what helps.',
  ask: 'The book asks for one thing: an agreement among the world’s powers that stops anyone, anywhere, from building an AI smarter than all of us, with the computer chips that could build one counted and watched, the way nuclear treaties are checked. It won’t be easy. It starts with enough ordinary people saying, out loud, that they’d rather live.',
  notAsked: 'Nobody is asking you to give up the AI tools you use, or to do anything drastic. Five ordinary things help.',
  indexLabel: 'Five things that help',
};

export type Placeholder = { fill: string };
/** a line of the note: plain text, with [placeholders] the visitor fills in */
export type NoteLine = (string | Placeholder)[];

/** The five actions, in order. Each has one concrete next step, and nothing is sent from the page. */
export const ACTIONS = {
  write: {
    id: 'write',
    title: 'Tell your representatives',
    line: 'Many elected officials see the danger, the authors report, but worry it sounds too strange to say out loud. A calm note from someone they represent makes it less strange.',
    noteLabel: 'A note you can send',
    /** the note: a greeting, three calm sentences, a sign-off. Placeholders are shown in amber and copied as [brackets]. */
    note: {
      greeting: ['Dear ', { fill: 'name' }, ','] as NoteLine,
      body: [
        'I’m one of the people you represent, and I’m worried about the race to build an artificial intelligence smarter than any human, because nobody yet knows how to control one.',
        'I would support an international treaty that stops anyone, anywhere, from building it, checked by inspectors the way nuclear agreements are.',
        'Please tell me where you stand, and know that you’d have my support in saying so publicly.',
      ],
      signoff: [{ fill: 'Your name' }, ', ', { fill: 'your town' }] as NoteLine,
    },
    copy: 'Copy the note',
    copied: 'Copied. Paste it into an email or your representative’s contact form, and fill in the brackets.',
    failed: 'Couldn’t reach the clipboard. Select the note and copy it by hand.',
    help: 'Not sure who represents you, or how to reach them? The book’s site has help:',
    nothingSent: 'Nothing is sent from this page. It’s your note: change any word you like.',
  },
  vote: {
    id: 'vote',
    title: 'Vote with it in mind',
    line: 'Ask the people who want your vote where they stand on the race to build AI smarter than us, and let the answer count.',
    questionLabel: 'One question for every candidate',
    question: 'Would you support an international treaty that stops anyone, anywhere, from building an AI smarter than humans?',
    copy: 'Copy the question',
    copied: 'Copied. Ask it by email, at a public meeting, or wherever candidates take questions.',
    failed: 'Couldn’t reach the clipboard. Select the question and copy it by hand.',
    /** the book's advice is shaped by elections like the US's, so it's labelled */
    primaryLabel: 'In countries with primaries, like the US',
    primary: 'Your vote counts most in the primary, where a single issue can move a candidate. If your representative wants to rush ahead, you can back someone who doesn’t, with your vote or your money.',
  },
  march: {
    id: 'march',
    title: 'Show up, lawfully',
    line: 'Large, peaceful marches make it easier for leaders to act. Presidents and diplomats can move further when the people they answer to are openly behind them.',
    never: 'Never violence.',
    neverLine: 'Even if you feel desperate. The authors are plain about it: they don’t think violence or damage works, and it makes the treaty harder to win.',
    signUp: 'Sign up for a march',
    signUpLine: 'It only goes ahead once enough people have signed up, so nobody marches alone.',
  },
  talk: {
    id: 'talk',
    title: 'Talk about it',
    line: 'To friends, to family, to any pollster who calls. Wouldn’t it be silly if nearly everyone wanted to live, but each of us thought we were alone in it?',
    oneThing: 'Keep it to the one thing. People who disagree about jobs, or about robots in war, can still agree that humanity shouldn’t go extinct.',
    pickLabel: 'Send one song to someone who’d disagree',
    pickHint: 'Pick what they’d say. Each film is a few minutes long and explains itself.',
    trailerSays: 'What’s this even about?',
    trailerTitle: 'The trailer',
    trailerLength: '2:30',
    share: 'Share',
    copy: 'Copy link',
    copied: 'Link copied. Paste it into a message.',
    failed: 'Couldn’t reach the clipboard. Copy the link below by hand.',
    watchFirst: 'Watch it first',
    sending: (title: string) => `Sending ${title}`,
    /** the text that travels with the link; the visitor can edit it in their own share sheet */
    shareText: (title: string) => `${title}: a few minutes from a musical about the race to build AI smarter than us. I’d like to know what you think.`,
    trailerShareText: 'The trailer for a musical about the race to build AI smarter than us, two and a half minutes. I’d like to know what you think.',
  },
  read: {
    id: 'read',
    title: 'Read the book',
    line: 'The musical takes the argument one idea per song. The book has all of it, with the evidence, and its website has the online supplements and more ways to help.',
    bookTitle: 'If Anyone Builds It, Everyone Dies',
    button: 'IfAnyoneBuildsIt.com',
  },
} as const;

/** The order the actions run in on the page. */
export const ACTION_ORDER = ['write', 'vote', 'march', 'talk', 'read'] as const;

/**
 * The share picker: what someone who'd disagree might say, and the song that answers it (the trailer first).
 * Faithful to the catalog's doubts (src/content/catalog.ts DOUBTS); the songs' films explain themselves.
 */
export const SHARE_PICKS: { song: string; says: string }[] = [
  { song: 'easy-call', says: 'Nobody can predict the future.' },
  { song: 'grown-not-crafted', says: 'It’s just autocomplete.' },
  { song: 'ice-cream', says: 'Just train it to be nice.' },
  { song: 'correct-nest', says: 'Something that smart would be kind.' },
  { song: 'point-a-stick', says: 'We’d just unplug it.' },
  { song: 'i-dont-want-to-be-alarmist', says: 'This is fearmongering.' },
  { song: 'ladder-in-the-dark', says: 'If we don’t build it, someone worse will.' },
  { song: 'shut-it-down', says: 'You can’t stop technology.' },
];

/** After the five: the book's advice once you've done your part (Chapter 14, after C. S. Lewis). */
export const LIVE_WELL = {
  ask: 'And once you’ve done what you can?',
  answer: 'Live well.',
  line: 'Read to the children, see your friends, play, sing. People have lived under shadows before. The danger is real; cowering doesn’t help.',
};

/** The end of the night: the book's last words against the sunrise, then the way back into the show. */
export const SUNRISE = {
  kicker: 'The book’s last words',
  lead: 'The authors end with a prayer: to be wrong, and forgotten, and for humanity to live happily ever after. But they won’t put their hope in doing nothing. So the book’s very last line is this:',
  /** the book's last line, set on the sun in four short lines (a short quotation; keep it to this line) */
  quote: ['Rise to the', 'occasion,', 'humanity,', 'and win.'],
  quoteLabel: 'Rise to the occasion, humanity, and win.',
  finale: 'Watch the finale',
  again: 'Start the night again',
};

/** Where the page's two last buttons go. */
export const LINKS = {
  finale: '/song/where-theres-life',
  /** the overture, skipping the lobby: the night from the top */
  again: '/show/book-00',
};

/** the tables above, translatable (src/site/copy/registry.ts; translations: lang/<id>/now.ts) */
export const COPY = registerCopy('now', { DAWN, ACTIONS, SHARE_PICKS, LIVE_WELL, SUNRISE, LINKS, BOOK_SITE });
