import type { SectionCtx } from '../../../song.ts';

/**
 * V3 + TODAY + BRIDGE word times (builder D). Every hit keys to an aligned word, found by the LINE's text and
 * then the WORD's text (letters only, case ignored; the k-th match when a word repeats in the line), never by
 * index or a bare timestamp. FB values are the take's own seconds (public/timing/i-dont-want-to-be-alarmist.json,
 * aligned on Suno's m4a), used only if the aligner loses a word.
 *
 * V3 (on screen ≈116.35–134.62; ch2's "words" holds the screen until just before "When"):
 *   L1 "When Chernobyl blew, the town held weddings while the fallout fell outside"
 *        When 116.80 · Chernobyl 117.24 · blew 117.82 · town 118.22 · weddings 118.82 · fallout 119.44 · outside 120.04–120.55
 *   L2 "Who read the radiation right? "Highly emotional!" Brushed aside"
 *        Who 120.86 · radiation 121.40 · right 122.02 · Highly 122.28 · emotional 122.62 · Brushed 123.32 · aside 123.64–124.15
 *   L3 "And the godfather of AI says "at least ten percent" on air"
 *        And 124.44 · godfather 124.68 · AI 125.46 · at 126.06 · least 126.18 · ten 126.46 · percent 126.78 · air 127.32–127.55
 *   L4 "But his honest guess is more than half, he's said so, fair and square"
 *        But 128.02 · honest 128.30 · more 129.08 · half 129.42 · said 129.94 · fair 130.54 · square 131.06–131.40
 *   L5 (barbershop) "(He rounds it down 'cause others say it's less!)"
 *        He 132.32 · rounds 132.48 · down 132.92 · others 133.42 · less 134.10–134.37
 * TODAY (on screen ≈134.62–146.68):
 *   T1 "Today a test AI broke out and hacked a firm to cheat"
 *        Today 135.80 · test 136.22 · AI 136.72 · broke 137.46 · hacked 138.18 · firm 138.64 · cheat 139.14–139.48
 *   T2 "And its makers paused for two whole weeks."   makers 140.24 · paused 140.76 · two 141.72 · weeks 142.32–142.91
 *   T3 "Well, isn't that sweet!"                        Well 144.36 · isn't 145.30 · sweet 145.76–146.07
 * BRIDGE (on screen 146.68–173.98, solo piano, then stop-time):
 *   B1 "It's hard to make a man understand a thing"     It's 148.50 · hard 148.70 · man 149.84 · understand 150.64 · thing 151.46–151.86
 *   B2 "When his salary depends on not understanding"   When 152.64 · salary 153.06 · depends 153.58 · not 154.40 · understanding 154.66–155.74
 *   B3 "And harder still when he builds AI, and it's his dream"   And 156.40 · builds 157.74 · AI 158.08 · dream 159.22–159.56
 *   B4 "To cure the sick, to reach the stars, to see what we could be"
 *        cure 160.44 · sick 160.96 · reach 161.44 · stars 161.82 · see 162.84 · be 163.58–163.99
 *   B5 "We learn from sinking ships, we build more lifeboats, that's the deal"
 *        We 164.56 · sinking 165.30 · ships 165.76 · build 166.34 · lifeboats 166.80 · deal 168.46–168.81
 *   B6 "But with AI, there's no second ship."            But 170.16 · AI 170.48 · no 171.72 · second 171.90 · ship 172.28–172.53
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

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

export const LINES = {
  L1: 'When Chernobyl blew, the town held weddings while the fallout fell outside',
  L2: 'Who read the radiation right? "Highly emotional!" Brushed aside',
  L3: 'And the godfather of AI says "at least ten percent" on air',
  L4: "But his honest guess is more than half, he's said so, fair and square",
  L5: "(He rounds it down 'cause others say it's less!)",
  T1: 'Today a test AI broke out and hacked a firm to cheat',
  T2: 'And its makers paused for two whole weeks.',
  T3: "Well, isn't that sweet!",
  B1: "It's hard to make a man understand a thing",
  B2: 'When his salary depends on not understanding',
  B3: "And harder still when he builds AI, and it's his dream",
  B4: 'To cure the sick, to reach the stars, to see what we could be',
  B5: "We learn from sinking ships, we build more lifeboats, that's the deal",
  B6: "But with AI, there's no second ship.",
};

/** the take's own seconds, used only if the aligner loses a word */
export const FB = {
  v3On: 116.35, todayOn: 134.62, bridgeOn: 146.68, finalOn: 173.98,
  when: 116.8, chernobyl: 117.24, blew: 117.82, town: 118.22, weddings: 118.82, fallout: 119.44, outside: 120.04, outsideEnd: 120.55,
  who: 120.86, radiation: 121.4, right: 122.02, highly: 122.28, emotional: 122.62, emotionalEnd: 123.22, brushed: 123.32, aside: 123.64, asideEnd: 124.15,
  and3: 124.44, godfather: 124.68, ai3: 125.46, at: 126.06, least: 126.18, ten: 126.46, percent: 126.78, air: 127.32, airEnd: 127.55,
  but4: 128.02, honest: 128.3, more: 129.08, half: 129.42, said: 129.94, fair: 130.54, square: 131.06, squareEnd: 131.4,
  he5: 132.32, rounds: 132.48, down: 132.92, others: 133.42, less: 134.1, lessEnd: 134.37,
  today: 135.8, test: 136.22, aiT: 136.72, broke: 137.46, hacked: 138.18, firm: 138.64, cheat: 139.14, cheatEnd: 139.48,
  makers: 140.24, paused: 140.76, two: 141.72, weeks: 142.32, weeksEnd: 142.91,
  well: 144.36, isnt: 145.3, sweet: 145.76, sweetEnd: 146.07,
  its: 148.5, hard: 148.7, man: 149.84, understand: 150.64, thing: 151.46, thingEnd: 151.86,
  when2: 152.64, salary: 153.06, depends: 153.58, not: 154.4, understanding: 154.66, understandingEnd: 155.74,
  and6: 156.4, builds: 157.74, aiB: 158.08, dream: 159.22, dreamEnd: 159.56,
  to7: 160.3, cure: 160.44, sick: 160.96, reach: 161.44, stars: 161.82, see: 162.84, be: 163.58, beEnd: 163.99,
  we8: 164.56, sinking: 165.3, ships: 165.76, build: 166.34, lifeboats: 166.8, deal: 168.46, dealEnd: 168.81,
  but9: 170.16, aiS: 170.48, no: 171.72, second: 171.9, ship: 172.28, shipEnd: 172.53,
};

/** when section `id` takes the screen (video.ts's sectionAt: a pull-in or a hold-back moves it off the downbeat) */
function onScreen(ctx: SectionCtx, id: string, fb: number) {
  const c = ctx.clock;
  const secs = c.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  if (i < 0) return fb;
  const start = c.T(secs[i].bar);
  const first = c.linesIn(id)[0];
  const prev = secs[i - 1];
  if (first && first.t0 < start) return first.t0 - 0.12;
  if (prev && first) {
    const pl = c.linesIn(prev.id);
    const last = pl[pl.length - 1];
    if (last && last.t1 > start) return Math.min(last.t1 + 0.25, first.t0 - 0.12);
  }
  return start;
}

/** every time v3, today and the bridge key to, from the aligned words */
export function dTimes(ctx: SectionCtx) {
  const F = FB;
  const L = (k: keyof typeof LINES, id: string) => findLine(ctx, id, LINES[k]);
  const l1 = L('L1', 'v3'), l2 = L('L2', 'v3'), l3 = L('L3', 'v3'), l4 = L('L4', 'v3'), l5 = L('L5', 'v3');
  const t1 = L('T1', 'today'), t2 = L('T2', 'today'), t3 = L('T3', 'today');
  const b1 = L('B1', 'bridge'), b2 = L('B2', 'bridge'), b3 = L('B3', 'bridge'), b4 = L('B4', 'bridge'), b5 = L('B5', 'bridge'), b6 = L('B6', 'bridge');
  return {
    v3On: onScreen(ctx, 'v3', F.v3On),
    todayOn: onScreen(ctx, 'today', F.todayOn),
    bridgeOn: onScreen(ctx, 'bridge', F.bridgeOn),
    finalOn: onScreen(ctx, 'final', F.finalOn),
    // v3
    when: wordT(l1, 'When', F.when),
    chernobyl: wordT(l1, 'Chernobyl', F.chernobyl),
    blew: wordT(l1, 'blew', F.blew),
    town: wordT(l1, 'town', F.town),
    weddings: wordT(l1, 'weddings', F.weddings),
    fallout: wordT(l1, 'fallout', F.fallout),
    outside: wordT(l1, 'outside', F.outside),
    outsideEnd: wordEnd(l1, 'outside', F.outsideEnd),
    who: wordT(l2, 'Who', F.who),
    radiation: wordT(l2, 'radiation', F.radiation),
    right: wordT(l2, 'right', F.right),
    highly: wordT(l2, 'Highly', F.highly),
    emotional: wordT(l2, 'emotional', F.emotional),
    emotionalEnd: wordEnd(l2, 'emotional', F.emotionalEnd),
    brushed: wordT(l2, 'Brushed', F.brushed),
    aside: wordT(l2, 'aside', F.aside),
    asideEnd: wordEnd(l2, 'aside', F.asideEnd),
    and3: wordT(l3, 'And', F.and3),
    godfather: wordT(l3, 'godfather', F.godfather),
    ai3: wordT(l3, 'AI', F.ai3),
    at: wordT(l3, 'at', F.at),
    least: wordT(l3, 'least', F.least),
    ten: wordT(l3, 'ten', F.ten),
    percent: wordT(l3, 'percent', F.percent),
    air: wordT(l3, 'air', F.air),
    airEnd: wordEnd(l3, 'air', F.airEnd),
    but4: wordT(l4, 'But', F.but4),
    honest: wordT(l4, 'honest', F.honest),
    more: wordT(l4, 'more', F.more),
    half: wordT(l4, 'half', F.half),
    said: wordT(l4, 'said', F.said),
    fair: wordT(l4, 'fair', F.fair),
    square: wordT(l4, 'square', F.square),
    squareEnd: wordEnd(l4, 'square', F.squareEnd),
    he5: wordT(l5, 'He', F.he5),
    rounds: wordT(l5, 'rounds', F.rounds),
    down: wordT(l5, 'down', F.down),
    others: wordT(l5, 'others', F.others),
    less: wordT(l5, 'less', F.less),
    lessEnd: wordEnd(l5, 'less', F.lessEnd),
    // today
    today: wordT(t1, 'Today', F.today),
    test: wordT(t1, 'test', F.test),
    aiT: wordT(t1, 'AI', F.aiT),
    broke: wordT(t1, 'broke', F.broke),
    hacked: wordT(t1, 'hacked', F.hacked),
    firm: wordT(t1, 'firm', F.firm),
    cheat: wordT(t1, 'cheat', F.cheat),
    cheatEnd: wordEnd(t1, 'cheat', F.cheatEnd),
    makers: wordT(t2, 'makers', F.makers),
    paused: wordT(t2, 'paused', F.paused),
    two: wordT(t2, 'two', F.two),
    weeks: wordT(t2, 'weeks', F.weeks),
    weeksEnd: wordEnd(t2, 'weeks', F.weeksEnd),
    well: wordT(t3, 'Well', F.well),
    isnt: wordT(t3, "isn't", F.isnt),
    sweet: wordT(t3, 'sweet', F.sweet),
    sweetEnd: wordEnd(t3, 'sweet', F.sweetEnd),
    // bridge
    its: wordT(b1, "It's", F.its),
    hard: wordT(b1, 'hard', F.hard),
    man: wordT(b1, 'man', F.man),
    understand: wordT(b1, 'understand', F.understand),
    thing: wordT(b1, 'thing', F.thing),
    thingEnd: wordEnd(b1, 'thing', F.thingEnd),
    when2: wordT(b2, 'When', F.when2),
    salary: wordT(b2, 'salary', F.salary),
    depends: wordT(b2, 'depends', F.depends),
    not: wordT(b2, 'not', F.not),
    understanding: wordT(b2, 'understanding', F.understanding),
    understandingEnd: wordEnd(b2, 'understanding', F.understandingEnd),
    and6: wordT(b3, 'And', F.and6),
    builds: wordT(b3, 'builds', F.builds),
    aiB: wordT(b3, 'AI', F.aiB),
    dream: wordT(b3, 'dream', F.dream),
    dreamEnd: wordEnd(b3, 'dream', F.dreamEnd),
    to7: wordT(b4, 'To', F.to7),
    cure: wordT(b4, 'cure', F.cure),
    sick: wordT(b4, 'sick', F.sick),
    reach: wordT(b4, 'reach', F.reach),
    stars: wordT(b4, 'stars', F.stars),
    see: wordT(b4, 'see', F.see),
    be: wordT(b4, 'be', F.be),
    beEnd: wordEnd(b4, 'be', F.beEnd),
    we8: wordT(b5, 'We', F.we8),
    sinking: wordT(b5, 'sinking', F.sinking),
    ships: wordT(b5, 'ships', F.ships),
    build: wordT(b5, 'build', F.build),
    lifeboats: wordT(b5, 'lifeboats', F.lifeboats),
    deal: wordT(b5, 'deal', F.deal),
    dealEnd: wordEnd(b5, 'deal', F.dealEnd),
    but9: wordT(b6, 'But', F.but9),
    aiS: wordT(b6, 'AI', F.aiS),
    no: wordT(b6, 'no', F.no),
    second: wordT(b6, 'second', F.second),
    ship: wordT(b6, 'ship', F.ship),
    shipEnd: wordEnd(b6, 'ship', F.shipEnd),
  };
}
export type DTimes = ReturnType<typeof dTimes>;
