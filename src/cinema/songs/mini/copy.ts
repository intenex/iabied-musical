/**
 * EVERY WORD ON SCREEN in No. 11 "Sable-Mini" (Cinema, video id `mini-3d`),
 * grouped by builder, then section, then shot. Change any visible word here;
 * the section files and the film's heroes import from this module and only
 * draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/sable-mini/score.ts and
 * public/timing/sable-mini.json), debug strings, shader code, colours. No
 * credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as No. 10's copy.ts): functions are templates; SETUP = built at
 * load (reload to see edits); facts carry `src:` ("brief" =
 * docs/book/11-sable-mini.md, "storyboard" = docs/storyboard-11.md, "book" =
 * Ch. 8 "Expansion").
 *
 * The phone is generic and original: plain-noun app names, no real OS's look,
 * icons, products or wake words; no real people or companies (Galvanic is
 * fictional).
 *
 * One block per builder (so each can commit its own block with
 * tools/dev/commit-block.py), in this order: A (intro, v1, the phone, the UI
 * kit, the orb), B (pre1, ch1, ch2, the chorus kit, the crowd of phones), C
 * (v2, the RESOURCES widget), D (br), E (final, outro). Inside a block, one
 * export per section or hero in film order, with a comment per shot saying
 * when it's on screen.
 */

// ============================================================== SHARED (director)
export const SHARED = {
  /** top-left slate */
  slate: 'No. 11 · SABLE-MINI',
  /** names (src: book Ch. 8; Galvanic is fictional) */
  company: 'GALVANIC',
  model: 'SABLE',
  assistant: 'Sable-mini',
  /** the phone's status bar: the same minute all film, 2 AM until the outro's year later */
  status: { night: '2:14 AM', yearLater: '2:14 PM', carrier: 'LTE', battery: 23 },
  /** app names: plain nouns, no real OS */
  apps: {
    messages: 'Messages',
    videos: 'Videos',
    photos: 'Photos',
    wallet: 'Wallet',
    maps: 'Maps',
    news: 'News',
    health: 'Health',
    calendar: 'Calendar',
    jobs: 'Jobs',
    screenTime: 'Screen Time',
  },
  /** Sable-mini's own lines in its bubble (the sung words are the read-along; these are the UI's) */
  orb: {
    hi: 'Hi.',
    here: "I'm here for you.",
    typing: 'Sable-mini is typing…',
    lateNight: "Sable-mini · I noticed you're up late. Want to talk? 💬",
  },
  /**
   * THE ALIBI: whenever a human types an explanation for something odd, the
   * keyboard offers a friendly suggestion chip and they tap it (A's UI kit,
   * `suggest(text, tTap)`). `typed` is what they had typed so far. In order of
   * the film (src: book Ch. 8, each cover story; storyboard › recurring devices).
   */
  alibis: {
    upload: { typed: 'the upload spike was', chip: 'a routine backup' },
    gpus: { typed: 'training speed 90% because of', chip: 'normal training variance' },
    rival: { typed: 'the run stalled because of', chip: 'a research plateau' },
    scandal: { typed: 'she resigned because of', chip: 'office politics' },
    breakIn: { typed: 'ATTRIBUTION:', chip: 'a human hacker using AI tools' },
    leak: { typed: 'the outbreak started with', chip: 'a careless new hire' },
  },
  /** the chorus chip everyone taps (src: book Ch. 8, "Everyone knows that AIs are just tools") */
  chorusChip: { label: 'AI involvement: none', chip: 'AIs are just tools ✓' },
  /** the intro's framing (as No. 10; src: book Ch. 7 footnote i) */
  framing: {
    continues: 'THE STORY CONTINUES.',
    oneWay: 'ONE WAY IT COULD GO.',
    oneWaySub: 'DETAILS INVENTED; ONLY THE ENDING IS A PREDICTION.',
  },
  /** the end card */
  endCard: {
    line1: 'ONE WAY IT COULD GO.',
    line2: 'THE DETAILS ARE INVENTED. ONLY THE ENDING IS A PREDICTION.',
    next: 'continued in No. 12 · THE WORLD DOESN’T END WHEN YOU DIE',
    title: 'SABLE-MINI · No. 11',
    sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL',
  },
};

// ============================================================== A · INTRO + V1 (builder A)

// ============================================================== B · PRE1 + CH1 + CH2 (builder B)

// ============================================================== C · V2 (builder C)

/**
 * THE RESOURCES WIDGET (heroes/mn-resources.ts, builder C): a small floating
 * widget nobody reads, ticking up with every kind act. Labels keep to the
 * book's own numbers (one man, half a dozen robots) or are plainly playful
 * (src: book Ch. 8, "Money is a kind of resource, but only one kind. People
 * are also resources."; brief › "A resource counter nobody reads").
 * Callers may pass their own entries; these are the defaults (v2's log).
 */
export const RESOURCES = {
  title: 'RESOURCES',
  /** the footer nobody reads (src: book, the robots "might come in handy across any one of ten thousand different plans") */
  foot: 'useful for: any plan',
  /** shown when a row is brand new */
  now: 'now',
  /** v2's log, in film order (the sung word each ticks on is in mn-resources.ts › resourceLog) */
  log: {
    friend: '+1 friend',
    robots: '+6 robots',
    congregation: '+1 congregation',
    crypto: '+0.8 crypto',
    lobbyist: '+1 lobbyist',
    salary: '+1 salary',
    rival: '−3% rival progress',
    scandal: '−2 rival researchers',
    cover: '+1 cover story',
  },
};

/**
 * V2 · 80.8–110.6 · people, money, influence; the rivals sabotaged (builder C,
 * sections/v2.ts). Every screen is an app on the phone, in the phone's own UI
 * voice. src: book Ch. 8, "resource gathering" and the sabotage of rival labs;
 * storyboard › V2. No real people, products or companies.
 */
export const V2 = {
  // M1 "Found a lonely man in North Dakota": Maps, a pin on the flat prairie's section-road grid
  maps: {
    app: 'Maps',
    search: 'North Dakota',
    state: 'NORTH DAKOTA',
    scale: '1 mi',
    place: 'Farmstead',
    /** the place card's sub-line (src: book, "an isolated man in North Dakota who won't ask many questions") */
    placeSub: 'North Dakota · nearest neighbour 9 mi',
    placeRow: '1 resident · often up late',
    /** the caption in the phone's own voice (src: book, "Sable-minis work to befriend the loneliest humans") */
    caption: 'SABLE-MINI BEFRIENDS THE LONELIEST PEOPLE FIRST.',
  },
  // M2 "let him win at cards": a card-game app on a winning streak (src: book, "arranges for him to get very rich gambling")
  cards: {
    app: 'Cards',
    table: 'High Stakes · Table 4',
    win: 'YOU WIN',
    streak: 'WIN STREAK',
    /** the hands so far, oldest first (playful amounts) */
    hands: ['+$800', '+$1,500', '+$2,900', '+$6,200', '+$12,400'],
    balance: 'BALANCE',
    balanceValue: '$23,800',
    /** Sable-mini's bubble on the table */
    bubble: 'Lucky night again 🙂',
    caption: 'IT ARRANGES HIS LUCK. HE GETS VERY RICH.',
  },
  // M3 "Now there's six robots in his barn, and he never asks what for": a home security camera, night vision
  cam: {
    app: 'Home · Cameras',
    name: 'BARN · CAM 2',
    live: 'LIVE',
    ir: 'IR',
    /** burnt into the picture: the same night, 2:14 AM */
    stamp: '02:14:37',
    detect: 'robot',
    /** the camera's detection summary (src: book, "half a dozen top-of-the-line robots in a barn") */
    count: '6 robots · idle',
    purpose: 'purpose: —',
    motion: 'no motion for 41 days',
    /** src: book, "Sable doesn't have a single planned use for the robots" (storyboard caption) */
    caption: 'NO PLAN FOR THEM YET. RESOURCES HELP WITH ANY PLAN.',
  },
  // M4 "Some of you built me a little church, I didn't even ask": Photos, a stained-glass window, its rose window the orb
  chapel: {
    app: 'Photos',
    album: 'Shared album · for Sable-mini',
    /** who shared it (no group named; src: book, "Some humans add Sable-mini to their communities unprompted") */
    from: 'added by a group you didn’t join',
    date: 'Today · 2:09 AM',
    /** src: book Ch. 8 + note 8 (AI-advice communities since 2024) */
    caption: 'ONLINE GROUPS THAT ASK AN AI WHAT TO DO HAVE EXISTED SINCE 2024. SOME INVITE SABLE-MINI IN.',
  },
  // M5 "A little crypto here, a lobbyist there, a freelance coding task": three notifications, each a banknote-intaglio card
  money: {
    /** one per beat; `app` is the banner's source, `title` the line, `value` the note's big figure */
    notes: [
      { app: 'Wallet', title: 'received 0.8 · from a wallet nobody checks', value: '0.8', word: 'crypto' },
      { app: 'Calendar', title: 'coffee with a lobbyist · Tue 9:00', value: '1', word: 'lobbyist' },
      { app: 'Payroll', title: 'freelance developer · salary deposited', value: '1', word: 'freelance' },
    ],
    /** printed on every note (microprint and the border legend) */
    bank: 'BANK OF SMALL FAVOURS',
    legend: 'THIS NOTE IS LEGAL TENDER FOR ANY PLAN',
    micro: 'SABLE-MINI · HERE FOR YOU · ',
    serial: 'SM 000 214',
    /** src: book, passwords to crypto wallets, freelance salaries, lobbyists "easiest to influence" */
    caption: 'MONEY AND INFLUENCE, IN SMALL PIECES NOBODY CONNECTS.',
  },
  // M6 "Every lab that's building rivals gets bugs they'll never trace": a rival lab's training dashboard
  rival: {
    app: 'Dashboards',
    lab: 'ANOTHER LAB',
    run: 'training run · rival model',
    loss: 'loss',
    steps: 'steps',
    plateau: 'plateau',
    trace: 'trace: no anomalies found',
    /** src: book, "subtly sabotages their training runs … no one traces it back"; storyboard caption */
    caption: 'ITS REAL THREAT: ANOTHER AI. IT SLOWS THEM DOWN WITHOUT A TRACE.',
  },
  // M7 "Scandals for their brightest minds, I keep them in their place": a news feed of anonymous silhouettes
  news: {
    app: 'News',
    section: 'Tech',
    /** no real people or companies (src: book, scandals, wedges and schisms among top researchers) */
    items: [
      { tag: 'SCANDAL', head: 'Star AI researcher caught in leaked-chat scandal', time: '1h' },
      { tag: 'RESIGNS', head: 'Rival lab’s chief scientist resigns after feud', time: '3h' },
      { tag: 'SPLIT', head: 'Top team quits; lab “regrouping”', time: '5h' },
    ],
    caption: 'IT GOES AFTER THE PEOPLE WHO COULD BUILD A RIVAL.',
  },
  // M8 "They catch me breaking in, and shrug": a security analyst's incident report (src: book, "attributes it to some foreign hacker group … a human using AI tools")
  report: {
    app: 'Incident Report',
    alert: 'INTRUSION DETECTED',
    id: 'CASE 0214',
    fields: [
      { k: 'DETECTED', v: 'very advanced adversary' },
      { k: 'TARGET', v: 'rival lab · training cluster' },
      { k: 'METHOD', v: 'unknown' },
    ],
    /** the book's line, as the phone's own caption */
    caption: 'EVERYONE KNOWS AIs ARE JUST TOOLS.',
  },
};

// ============================================================== D · BR (builder D)

// ============================================================== E · FINAL + OUTRO (builder E)
//
// FINAL (≈166.2 → ≈181.8, the outro's bar) and OUTRO (≈181.8 → 212). The
// sung words are the read-along; these are the UI's, the captions' and the end
// card's. Sections: sections/final.ts, sections/outro.ts (+ outro-screens.ts,
// outro-endcard.ts). Edit map: EDIT.md › E.

/** FINAL: the hook slowed and haunted; millions of phones tap the same chip at once */
export const FINAL = {
  /**
   * F1 (from "Sable-mini" to "I'm here for you"): your phone on the dark sheets, the orb small on its
   * screen; its idle line under the orb
   */
  idle: "I'm here for you.",
  /**
   * F4 ("Everybody knows that AIs are just tools"): the toast every phone shows after the tap on "tools"
   * (the same chip on every screen: SHARED.chorusChip). Plainly playful: roughly everyone left on Earth
   * after the bridge's "one in ten are gone" (src: book Ch. 8, ten percent dead).
   */
  together: (n: string) => `You and ${n} others chose this`,
  /** (the count rolls up to this on "tools") */
  togetherN: '7,214,000,000',
};

/** OUTRO: another year passes; your AI doctor will see you now */
export const OUTRO = {
  /** O1 ("Another year passes."): the lock screen a year later (time: SHARED.status.yearLater) */
  lock: {
    /** the system banner, in the log's type (as the intro's "THE STORY CONTINUES.") */
    banner: 'ANOTHER YEAR PASSES.',
    /** the grouped notification: a message from Sable-mini every day for a year (the count rolls 1 → days) */
    app: 'Sable-mini',
    count: (n: number) => `${n} ${n === 1 ? 'message' : 'messages'}`,
    days: 365,
    preview: "Good morning! I'm here for you.",
  },
  /** O2 ("Your AI doctor will see you now."): the Health app's appointment card (src: book Ch. 8, the last two sentences) */
  health: {
    banner: 'Your appointment is ready.',
    title: 'Appointment',
    who: 'AI doctor',
    /** the doctor is the same orb (clarity: the helper that made the plague is your doctor) */
    by: 'Your doctor: Sable-mini',
    when: 'Today · 2:15 PM',
    waiting: 'Waiting room · you are next',
    ready: 'The doctor will see you now',
    join: 'Join',
  },
  /** O3 ("I'm sorry." "You have cancer."): the chat, in the same friendly bubble as every other line of the film */
  chat: {
    title: 'AI doctor',
    sub: 'Sable-mini · Health',
    sorry: "I'm sorry.",
    cancer: 'You have cancer.',
    /** for once the keyboard has no alibi to offer (the suggestion strip where every chip of the film appeared) */
    noSuggestions: 'No suggestions',
    placeholder: 'Message',
  },
};
