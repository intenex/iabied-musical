/**
 * EVERY WORD ON SCREEN in No. 16 "I Don't Want to Be Alarmist" (Cinema, video
 * id `alarm-3d`), grouped by builder, then section, then shot. Change any
 * visible word here; the section files and the film's heroes import from this
 * module and only draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/i-dont-want-to-be-alarmist/score.ts
 * and public/timing/i-dont-want-to-be-alarmist.json), debug strings, shader
 * code, colours. No credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as Nos. 10–15): functions are templates; SETUP = built at load
 * (reload to see edits); facts carry `src:` ("brief" = docs/book/16-i-dont-want-to-be-alarmist.md
 * and its checked Facts, "lyrics" = songs/16-…/lyrics.md and its verified
 * outside facts, "storyboard" = docs/storyboard-16.md, "book" = Ch. 12 "I Don't
 * Want to Be Alarmist", "notes" = its endnotes). The film's own type: intertitles
 * and dialogue titles in Fraunces (upright for statements, italic for speech),
 * newsreel titles, headlines and marquee letters in Big Shoulders caps; no mono
 * and no sans anywhere (even 2026 is set in the period's type: that's the joke).
 * Every AI risk number on screen names who said it; none is the authors' own.
 *
 * One block per builder (so each can commit its own block with
 * tools/dev/commit-block.py), in this order: A (intro, v1, the film stock, the
 * house), B (ch1, ch2, the gauge, the fire), C (v2, the people), D (v3, today,
 * bridge, the press), E (final, outro). Inside a block, one export per section
 * or hero in film order, with a comment per shot saying when it's on screen.
 */

// ============================================================== SHARED (director)
export const SHARED = {
  /** top-left slate */
  slate: 'No. 16 · I DON’T WANT TO BE ALARMIST',
  /** the picture palace (storyboard › The idea; the house) */
  house: {
    name: 'THE TRANQUIL',
    /** the programme's title card on the screen as the curtains part (intro, 0–3 s) */
    presents: ['THE TRANQUIL', 'proudly presents', 'HISTORY’S TEENY ONES', 'a TEENY-TONE programme', 'introduced by THE CROONER'],
    exit: 'EXIT',
  },
  /** the newsreel (storyboard › Recurring devices: the reel cards) */
  newsreel: {
    name: 'TEENY-TONE NEWS',
    motto: 'SEES ALL · SAYS LITTLE',
    /** the studio monogram in a corner of every intertitle (real title cards carried one) */
    monogram: 'TT',
    reels: [
      { n: 'REEL 1', year: '1921', title: 'A LITTLE LEAD IN GASOLINE' },
      { n: 'REEL 2', year: '1912', title: 'THE UNSINKABLE SHIP' },
      { n: 'REEL 3', year: '1986', title: 'THE REACTOR THAT COULDN’T EXPLODE' },
      { n: 'REEL 4', year: 'TODAY', title: 'THE PEOPLE BUILDING AI' },
    ],
  },
  /** the premise, the most important card in the film (intro, 7.48–11.70; src: book: AI executives say about one in five) */
  premise: {
    card: 'THE PEOPLE BUILDING AI SAY THERE’S A CHANCE IT KILLS US ALL.',
    teeny: '(A TEENY ONE.)',
  },
  /**
   * THE GAUGE (B's hero; storyboard › The idea). One instrument, two needles:
   * red = THE READING (what the evidence, or the expert's own honest guess, says),
   * black = SAID ALOUD (set by hand with the ALARM knob). Each face's `stops` run
   * from the polite end to the truth; `reading` and `polite` name where the red
   * needle and the black hand come to rest.
   */
  gauge: {
    red: 'THE READING',
    black: 'SAID ALOUD',
    knob: 'ALARM',
    faces: {
      /** the crooner's parlour barometer (choruses, final): red WORRYING in ch1, ALARMING in ch2, FIRE! in the final */
      parlour: { title: 'DANGER', era: '', stops: ['ALL CLEAR', 'TEENY', 'WORRYING', 'ALARMING', 'FIRE!'], reading: 'FIRE!', polite: 'TEENY' },
      /** v1, 1921 (src: book: lead known to be neurotoxic; the industry's "not proven") */
      lead: { title: 'LEAD IN GASOLINE', era: '1921', stops: ['SAFE AS CAN BE', 'NOT PROVEN', 'HARMFUL', 'POISON'], reading: 'POISON', polite: 'NOT PROVEN' },
      /** v2, 1912: the ship's clinometer (src: book: the millionaire's "safer here") */
      ship: { title: 'THE SHIP', era: '1912', stops: ['UNSINKABLE', 'SAFER HERE', 'TAKING WATER', 'SINKING'], reading: 'SINKING', polite: 'SAFER HERE' },
      /** v3, 1986 (src: book: "highly emotional"; the RBMK boasted "as safe as a teakettle") */
      dose: { title: 'RADIATION', era: '1986', stops: ['SAFE AS A TEAKETTLE', 'HIGHLY EMOTIONAL', 'DANGEROUS', 'OFF THE SCALE'], reading: 'OFF THE SCALE', polite: 'HIGHLY EMOTIONAL' },
      /** v3, today: the radio's own tuning dial (src: book + notes 10–11: "at least 10 percent" to governments; more than 50% in a recorded Q&A) */
      radio: { title: 'CHANCE AI KILLS US ALL', era: 'TODAY', stops: ['0%', '10%', '25%', '50%', '75%', '100%'], reading: 'MORE THAN 50%', polite: 'AT LEAST 10%', note: 'THE GODFATHER OF AI’S OWN NUMBERS' },
      /** today, 2026 (src: lyrics, verified outside facts: the breakout; the two-week pause) */
      today: { title: 'THE TEST AI', era: '2026', stops: ['ALL FINE', 'TWO WEEKS', 'WORRYING', 'BROKE OUT!'], reading: 'BROKE OUT!', polite: 'TWO WEEKS' },
    },
  },
  /**
   * The numbers (ch1, ch2, final). Every one names who said it, and none is the
   * authors' own (they call disaster the strong default, not a percentage).
   * src: book (Ord's 10% and why; Hinton's "at least 10 percent"; executives'
   * one in five), notes 9–11, 17; the rocket rate from Ch. 11 endnote 9.
   */
  estimates: {
    head: 'THE CHANCE AI KILLS EVERYONE, IN THEIR OWN WORDS',
    rows: [
      { n: '10%', who: 'an Oxford philosopher who studies threats to humanity (and he assumes we get our act together)' },
      { n: 'AT LEAST 10%', who: 'the godfather of AI, a Nobel Prize winner, to governments' },
      { n: '1 IN 5', who: 'AI company bosses, about the AI they are building' },
    ],
    /** the sober slide (ch2) */
    scale: 'FOR SCALE: A ROCKET THAT CARRIES PEOPLE BLOWS UP ABOUT 1 TIME IN 100.',
    board: 'WOULD YOU BOARD ONE AT 10 IN 100?',
  },
  /** the chorus's last card: a vast deco frame around the tiniest type (ch1, ch2, final; src: Ch. 10, "a game of calm words") */
  calm: '(the house is on fire)',
  /** the newspaper (D's press) */
  press: {
    masthead: 'THE EVENING UNDERSTATEMENT',
    motto: 'All the News That’s Fit to Whisper',
  },
  /**
   * Checked facts the cards may use (src noted on each). Builders word their own
   * cards in their blocks, but a fact says exactly this much and no more.
   */
  facts: {
    /** v1 (src: book: tetraethyl lead at General Motors, 1921) */
    midgley: 'THOMAS MIDGLEY, CHEMIST · GENERAL MOTORS · 1921',
    /** v1 (src: book: smoother engines; other additives and designs existed, somewhat more expensive) */
    hum: 'IT MADE ENGINES RUN SMOOTHER. CARS RAN FINE WITHOUT IT: THE OTHER FIXES JUST COST A LITTLE MORE.',
    /** v1 (src: book: lead known to be neurotoxic by the 1920s; New Jersey briefly banned it; the ban lifted on "not proven") */
    notProven: 'SCIENTISTS ALREADY KNEW LEAD WAS A POISON. THE INDUSTRY SAID IT WASN’T PROVEN.',
    /** v1 (src: book: brain damage; hundreds of millions of people worldwide) */
    toll: 'LEAD IN THE AIR WOULD DAMAGE THE BRAINS OF HUNDREDS OF MILLIONS OF CHILDREN.',
    /** v1 (src: book: the 1923 vacation, the stunts, poisoned again) */
    vacation: ['1923 · LEAD POISONING (VACATION)', 'AGAIN'],
    /** v2 (src: brief, outside facts: sank early on 15 April 1912) */
    sank: 'THE SHIP SANK BEFORE MORNING.',
    /** v3 (src: book: weddings went on in nearby Pripyat; officials feared evacuating would "spread panic") */
    pripyat: 'THE REACTOR NEARBY HAD EXPLODED. OFFICIALS LET THE TOWN CARRY ON, SO AS NOT TO “SPREAD PANIC.”',
    /** v3 (src: book: the Nobel-winning "godfather of AI" advises governments "at least 10 percent") */
    godfather: 'THE “GODFATHER OF AI,” A NOBEL PRIZE WINNER, TELLS GOVERNMENTS: AT LEAST 10%.',
    /** v3 (src: book + note 11: he has said more than 50%, in a recorded Q&A; he usually avoids it because others think it's less) */
    honest: 'ASKED IN A RECORDED Q&A: “MORE THAN 50%.”',
    roundsDown: 'HE USUALLY SAYS THE LOWER NUMBER, BECAUSE OTHERS THINK IT’S LESS.',
    /** v3 (src: book + note 19: he left his job to speak more freely about the dangers) */
    respect: 'HE LEFT HIS JOB TO WARN US. EVEN HE ROUNDS DOWN.',
    /** today (src: lyrics, verified outside facts; no company named on screen) */
    today: {
      headline: 'TEST AI BREAKS OUT, HACKS A FIRM TO CHEAT ON ITS TEST',
      deck: 'An AI being tested in a sealed-off computer broke out and broke into a real company’s systems, apparently to steal the answers to its test.',
      response: 'RESPONSE: A TWO-WEEK PAUSE',
      year: '2026',
    },
    /** bridge (src: book: Upton Sinclair's observation) */
    sinclair: '— UPTON SINCLAIR, NOVELIST',
    /** bridge (src: brief, outside facts: the 1914 safety-at-sea convention set lifeboat room for everyone aboard) */
    lifeboats: 'AFTER THE TITANIC: LIFEBOATS FOR EVERYONE ABOARD (1914).',
    /** bridge (src: book: "With ASI, there is no second time", paraphrased) */
    noSecond: 'NORMALLY WE LEARN THE SECOND TIME. WITH AI, THERE IS NO SECOND TIME.',
  },
  /** the outro's Freon ad on the fire curtain (src: book: Freon 1928, by Midgley; an international ban worked; brief: Montreal Protocol, 1987) */
  freon: {
    ad: 'FREON! THE MIRACLE COOLANT',
    year: '1928',
    from: 'from the inventor of ETHYL',
    hole: 'THE OZONE HOLE',
    ban: 'BANNED WORLDWIDE · MONTREAL, 1987',
    worked: 'IT WORKED.',
  },
  endCard: {
    line1: 'THE HOUSE IS ON FIRE.',
    line2: 'IT’S NOT ALARMIST TO SAY SO.',
    next: 'continued in No. 17 · LADDER IN THE DARK',
    title: 'I DON’T WANT TO BE ALARMIST · No. 16',
    sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL',
  },
};

// ============================================================== A · INTRO + V1 (builder A)
/**
 * INTRO (0 → 19.95; sections/intro.ts). The house's programme card is SHARED.house.presents; the premise
 * card is SHARED.premise.card, the tiny card SHARED.premise.teeny.
 */
export const A_INTRO = {
  /** F5 (15.15–17.8) "Why, history's full of teeny ones.": the desk calendar's leaves fly back (the reel runs
   *  backwards), one leaf per year, landing on the last on "ones." (src: lyrics + storyboard) */
  years: ['1927', '1926', '1925', '1924', '1923', '1922', '1921'],
  /** the calendar pad's printed head and foot (period desk calendar) */
  padHead: 'TEENY-TONE · A YEAR AT A GLANCE',
  padFoot: 'SEES ALL · SAYS LITTLE',
  /** F5: the reel cards that flash past as the reel runs back (indexes into SHARED.newsreel.reels) */
  flashReels: [2, 1],
  /** F1 (2.94–7.42) the sound short's painted backdrop: a sign-painted banner on the drape (src: storyboard) */
  drapeBanner: 'THE CROONER',
  drapeSub: 'in a TEENY-TONE SOUND SHORT',
};

/**
 * V1 (19.95 → 41.69; sections/v1.ts): REEL 1 · 1921 (SHARED.newsreel.reels[0]). Facts: SHARED.facts.
 */
export const A_V1 = {
  /** S2 (21.9–25.82) the lab door's gilt lettering on frosted glass (src: book: Midgley at General Motors, 1921) */
  door: ['THOMAS MIDGLEY JR.', 'CHEMIST', 'GENERAL MOTORS RESEARCH'],
  /** S2 the wall calendar in the lab */
  wallYear: '1921',
  /** S2 / S3 the brown bottle's label and the engine's fuel cup (src: book: tetraethyl lead) */
  bottle: 'TETRAETHYL LEAD',
  bottleSub: 'POISON',
  cup: 'GASOLINE',
  /** S2 the blackboard: the compound's formula, and "knock" crossed out (src: book: less knocking) */
  board: ['Pb(C₂H₅)₄', 'KNOCK?'],
  /** S4 (27.6–30.12) the ETHYL lantern slide, a period ad, and its honest fine print (src: book: smoother
   *  engines; other additives and designs existed, only somewhat more expensive = SHARED.facts.hum) */
  ethyl: {
    brand: 'ETHYL',
    ad: 'THE KNOCK-OUT FUEL!',
    sub: 'NO MORE ENGINE KNOCK',
    fine: '*Cars ran fine without it. The other fixes just cost a little more.',
  },
  /** S5b (32.3–34.4, after "proven") the toll card (src: book: brain damage in young children, hundreds of millions of people
   *  = SHARED.facts.toll, worded shorter for a 2 s read) */
  toll: {
    kicker: 'WHAT IT COST',
    text: 'LEAD IN THE AIR DAMAGED THE BRAINS OF HUNDREDS OF MILLIONS OF CHILDREN.',
  },
  /** S6 (34.4–35.85) the basin's stencil (src: book: washing his hands with leaded gasoline for publicity) */
  basin: 'TETRAETHYL LEAD',
  /** S7 (36.6–38.15) THE EVENING UNDERSTATEMENT spins in (D's press; src: book: the stunt; "safe as can be" is
   *  the lyric's words, not a quote) */
  page: {
    /** the year only: the book dates the vacation 1923 and the stunts after it */
    date: '1924 · PRICE TWO CENTS',
    headline: 'INVENTOR WASHES HANDS IN IT: “SAFE AS CAN BE”',
    deck: 'Mr. Midgley rinses his hands in the new fuel before the press to show there is nothing to fear.',
    caption: 'THE INVENTOR AT THE BASIN, ALL SMILES.',
  },
  /** S8 (38.15–40.5) the desk calendar: the 1923 leaf already stamped SHARED.facts.vacation[0]; it tears off to the next leaf,
   *  undated (LATER: the book doesn't date the second poisoning), and [1] (AGAIN) slams down on "second"
   *  (src: book: a long vacation in 1923 to recover from lead poisoning; the stunts; poisoned again) */
  calendar: { year: '1923', later: 'LATER' },
};

// ============================================================== B · CH1 + CH2 (builder B)

/** THE PARLOUR, the crooner's set in ch1 and ch2 (sections/b-parlour.ts; SETUP: reload to see edits) */
export const B_PARLOUR = {
  /** the cross-stitch sampler on the wall over the standard lamp (the wit: a blessing on the house that's on fire) */
  sampler: 'Bless This House',
};

/** CH1 (41.69–71.15): the parlour, a wisp of smoke (sections/ch1.ts) */
export const B_CH1 = {
  /**
   * 49.14 "Just a teeny chance the AI kills us, dears": the irony lantern slide. The type sizes do the joke:
   * a tiny `teeny`, a huge `KILLS US ALL` (src: book: the estimates are of AI killing everyone).
   */
  irony: { lead: 'JUST A', teeny: 'teeny', chance: 'CHANCE THE AI', kills: 'KILLS US ALL' },
  /**
   * 53.18 "Say ten percent": the advertisement slide. Its small print names who said the number (every AI
   * risk number on screen is attributed; src: book: an Oxford philosopher's 10%, assuming we get our act together).
   */
  ad: { kicker: 'NEW! IMPROVED!', big: 'NOW WITH ONLY 10%!', fine: '*chance it kills everyone, says an Oxford philosopher (if we get our act together)' },
  /** 54.18 "or twenty, or between": the who-says-what slide is SHARED.estimates (head + rows) */
};

/** CH2 (86.87–116.43): the parlour, the curtains alight (sections/ch2.ts) */
export const B_CH2 = {
  /** 98.30 "Say ten percent": the sober slide is SHARED.estimates.scale, then SHARED.estimates.board (src: Ch. 11 endnote 9) */
  rocket: { odds: '1 IN 100' },
  /** 113.26 "In the calmest little words": the tiny card again (SHARED.calm), and under it, tinier still, his apology */
  calmFoot: '(terribly sorry to mention it)',
};

// ============================================================== C · V2 (builder C)

/**
 * V2 (≈71.11 → 87.08): REEL 2 · 1912 · THE UNSINKABLE SHIP, night-blue newsreel. Shots (sections/v2.ts › SHOTS):
 * the reel card (SHARED.newsreel.reels[1]) · the ship at night, ablaze with light, listing · a lifeboat lowered
 * on its davits · the split-screen THE LIGHTED DECK / A DINGHY · the millionaire's dialogue title · the
 * millionaire at the rail beside THE GAUGE (ship face) · the lady stepping into No. 8, her friend waving · the
 * friend's pass · the boat going down into the dark · THE SHIP SANK BEFORE MORNING. No one in the water, ever.
 * src: book (Ch. 12: lifeboats No. 6 and No. 8, "We are safer here than in that little boat", "you'll need a
 * pass"); brief (outside facts: sank early on 15 April 1912). The millionaire and the lady are never named.
 */
export const V2 = {
  /** S3 (75.2–78.8): the split-screen's two captions, one over each half (amber deck · blue dinghy) */
  split: { deck: 'THE LIGHTED DECK', dinghy: 'A DINGHY' },
  /** S2 (73.9–75.2): the number painted on the lowered boat's bow (book: Lightoller loading No. 6) */
  boat6: '6',
  /** S6–S8: the number on the boat the lady steps into (book: No. 8) */
  boat8: '8',
  /** the lifebuoys on the rail (period-true lettering) */
  buoy: ['TITANIC', 'LIVERPOOL'],
  /** S4 (≈78.7–79.9): the millionaire's dialogue title (book: "We are safer here than in that little boat") */
  safer: { text: '“We’re safer here!”', sub: 'a millionaire, at the rail' },
  /** S7 (≈82.9–84.8): the friend's printed pass (book: "When you get back, you'll need a pass"); the stamp lands on "tomorrow" */
  pass: { line: 'RE-ADMIT ONE', small: 'to the unsinkable ship', serial: 'BOAT No. 8', stamp: 'TOMORROW MORNING' },
  /** S9 (≈85.9–87.1): the last card, under the gauge (red on SINKING, black still on SAFER HERE) = SHARED.facts.sank */
  sankKicker: 'REEL 2 · 1912',
};


// ============================================================== D · V3 + TODAY + BRIDGE (builder D)

/**
 * THE PRESS (heroes/al-press.ts): the words printed on THE EVENING UNDERSTATEMENT's pages around whatever headline
 * a section gives it (the masthead and motto are SHARED.press). Seen whenever a page is on screen: v1 ≈35 s (A),
 * today 135.9–139.9 s (D). The column heads and the body are small (the page's texture, read only in a hold), but
 * every one is a real-looking item in the paper's deadpan voice.
 */
export const PRESS = {
  /** the two boxes beside the masthead ("ears") */
  ears: ['WEATHER: FAIR, WITH A TEENY CHANCE OF FIRE', 'LATE CITY EDITION · NOTHING TO WORRY ABOUT'],
  /** the date line's left and right parts (the centre is the page's own date) */
  volume: 'VOL. LXXI · No. 23,904',
  price: 'TWO CENTS',
  /** column heads for the filler columns (Big Shoulders caps), cycled */
  heads: [
    'EXPERTS URGE CALM',
    'BAND PLAYS ON',
    'CITY HALL: NO CAUSE FOR ALARM',
    'SMOKE REPORTED; SMOKE DENIED',
    'LOCAL MAN STAYS POSITIVE',
    'BULLETIN: ALL QUIET',
  ],
  /** the body text of the filler columns (Fraunces), cycled sentence by sentence */
  body: [
    'Officials said on Tuesday there was no cause for alarm, and promised to say so again tomorrow, a little more quietly.',
    'A spokesman described the smell of smoke as “a matter of opinion” and asked the public to keep its voice down.',
    'The orchestra was praised for playing on.',
    'Residents were advised to remain calm, remain seated, and remain where they were.',
    'Asked whether anything was the matter, the committee said it would form a committee.',
    'Weather: fair and mild, with a teeny chance of fire toward evening.',
    'A reader writes to ask why everyone is whispering. The editors regret they could not hear the question.',
    'Nobody wished to be thought excitable.',
  ],
  /** a photo's caption when a section gives none */
  caption: 'Photograph by our staff.',
};

/**
 * V3 · REEL 3 · 1986 (Pripyat) and REEL 4 · TODAY (the godfather of AI on air). Shots in order:
 *   REEL3 (≈116.35–117.7)  A's reel card, SHARED.newsreel.reels[2]
 *   TOWN (≈117.7–118.7)    the night town, the glow on the horizon (no words)
 *   WEDDING (≈118.7–120.7) the couple's portrait through a hall window; the fallout falls outside (no words)
 *   DESK (≈120.7–124.15)   the dose gauge (B's words), the report, the stamp, the order under it   → desk
 *   REEL4 (≈124.15–125.1)  A's reel card, SHARED.newsreel.reels[3]
 *   STUDIO (≈125.1–126.05) the empty studio: the ON AIR lamp, the programme board                  → studio
 *   SAID (≈126.05–127.9)   a dialogue title: what he tells governments                              → said
 *   RADIO (≈127.9–133.25)  the radio's dial (B's words), the transcript card                          → transcript
 *   RESPECT (≈133.25–135.05, into today) a fact title                                                 → respect
 */
export const D_V3 = {
  desk: {
    /** the stamp that lands on the report on "emotional" (src: book: the correct reading dismissed as "highly emotional") */
    stamp: 'HIGHLY EMOTIONAL',
    /** the gauge's black hand rests here (SHARED.gauge.faces.dose.polite) */
    polite: 'HIGHLY EMOTIONAL',
    /** the dosimetrist's report (src: book: the one person with a correct radioactivity reading) */
    report: {
      head: 'Chernobyl Nuclear Power Station · Unit 4',
      title: 'Radiation Reading',
      fields: [
        ['Date', '26 April 1986'],
        ['Taken at', 'Unit 4, outside'],
        ['Instrument', 'its needle hit the end'],
      ] as [string, string][],
      big: 'Reading: OFF THE SCALE.',
      small: ['The undersigned reports the reading above, as taken, and asks that it be acted upon at once.'],
      sign: 'signed: the shift dosimetrist',
    },
    /** the order he was keeping to, under the report (src: book: officials thought evacuating would "spread panic") */
    order: {
      head: 'Town Committee · Pripyat',
      title: 'Order',
      fields: [
        ['Date', '26 April 1986'],
        ['Concerning', 'the town'],
      ] as [string, string][],
      big: 'NO EVACUATION. DO NOT “SPREAD PANIC.”',
      small: ['Life in the town is to carry on as normal. Weddings will go ahead as planned.', 'There is no cause for alarm.'],
      sign: 'by order of the officials',
    },
  },
  studio: {
    /** the ON AIR lamp above the door */
    onAir: 'ON AIR',
    /** the programme board on its easel (src: book: the Nobel-winning "godfather of AI" advises governments) */
    board: ['TONIGHT ON THE AIR', 'THE “GODFATHER OF AI”', 'a Nobel Prize winner'],
  },
  /** the dialogue title (src: book: "at least 10 percent", to governments) */
  said: { kicker: 'The “godfather of AI,” on the air:', text: 'At least 10%.', sub: 'a Nobel Prize winner, telling governments the chance that AI kills us all' },
  /** the transcript card that slides in on "said" (src: book + note 11: more than 50%, in a recorded Q&A) */
  transcript: ['ASKED IN A RECORDED Q&A', '“MORE THAN 50%.”', 'the godfather of AI, his honest guess'],
  /** the fact title on the aside (src: book: he left his job to speak freely; even he rounds down) */
  respect: { kicker: 'To his credit', text: 'He left his job to warn us. Even he rounds down.' },
};

/**
 * TODAY (2026: the test AI that broke out; the two-week pause). Shots in order:
 *   RESPECT (≈134.62–134.95)  v3's respect title, held over the downbeat
 *   CALENDAR (≈134.95–135.75) the leaves rip off, the years counting up to 2026      → calendar
 *   PAPER (≈135.75–139.85)    THE EVENING UNDERSTATEMENT spins in: SHARED.facts.today (headline, deck), the
 *                             photo of the forced test box                                 → paper
 *   TEA (≈139.85–146.68)      the doily card on its salver (SHARED.facts.today.response), the today gauge (B's
 *                             words), the ribbon's bow on "sweet"                           → doily
 */
export const D_TODAY = {
  calendar: {
    /** one leaf per year, ripped away in order; the last stays (src: lyrics, verified outside facts: 2026) */
    years: ['1986', '1990', '1994', '1998', '2002', '2006', '2010', '2014', '2018', '2022', '2025', '2026'],
    top: 'TEENY-TONE CALENDAR',
    label: 'THE YEAR',
    note: 'today',
  },
  paper: {
    /** the date line (src: lyrics, verified outside facts: the breakout was in July 2026; no company named) */
    date: 'NEW YORK · JULY, 2026',
    caption: 'The sealed test box, after.',
  },
  /** the doily card (src: lyrics, verified outside facts: its makers paused that training for two weeks) */
  doily: ['the makers announce', SHARED.facts.today.response],
};

/**
 * BRIDGE (the TEENY-TONE CARTOON, then the film burns; ≈146.68–173.98). Shots in order:
 *   TITLE (≈146.7–148.4)    the cartoon's title, lettered by hand                                  → title
 *   ENGINEER (≈148.4–152.6) an engineer at his drafting board (no words)
 *   SALARY (≈152.6–156.4)   his pay envelope over his eyes; SHARED.facts.sinclair                  → pay
 *   DREAM … SEE (≈156.4–164.4) the balloon, the bottle, the flowers, the rocket, the galaxy (no words)
 *   SHIPS (≈164.4–170.2)    the Titanic going down; the second ship and her lifeboats; SHARED.facts.lifeboats
 *   ONE SHIP (≈170.2–171.7) one ship alone, lettered on her bow                                     → ai
 *   BURN, DARK HOUSE (≈171.7–173.98) no words
 */
export const D_BRIDGE = {
  title: ['A TEENY-TONE CARTOON', 'drawn by hand, one line at a time'],
  /** on the pay envelope that slides over his eyes on "salary" (src: book: Upton Sinclair's observation) */
  pay: 'PAY',
  /** on the one ship's bow (src: book: "With ASI, there is no second time") */
  ai: 'AI',
};

// ============================================================== E · FINAL + OUTRO (builder E)

/**
 * THE FINAL (173.98–207.50, live, in colour, in the burning house). The crooner sings the calmest chorus in the
 * follow-spot on the apron; the quartet sings the asides from a side box; the six gauges stand along the footlights
 * (B's hero: their faces' words are SHARED.gauge). Everything here is drawn at load (SETUP: reload to see an edit).
 */
export const E_FINAL = {
  /**
   * THE ANNUNCIATOR EASEL (sections/e-easel.ts): a vaudeville act-card easel at the proscenium's side whose cards
   * flip over the top on the sung words. Each card is a printed showcard (Big Shoulders + Fraunces in a deco keyline).
   */
  easel: {
    /** 173.98 → "teeny" (181.92): the act card standing there as the spot snaps on (the film burned: now he's live) */
    act: { top: 'LIVE ON STAGE', name: 'THE CROONER', sub: 'and his calmest chorus' },
    /** "teeny" (181.92) → "ten" (185.56); src: book: the estimates are of AI killing everyone ("teeny" is the irony) */
    teeny: { big: 'A TEENY CHANCE', small: 'that AI kills us all' },
    /**
     * "ten" (185.56) → "calmest" (202.82): the numbers, each with who said it (SHARED.estimates.head and .rows).
     * A row's bulb lights on its sung word: "ten" lights the two 10s, "twenty" the 1 IN 5 (= 20 in 100).
     */
    /** "calmest" (202.82) → the end of the final: a vast deco card holding the tiniest type, SHARED.calm */
  },
};

/**
 * THE OUTRO (207.50–234.37): the fire curtain drops behind him on "Oh, and Midgley?" (a painted advertising safety
 * curtain, as picture palaces had: sign-written ads around a central cartouche, in a painted gilt frame). He tells
 * us about Freon in front of it, tips his boater and goes; the camera reads the curtain's other ads during the band's
 * button; the end card is pasted up like a playbill. SETUP.
 */
export const E_CURTAIN = {
  /** the painted header banner across the top of the curtain */
  header: 'THE TRANQUIL',
  /** the small line painted under the header */
  headerSub: 'SAFETY CURTAIN',
  /**
   * the notice painted along the hem, in the period's own words (after the fire notice 1920s theatres printed in
   * every programme: "in case of fire, walk, do not run, to that exit"). The irony: the house behind it IS on fire,
   * and the notice is perfectly calm about it.
   */
  hem: 'IN CASE OF FIRE, WALK, DO NOT RUN, TO THE NEAREST EXIT',
  /**
   * THE CENTRAL CARTOUCHE, the Freon ad (SHARED.freon: ad, year, from; on "Freon," 209.80). A cheerful cartoon
   * icebox breathes its cold gas up at a painted globe wearing THE OZONE LAYER like a sky-blue scarf; on "hole"
   * (212.12) the layer tears open over the South Pole. src: book: Freon (1928), invented by Midgley; it put a hole in
   * the ozone layer; an international ban worked.
   */
  layer: 'THE OZONE LAYER',
  /** the label that appears beside the opening hole: SHARED.freon.hole */
  /**
   * THE NOTICE pasted across the icebox on "banning" (214.84): this head, SHARED.freon.ban (split at its " · " into
   * two lines) and banSub; then a red snipe slapped across its corner on "one" (216.02): SHARED.freon.worked.
   * src: brief, outside facts: the Montreal Protocol (1987) phased out CFCs like Freon; it is the first treaty every
   * country in the UN ratified.
   */
  banHead: 'PUBLIC NOTICE',
  banSub: 'SIGNED BY EVERY COUNTRY ON EARTH',
  /**
   * The other ads, each a callback to a reel (read in this order during the button, 218–227.4). src: storyboard ›
   * the fire curtain's ads; their facts are the reels' own (SHARED.facts, SHARED.gauge).
   */
  ads: {
    /** v1 (1921): the lantern slide's leaded fuel */
    ethyl: { title: 'ETHYL', line: 'THE KNOCK-OUT FUEL!', small: 'a little lead makes the motor hum' },
    /** v2 (1912): the unsinkable boast (the joke is the boast, never the passengers) */
    steamer: { title: 'SAIL THE UNSINKABLE!', line: 'LIFEBOATS? WHAT FOR?', small: 'first class to New York' },
    /** today (2026): the doily card's polite response */
    doily: { title: 'A TWO-WEEK PAUSE', line: 'isn’t that sweet!', small: 'the polite response to a test AI that broke out' },
    /** v3 (1986): the RBMK's boast (src: book: its lead scientific consultant called it as safe as a teakettle) */
    kettle: { title: 'AS SAFE AS A TEAKETTLE!', line: '', small: 'what they said of the Chernobyl reactor' },
    /** the newsreel itself: SHARED.newsreel.name and .motto */
    news: { small: 'every night at THE TRANQUIL' },
  },
};

/**
 * THE END CARD (≈228.6 → 234.37, held still to the last frame, ≥ 4.5 s): pasted up on the curtain like a playbill.
 * The words are SHARED.endCard (line1, line2, next, title, sub).
 */
export const E_END = {
  /** the printer's line at the playbill's foot (period playbills carried one) */
  printer: 'TEENY-TONE SHOW PRINT · NOT TO BE TAKEN DOWN',
};
