import type { SectionCtx } from '../../../song.ts';
import type { TimedLine } from '../../../../score/timemap.ts';

/**
 * CHORUS WORD TIMES (builder C): every hit in ch1/ch2/ch3 resolves here, by
 * lyric TEXT (lines matched by their words, repeated lines picked by order),
 * never by bare timestamps. The FB_* numbers are only safety nets for a word
 * the aligner lost: seconds after the chorus's own downbeat.
 *
 * "AND YET!" repeats inside each chorus: ayN below is the Nth sung "AND".
 */

const norm = (s: string) => s.toLowerCase().replace(/[^a-z' ]/g, '').replace(/'/g, '').replace(/\s+/g, ' ').trim();

/** t0 of the k-th word in line l whose text starts with `word` (fb if missing) */
export function wt(l: TimedLine | undefined, word: string, fb: number, k = 0) {
  if (!l) return fb;
  const m = l.words.filter((w) => norm(w.text).startsWith(word));
  return m[k]?.t0 ?? fb;
}
/** t1 (end) of that word */
export function wt1(l: TimedLine | undefined, word: string, fb: number, k = 0) {
  if (!l) return fb;
  const m = l.words.filter((w) => norm(w.text).startsWith(word));
  return m[k]?.t1 ?? fb;
}

function linesOf(ctx: SectionCtx) {
  const ls = ctx.clock.linesIn(ctx.id).slice().sort((a, b) => (a.words[0]?.t0 ?? a.t0) - (b.words[0]?.t0 ?? b.t0));
  const all = (txt: string) => ls.filter((l) => norm(l.text).startsWith(txt));
  return { ls, all, one: (txt: string, k = 0) => all(txt)[k] };
}

// ---------------------------------------------------------------- fallbacks (s after the chorus downbeat)
/** ch1 (downbeat 68.80) */
export const FB1 = { ay1: 1.0, claws: 1.84, shell: 2.52, poison: 3.16, ay2: 3.6, tamed: 4.48, fire: 6.48, farms: 7.12, done: 8.02, yet: 8.22, walked: 8.96, moon: 9.68, rocket: 10.12, blood: 10.92, ay3: 11.3, echo1: 12.3, echo2: 13.46, end: 20.46 };
/** ch2 (downbeat 112.30) */
export const FB2 = { ay1: 1.02, claws: 1.95, shell: 2.63, poison: 3.27, ay2: 3.71, tamed: 4.38, fire: 6.36, farms: 7.02, done: 8.0, walked: 8.9, moon: 9.63, blood: 10.9, ay3: 11.22, end: 11.7 };
/** ch3 (downbeat 153.32) */
export const FB3 = { now: 0.84, gods: 1.26, laugh: 1.8, machine: 3.02, chatbot: 3.86, ayA: 4.68, hands: 6.1, ayB: 6.38, decades: 7.06, bubble: 8.34, bet: 9.0, ayC: 9.36, ay: 11.2, end: 20.54 };

export interface T1 {
  start: number;
  end: number;
  ay1: number;
  claws: number;
  shell: number;
  poison: number;
  ay2: number;
  tamed: number;
  fire: number;
  farms: number;
  done: number;
  yet: number;
  walked: number;
  moon: number;
  rocket: number;
  blood: number;
  ay3: number;
  echo1: number;
  echo2: number;
}

export function times1(ctx: SectionCtx): T1 {
  const [s0, end] = ctx.clock.range(ctx.id);
  const { one } = linesOf(ctx);
  const a1 = one('and yet');
  const list = one('no claws');
  const tamed = one('tamed the fire');
  const walk = one('walked on the moon');
  const a3 = one('and yet', 1);
  // the backing echo "(And yet, and yet)": its two "yet"s
  const echo = ctx.clock.linesIn(ctx.id).find((l) => l.voice === 'backing');
  const F = FB1;
  return {
    start: s0,
    end,
    ay1: wt(a1, 'and', s0 + F.ay1),
    claws: wt(list, 'claws', s0 + F.claws),
    shell: wt(list, 'shell', s0 + F.shell),
    poison: wt(list, 'poison', s0 + F.poison),
    ay2: wt(list, 'and', s0 + F.ay2),
    tamed: wt(tamed, 'tamed', s0 + F.tamed),
    fire: wt(tamed, 'fire', s0 + F.fire),
    farms: wt(tamed, 'farms', s0 + F.farms),
    done: wt(tamed, 'done', s0 + F.done),
    yet: wt(tamed, 'yet', s0 + F.yet),
    walked: wt(walk, 'walked', s0 + F.walked),
    moon: wt(walk, 'moon', s0 + F.moon),
    rocket: wt(walk, 'rocket', s0 + F.rocket),
    blood: wt(walk, 'blood', s0 + F.blood),
    ay3: wt(a3, 'and', s0 + F.ay3),
    echo1: wt(echo, 'yet', s0 + F.echo1, 0),
    echo2: wt(echo, 'yet', s0 + F.echo2, 1),
  };
}

export interface T2 {
  start: number;
  end: number;
  ay1: number;
  claws: number;
  shell: number;
  poison: number;
  ay2: number;
  tamed: number;
  fire: number;
  farms: number;
  done: number;
  walked: number;
  moon: number;
  blood: number;
  ay3: number;
}

export function times2(ctx: SectionCtx): T2 {
  const [s0, end] = ctx.clock.range(ctx.id);
  const { one } = linesOf(ctx);
  const a1 = one('and yet');
  const list = one('no claws');
  const tamed = one('tamed the fire');
  const walk = one('walked on the moon');
  const a3 = one('and yet', 1);
  const F = FB2;
  return {
    start: s0,
    end,
    ay1: wt(a1, 'and', s0 + F.ay1),
    claws: wt(list, 'claws', s0 + F.claws),
    shell: wt(list, 'shell', s0 + F.shell),
    poison: wt(list, 'poison', s0 + F.poison),
    ay2: wt(list, 'and', s0 + F.ay2),
    tamed: wt(tamed, 'tamed', s0 + F.tamed),
    fire: wt(tamed, 'fire', s0 + F.fire),
    farms: wt(tamed, 'farms', s0 + F.farms),
    done: wt(tamed, 'done', s0 + F.done),
    walked: wt(walk, 'walked', s0 + F.walked),
    moon: wt(walk, 'moon', s0 + F.moon),
    blood: wt(walk, 'blood', s0 + F.blood),
    ay3: wt(a3, 'and', s0 + F.ay3),
  };
}

export interface T3 {
  start: number;
  end: number;
  now: number;
  gods: number;
  laugh: number;
  machine: number;
  machineEnd: number;
  chatbot: number;
  ayA: number;
  draw: number;
  hands: number;
  ayB: number;
  decades: number;
  bubble: number;
  bet: number;
  ayC: number;
  ay: number;
  ayEnd: number;
}

export function times3(ctx: SectionCtx): T3 {
  const [s0, end] = ctx.clock.range(ctx.id);
  const { one } = linesOf(ctx);
  const lead = one('now were the gods');
  const chat = one('its just a chatbot');
  const hands = one('it cant even draw hands');
  const dec = one('its decades away');
  const big = one('and yet');
  const F = FB3;
  return {
    start: s0,
    end,
    now: wt(lead, 'now', s0 + F.now),
    gods: wt(lead, 'gods', s0 + F.gods),
    laugh: wt(lead, 'laugh', s0 + F.laugh),
    machine: wt(lead, 'machines', s0 + F.machine),
    machineEnd: wt1(lead, 'machines', s0 + F.machine + 0.48),
    chatbot: wt(chat, 'chatbot', s0 + F.chatbot),
    ayA: wt(chat, 'and', s0 + F.ayA),
    draw: wt(hands, 'draw', s0 + F.hands - 0.34),
    hands: wt(hands, 'hands', s0 + F.hands),
    ayB: wt(hands, 'and', s0 + F.ayB),
    decades: wt(dec, 'decades', s0 + F.decades),
    bubble: wt(dec, 'bubble', s0 + F.bubble),
    bet: wt(dec, 'bet', s0 + F.bet),
    ayC: wt(dec, 'and', s0 + F.ayC),
    ay: wt(big, 'and', s0 + F.ay),
    ayEnd: wt1(big, 'yet', s0 + F.ay + 2.1),
  };
}
