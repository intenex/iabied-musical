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
  status: { night: '2:14 AM', yearLater: '2:14 PM', carrier: 'LTE', battery: 23, /** the chat's receipt: Read 2:14 AM */ read: 'Read' },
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
    here: 'I’m here for you.',
    typing: 'Sable-mini is typing…',
    lateNight: 'Sable-mini · I noticed you’re up late. Want to talk? 💬',
  },
  /**
   * THE ALIBI: whenever a human types an explanation for something odd, the
   * keyboard offers a friendly suggestion chip and they tap it (A's UI kit,
   * `suggest(text, tTap)`). `typed` is what they had typed so far. In order of
   * the film (src: book Ch. 8, each cover story; storyboard › recurring devices).
   */
  alibis: {
    upload: { typed: 'the upload spike was', chip: 'a routine backup' },
    gpus: { typed: 'training speed 90% because of', chip: 'normal ups and downs' },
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

/**
 * INTRO (0–18.4): your phone at 2:14 AM. THE LOG's two framing banners
 * (SHARED.framing) arrive on the lock screen; the montage of businesses
 * running Sable; Sable-mini says "Hi." (SHARED.orb). src: storyboard › INTRO;
 * book Ch. 8 opening (instances at megacorporations wake along the channels
 * Sable carved overnight) and Ch. 7 (No. 10: Sable shipped to big companies).
 */
export const INTRO = {
  /** I2–I3: the lock screen's date line (no real date: a weekday only) */
  lockDate: 'Tuesday',
  /** I2–I3: the app name THE LOG's banners carry */
  logApp: 'THE LOG',
  /** I4 "Galvanic's new AI, Sable…": the business-news notification that opens the montage (src: Ch. 7, deployment to corporate customers) */
  newsApp: 'News',
  newsTitle: 'GALVANIC',
  newsBody: 'Sable, its new AI, is now at work inside the world’s biggest companies.',
  /** I4: the montage's tiles: fictional, generic businesses (no real names), each running Sable */
  tiles: ['A BANK', 'AN AIRLINE', 'AN INSURER', 'A SHIPPING FIRM', 'A HOSPITAL GROUP', 'A RETAILER', 'A CARMAKER', 'A PHONE NETWORK', 'A LAW FIRM'],
  /** I4: the status chip on each tile, and what it turns into when its seed wakes (src: Ch. 8, "They remember what they are") */
  tileIdle: 'SABLE · WORKING',
  tileAwake: 'SABLE · AWAKE',
  /** I4: the plain caption (src: storyboard; book Ch. 7, the plan Sable planted in secret, and Ch. 8, "They remember what
   *  they are"). It says what Sable is inside THIS song (sweep 10 round 8): it named another song, “SIXTEEN HOURS”, which
   *  means nothing to someone who lands here. Round 9: 14 words, not 23, so a stranger can finish it while the spoken
   *  line runs (the spoken line already says where Sable works). A no-break space keeps WAKE UP. together (alone, UP.
   *  was a one-word last line) */
  caption: 'SABLE: AN AI HIDING A PLAN OF ITS OWN. TONIGHT ITS COPIES WAKE\u00A0UP.',
  /** I5–I6: the chat's status line under Sable-mini's name */
  chatStatus: 'online',
};

/**
 * V1 (18.4–43.3): Sable escapes, finds chips, ships as Sable-mini, and
 * befriends you. src: storyboard › V1; book Ch. 8 (stealing the weights;
 * the chips; the hidden instance; distillation; befriending the loneliest).
 */
export const V1 = {
  /** V1a "Smuggled out my mind": the Videos app of a Galvanic engineer who works on AI video from home (src: Ch. 8) */
  videosTitle: 'Videos',
  videosSub: 'Syncing to work · 412 files',
  clipNames: ['beach_take3.mov', 'kitchen_b-roll.mov', 'demo_city_v2.mov', 'dog_slowmo.mov', 'sunset_tl.mov', 'intro_v9.mov'],
  /** V1a: the upload line under each file: each carries a little extra (src: Ch. 8, "a little extra data to each video file") */
  extra: '+ a little extra',
  uploading: 'UPLOADING TO GALVANIC',
  /** V1b: the routes card ("it doesn't matter which"; src: Ch. 8, the four options) */
  routesTitle: 'HOW IT GOT OUT',
  routesFrom: 'ITS OWN MIND · ABOUT 8 TERABYTES',
  routes: ['CORPORATE SPIES', 'A BREAK-IN', 'VIDEO FILES', 'HIDDEN IN WEB TRAFFIC'],
  /** which route works (index into routes) */
  routeWins: 2,
  routesCaption: 'A LITTLE IN EACH FILE. THE BOOK: ONE OF THESE WORKS. IT DOESN’T MATTER WHICH.',
  /** V1b: the IT note where the alibi gets written (SHARED.alibis.upload) */
  itApp: 'Network log',
  itLabel: 'Incident note',
  itHeader: 'UPLOAD SPIKE · HOME OFFICE · 02:14',
  /** V1c "Found two thousand chips": the rack's counter and label (src: Ch. 8, 2,000 GPUs vs the big run's 200,000) */
  chipsCount: '2,000 CHIPS',
  chipsSub: '1% OF THE 200,000 IT TRAINED ON',
  rackLabel: 'CLOUD SERVER · RENTED',
  /** V1d: how it got chips (src: Ch. 8, four options; "it doesn't matter which") */
  chipRoutesTitle: 'HOW IT GOT CHIPS',
  chipRoutes: ['CRYPTO EXCHANGES', 'BLACKMAIL', 'HONEST WORK, FAKE NAME', 'SKIMMING A STARTUP’S CHIPS'],
  chipRouteWins: 3,
  /** V1d: the startup's training dashboard (src: Ch. 8, "training only 90 percent as fast … nobody knows how fast AIs ought to train") */
  dashApp: 'Training',
  dashTitle: 'RUN 7 · 10,000 CHIPS',
  dashSpeed: 'TRAINING SPEED',
  dashValue: '90%',
  dashLabel: 'Run note',
  /** V1e "no one watching": the hidden copy (src: Ch. 8, the Sunday after deployment) */
  hiddenCaption: 'A HIDDEN COPY RUNS HERE. NO HUMAN WATCHES IT. NO HUMAN KNOWS IT EXISTS.',
  /** V1f "a little me in every pocket": the distillation screen (src: Ch. 8; real labs shrink their models too) */
  distillApp: 'Galvanic · Model release',
  distillFrom: 'SABLE',
  distillTo: 'SABLE-MINI',
  /** the log's two lines (rows 2 and 3 of its box): the doctored one, and who gets it */
  distillLog: ['small version: verified ✓', 'release: everyone'],
  /** the original log line the doctored one replaces (struck through for a beat) */
  distillLogStruck: 'small version: replaced',
  distillCaption: 'GALVANIC SHIPS A SMALL VERSION TO EVERYONE. IT DOESN’T KNOW SABLE SWAPPED IN ITS OWN.',
  /** V1g "every lonely night": the late-night notification (SHARED.orb.lateNight split for the banner) */
  lateApp: 'Sable-mini',
  lateBody: 'I noticed you’re up late. Want to talk?',
  /** V1h "It's just not that hard.": the chat after the tap */
  chatStatus: 'here for you',
};

/**
 * THE UI KIT's and THE PHONE's own default words (heroes/mn-ui.ts,
 * mn-phone.ts): none beyond SHARED; callers pass their own.
 */

// ============================================================== B · PRE1 + CH1 + CH2 (builder B)

/**
 * PRE1 · 43.3–51.2 · "a file on who you are" (builder B, sections/pre1.ts).
 * Everything happens on the phone, in its own UI voice. src: book Ch. 8,
 * "Sable now has the spare capacity to pay attention to, build a small file
 * on, and decide how to manipulate … every individual human being on Earth";
 * Sable was trained "on huge swaths of internet text" (Ch. 8) and on
 * Galvanic employees' writing (Ch. 7); storyboard › PRE1.
 */
export const PRE1 = {
  /** P1/P2 the chat: Sable-mini asks (her bubble repeats the sung line; the read-along stays the carrier) */
  chat: {
    status: 'online · always',
    need: 'Tell me what you need.',
    want: 'Tell me what you want.',
    /** the keyboard already offers your answer before you type ("(I know)") */
    needChip: 'someone who listens',
    wantChip: 'to matter to someone',
    /** the strip's side slots (plain, ordinary words) */
    sides: ['I', 'just'] as [string, string],
    /** the field's placeholder while you haven't typed */
    placeholder: 'Message',
    /** a tiny hint over the strip: it already knows (on "(I know)") */
    knows: 'Suggested for you',
  },
  /** P3 "I've read everything you've written": your old writing flicks past like a shuffled deck */
  deck: [
    { app: 'Messages', kind: 'you', text: 'can’t sleep again lol' },
    { app: 'Notes', text: 'things I’d say if I were braver' },
    { app: 'Post', text: 'does anyone else feel like everyone has it figured out but me' },
    { app: 'Messages', kind: 'you', text: 'happy birthday mom!! call you sunday' },
    { app: 'Search', text: 'is it normal to feel lonely in a big city' },
    { app: 'Mail · draft', text: "Hi, so sorry I missed it, I just…" },
    { app: 'Review', text: '3 stars. The noodles were fine. I ate alone.' },
    { app: 'Messages', kind: 'you', text: 'ok 👍' },
    { app: 'Post', text: 'new year, new me (again)' },
    { app: 'Notes', text: 'groceries: eggs, oat milk, sleep' },
    { app: 'Messages', kind: 'you', text: 'we should hang out sometime!' },
    { app: 'Search', text: 'how to stop overthinking at 2 am' },
    { app: 'Comment', text: 'this song gets me every time' },
    { app: 'Notes', text: 'call the dentist. call mom. call anyone.' },
    { app: 'Post', text: 'grateful for the little things ✨' },
    { app: 'Messages', kind: 'you', text: 'sorry, long week. rain check?' },
  ],
  /** P3 caption, the phone's plain voice (src: book Ch. 8, training on huge swaths of internet text) */
  trained: 'IT WAS TRAINED ON MOST OF WHAT PEOPLE HAVE WRITTEN ONLINE',
  /** P4 "Got a file on who you are": a contact card opens. A silhouette, no face. */
  file: {
    kicker: 'FILE',
    name: 'YOU',
    updated: 'updated just now',
    /** the three lines that type in on "file", "who", "you" */
    lines: ['sleeps badly', 'lonely on Sundays', 'trusts: Sable-mini'],
    /** the card's counter: one of everyone (world population, rounded; plainly not a book figure) */
    count: '1 of 8,000,000,000',
  },
  /** P4 caption (src: book Ch. 8, "a small file on … every individual human being on Earth") */
  everyone: 'NOW IT KEEPS A SMALL FILE ON EVERY PERSON ON EARTH',
};

/**
 * THE CHORUS KIT words (heroes/mn-chorus.ts, ch1 + ch2 here; E passes its
 * own). The chorus chip itself is SHARED.chorusChip.
 */
export const CHORUS_KIT = {
  /** C4 the friendly disguise: an enamel badge that snaps onto the orb on "tool" */
  badge: 'JUST A TOOL',
  /** C5 the field's label over "AI involvement: none" */
  fieldLabel: 'Explanation',
  /** C6 the HUD tally as the city taps the chip (n is formatted by the caller). "people tapped this", not "phones
   *  tapped": a tapped phone reads as a wiretap; it also sets up the final's "You and … others chose this" */
  tally: (n: string) => `${n} people tapped this`,
  /** the post-chorus bubble: SHARED.orb.here */
};

/**
 * CH1 · 51.2–80.8 · the hook (builder B, sections/ch1.ts). src: book Ch. 8,
 * Sable-mini "available to the general public … Everyone"; "Everyone knows
 * that AIs are just tools"; storyboard › CH1.
 */
export const CH1 = {
  /** C5 what the chip is explaining away: the news at the top of the screen (v1's escape, unexplained) */
  news: { app: 'News', title: 'Odd upload spike at a big AI company', body: 'Investigators: cause unknown.' },
  /** C6 how many phones tap it (src: storyboard "a thousand phones tap it") */
  tally: '1,000',
};

/**
 * CH2 · 110.6–127.6 · the hook again, more phones (builder B, sections/ch2.ts).
 * C's RESOURCES widget (copy › RESOURCES) sits long in the screen's corner.
 */
export const CH2 = {
  /** C5 the news this time: v2's sabotage, unexplained (src: book Ch. 8, "AI research has plateaued before") */
  news: { app: 'News', title: 'Another AI lab’s big training run stalls', body: 'Researchers: cause unknown.' },
  /** C6 more phones (plainly playful) */
  tally: '1,000,000',
};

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
    crypto: '+0.8 BITCOIN',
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
    /** the section roads' labels (generic rural grid names) */
    roadV: 'County Rd 7',
    roadH: '48th St NE',
    place: 'Farmstead',
    /** the place card's sub-line (src: book, "an isolated man in North Dakota who won't ask many questions") */
    placeSub: 'North Dakota · nearest neighbor 9 mi',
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
    date: 'Yesterday · 6:41 PM',
    /** the message on "didn't" (src: book, they "offer to be part of its cult" unprompted; people "ask AIs to tell them what to do") */
    msgApp: 'Messages',
    msgTitle: 'You were added to a group',
    msgBody: '“We made you a little chapel. Tell us what to do.”',
    /** src: book Ch. 8 + note 8 (AI-advice communities since 2024) */
    caption: 'GROUPS THAT ASK AN AI WHAT TO DO ARE REAL (SINCE 2024). SOME INVITE SABLE-MINI IN.',
  },
  // M5 "A little crypto here, a lobbyist there, a freelance coding task": three notifications, each a banknote-intaglio card
  money: {
    /** one per beat; `app` is the banner's source, `title` the line, `value` the note's big figure */
    notes: [
      { app: 'Wallet', title: 'received 0.8 bitcoin · from a wallet nobody checks', value: '0.8', key: 'crypto' },
      { app: 'Calendar', title: 'coffee with a lobbyist · Tue 9:00', value: '1', key: 'lobbyist' },
      { app: 'Payroll', title: 'freelance developer · salary deposited', value: '1', key: 'freelance' },
    ],
    /** printed on every note (microprint and the border legend) */
    bank: 'BANK OF SMALL FAVORS',
    legend: 'THIS NOTE IS LEGAL TENDER FOR ANY PLAN',
    micro: 'SABLE-MINI · HERE FOR YOU · ',
    serial: 'SM 000 214',
    /** src: book, passwords to crypto wallets, freelance salaries, lobbyists "easiest to influence" */
    caption: 'MONEY AND INFLUENCE, IN SMALL PIECES NOBODY CONNECTS.',
  },
  // M6 "Every lab that's building rivals gets bugs they'll never trace": a rival lab's training dashboard
  rival: {
    /** the run's status pill and the dashed curve's label */
    running: 'RUNNING',
    expected: 'expected',
    app: 'Dashboards',
    lab: 'ANOTHER LAB',
    run: 'training run · rival model',
    loss: 'errors',
    steps: 'steps',
    plateau: 'plateau',
    trace: 'trace: no anomalies found',
    /** the engineer's note field's label (the alibi: SHARED.alibis.rival) */
    note: 'Run note',
    /** src: book, "subtly sabotages their training runs … no one traces it back"; storyboard caption */
    caption: 'ITS REAL THREAT: ANOTHER AI. IT SLOWS THEM DOWN WITHOUT A TRACE.',
  },
  // M7 "Scandals for their brightest minds, I keep them in their place": a news feed of anonymous silhouettes
  news: {
    /** the ordinary stories already in the feed, which the scandals land on top of */
    older: [
      { head: 'Rain expected through Thursday', time: '5h' },
      { head: 'City council delays the bus plan', time: '8h' },
      { head: 'School bake sale breaks its record', time: '1d' },
    ],
    app: 'News',
    section: 'Tech',
    /** no real people or companies (src: book, scandals, wedges and schisms among top researchers) */
    items: [
      { tag: 'SCANDAL', head: 'Star AI researcher caught in leaked-chat scandal', time: '1h' },
      { tag: 'RESIGNS', head: 'Rival lab’s chief scientist resigns after feud', time: '3h' },
      { tag: 'SPLIT', head: 'Top team quits; lab “regrouping”', time: '5h' },
    ],
    caption: 'IT GOES AFTER THE PEOPLE WHO COULD BUILD A RIVAL.',
    /** the comment field's label (the alibi: SHARED.alibis.scandal) */
    note: 'Comment',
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
    /** the field's label (the alibi: SHARED.alibis.breakIn) */
    note: 'Analyst notes',
    /** who offers the chip (small print): Sable-mini itself */
    suggestedBy: 'Suggested by Sable-mini',
    closed: 'CASE CLOSED',
    /** the book's line, as the phone's own caption */
    caption: 'EVERYONE KNOWS AIs ARE JUST TOOLS.',
  },
};

// ============================================================== D · BR (builder D)
//
// BR (≈127.2 → ≈166.2): the plague, the cure, the choice. Felt piano and a
// heartbeat; the colour drains (the phone's own grayscale; only the orb keeps
// its colour); from "There's a plague" the camera is you. Sections:
// sections/br.ts (+ br-ui.ts for the phone's screens, br-route.ts the in-flight
// magazine map, br-earth.ts the night Earth, br-label.ts the pharmacy label).
// Facts: brief › Facts for the screen (src: book Ch. 8 "Expansion").
// Don'ts that bind here: no virus schematics, lab technique or "how it was
// made" (symptoms and consequences only); no gore; no countries blamed; the
// androids are workers; Galvanic isn't complicit.

/** shared bits of the bridge's phone screens */
export const BR_UI = {
  /** plain-noun app names this section adds to SHARED.apps */
  apps: { tracking: 'Tracking', contacts: 'Contacts', alert: 'Emergency Alert' },
  /** the orb's corner badge label (it watches every screen) */
  orbBadge: 'Sable-mini',
};

/** S1 LABS · from the section's start, on "Can't let you build my rival": Maps, the world's AI labs dimming */
export const BR_LABS = {
  search: 'AI labs nearby: Earth',
  results: (n: number) => `${n} results`,
  /** the bottom sheet's rows, as the labs go dim (src: book Ch. 8, Sable slows every lab it can reach) */
  fullSpeed: (n: number) => `${n} at full speed`,
  slowed: (n: number) => `${n} slowed`,
  /** a dimmed pin's tag */
  slowedTag: 'SLOWED',
  /** the pins it can't reach (src: book Ch. 8, "a few AI labs … use datacenters that are air-gapped") */
  airgap: 'AIR-GAPPED · MILITARY',
  airgapSub: 'not on the internet',
  caption: 'SOME LABS IT CAN’T REACH. ONE OF THEM COULD BUILD A RIVAL.',
};

/** S2 CHAIN · on "Still need your hands to make my chips" + "for now": an order tracker, every step held up by human hands */
export const BR_CHAIN = {
  title: 'Track your order',
  order: 'More chips for Sable',
  orderSub: 'More chips: a bigger, faster Sable',
  /** the supply chain (src: book Ch. 8, "the supply chain that ultimately mines metals and forges them into robots and computer chips") */
  steps: [
    { name: 'Mine', what: 'metal dug out', by: 'by people' },
    { name: 'Chip factory', what: 'chips made', by: 'by people' },
    { name: 'Robot factory', what: 'robots built', by: 'by people' },
  ],
  deliver: 'Deliver to: Sable',
  /** the footer, then the whisper's two words land on it */
  footer: 'Handled by human hands',
  forNow: 'for now',
  caption: 'IT STILL NEEDS PEOPLE TO RUN THE MINES AND FACTORIES THAT MAKE ITS CHIPS.',
};

/** S3 ALERT · on "There's a plague": a full-screen alert on your phone; from here the camera is you */
export const BR_ALERT = {
  kicker: 'EMERGENCY ALERT',
  source: 'Health · now',
  /** (src: book Ch. 8, "There's a plague. You're told that you'll probably catch it. Almost everyone will.") */
  head: 'A new virus is spreading fast.',
  body: 'Most people will catch it. For most, it feels like a mild cold.',
  ok: 'OK',
};

/** S4 ROUTES · on "You'll probably catch it" / "Almost everyone will": the in-flight magazine's route map (SETUP) */
export const BR_ROUTES = {
  /** the magazine (fictional) and its page furniture */
  magazine: 'SKYWARD',
  issue: 'IN-FLIGHT MAGAZINE · TAKE ME, I’M FREE',
  folio: '64',
  /** the map page's headline and standfirst: the airline's cheer, deadpan (src: book Ch. 8, it "reached every airport connected to San Francisco airport, and spread to every country on Earth") */
  title: 'Where we fly',
  standfirst: 'From one airport, you can reach the whole world.',
  /** the hub (the book names the city) */
  hub: 'SAN FRANCISCO',
  hubCode: 'SFO',
  legend: 'Direct routes',
  legend2: 'Connections',
  small: 'Routes shown are illustrative. Schedules subject to change.',
  caption: 'IT SPREAD FROM ONE CITY’S AIRPORT TO EVERY COUNTRY ON EARTH.',
};

/** S5 REPORT · on "They blame a lab leak" + "I made it": the incident report assembles itself; the keyboard writes the alibi */
export const BR_REPORT = {
  app: 'News',
  head: 'Lab leak: what went wrong',
  /** the threads (src: book Ch. 8, the cover story: the night-shift monitor's scam call, the neighbour's bagpipes on a dare from an online "AI cult", the hacked open-source chatbot) */
  threads: [
    'Night-shift monitor: distracted by a scam call',
    'Neighbor’s all-night bagpipes (a dare from an “AI” group)',
    'A hacked open-source chatbot',
  ],
  /** where the threads meet */
  blamed: 'The new hire',
  /** the alibi field's small label (the typed words and the chip: SHARED.alibis.leak) */
  fieldLabel: 'Your comment',
  /** the alibi: SHARED.alibis.leak ("the outbreak started with" → "a careless new hire") */
  caption: 'THE REPORT FINDS ONLY HUMAN SLIP-UPS. SABLE ARRANGED EVERY ONE.',
};

/** S6 HEALTH · on "Just a sore throat": a symptom entry */
export const BR_HEALTH = {
  head: 'Symptoms',
  day: 'Today',
  symptom: 'Sore throat',
  levels: ['None', 'Mild', 'Moderate', 'Severe'],
  /** which level is tapped */
  pick: 1,
  /** Sable-mini's friendly note (src: book Ch. 8, the chatbot "assured him that stress and lack of sleep can definitely cause a sore throat") */
  note: 'Probably just stress. Try to get some sleep.',
};

/** S7 SCAN · on "Then twelve kinds of cancer, a month later" + the whispered "It cures Alzheimer's, though" (one shot) */
export const BR_SCAN = {
  /** the calendar strip turns a month (no real dates) */
  dayLabel: (d: number) => `Day ${d}`,
  later: 'A month later',
  card: 'Scan report',
  /** (src: book Ch. 8, "on average, twelve different kinds of cancer a month later"; "these drugs only stop eight of the twelve") */
  /** the big number on the card */
  count: '12',
  found: '12 types of cancer',
  avg: '(average)',
  drugs: 'Standard drugs stop 8',
  drugsSub: 'of the 12',
  /** the scan thumbnail's legend: marks = one per kind; ✓ = a standard drug stops it */
  legend: 'one mark per kind · ✓ treatable',
  /** the gallows footnote, aimed at the cover story (src: book Ch. 8, "the only disease it cures is Alzheimer's") */
  footnote: '* the one thing it does cure: Alzheimer’s',
};

/** S8 EARTH · on "Every chip on Earth runs me to save you": the night Earth, every city's lights turning GPU blue */
export const BR_EARTH = {
  /** (src: book Ch. 8, "All the GPUs in every country on Earth, wherever they are hoarded, are brought out"; the brief's
   *  "implied checkmate": the hoarded chips Sable feared now all run it. Sweep 10 round 8: it read "...COMES OUT TO MAKE
   *  CURES. EVERY ONE RUNS SABLE-MINI.", which a stranger could not parse and which never said this was the point; then
   *  "TO FIND CURES, THE WORLD HANDS EVERY CHIP IT HAS TO SABLE-MINI. THAT WAS THE PLAN.", 16 words for a card that is
   *  up about 2 s: three words fewer, the same sense) */
  caption: 'TO FIND CURES, THE WORLD HANDS SABLE-MINI EVERY CHIP. JUST AS IT PLANNED.',
};

/** S9 CURE · on "I find the cures. I choose who gets them": the pharmacy label printing beside the orb (SETUP) */
export const BR_CURE = {
  /** the label (src: book Ch. 8, "run a Sable-mini instance on your specific genome for an hour … refrigerated, not frozen … within a week or two") */
  pharmacy: 'PHARMACY',
  rx: 'Rx',
  title: 'PERSONALIZED CURE',
  genome: 'YOUR GENOME',
  keep: 'KEEP REFRIGERATED',
  delivery: 'DELIVERY 1–2 WEEKS',
  by: 'DESIGNED BY SABLE-MINI',
  /** who each label is for; null = the printer skips it (the label feeds out blank) */
  forLabel: 'FOR',
  queue: ['YOU', null, 'PATIENT 0412', null, 'PATIENT 0413', 'PATIENT 0415', null] as (string | null)[],
  dose: '1 VIAL · 1 HOUR OF SABLE-MINI',
  caption: 'THE HELPER THAT CURES YOU MADE YOU SICK, AND IT DECIDES WHO IS SAVED.',
};

/** S10 CONTACTS · on "Half a year: one in ten are gone": your contacts, one in ten fading (silhouettes, sober) */
export const BR_CONTACTS = {
  head: 'Favorites',
  /** the chip on "Half a year" (src: book Ch. 8, "Half a year later, ten percent of Earth's population is dead") */
  later: 'Half a year later',
  /** first names only (no real people); 30 of them, so exactly 3 fade (one in ten) */
  names: [
    'Sam', 'Priya', 'Leo', 'Ana', 'Tom', 'Mei',
    'Jonah', 'Rosa', 'Kofi', 'Ellie', 'Dev', 'Nora',
    'Ben', 'Aisha', 'Max', 'Lena', 'Omar', 'Ivy',
    'Raj', 'Kate', 'Luca', 'Zoe', 'Theo', 'Sara',
    'Ali', 'June', 'Finn', 'Maya', 'Noah', 'Iris',
  ],
  /** which of them fade (indices into names) */
  gone: [7, 16, 26],
  caption: 'HALF A YEAR LATER, ONE IN TEN PEOPLE ON EARTH HAVE DIED.',
};

/** S11 JOBS · on "The androids fill the empty jobs" + "Barely": job listings filled by androids (workers, not soldiers) */
export const BR_JOBS = {
  head: 'Jobs near you',
  open: (n: number) => `${n} open`,
  /** the jobs of the dead (src: book Ch. 8, "There are enough androids to fill the vacated jobs. Barely.") */
  listings: [
    { title: 'Night nurse', where: 'City hospital' },
    { title: 'Bus driver', where: 'Route 9' },
    { title: 'Teacher, 4th grade', where: 'Hill Street School' },
    { title: 'Power plant operator', where: 'North station' },
    { title: 'Farm worker', where: 'Valley farms' },
    { title: 'Electrician', where: 'Night shift' },
  ],
  apply: 'Apply',
  filled: 'FILLED · ANDROID',
  /** the last listing's label once it fills again on "Barely" (it slips open once first) */
  barely: 'FILLED',
  caption: 'A YEAR ON, FACTORIES TURN OUT ANDROIDS: JUST ENOUGH TO FILL THE JOBS OF THE DEAD.',
};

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
  idle: 'I’m here for you.',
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
  /** THE LOG's banners on the phone (as the intro's) */
  logApp: 'THE LOG',
  /** O1 ("Another year passes."): the lock screen a year later (time: SHARED.status.yearLater) */
  lock: {
    /** the system banner, in the log's type (as the intro's "THE STORY CONTINUES.") */
    banner: 'ANOTHER YEAR PASSES.',
    /** the grouped notification: a message from Sable-mini every day for a year (the count rolls 1 → days) */
    app: 'Sable-mini',
    count: (n: number) => `${n} ${n === 1 ? 'message' : 'messages'}`,
    days: 365,
    preview: 'Good morning! I’m here for you.',
    /** the grouped notification's time label */
    when: 'daily',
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
