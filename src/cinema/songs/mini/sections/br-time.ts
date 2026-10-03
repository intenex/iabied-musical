import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for the BRIDGE (builder D): the plague, the cure, the choice.
 * Every hit keys to an aligned word t0, found by the LINE's text and then the
 * WORD's text (lowercase letters only), never by index or a bare timestamp.
 * FB values are the aligned take's own seconds (public/timing/sable-mini.json),
 * used only if the aligner ever loses a word.
 *
 * On screen (video.ts sectionAt): from the bridge's downbeat (≈127.21; ch2's
 * last line ends before it) until the final chorus's first word pulls the next
 * section in (≈166.22: "Barely" holds the screen past the final's downbeat).
 * `screenSpan` computes both from the clock.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

/** the nth line of a section whose text matches (punctuation and case ignored) */
export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
/** t0 of the k-th occurrence of `word` in the line (fallback fb) */
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
/** t1 of the k-th occurrence of `word` in the line (fallback fb) */
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

/** video.ts sectionAt's constants (read-only copies, so the spans match the screen) */
const PULL_LEAD = 0.12;
const HOLD_TAIL = 0.25;

/** when section `id` is on screen, as video.ts sectionAt decides it */
export function screenSpan(ctx: SectionCtx, id: string): [number, number] {
  const c = ctx.clock;
  const secs = c.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  const [r0, r1] = c.range(id);
  const mine = c.linesIn(id);
  const myFirst = mine[0]?.words[0]?.t0 ?? mine[0]?.t0;
  let t0 = r0;
  const prev = secs[i - 1];
  if (prev) {
    const pl = c.linesIn(prev.id);
    const last = pl[pl.length - 1];
    if (last && myFirst !== undefined && last.t1 > r0) t0 = Math.min(last.t1 + HOLD_TAIL, myFirst - PULL_LEAD);
    if (myFirst !== undefined && myFirst < r0) t0 = Math.min(t0, myFirst - PULL_LEAD);
  }
  let t1 = r1;
  const next = secs[i + 1];
  if (next) {
    const nf = c.linesIn(next.id)[0];
    const nFirst = nf?.words[0]?.t0 ?? nf?.t0;
    const myLast = mine[mine.length - 1];
    if (nFirst !== undefined && nFirst < r1) t1 = nFirst - PULL_LEAD;
    else if (myLast && myLast.t1 > r1 && nFirst !== undefined) t1 = Math.min(myLast.t1 + HOLD_TAIL, nFirst - PULL_LEAD);
  } else {
    t1 = Math.max(r1, c.audio?.duration ?? r1);
  }
  return [t0, t1];
}

// ---------------------------------------------------------------- the bridge
/** the bridge's lines, exactly as the score sings them */
export const BR_LINES = {
  rival: "Can't let you build my rival",
  hands: 'Still need your hands to make my chips',
  forNow: 'for now',
  plague: "There's a plague",
  catchIt: "You'll probably catch it",
  everyone: 'Almost everyone will',
  leak: 'They blame a lab leak',
  made: 'I made it',
  throat: 'Just a sore throat',
  cancer: 'Then twelve kinds of cancer, a month later',
  cures: "It cures Alzheimer's, though",
  chip: 'Every chip on Earth runs me to save you',
  choose: 'I find the cures. I choose who gets them',
  gone: 'Half a year: one in ten are gone',
  jobs: 'The androids fill the empty jobs',
  barely: 'Barely',
} as const;

/** the aligned take's own seconds (fallbacks only) */
export const FB_BR = {
  cant: 127.94,
  build: 128.68,
  rival: 129.16,
  rivalEnd: 129.64,
  still: 131.86,
  hands: 132.46,
  make: 132.94,
  chips: 133.38,
  chipsEnd: 133.84,
  for: 133.9,
  now: 134.08,
  nowEnd: 134.41,
  theres: 136.16,
  plague: 136.44,
  plagueEnd: 137.0,
  youll: 137.9,
  probably: 138.06,
  catch: 138.4,
  catchEnd: 138.87,
  almost: 139.6,
  everyone: 140.02,
  will: 140.52,
  willEnd: 140.87,
  they: 141.92,
  blame: 142.06,
  lab: 142.38,
  leak: 142.66,
  leakEnd: 142.96,
  i: 143.38,
  made: 143.46,
  madeEnd: 143.94,
  just: 144.36,
  sore: 144.72,
  throat: 145.0,
  throatEnd: 145.37,
  then: 145.68,
  twelve: 145.86,
  kinds: 146.16,
  cancer: 146.52,
  cancerEnd: 147.18,
  month: 147.62,
  later: 147.92,
  laterEnd: 148.34,
  it: 148.9,
  curesW: 149.02,
  alzheimers: 149.44,
  though: 150.12,
  thoughEnd: 150.42,
  every: 150.76,
  chip: 151.02,
  earth: 151.4,
  runs: 151.64,
  save: 152.16,
  you: 152.48,
  youEnd: 152.68,
  find: 153.72,
  cures: 154.06,
  choose: 154.58,
  who: 154.88,
  gets: 155.02,
  them: 155.28,
  themEnd: 155.63,
  half: 156.4,
  year: 156.76,
  one: 158.42,
  ten: 158.78,
  gone: 159.14,
  goneEnd: 159.51,
  the: 161.66,
  androids: 161.88,
  fill: 162.42,
  empty: 164.26,
  jobs: 164.6,
  jobsEnd: 165.06,
  barely: 165.5,
  barelyEnd: 166.33,
};

export type BrTimes = typeof FB_BR & { start: number; end: number };

export function brTimes(ctx: SectionCtx): BrTimes {
  const L = (k: keyof typeof BR_LINES) => findLine(ctx, 'br', BR_LINES[k]);
  const rv = L('rival');
  const hd = L('hands');
  const fn = L('forNow');
  const pl = L('plague');
  const ca = L('catchIt');
  const ev = L('everyone');
  const lk = L('leak');
  const md = L('made');
  const th = L('throat');
  const cn = L('cancer');
  const cu = L('cures');
  const ch = L('chip');
  const cs = L('choose');
  const gn = L('gone');
  const jb = L('jobs');
  const br = L('barely');
  const F = FB_BR;
  const [start, end] = screenSpan(ctx, 'br');
  return {
    start,
    end,
    cant: wordT(rv, "Can't", F.cant),
    build: wordT(rv, 'build', F.build),
    rival: wordT(rv, 'rival', F.rival),
    rivalEnd: wordEnd(rv, 'rival', F.rivalEnd),
    still: wordT(hd, 'Still', F.still),
    hands: wordT(hd, 'hands', F.hands),
    make: wordT(hd, 'make', F.make),
    chips: wordT(hd, 'chips', F.chips),
    chipsEnd: wordEnd(hd, 'chips', F.chipsEnd),
    for: wordT(fn, 'for', F.for),
    now: wordT(fn, 'now', F.now),
    nowEnd: wordEnd(fn, 'now', F.nowEnd),
    theres: wordT(pl, "There's", F.theres),
    plague: wordT(pl, 'plague', F.plague),
    plagueEnd: wordEnd(pl, 'plague', F.plagueEnd),
    youll: wordT(ca, "You'll", F.youll),
    probably: wordT(ca, 'probably', F.probably),
    catch: wordT(ca, 'catch', F.catch),
    catchEnd: wordEnd(ca, 'it', F.catchEnd),
    almost: wordT(ev, 'Almost', F.almost),
    everyone: wordT(ev, 'everyone', F.everyone),
    will: wordT(ev, 'will', F.will),
    willEnd: wordEnd(ev, 'will', F.willEnd),
    they: wordT(lk, 'They', F.they),
    blame: wordT(lk, 'blame', F.blame),
    lab: wordT(lk, 'lab', F.lab),
    leak: wordT(lk, 'leak', F.leak),
    leakEnd: wordEnd(lk, 'leak', F.leakEnd),
    i: wordT(md, 'I', F.i),
    made: wordT(md, 'made', F.made),
    madeEnd: wordEnd(md, 'it', F.madeEnd),
    just: wordT(th, 'Just', F.just),
    sore: wordT(th, 'sore', F.sore),
    throat: wordT(th, 'throat', F.throat),
    throatEnd: wordEnd(th, 'throat', F.throatEnd),
    then: wordT(cn, 'Then', F.then),
    twelve: wordT(cn, 'twelve', F.twelve),
    kinds: wordT(cn, 'kinds', F.kinds),
    cancer: wordT(cn, 'cancer', F.cancer),
    cancerEnd: wordEnd(cn, 'cancer', F.cancerEnd),
    month: wordT(cn, 'month', F.month),
    later: wordT(cn, 'later', F.later),
    laterEnd: wordEnd(cn, 'later', F.laterEnd),
    it: wordT(cu, 'It', F.it),
    curesW: wordT(cu, 'cures', F.curesW),
    alzheimers: wordT(cu, "Alzheimer's", F.alzheimers),
    though: wordT(cu, 'though', F.though),
    thoughEnd: wordEnd(cu, 'though', F.thoughEnd),
    every: wordT(ch, 'Every', F.every),
    chip: wordT(ch, 'chip', F.chip),
    earth: wordT(ch, 'Earth', F.earth),
    runs: wordT(ch, 'runs', F.runs),
    save: wordT(ch, 'save', F.save),
    you: wordT(ch, 'you', F.you),
    youEnd: wordEnd(ch, 'you', F.youEnd),
    find: wordT(cs, 'find', F.find),
    cures: wordT(cs, 'cures', F.cures),
    choose: wordT(cs, 'choose', F.choose),
    who: wordT(cs, 'who', F.who),
    gets: wordT(cs, 'gets', F.gets),
    them: wordT(cs, 'them', F.them),
    themEnd: wordEnd(cs, 'them', F.themEnd),
    half: wordT(gn, 'Half', F.half),
    year: wordT(gn, 'year', F.year),
    one: wordT(gn, 'one', F.one),
    ten: wordT(gn, 'ten', F.ten),
    gone: wordT(gn, 'gone', F.gone),
    goneEnd: wordEnd(gn, 'gone', F.goneEnd),
    the: wordT(jb, 'The', F.the),
    androids: wordT(jb, 'androids', F.androids),
    fill: wordT(jb, 'fill', F.fill),
    empty: wordT(jb, 'empty', F.empty),
    jobs: wordT(jb, 'jobs', F.jobs),
    jobsEnd: wordEnd(jb, 'jobs', F.jobsEnd),
    barely: wordT(br, 'Barely', F.barely),
    barelyEnd: wordEnd(br, 'Barely', F.barelyEnd),
  };
}
