/**
 * EVERY WORD ON SCREEN in No. 19 "Where There's Life" (Cinema, video id
 * `life-3d`), grouped by builder, then section, then shot. Change any visible
 * word here; the section files and the film's heroes import from this module
 * and only draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/where-theres-life/score.ts and
 * public/timing/where-theres-life.json), debug strings, shader code, colours.
 * No credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as Nos. 10–17): functions are templates; SETUP = built at load
 * (reload to see edits); facts carry `src:` ("brief" = docs/book/19-where-theres-life.md
 * and its checked Facts, "storyboard" = docs/storyboard-19.md, "book" = Ch. 14
 * "Where There's Life, There's Hope" unless another chapter is named,
 * "closing" = Closing Words, "lyrics" = songs/19-where-theres-life/lyrics.md ›
 * Revision notes and its verified outside facts). The film's own type: the
 * embroidery's captions are Roman capitals in stem stitch, in English, in the
 * Bayeux Tapestry's deadpan idiom ("HERE …"), words parted by a stitched dot;
 * the sampler's words are cross-stitch capitals; the museum's labels are a
 * printed serif on card. No mono, no neon, no condensed display type anywhere.
 * No real living people: roles only ("a flight attendant", "the officer who
 * said no", "people who build AI"); the authors are never shown or named.
 *
 * One block per builder (so each can commit its own block with
 * tools/dev/commit-block.py), in this order: A (intro, v1, the needlework kit,
 * the hall), B (v2, ch1, the stitched people), C (v3, alone, ch2), D (bridge,
 * prayer, the museum labels, the borders), E (ai, final, outro, the last
 * panel). Inside a block, one export per section or hero in film order, with a
 * comment per shot saying when it's on screen.
 */

/** a museum wall label: a heading, its lines, and the line that says how the panel maps to AI */
export interface Label {
  head: string;
  lines: string[];
  ai?: string;
}

// ============================================================== SHARED (director)
export const SHARED = {
  /** top-left slate */
  slate: 'No. 19 · WHERE THERE’S LIFE',
  /** the museum's title board at the west end of the hall (A's intro; src: storyboard) */
  title: {
    name: 'WHERE THERE’S LIFE',
    sub: 'An embroidery',
    lines: [
      'Times the world was sure it was finished, and it wasn’t.',
      'Wool and gold thread on linen, in the manner of the Bayeux Tapestry (about 1070).',
      'Unfinished. Work continues at the east end.',
    ],
  },
  /**
   * THE PANELS, west to east along the hall (storyboard › The idea). Each has
   * its stitched captions in the Bayeux idiom and its museum wall label (D's
   * labels hero draws them; the panel's owner places them). A label's `ai`
   * line says how the panel maps to AI, for a viewer who never read the book.
   */
  panels: {
    /** Panel 1 (B's v2): 1945 and 1952 (src: book: two fission bombs ended WWII; both sides then got fusion bombs, a thousand times stronger; the first in 1952. Brief › Facts, outside: Ivy Mike, 1 Nov 1952, Enewetak Atoll; its people had been moved off for the tests) */
    bombs: {
      captions: ['HERE TWO BOMBS END A WAR', 'THESE MEN WONDER AT A SECOND SUN'],
      label: {
        head: 'Panel 1 · 1945–1952',
        lines: [
          'Two atomic bombs ended the Second World War in 1945.',
          'In 1952 came the first hydrogen bomb, about a thousand times stronger, tested on a Pacific atoll whose people had been moved away.',
        ],
        ai: 'The danger was real, and so is AI’s. The difference: nobody has built a superintelligence yet.',
      } as Label,
    },
    /**
     * Panel 2 (B's v2 stitched, B's ch1 unpicked): the nuclear world war that was
     * expected and never came (src: book: in 1952 you didn't need to be a
     * pessimist to expect it; right about the dangers, wrong about humanity's
     * ability to decide not to die; negotiators for decade after decade, arms
     * agreements and monitors, a direct line; "un-write a fate already written".
     * Brief › Facts, outside: the hotline 1963, a teletype; Partial Test Ban
     * Treaty 1963, NPT 1968, SALT I 1972, INF 1987)
     */
    war: {
      /** stitched in advance (v2) */
      fate: 'HERE COMES THE NUCLEAR WAR · AS ANYONE COULD SEE',
      /** the three tags on the expected war ("right about the fire, the fallout, the dead") */
      right: ['THE FIRE', 'THE FALLOUT', 'THE DEAD'],
      /** stitched where the war was unpicked (ch1) */
      work: [
        'HERE THEY TALK FOR FORTY YEARS',
        'HERE THEY SIGN',
        'HERE THEY COUNT EACH OTHER’S MISSILES',
        'HERE A HOTLINE IS STRUNG',
      ],
      unwritten: 'HERE THEY UN-WRITE A FATE ALREADY WRITTEN',
      after: 'AND THERE WAS NO NUCLEAR WAR',
      label: {
        head: 'Panel 2 · 1952–1991 (unpicked)',
        lines: [
          'Stitched in advance: the nuclear world war many expected, with good reason. They were right about the fire, the fallout and the dead.',
          'It never came. Decades of work unpicked it: negotiators, treaties (1963, 1968, 1972, 1987), inspectors, and a hotline between the two capitals (1963; a teletype, not a red phone). The needle holes are still there.',
        ],
        ai: 'A fate that looks written can be un-written. AI hasn’t been built yet: countries can still agree that nobody builds it.',
      } as Label,
    },
    /**
     * Panel 3 (C's v3): B-59 (src: book: during the Cuban Missile Crisis a U.S.
     * ship dropped depth charges to make a Soviet submarine surface; B-59 thought
     * a general war had started; its nuclear torpedo needed the unanimous vote of
     * three officers; one dissented. Brief › Facts, outside: 27 October 1962).
     * The officer is a role on screen ("the officer who said no"), as the director asked.
     */
    b59: {
      captions: ['HERE DEPTH CHARGES FALL ON A SUBMARINE', 'HERE THREE OFFICERS MUST ALL AGREE TO FIRE'],
      /** the officers' speech scrolls, in order */
      votes: ['LAUNCH', 'LAUNCH', 'NO'],
      after: 'AND NOBODY FIRED',
      label: {
        head: 'Panel 3 · 27 October 1962',
        lines: [
          'The Cuban Missile Crisis. U.S. ships dropped depth charges to force the Soviet submarine B-59 to surface. Its crew thought a war had begun.',
          'Its nuclear torpedo could be fired only if all three senior officers agreed. Two said launch. One officer said no.',
        ],
        ai: 'One “no” held because the rule said all three must agree. For AI, the “no” has to be a rule every country keeps.',
      } as Label,
    },
    /**
     * Panel 4 (A's v1): the fall (src: book: 26 January 1972, JAT flight 367, a
     * briefcase bomb; a flight attendant trapped in the fuselage fell 6.3 miles,
     * 10.1 km; the authors would have called her death an easy call; she lived,
     * and afterwards walked with a limp. Brief › Facts, outside: over what was
     * then Czechoslovakia; she was 22 and the only survivor of 28 aboard).
     * Tender: no blast, no bodies, no triumph.
     */
    fall: {
      captions: ['HERE A BOMB TEARS A PLANE APART', 'HERE A FLIGHT ATTENDANT FALLS SIX MILES', 'AND LIVES'],
      /** the verdict tag (No. 01's easy call), never struck through */
      verdict: 'EASY CALL: SHE’LL DIE',
      /** stitched in gold beside the tag on "she lived" */
      lived: 'SHE LIVED',
      label: {
        head: 'Panel 4 · 26 January 1972',
        lines: [
          'A bomb destroyed a passenger jet six miles up. A flight attendant, 22, fell 6.3 miles (10.1 km) inside the wreck. Anyone would have called it: she will die.',
          'She lived, the only one of 28 aboard, and walked with a limp for the rest of her life.',
        ],
        ai: 'Where there’s life, there’s hope: nobody has built a superintelligence yet.',
      } as Label,
      /**
       * The lower border under the fall: a living dog and a dead lion (src: brief ›
       * Facts, outside: Ecclesiastes 9:4, the verse the book quotes; the book dates
       * Ecclesiastes 450–180 BCE)
       */
      border: {
        tag: 'ECCLESIASTES 9:4',
        label: {
          head: 'Lower border',
          lines: [
            'A living dog and a dead lion, from the old book of Ecclesiastes (written 2,200 to 2,500 years ago): all who are among the living have hope, for a living dog is better than a dead lion.',
          ],
        } as Label,
      },
    },
    /**
     * Panel 5 (C's alone): each one alone; the back of the cloth; the letter (src:
     * book: elected officials who see the danger but can't say so; the polls;
     * "Wouldn't it be silly…". Lyrics › outside, verified: on 28 July 2026 employees
     * of frontier AI companies published a public letter asking the U.S. government
     * to back an international effort to build the tools to pace AI development on
     * purpose; over 1,100 signed at launch)
     */
    alone: {
      caption: 'HERE EACH THINKS THEY ARE THE ONLY ONE',
      /** each person's own scroll on the front */
      thought: 'IS IT ONLY ME?',
      /** stitched in gold on "You're not alone!" */
      reveal: 'THEY WERE NOT ALONE',
      signed: 'HERE OVER A THOUSAND WHO BUILD AI SIGN THEIR NAMES',
      label: {
        head: 'Panel 5 · 2023–2026',
        lines: [
          'Polls: in 2023, 69% of U.S. voters asked said AI should be regulated as a dangerous technology; in 2025, 60% of U.K. voters asked backed a law against building superintelligence.',
          'A surprising number of elected officials say privately that they see the danger but can’t say so out loud.',
          '28 July 2026: over a thousand people who build AI at the leading companies signed a public letter asking for a way to slow it down.',
        ],
        /** src: Ch. 14: a quarter → everyone walks out to shut it down (No. 18's "If everyone believed a quarter of it"); a sixteenth → treaties within the month */
        ai: 'The book: if everyone believed a quarter of the danger, and knew everyone else did too, they would walk out together to shut it down. Even a sixteenth would bring treaties to monitor and control AI chips within the month.',
      } as Label,
    },
    /**
     * Panel 6 (C's ch2): the procession (src: book: say it with one voice; it
     * doesn't prevent the disaster by itself, but it makes it easier for leaders
     * to act; voices alone didn't prevent nuclear war)
     */
    voices: {
      captions: ['HERE THEY FIND EACH OTHER', 'HERE THEY LIFT UP THEIR VOICE'],
      /** the procession's banderoles (src: book: say with one voice that you'd rather not die to a superintelligence and would prefer an international treaty) */
      banners: ['WE’D RATHER NOT DIE OF THIS', 'NOBODY BUILDS IT', 'A TREATY, PLEASE'],
      label: {
        head: 'Panel 6 · Now',
        lines: [
          'Letters to representatives, votes, marches, and talk with friends and family.',
          'Voices alone didn’t stop the nuclear war, and won’t stop AI. They make it easier for leaders to act.',
        ],
        ai: 'Speak up about AI: it hasn’t been built yet.',
      } as Label,
    },
    /**
     * Panel 7 (D's bridge): live well (src: book: once you have done all you can do,
     * live life well; C. S. Lewis, quoted: let the bomb find us doing sensible and
     * human things, not huddled like frightened sheep; the book's gloss: he wasn't
     * saying the danger is unreal, only that cowering doesn't help. Brief › Facts,
     * outside: "On Living in an Atomic Age", 1948). Lewis's essay is copyrighted:
     * a phrase at most, never the passage.
     */
    life: {
      first: 'HERE THEY SPEAK UP, WRITE AND VOTE',
      live: 'AND THEN THEY LIVE WELL',
      /** the vignettes, in the order the lyric sings them */
      vignettes: [
        'HERE THEY BATHE THE CHILDREN',
        'HERE THEY READ',
        'HERE THEY PLAY TENNIS',
        'HERE ONE TEACHES',
        'HERE THEY SING',
        'HERE THEY LAUGH OVER A PINT AND A GAME OF DARTS',
      ],
      found: 'HERE IT FINDS THEM DOING HUMAN THINGS',
      label: {
        head: 'Panel 7 · Any day',
        lines: [
          'C. S. Lewis, writing in 1948 in the shadow of the atom bomb: people lived through plague and raids before; let the bomb, if it comes, find us doing sensible, human things, not huddled like frightened sheep.',
          'He wasn’t saying the danger was unreal: only that cowering doesn’t help.',
        ],
        ai: 'So: speak up about AI, write, vote. Then live well.',
      } as Label,
    },
    /**
     * THE SAMPLER (D's prayer), framed on the wall between two windows (src:
     * closing: the prayer to be wrong, shamed for how wrong, fade into irrelevance
     * and be forgotten, and that humanity live happily ever after; then: we will
     * not put our last faith and hope in doing nothing). The authors are never
     * shown or named: "all of us who warned" is the lyric's own phrase.
     */
    sampler: {
      alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      verse: ['MAY WE BE WRONG', 'ALL OF US WHO WARNED', 'AND SHAMED FOR HOW WRONG WE WERE', 'FADE AWAY · FORGOTTEN', 'AND MAY HUMANITY LIVE', 'HAPPILY EVER AFTER'],
      wrought: 'WROUGHT BY ALL OF US WHO WARNED',
      label: {
        head: 'Sampler · undated',
        lines: [
          'A prayer by the people who warned about AI: may we be wrong, and shamed, and forgotten, and may humanity live happily ever after.',
          'Its colours have faded in the sun, as its makers hoped.',
        ],
        ai: 'But they will not put their last hope in doing nothing.',
      } as Label,
    },
    /**
     * THE LAST PANEL (E's frame): still on its slate frame at the east end (src: book:
     * if anyone builds it, everyone dies; it isn't built yet, humanity could still
     * decide not to; Intro: superintelligence doesn't exist yet). The AI is only ever
     * drawn in ink (nobody has built it). The thesis is stitched (the argument
     * stands, never struck through); the IF is gold.
     */
    last: {
      /** the designer's ink: the plan for the race */
      race: 'HERE THEY RACE TO BUILD AN AI SMARTER THAN US',
      /** the inked outline of the AI, never stitched */
      it: 'IT',
      thesis: ['IF', 'ANYONE BUILDS IT,', 'EVERYONE DIES'],
      /** the one word that's ours to change, couched in gold */
      if: 'IF',
      label: {
        head: 'Panel 8 · Unfinished',
        lines: [
          'Today, companies race to build an AI smarter than all of us. The warning stitched across it: if anyone builds it, everyone dies.',
          'Nobody has built it yet. Here it is only drawn in ink, and a drawing can still be changed.',
        ],
        ai: 'The needle is still in it.',
      } as Label,
      unfinished: 'THE REST IS NOT STITCHED YET',
    },
  },
  /**
   * Checked facts the cards may use (src noted on each). Builders word their own
   * cards in their blocks, but a fact says exactly this much and no more.
   */
  facts: {
    /** src: book: stopping would not cost even 1 percent of what the Allies spent winning WWII */
    cost: 'STOPPING WOULD COST LESS THAN 1% OF WHAT WINNING THE SECOND WORLD WAR COST',
    /** src: book: believe a quarter, and know everyone else does, and people walk into the streets */
    quarter: 'IF EVERYONE BELIEVED A QUARTER OF IT, AND KNEW THE OTHERS DID, THE STREETS WOULD FILL',
    /** src: Intro + Ch. 14: it isn't too late for humanity to stop in its tracks */
    notTooLate: 'IT IS NOT TOO LATE TO STOP',
    /** src: closing: the true last prayer (the hook's last line; Ch. 13's WWII parable: humanity rose to the occasion) */
    rise: 'RISE TO THE OCCASION, HUMANITY, AND WIN',
  },
  endCard: {
    line1: 'NOBODY HAS BUILT IT YET.',
    line2: 'WE STILL GET TO DECIDE.',
    /** src: book: IfAnyoneBuildsIt.com/act */
    act: 'IfAnyoneBuildsIt.com/act',
    title: 'WHERE THERE’S LIFE · No. 19',
    sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL',
  },
};

// ============================================================== A · INTRO + V1 (builder A)

/**
 * A's words (intro: the hall before sunrise, the title board, the glide along the chronicle; v1: Panel 4, 1972).
 * The title board is SHARED.title (D's titleBoard draws it); Panel 4's captions, verdict tag, SHE LIVED, AND LIVES
 * and its two labels are SHARED.panels.fall (laid out in sections/v1-panel.ts). These are the only extra words.
 */
export const A_INTRO = {
  /**
   * The chronicle before Panel 1 (PANELS.c0, glided along at ≈11–16.7 s): older times the world felt finished
   * and wasn't, in the Bayeux's own idiom (its longships). src: book (Ch. 14, C. S. Lewis, paraphrased: people
   * lived through plague years and Viking raids before the atom bomb). Stitched, walnut stem stitch.
   */
  chronicle: {
    raiders: 'HERE RAIDERS COME BY SEA',
    plague: 'HERE THE PLAGUE COMES AGAIN',
    after: 'AND THE WORLD DID NOT END',
  },
};

// ============================================================== B · V2 + CH1 (builder B)

/**
 * B's words (v2: Panels 1 and 2; ch1: the unpicking). Nearly all of them are SHARED (the panels' captions, tags,
 * labels: SHARED.panels.bombs and .war); these are the pieces B's files need beyond them.
 */
/** a caption broken onto two lines before `word` (or at the middle word) */
function splitAt(text: string, word: string): [string, string] {
  const w = text.split(' ');
  let i = w.indexOf(word);
  if (i <= 0) i = Math.ceil(w.length / 2);
  return [w.slice(0, i).join(' '), w.slice(i).join(' ')];
}
const FATE = SHARED.panels.war.fate;
const FATE_CUT = FATE.indexOf(' WAR');
export const B_PANELS = {
  /**
   * Panel 2's caption stitched in advance (v2, sections/v2-panel.ts › panel2War) is SHARED.panels.war.fate, laid on
   * two lines as three pieces round its last word (HERE COMES THE NUCLEAR | WAR / AS ANYONE COULD SEE: the line
   * break stands for the ' · ') so the unpicking starts with WAR on "decide" (69.62). Edit the words in SHARED;
   * this split follows them.
   */
  warWord: 'WAR',
  warCaptionSplit: [FATE.slice(0, FATE_CUT), FATE.slice(FATE_CUT + 4).trim().replace(/^·\s*/, '')] as [string, string],
  /** HERE THEY COUNT EACH OTHER'S MISSILES (SHARED.panels.war.work[2]) on two lines, broken before EACH (falls back to
   * the middle word if the wording changes) */
  countSplit: splitAt(SHARED.panels.war.work[2], 'EACH'),
};

// ============================================================== C · V3 + ALONE + CH2 (builder C)
// Panel 3 (v3, B-59), Panel 5 (alone: the houses, the back of the cloth, the letter's signatures) and Panel 6
// (ch2, the procession). The panels' captions, scrolls and labels are SHARED.panels.b59 / .alone / .voices (the
// director's checked wording); this block holds only the extra words stitched on C's panels. Every word here is
// stitched (stem-stitched Roman capitals) unless noted. Section files: sections/v3.ts, alone.ts, ch2.ts; the
// panels' stitch plans: sections/v3-panel.ts, alone-panel.ts, ch2-panel.ts.

/** v3 · Panel 3 (src: brief › Facts: B-59, 27 October 1962; the boat is named in the book) */
export const C_V3 = {
  /** stitched small on the submarine's sail, as the Bayeux names its ships and men (121.5 → the end of v3) */
  boat: 'B-59',
  /** stitched small beside the destroyer (src: brief: "a U.S. ship"; no ship's name) */
  ship: 'A U.S. SHIP',
  /** stitched under the bow tube on "nuke:" (124.88; src: book: B-59 was armed with a nuclear torpedo) */
  torpedo: 'A NUCLEAR TORPEDO',
};

/** alone · Panel 5 (src: lyrics › outside, verified: the 28 July 2026 public letter; signatures are illegible scribbles, never names) */
export const C_ALONE = {
  /** the head of the stitched letter the signatures sit under (148.7 → 163) */
  letterHead: 'A PUBLIC LETTER · 28 JULY 2026',
  /** the letter's one legible line, stitched under its head (src: lyrics: asking for a way to slow it down) */
  letterAsk: 'PLEASE FIND A WAY TO SLOW IT DOWN',
  /** a small museum label on the BACK of the cloth, in the back shot's upper corner from "alone," (143.2): a first-time
   * viewer must know the mirrored houses are the same cloth seen from behind, and what the red thread is */
  backLabel: {
    head: 'Panel 5 · seen from behind',
    lines: ['One red thread joins every house.'],
  } as Label,
};

/**
 * ch2 · Panel 6, the procession (src: book: "soldiers and police officers walking right alongside moms and dads";
 * the signers of the letter walk with them). The Bayeux names the people over their heads; so does this: a name
 * stitched over each group as the procession passes (163.2 → 183.8).
 */
export const C_CH2 = {
  /** over the open doors at the west end, on "Where there's life" (163.16) */
  leave: 'HERE THEY COME OUT OF THEIR HOUSES',
  /** the groups' names, stitched over their heads (ch2-panel.ts sets the procession's order) */
  groups: {
    builders: 'PEOPLE WHO BUILD AI',
    elders: 'GRANDPARENTS',
    teachers: 'TEACHERS',
    children: 'CHILDREN',
    police: 'POLICE OFFICERS',
    soldiers: 'SOLDIERS',
    parents: 'MOTHERS AND FATHERS',
  },
};

// ============================================================== D · BRIDGE + PRAYER (builder D)

/**
 * THE MUSEUM LABELS (heroes/wl-label.ts, D's; every builder hangs one under its
 * panels). The words of each panel's label are SHARED (panels.*.label); these
 * are the card's own extra words. SETUP: labels are printed at load (reload to
 * see edits).
 */
export const LABEL_KIT = {
  /** the object line under a panel label's heading (a museum's "medium" line); WlLabel's default */
  medium: 'Wool and gilt thread on linen',
  /** the sampler's object line (prayer) */
  samplerMedium: 'Wool cross stitch on linen, in a glazed frame',
  /** the last panel's object line (E's ai and final, if wanted) */
  lastMedium: 'Wool, gilt thread and iron-gall ink on linen, on its frame',
  /** the foot of the museum's title board at the west end (A's intro): the gallery's own sign (No. 19, so gallery 19) */
  titleFoot: 'Gallery 19 · Please do not touch the embroidery',
};

/**
 * BRIDGE (Panel 7): the panel's captions are SHARED.panels.life's. In 9:16 three of them are stitched in two halves,
 * each half over its own group, split after these words (no new words).
 */
export const BRIDGE_COPY = {
  pubSplitAfter: 'PINT',
  /** 9:16: HERE THEY SPEAK UP, / WRITE AND VOTE (over the talkers, then the letter and the ballot) */
  speakSplitAfter: 'UP',
  /** 9:16: HERE IT FINDS THEM / DOING HUMAN THINGS (over the homework and the dance, then the old man and his cat) */
  findsSplitAfter: 'THEM',
};

// ============================================================== E · AI + FINAL + OUTRO (builder E)

/**
 * THE LAST PANEL's own small words (heroes/wl-frame.ts › wl-frame-plan.ts), besides SHARED.panels.last (the inked
 * caption, IT, the thesis, the IF, THE REST IS NOT STITCHED YET) and its label (ai: on the stand in front of the
 * frame, with LABEL_KIT.lastMedium). The designer's notes inked on the plan for the embroiderers, as real cartoons
 * carry colour keys (src: storyboard › INK MEANS NOT BUILT: ink is the plan, thread is what happened; the book's ask
 * is that nobody builds it): on screen from the ai section on, small, in the designer's quick capitals.
 */
export const E_FRAME = {
  notes: {
    /** beside the IF: its thread */
    if: 'GOLD',
    /** beside the thesis: its wool */
    thesis: 'WALNUT',
    /** beside IT, with a stroke to it: the plan's own instruction */
    it: 'DO NOT STITCH',
  },
};

/**
 * OUTRO (280.75–291.57): the end card, a printed card propped on the frame's work shelf among the tools, in front of
 * the unfinished panel and its gold IF, the sun over the sill (SHARED.endCard's words; ≥ 4.5 s to the last frame).
 * Shots: the needle resting beside the IF on "And win." (whispered); the sun clearing the sill; the card.
 */
export const E_OUTRO = {
  /** the card's lines top to bottom (keys of SHARED.endCard) */
  card: ['line1', 'line2', 'act', 'title', 'sub'] as const,
};
