import type { SectionCtx } from '../../../song.ts';

/**
 * ALCH + ROCKET word times (builder D). Every hit keys to an aligned word, found by the LINE's text and then the
 * WORD's text (letters only, case ignored; the k-th match when a word repeats in the line), never by index or a
 * bare timestamp. FB values are the aligned take's own seconds (public/timing/lead-into-gold.json), used only if
 * the aligner loses a word. Bar lines (downbeats) come from the clock's beat map, never typed in.
 *
 * ALCH (123.10–147.49; the sister spoken, then the brother as today's AI bosses, then the sister sung):
 *   A1 "Five hundred years later, the alchemists aren't making gold."  Five 123.44 · later 124.30 · alchemists 125.74 · gold 126.82–127.23
 *   A2 "They're making minds."                                           They're 127.24 · minds 127.74–128.34
 *   A3 "Listen to how they talk."                                        Listen 129.54 · talk 130.28–130.62
 *   A4 "We'll make it love the truth, and then it's bound to love us too!"
 *                                                                        love 132.66 · truth 133.02 · bound 134.52 · too 135.50–135.73
 *   A5 "We'll design its every wish!"                                    design 136.78 · wish 137.80–138.10
 *   A6 "It'll just obey!"                                                obey 138.98–139.49
 *   A7 "We'll get the AI to fix the AI for you!"                         AI 140.62 · fix 141.88 · AI(2) 142.36 · you 143.12–143.31
 *   A8 "Those aren't blueprints. Those are wishes."                      blueprints 144.98–145.73 · Those(2) 146.28 · wishes 146.66–147.26
 * ROCKET (147.49–173.55; the sister as the mother, the brother as the engineer, the sister spoken):
 *   R1 "My children are on that rocket! Tell me why it won't explode!"  children 148.08 · rocket 149.10 · Tell 149.82 · explode 150.66–151.57
 *   R2 "Relax! It won't! We didn't design it to!"                       Relax 152.00 · won't 153.20 · design 154.22 · to 154.78–155.04
 *   R3 "Rockets blow up all the time when no one wants them to! Show me how you know!"
 *                                                                        Rockets 155.18 · blow 155.72 · time 156.42 · wants 157.36 · Show 158.04 · know 158.64–158.91
 *   R4 "Can't know until we launch it! But the experts say the risk's just ten or twenty percent!"
 *                                                                        launch 160.00 · experts 161.14 · ten 162.40 · twenty 162.84 · percent 163.16–163.57
 *   R5 "Ten or twenty percent?!"                                         Ten 163.70 · percent 164.56–165.21
 *   R6 "Only crazy people say it's more!"                                crazy 165.48 · more 166.80–167.12
 *   R7 "That's how they talk about the AI." (spoken)                     talk 168.32 · AI 169.02–169.44
 *   R8 "And the rocket is all of us." (spoken)                           rocket 170.92 · all 172.18 · us 172.44–172.75
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  voice?: string;
  words: { text: string; t0: number; t1: number }[];
}

/** the nth line of section `id` whose text matches `text` (punctuation and case ignored) */
export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

export const ALCH_LINES = {
  A1: "Five hundred years later, the alchemists aren't making gold.",
  A2: "They're making minds.",
  A3: 'Listen to how they talk.',
  A4: "\"We'll make it love the truth, and then it's bound to love us too!\"",
  A5: "\"We'll design its every wish!\"",
  A6: "\"It'll just obey!\"",
  A7: "\"We'll get the AI to fix the AI for you!\"",
  A8: "Those aren't blueprints. Those are wishes.",
};
export const ROCKET_LINES = {
  R1: "My children are on that rocket! Tell me why it won't explode!",
  R2: "Relax! It won't! We didn't design it to!",
  R3: 'Rockets blow up all the time when no one wants them to! Show me how you know!',
  R4: "Can't know until we launch it! But the experts say the risk's just ten or twenty percent!",
  R5: 'Ten or twenty percent?!',
  R6: "Only crazy people say it's more!",
  R7: "That's how they talk about the AI.",
  R8: 'And the rocket is all of us.',
};

/** the take's own seconds, used only if the aligner loses a word */
export const FB = {
  alchStart: 123.1,
  five: 123.44, later: 124.3, alchemists: 125.74, gold: 126.82, goldEnd: 127.23,
  theyre: 127.24, minds: 127.74, mindsEnd: 128.34,
  listen: 129.54, talk: 130.28, talkEnd: 130.62,
  s1: 132.14, love: 132.66, truth: 133.02, bound: 134.52, love2: 135.08, too: 135.5, tooEnd: 135.73,
  s2: 136.62, design: 136.78, wish: 137.8, wishEnd: 138.1,
  s3: 138.5, obey: 138.98, obeyEnd: 139.49,
  s4: 140.1, ai: 140.62, fix: 141.88, ai2: 142.36, you: 143.12, youEnd: 143.31,
  those: 144.46, blueprints: 144.98, blueprintsEnd: 145.73, those2: 146.28, wishes: 146.66, wishesEnd: 147.26,
  rocketStart: 147.49,
  my: 147.82, children: 148.08, rocket: 149.1, tell: 149.82, explode: 150.66, explodeEnd: 151.57,
  relax: 152.0, wont: 153.2, design2: 154.22, to: 154.78, toEnd: 155.04,
  rockets: 155.18, blow: 155.72, time: 156.42, wants: 157.36, show: 158.04, know: 158.64, knowEnd: 158.91,
  cant: 159.04, launch: 160.0, experts: 161.14, risks: 161.82, ten: 162.4, twenty: 162.84, percent: 163.16, percentEnd: 163.57,
  ten2: 163.7, percent2: 164.56, percent2End: 165.21,
  only: 165.22, crazy: 165.48, more: 166.8, moreEnd: 167.12,
  thats: 167.78, talk2: 168.32, ai3: 169.02, ai3End: 169.44,
  and: 170.7, rocket2: 170.92, all: 172.18, us: 172.44, usEnd: 172.75,
  finalStart: 173.55,
};

/** every time the bridge keys to, from the aligned words (one object for both sections) */
export function bridgeTimes(ctx: SectionCtx) {
  const F = FB;
  const a1 = findLine(ctx, 'alch', ALCH_LINES.A1);
  const a2 = findLine(ctx, 'alch', ALCH_LINES.A2);
  const a3 = findLine(ctx, 'alch', ALCH_LINES.A3);
  const a4 = findLine(ctx, 'alch', ALCH_LINES.A4);
  const a5 = findLine(ctx, 'alch', ALCH_LINES.A5);
  const a6 = findLine(ctx, 'alch', ALCH_LINES.A6);
  const a7 = findLine(ctx, 'alch', ALCH_LINES.A7);
  const a8 = findLine(ctx, 'alch', ALCH_LINES.A8);
  const r1 = findLine(ctx, 'rocket', ROCKET_LINES.R1);
  const r2 = findLine(ctx, 'rocket', ROCKET_LINES.R2);
  const r3 = findLine(ctx, 'rocket', ROCKET_LINES.R3);
  const r4 = findLine(ctx, 'rocket', ROCKET_LINES.R4);
  const r5 = findLine(ctx, 'rocket', ROCKET_LINES.R5);
  const r6 = findLine(ctx, 'rocket', ROCKET_LINES.R6);
  const r7 = findLine(ctx, 'rocket', ROCKET_LINES.R7);
  const r8 = findLine(ctx, 'rocket', ROCKET_LINES.R8);
  const [alchStart] = ctx.clock.range('alch');
  const [rocketStart, rocketEnd] = ctx.clock.range('rocket');
  // the bar lines (downbeats) in the bridge, from the clock's beat map
  const m = ctx.clock.map;
  const bpb = ctx.clock.score.beatsPerBar ?? 4;
  const bars: number[] = [];
  const b0 = Math.ceil(m.timeToBeat(alchStart - 0.05) / bpb) * bpb;
  for (let b = b0; ; b += bpb) {
    const t = m.beatToTime(b);
    if (t > rocketEnd + 2) break;
    bars.push(t);
  }
  return {
    alchStart: alchStart ?? F.alchStart,
    rocketStart: rocketStart ?? F.rocketStart,
    rocketEnd: rocketEnd ?? F.finalStart,
    bars,
    // alch
    five: wordT(a1, 'Five', F.five),
    later: wordT(a1, 'later', F.later),
    alchemists: wordT(a1, 'alchemists', F.alchemists),
    gold: wordT(a1, 'gold', F.gold),
    goldEnd: wordEnd(a1, 'gold', F.goldEnd),
    theyre: wordT(a2, "They're", F.theyre),
    minds: wordT(a2, 'minds', F.minds),
    mindsEnd: wordEnd(a2, 'minds', F.mindsEnd),
    listen: wordT(a3, 'Listen', F.listen),
    talk: wordT(a3, 'talk', F.talk),
    talkEnd: wordEnd(a3, 'talk', F.talkEnd),
    s1: a4?.t0 ?? F.s1,
    love: wordT(a4, 'love', F.love),
    truth: wordT(a4, 'truth', F.truth),
    bound: wordT(a4, 'bound', F.bound),
    love2: wordT(a4, 'love', F.love2, 1),
    too: wordT(a4, 'too', F.too),
    tooEnd: wordEnd(a4, 'too', F.tooEnd),
    s2: a5?.t0 ?? F.s2,
    design: wordT(a5, 'design', F.design),
    wish: wordT(a5, 'wish', F.wish),
    wishEnd: wordEnd(a5, 'wish', F.wishEnd),
    s3: a6?.t0 ?? F.s3,
    obey: wordT(a6, 'obey', F.obey),
    obeyEnd: wordEnd(a6, 'obey', F.obeyEnd),
    s4: a7?.t0 ?? F.s4,
    ai: wordT(a7, 'AI', F.ai),
    fix: wordT(a7, 'fix', F.fix),
    ai2: wordT(a7, 'AI', F.ai2, 1),
    you: wordT(a7, 'you', F.you),
    youEnd: wordEnd(a7, 'you', F.youEnd),
    those: a8?.t0 ?? F.those,
    blueprints: wordT(a8, 'blueprints', F.blueprints),
    blueprintsEnd: wordEnd(a8, 'blueprints', F.blueprintsEnd),
    those2: wordT(a8, 'Those', F.those2, 1),
    wishes: wordT(a8, 'wishes', F.wishes),
    wishesEnd: wordEnd(a8, 'wishes', F.wishesEnd),
    // rocket
    my: r1?.t0 ?? F.my,
    children: wordT(r1, 'children', F.children),
    rocket: wordT(r1, 'rocket', F.rocket),
    tell: wordT(r1, 'Tell', F.tell),
    explode: wordT(r1, 'explode', F.explode),
    explodeEnd: wordEnd(r1, 'explode', F.explodeEnd),
    relax: wordT(r2, 'Relax', F.relax),
    wont: wordT(r2, "won't", F.wont),
    design2: wordT(r2, 'design', F.design2),
    to: wordT(r2, 'to', F.to),
    toEnd: wordEnd(r2, 'to', F.toEnd),
    rockets: wordT(r3, 'Rockets', F.rockets),
    blow: wordT(r3, 'blow', F.blow),
    time: wordT(r3, 'time', F.time),
    wants: wordT(r3, 'wants', F.wants),
    show: wordT(r3, 'Show', F.show),
    know: wordT(r3, 'know', F.know),
    knowEnd: wordEnd(r3, 'know', F.knowEnd),
    cant: r4?.t0 ?? F.cant,
    launch: wordT(r4, 'launch', F.launch),
    experts: wordT(r4, 'experts', F.experts),
    risks: wordT(r4, "risk's", F.risks),
    ten: wordT(r4, 'ten', F.ten),
    twenty: wordT(r4, 'twenty', F.twenty),
    percent: wordT(r4, 'percent', F.percent),
    percentEnd: wordEnd(r4, 'percent', F.percentEnd),
    ten2: r5?.t0 ?? F.ten2,
    percent2: wordT(r5, 'percent', F.percent2),
    percent2End: wordEnd(r5, 'percent', F.percent2End),
    only: r6?.t0 ?? F.only,
    crazy: wordT(r6, 'crazy', F.crazy),
    more: wordT(r6, 'more', F.more),
    moreEnd: wordEnd(r6, 'more', F.moreEnd),
    thats: r7?.t0 ?? F.thats,
    talk2: wordT(r7, 'talk', F.talk2),
    ai3: wordT(r7, 'AI', F.ai3),
    ai3End: wordEnd(r7, 'AI', F.ai3End),
    and: r8?.t0 ?? F.and,
    rocket2: wordT(r8, 'rocket', F.rocket2),
    all: wordT(r8, 'all', F.all),
    us: wordT(r8, 'us', F.us),
    usEnd: wordEnd(r8, 'us', F.usEnd),
  };
}
export type BridgeTimes = ReturnType<typeof bridgeTimes>;

/** the bar line nearest t (from the beat map); falls back to t */
export function barNear(T: BridgeTimes, t: number) {
  let best = t, d = Infinity;
  for (const b of T.bars) if (Math.abs(b - t) < d) (d = Math.abs(b - t)), (best = b);
  return best;
}
