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

// ============================================================== D · BR (builder D)

// ============================================================== E · FINAL + OUTRO (builder E)
