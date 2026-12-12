import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import type { SectionCtx } from '../song.ts';
import { fitText, drawFitted, type FitBox } from '../kit/fit.ts';
import { WD } from '../songs/world/palette.ts';
import { SHARED, B_CHORUS } from '../songs/world/copy.ts';
import { paperCanvas, rng, frameMargin } from './wd-print.ts';
import { viewCam, shotOn, arcPose, shoot, type Pose, type ViewParams } from './wd-view.ts';
import { FRONT_DAY_END, FRONT_FLOOD_END, GEN } from './wd-estate.ts';
import { minJerk } from '../kit/motion.ts';

/** HEAT LIMIT's note under the line: its span across the chart (shares of the plot's width) and size (in tick heights) */
const LIMIT_NOTE = { x0: 0.1, x1: 0.72, h: 2.7, size: 1.05 };
/** the paper slip under that note */
const PAPER_NOTE = '#F1E9D6';
/**
 * The view's share of a counter's hit (chorusView's heat kick: the whole print warms a little when a counter reaches
 * HEAT LIMIT). It rises over `attack` s and decays over `tau` (sweep 10, round 4: it arrived whole in one frame, so
 * the whole print's tone stepped mid-line on "longer", 113.13, and read as a hop of the picture). The inset's own
 * flash (the line, the head) still lands on the frame.
 */
const VIEW_KICK = { attack: 0.2, tau: 0.35 };

/**
 * THE DOUBLING COUNTERS AND THE CHORUS KIT (No. 12 "The World Doesn't End
 * When You Die"; builder B owns it: ch1 here, ch2 by builder C, faster, in
 * View 3). Storyboard: docs/storyboard-12.md › Recurring devices 3, CH1, CH2.
 * Edit map: src/cinema/songs/world/EDIT.md › B. Words: copy.ts B_CHORUS and
 * SHARED.counters.
 *
 * The book's point (Ch. 9): fusion plants doubling every hour, or every day
 * "if you prefer more conservative bounds", hit the same limit, and the limit
 * is shedding the heat, not fuel. The rate is a hard call; the ending is an
 * easy one. Drawn as a PRINTED INSET (a koma-e: the small framed picture a
 * woodblock print sets into its corner) holding one log chart, printed like
 * the rest of the sheet: washi, sumi keylines with brush pressure, flat
 * pigment with wood grain, a slight registration slip, a Prussian ichimonji
 * band along the top:
 *   - up: machines on a log scale (each step up = ×2; ticks at 1, a thousand,
 *     a million, a billion = 0, 10, 20, 30 doublings);
 *   - across: days;
 *   - `×2 / DAY` climbs a STAIRCASE, one step a day (30 steps = 30 days);
 *   - `×2 / HOUR` climbs the same 30 steps in 30 hours: a CLIFF at the left;
 *   - both stop at one ruled vermilion line, `HEAT LIMIT`;
 *   - each counter is a tag riding its line's head: its name, its clock
 *     (`DAY 17` / `HOUR 30`) and the count (`131,072 MACHINES`).
 * Both counters are driven by the CALLER's word times, so each chorus lands
 * on its own singing.
 *
 * ─── API (published; it may only grow) ────────────────────────────────────
 *
 *   import { chorusTimes, chorusState, chorusView, chorusCam, drawCounters, countersBox }
 *     from '../../../heroes/wd-chorus.ts';
 *
 *   const T = chorusTimes(ctx, 'ch2')        every hook word, found by its LINE's text then the WORD's text in
 *                                            that section; ch1's aligned seconds (shifted by the first line) are
 *                                            the fallbacks. Fields: l1 world1 while1 l1End · l2 machines doubling2
 *                                            day l2End · l3 while3 l3End · l4 then4 doubling4 hour l4End · l5 world5
 *                                            die l5End · l6 last longer anyway l6End
 *
 *   const s = chorusState(T, t, o?)          the choreography at song time t (pure). o (all optional, seconds):
 *     o.showAt      the inset prints on (default T.machines - 0.5)
 *     o.dayStart    ×2/DAY starts climbing (default T.doubling2)
 *     o.dayArrive   ×2/DAY reaches the line (default T.longer: "doesn't last much LONGER")
 *     o.hourStart   ×2/HOUR starts (default T.doubling4)
 *     o.hourArrive  ×2/HOUR reaches the line (default T.l4End, the end of "hour")
 *     o.captionAt   the footer caption (default hourArrive + 0.35)
 *     o.hideAt      the inset lifts off (default never)
 *     o.steps       doublings to the line (default 30)
 *   → s.chart (0..1 printed on), s.day / s.hour { steps (float 0..30), show (0..1), hit (impulse at
 *     arrival), done }, s.caption (0..1), s.flash (impulse 0..1 when either reaches the line), s.push
 *     (0..1: the hook's push toward the birds on "The world doesn't end", back on "But"), s.cue
 *     { machines, then, hourHit, dayHit, world5, longer } impulses (camera kicks)
 *
 *   chorusView(s, base, o?) → ViewParams    THE HOOK IN THE VIEW: base (e.g. viewState(2)) with the chorus
 *                                            on top: the machines tile a little further and the factory widens
 *                                            as the counters climb (o.grow, default 0.18 = how far), the field
 *                                            gives way (o.fieldLoss 0.12), a breath of printed heat shimmer when
 *                                            a counter hits the line (o.heatKick 0.12), birds singing
 *   chorusCam(cin, s, t, o?)                 the locked view (wd-view viewCam) with the hook's push toward the
 *                                            birds (shotOn 'birds', o.push max 0.55); no shake on the hits
 *
 *   drawCounters(cin, s, o?)                 the printed inset (call in hud()). o.box (design units; default
 *                                            countersBox(cin)), o.alpha, o.words (any of B_CHORUS + SHARED.counters,
 *                                            per call: e.g. { title, caption }), o.heat (0..1, default 0: the band
 *                                            bleaches to ochre, the heat bokashi deepens, printed shimmer under the line)
 *   countersBox(cin) → FitBox               the default placement: the upper sky, clear of the sun, the birds,
 *                                            the cartouche and the low lyric, in both aspects
 *
 * Everything is a pure function of (times, t): frames render out of order.
 */

// ───────────────────────────────────────────────────────────── word times

export interface ChorusTimes {
  l1: number;
  world1: number;
  while1: number;
  l1End: number;
  l2: number;
  machines: number;
  doubling2: number;
  day: number;
  l2End: number;
  l3: number;
  while3: number;
  l3End: number;
  l4: number;
  then4: number;
  doubling4: number;
  hour: number;
  l4End: number;
  l5: number;
  world5: number;
  die: number;
  l5End: number;
  l6: number;
  last: number;
  longer: number;
  anyway: number;
  l6End: number;
}

/** ch1's aligned seconds (public/timing/the-world-doesnt-end-when-you-die.json): fallbacks, shifted by l1 */
const CH1_FB: ChorusTimes = {
  l1: 89.38, world1: 89.88, while1: 93.14, l1End: 94.04,
  l2: 94.88, machines: 94.88, doubling2: 95.6, day: 96.38, l2End: 96.67,
  l3: 96.68, while3: 101.06, l3End: 102.05,
  l4: 102.06, then4: 102.06, doubling4: 102.34, hour: 103.2, l4End: 103.86,
  l5: 103.9, world5: 104.14, die: 107.72, l5End: 109.05,
  l6: 110.96, last: 112.02, longer: 113.12, anyway: 114.2, l6End: 115.48,
};

interface Word { text: string; t0: number; t1: number }
interface Line { text: string; t0: number; t1: number; words: Word[] }
const norm = (s: string) => s.toLowerCase().replace(/[^a-z' ]/g, '').replace(/\s+/g, ' ').trim();

export function chorusTimes(ctx: SectionCtx, id: string): ChorusTimes {
  const lines = ctx.clock.linesIn(id) as unknown as Line[];
  const find = (text: string) => lines.find((l) => norm(l.text) === norm(text));
  const L1 = find('And the world goes on without you for a while');
  const L2 = find('Machines doubling every day');
  const L3 = find('The world goes on without you, just a little while');
  const L4 = find('Then doubling every hour');
  const L5 = find("The world doesn't end when you die");
  const L6 = find("But it doesn't last much longer anyway");
  const shift = L1 ? L1.t0 - CH1_FB.l1 : 0;
  const F = (k: keyof ChorusTimes) => CH1_FB[k] + shift;
  const w = (l: Line | undefined, word: string, k: keyof ChorusTimes) => l?.words.find((x) => norm(x.text) === norm(word))?.t0 ?? F(k);
  const s = (l: Line | undefined, k: keyof ChorusTimes) => l?.t0 ?? F(k);
  const e = (l: Line | undefined, k: keyof ChorusTimes) => l?.t1 ?? F(k);
  return {
    l1: s(L1, 'l1'), world1: w(L1, 'world', 'world1'), while1: w(L1, 'while', 'while1'), l1End: e(L1, 'l1End'),
    l2: s(L2, 'l2'), machines: w(L2, 'machines', 'machines'), doubling2: w(L2, 'doubling', 'doubling2'), day: w(L2, 'day', 'day'), l2End: e(L2, 'l2End'),
    l3: s(L3, 'l3'), while3: w(L3, 'while', 'while3'), l3End: e(L3, 'l3End'),
    l4: s(L4, 'l4'), then4: w(L4, 'then', 'then4'), doubling4: w(L4, 'doubling', 'doubling4'), hour: w(L4, 'hour', 'hour'), l4End: e(L4, 'l4End'),
    l5: s(L5, 'l5'), world5: w(L5, 'world', 'world5'), die: w(L5, 'die', 'die'), l5End: e(L5, 'l5End'),
    l6: s(L6, 'l6'), last: w(L6, 'last', 'last'), longer: w(L6, 'longer', 'longer'), anyway: w(L6, 'anyway', 'anyway'), l6End: e(L6, 'l6End'),
  };
}

// ───────────────────────────────────────────────────────────── choreography

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
const hit = (t: number, t0: number, tau = 0.2) => (t < t0 ? 0 : Math.exp(-(t - t0) / tau));
const kickAt = (t: number, t0: number) => (t < t0 ? 0 : smooth((t - t0) / VIEW_KICK.attack) * Math.exp(-(t - t0) / VIEW_KICK.tau));

export interface CounterState {
  /** doublings so far (float, 0..steps); the printed head hops a whole step at a time */
  steps: number;
  /** 0..1 the counter's tag printed on */
  show: number;
  /** impulse (0..1) when it reaches the line */
  hit: number;
  done: boolean;
}

export interface ChorusOpts {
  showAt?: number;
  dayStart?: number;
  dayArrive?: number;
  hourStart?: number;
  hourArrive?: number;
  captionAt?: number;
  hideAt?: number;
  steps?: number;
}

export interface ChorusState {
  t: number;
  /** doublings to the line */
  N: number;
  chart: number;
  /** the inset's arrival alone, 0..1 (chart without the hide) */
  chartIn: number;
  day: CounterState;
  hour: CounterState;
  caption: number;
  flash: number;
  /** the view's share of the hits: `flash` with a short rise (VIEW_KICK) */
  kick: number;
  push: number;
  cue: { machines: number; then: number; hourHit: number; dayHit: number; world5: number; longer: number };
}

export function chorusState(T: ChorusTimes, t: number, o: ChorusOpts = {}): ChorusState {
  const N = o.steps ?? 30;
  const showAt = o.showAt ?? T.machines - 0.5;
  const dS = o.dayStart ?? T.doubling2;
  const dA = o.dayArrive ?? T.longer;
  const hS = o.hourStart ?? T.doubling4;
  const hA = o.hourArrive ?? T.l4End;
  const capAt = o.captionAt ?? hA + 0.35;
  const hide = o.hideAt === undefined ? 1 : 1 - smooth(seg(t, o.hideAt, o.hideAt + 0.6));
  // the day counter climbs steadily (a step a day); the hour counter accelerates off the mark then races
  const dayU = seg(t, dS, dA);
  const hourU = seg(t, hS, hA);
  const hourEase = hourU < 1 ? Math.pow(hourU, 1.35) : 1;
  const day: CounterState = { steps: dayU * N, show: smooth(seg(t, showAt + 0.25, showAt + 0.75)) * hide, hit: hit(t, dA, 0.35), done: t >= dA };
  const hour: CounterState = { steps: hourEase * N, show: smooth(seg(t, hS - 0.45, hS - 0.05)) * hide, hit: hit(t, hA, 0.35), done: t >= hA };
  // the hook's push toward the birds on "The world doesn't end when you die", easing back on "But it doesn't last"
  // (min-jerk ramps: smoothstep's corner in acceleration read as a small bump where the push settled back, 112.2)
  const push = minJerk(seg(t, T.l5 - 0.2, T.l5 + 2.4)) * (1 - minJerk(seg(t, T.l6 - 0.6, T.l6 + 1.2)));
  return {
    t,
    N,
    chart: smooth(seg(t, showAt, showAt + 0.7)) * hide,
    chartIn: smooth(seg(t, showAt, showAt + 0.7)),
    day,
    hour,
    caption: smooth(seg(t, capAt, capAt + 0.5)) * hide,
    flash: Math.max(day.hit, hour.hit),
    kick: Math.max(kickAt(t, dA), kickAt(t, hA)),
    push,
    cue: {
      machines: hit(t, T.machines, 0.25),
      then: hit(t, T.then4, 0.25),
      hourHit: hour.hit,
      dayHit: day.hit,
      world5: hit(t, T.world5, 0.3),
      longer: hit(t, T.longer, 0.3),
    },
  };
}

/** THE HOOK IN THE VIEW: the world being converted a little more as the counters climb */
export function chorusView(s: ChorusState, base: ViewParams, o: { grow?: number; fieldLoss?: number; heatKick?: number } = {}): ViewParams {
  const g = Math.max(s.day.steps, s.hour.steps) / s.N;
  const grow = o.grow ?? 0.18;
  return {
    ...base,
    machines: Math.min(1, base.machines + g * grow),
    factory: Math.min(2, base.factory + g * grow * 1.2),
    field: Math.max(0, base.field - g * (o.fieldLoss ?? 0.12)),
    heat: Math.min(1, base.heat + s.kick * (o.heatKick ?? 0.12)),
    singing: Math.max(base.singing, 1),
  };
}

/**
 * THE ESTATE'S FRONT in the first chorus (wd-estate GEN), a pure function of the counters: the first shed rises on "Machines", the
 * whole block copies itself on every step of ×2 / DAY (one step's copy rises in `RISE_SHARE` of a step, so the number and the
 * picture change together), and on "Then doubling every hour" the rest of the plain goes as ×2 / HOUR climbs its cliff.
 */
const RISE_SHARE = 0.5;
export function estateFrontCh1(T: ChorusTimes, s: ChorusState) {
  const first = 1 + clamp01((s.t - T.machines) / 0.35);
  if (s.t < T.machines) return 0;
  const n = Math.floor(s.day.steps);
  const day = n < 1 ? first : Math.min(FRONT_DAY_END, n + 1 + clamp01((s.day.steps - n) / RISE_SHARE));
  return s.hour.steps > 0 ? Math.max(day, FRONT_DAY_END + GEN.flood * (s.hour.steps / s.N)) : day;
}
/** ch2: the plain is full; the day's climb and then the hour's take the last fields, up to the wire */
export function estateFrontCh2(s: ChorusState) {
  return FRONT_FLOOD_END + GEN.near * Math.max((0.55 * s.day.steps) / s.N, s.hour.steps / s.N);
}
/** the machine light in the newest sheds: on while the estate grows, gone a moment after it stops */
export function estateLit(T: ChorusTimes, t: number, until: number) {
  return smooth(seg(t, T.machines - 0.05, T.machines + 0.2)) * (1 - smooth(seg(t, until, until + 0.9)));
}

/** the camera over the valley while the estate grows: one eased pull-back from a to b, held after it */
export function highCam(cin: Cinema, a: Pose, b: Pose, k: number) {
  shoot(cin, arcPose(a, b, minJerk(clamp01(k))));
}

/**
 * The locked view with the hook's push toward the birds. No kick on the hits (the inset's line flashes instead):
 * r1 shook the camera with a 60 Hz wobble on each and took the fov from the camera's last frame, a one-frame
 * zoom pop on every hit during the push (103.87, 113.13, 114.73).
 */
export function chorusCam(cin: Cinema, s: ChorusState, t: number, o: { push?: number } = {}) {
  const k = s.push * (o.push ?? 0.55);
  // the locked view holds still (no drift: the drift was dropped as the push began, a 2 px one-frame pop at 112.2)
  if (k < 1e-4) {
    viewCam(cin);
    return;
  }
  shotOn(cin, 'birds', k);
}

// ───────────────────────────────────────────────────────────── the printed inset (HUD)

/** the default placement of the inset (design units): the upper sky, in both aspects */
export function countersBox(cin: Cinema): FitBox {
  const m = frameMargin(cin);
  if (cin.portrait) {
    // the Prussian sky above the wires, left of the cartouche (x ≥ W - m - 100)
    return { x: m + 30, y: m + 40, w: cin.W - 2 * m - 30 - 150, h: Math.round(cin.H * 0.235) };
  }
  // right of the sun, left of the cartouche, above the birds
  return { x: Math.round(cin.W * 0.405), y: m + 26, w: Math.round(cin.W * 0.43), h: Math.round(cin.H * 0.335) };
}

const PAPER = new Map<string, HTMLCanvasElement>();
function paperFill(c: CanvasRenderingContext2D, base: string) {
  let cv = PAPER.get(base);
  if (!cv) {
    cv = paperCanvas(768, 768, { base, seed: 133 });
    PAPER.set(base, cv);
  }
  return c.createPattern(cv, 'repeat')!;
}

let GRAIN: HTMLCanvasElement | null = null;
/** the block's wood grain: long wavering lines, printed faintly into every fill */
function grainFill(c: CanvasRenderingContext2D) {
  if (!GRAIN) {
    GRAIN = document.createElement('canvas');
    GRAIN.width = 512;
    GRAIN.height = 256;
    const g = GRAIN.getContext('2d')!;
    const R = rng(41);
    for (let i = 0; i < 70; i++) {
      const y0 = R() * 256;
      const amp = 1 + R() * 3;
      const f = 0.004 + R() * 0.01;
      const ph = R() * 6.28;
      g.strokeStyle = `rgba(255,250,236,${0.05 + R() * 0.12})`;
      g.lineWidth = 0.6 + R() * 1.4;
      g.beginPath();
      for (let x = 0; x <= 512; x += 8) {
        const y = y0 + Math.sin(x * f * 6.28 + ph) * amp + Math.sin(x * 0.05 + ph * 2) * 0.6;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  return c.createPattern(GRAIN, 'repeat')!;
}

/** a sumi brush line: a filled ribbon whose width swells and thins along the stroke (brush pressure) */
function brush(c: CanvasRenderingContext2D, pts: [number, number][], width: number, ink: string, seed: number, o: { taper?: number; wobble?: number } = {}) {
  if (pts.length < 2) return;
  const R = rng(seed);
  const ph = R() * 10;
  const L: [number, number][] = [];
  const Rt: [number, number][] = [];
  let acc = 0;
  const total = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0) || 1;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    if (i) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const u = acc / total;
    const tp = o.taper ?? 0.12;
    const taper = Math.min(1, u / tp + 0.25, (1 - u) / tp + 0.25);
    const press = 0.78 + 0.22 * Math.sin(acc * 0.045 + ph) + 0.1 * Math.sin(acc * 0.17 + ph * 3);
    const hw = (width / 2) * Math.max(0.25, Math.min(1, taper)) * press;
    const wob = (o.wobble ?? 0.4) * Math.sin(acc * 0.08 + ph * 2);
    L.push([pts[i][0] + nx * (hw + wob * 0.3), pts[i][1] + ny * (hw + wob * 0.3)]);
    Rt.push([pts[i][0] - nx * (hw - wob * 0.3), pts[i][1] - ny * (hw - wob * 0.3)]);
  }
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(L[0][0], L[0][1]);
  for (const p of L) c.lineTo(p[0], p[1]);
  for (let i = Rt.length - 1; i >= 0; i--) c.lineTo(Rt[i][0], Rt[i][1]);
  c.closePath();
  c.fill();
}

/** 1,073,741,824 */
const commas = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export interface CounterWords {
  title: string;
  key: string;
  yTicks: string[];
  xLabel: string;
  dayClock: (n: number) => string;
  hourClock: (n: number) => string;
  hourNote: string;
  unit: string;
  limitNote: string;
  caption: string;
  day: string;
  hour: string;
  limit: string;
}

const DEFAULT_WORDS = (): CounterWords => ({ ...B_CHORUS, day: SHARED.counters.day, hour: SHARED.counters.hour, limit: SHARED.counters.limit });

/** pigments of the inset */
const INK = {
  sheet: '#F4ECD8',
  key: WD.sumi,
  day: WD.prussian,
  hour: WD.sumi,
  limit: WD.vermilion,
  fill: '#B9C8DA',
  grid: 'rgba(31,58,104,0.22)',
};

/**
 * How the inset comes on, as shares of `s.chart` (0..1 over 0.7 s): the sheet, its key (border, title, axes, words)
 * and the colour. Sweep 10, round 6: the key started after the sheet (0.15 to 0.8), so for two or three frames an
 * empty cream plate stood over the print before its words (94.57, plainest in 9:16). The sheet and the key now come
 * up together; the colour follows as before.
 */
export const CHART_IN = { sheet: [0, 0.5] as const, key: [0, 0.5] as const, col: [0.45, 1] as const };
/**
 * The inset LAID ON like the atlas's slips (sweep 10, round 8): opaque, uncovered left to right over `wipe` (a share of
 * `s.chart`), the sheet and its key whole where they show; the colour still follows (CHART_IN.col). It faded up as a
 * translucent grey panel. `?wdchartlay=0` shows the fade.
 */
export const CHART_LAY = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdchartlay') === '0'),
  wipe: [0, 0.5] as const,
};

/** THE DOUBLING COUNTERS: the printed inset (call in hud()) */
export function drawCounters(cin: Cinema, s: ChorusState, o: { box?: FitBox; alpha?: number; words?: Partial<CounterWords>; heat?: number } = {}) {
  const heat = Math.min(1, Math.max(0, o.heat ?? 0));
  const a = (o.alpha ?? 1) * s.chart;
  if (a <= 0.002) return;
  const W = { ...DEFAULT_WORDS(), ...(o.words ?? {}) };
  const c = cin.hud;
  const box = o.box ?? countersBox(cin);
  const { x, y, w, h } = box;
  const S = Math.min(w, h);
  const pr = cin.portrait;
  c.save();
  // the inset prints on: the sheet and its key together, then the colour (CHART_IN)
  // CHART_LAY: opaque where shown, uncovered from the left (the clip below); else the sheet and key fade up together
  // (the arrival is `chartIn`; a later hide still fades the whole inset out, as before)
  const lay = CHART_LAY.on ? smooth(seg(s.chartIn, CHART_LAY.wipe[0], CHART_LAY.wipe[1])) : 1;
  // (whole while it is laid on; once it has arrived, exactly the old fade, so a later hide is unchanged)
  const oldSheet = smooth(seg(s.chart, CHART_IN.sheet[0], CHART_IN.sheet[1]));
  const oldKey = smooth(seg(s.chart, CHART_IN.key[0], CHART_IN.key[1]));
  const pSheet = CHART_LAY.on && s.chartIn > 0 && s.chartIn < 1 ? 1 : oldSheet;
  const pKey = CHART_LAY.on && s.chartIn > 0 && s.chartIn < 1 ? 1 : oldKey;
  if (CHART_LAY.on && lay < 1) {
    c.beginPath();
    c.rect(x - 4, y - 4, (w + 8) * lay, h + 8);
    c.clip();
  }
  const pCol = smooth(seg(s.chart, CHART_IN.col[0], CHART_IN.col[1]));
  c.globalAlpha = (o.alpha ?? 1) * pSheet;
  // ── the sheet: washi, an ichimonji band of Prussian wiped down from the top
  c.fillStyle = INK.sheet;
  c.fillRect(x, y, w, h);
  c.fillStyle = paperFill(c, INK.sheet);
  c.fillRect(x, y, w, h);
  const band = h * 0.075;
  const gb = c.createLinearGradient(0, y, 0, y + band * 1.8);
  // the band bleaches toward ochre with o.heat (as the view's sky does)
  const bc = (a: number) => `rgba(${Math.round(31 + (199 - 31) * heat * 0.7)},${Math.round(58 + (154 - 58) * heat * 0.7)},${Math.round(104 + (59 - 104) * heat * 0.7)},${a})`;
  gb.addColorStop(0, bc(0.92));
  gb.addColorStop(0.45, bc(0.55));
  gb.addColorStop(1, bc(0));
  c.globalAlpha = (o.alpha ?? 1) * pSheet * pCol;
  c.fillStyle = gb;
  c.fillRect(x + 1.5, y + 1, w - 3, band * 1.8);
  c.fillStyle = grainFill(c);
  c.fillRect(x + 1.5, y + 1, w - 3, band * 1.2);
  // ── the keyblock border: a firm outer line, a hair-thin inner one
  c.globalAlpha = (o.alpha ?? 1) * pKey;
  c.strokeStyle = INK.key;
  c.lineWidth = Math.max(2, S * 0.009);
  c.strokeRect(x, y, w, h);
  c.lineWidth = Math.max(0.8, S * 0.003);
  const ins = S * 0.022;
  c.strokeRect(x + ins, y + ins, w - 2 * ins, h - 2 * ins);

  // ── layout: title band · [plot | the two counters' readouts] · footer caption
  const pad = S * 0.05;
  const titleH = h * 0.12;
  const capH = h * 0.12;
  const bodyY = y + band + titleH;
  const bodyH = h - band - titleH - capH - pad * 0.4;
  const plotW = w * (pr ? 0.6 : 0.62);
  const readX = x + plotW + pad * 0.4;
  const readW = x + w - pad - readX;
  const yLabW = plotW * 0.24;
  const xLabH = bodyH * 0.13;
  const limitGap = bodyH * 0.14;
  const cx0 = x + pad + yLabW;
  const cx1 = x + plotW - pad * 0.4;
  const cyTop = bodyY + limitGap;
  const cyBot = bodyY + bodyH - xLabH;
  const N = s.N;
  const DAYS = N * 1.08;
  const X = (days: number) => cx0 + (days / DAYS) * (cx1 - cx0);
  const Y = (dbl: number) => cyBot - (dbl / N) * (cyBot - cyTop);

  // ── title band: title left, how-to-read right
  c.globalAlpha = (o.alpha ?? 1) * pKey;
  c.fillStyle = INK.key;
  const tBox = { x: x + pad, y: y + band * 0.9, w: w * 0.55, h: titleH };
  drawFitted(c, fitText(c, W.title, tBox, { id: 'world/chorus/title', family: 'Fraunces', weight: 760, maxSize: titleH * 0.62, minSize: 10, maxLines: 1, upper: true, tracking: 0.06, valign: 'middle', padding: 1 }));
  c.fillStyle = 'rgba(26,23,20,0.78)';
  const kBox = { x: x + w * 0.56, y: y + band * 0.9, w: w * 0.44 - pad, h: titleH };
  drawFitted(c, fitText(c, W.key, kBox, { id: 'world/chorus/key', family: 'Fraunces', weight: 560, italic: true, maxSize: titleH * 0.5, minSize: 9, maxLines: 1, align: 'right', valign: 'middle', padding: 1 }));

  // ── the grid (printed pale Prussian): a rule every ten doublings, a tick every ten days
  c.globalAlpha = (o.alpha ?? 1) * pCol;
  c.strokeStyle = INK.grid;
  c.lineWidth = 1;
  for (let k = 0; k <= 3; k++) {
    const yy = Y((k * N) / 3);
    c.beginPath();
    c.moveTo(cx0, yy);
    c.lineTo(cx1, yy);
    c.stroke();
  }
  for (let d = 10; d <= DAYS; d += 10) {
    c.beginPath();
    c.moveTo(X(d), cyBot);
    c.lineTo(X(d), cyTop);
    c.stroke();
  }
  // ── the axes (key)
  c.globalAlpha = (o.alpha ?? 1) * pKey;
  brush(c, [[cx0, cyTop - limitGap * 0.3], [cx0, cyBot]], Math.max(1.6, S * 0.006), INK.key, 3, { taper: 0.05 });
  brush(c, [[cx0, cyBot], [cx1, cyBot]], Math.max(1.6, S * 0.006), INK.key, 4, { taper: 0.05 });
  c.fillStyle = INK.key;
  const tickH = Math.min(h * 0.06, (cyBot - cyTop) / 4);
  for (let k = 0; k < W.yTicks.length; k++) {
    const yy = Y((k * N) / (W.yTicks.length - 1));
    const lb = { x: x + pad * 0.6, y: yy - tickH * 0.6, w: yLabW - pad * 0.3, h: tickH * 1.2 };
    drawFitted(c, fitText(c, W.yTicks[k], lb, { id: `world/chorus/ytick-${k}`, family: 'Fraunces', weight: 650, maxSize: tickH * 0.85, minSize: 8, maxLines: 1, upper: true, align: 'right', valign: 'middle', tracking: 0.02, padding: 1 }));
  }
  const tw = X(4) - X(0);
  for (let d = 0; d <= N; d += 10) {
    const lb = { x: X(d) - tw / 2, y: cyBot + 2, w: tw, h: xLabH };
    drawFitted(c, fitText(c, String(d), lb, { id: `world/chorus/xtick-${d}`, family: 'Fraunces', weight: 650, maxSize: xLabH * 0.75, minSize: 8, maxLines: 1, align: 'center', valign: 'middle', padding: 1 }));
  }
  const xl = { x: X(N * 0.74), y: cyBot + 2, w: X(N * 0.186) - X(0), h: xLabH };
  drawFitted(c, fitText(c, W.xLabel, xl, { id: 'world/chorus/xlabel', family: 'Fraunces', weight: 700, maxSize: xLabH * 0.7, minSize: 8, maxLines: 1, upper: true, tracking: 0.12, align: 'center', valign: 'middle', padding: 1 }));

  // ── HEAT LIMIT: the ruled vermilion line at N doublings, a bokashi of heat wiped down under it
  const ly = Y(N);
  c.globalAlpha = (o.alpha ?? 1) * pCol;
  const hz = (cyBot - cyTop) * (0.3 + heat * 0.25);
  const gh = c.createLinearGradient(0, ly, 0, ly + hz);
  gh.addColorStop(0, `rgba(217,71,43,${0.26 + heat * 0.2 + s.flash * 0.3})`);
  gh.addColorStop(1, 'rgba(217,71,43,0)');
  c.fillStyle = gh;
  c.fillRect(cx0 + 1, ly, cx1 - cx0 - 1, hz);
  c.globalAlpha = (o.alpha ?? 1) * pKey;
  const lw = Math.max(2.6, S * (0.013 + s.flash * 0.01));
  brush(c, [[cx0 - pad * 0.3, ly + 0.8], [cx1 + pad * 0.2, ly - 0.6]], lw, INK.limit, 9, { taper: 0.03, wobble: 0.6 });
  // o.heat: printed heat shimmer under the line (broken wavy rules, as in the view's hot sky), drifting with time
  if (heat > 0.01) {
    c.globalAlpha = (o.alpha ?? 1) * pCol * heat;
    c.strokeStyle = 'rgba(160,48,28,0.55)';
    c.lineWidth = Math.max(1, S * 0.0035);
    for (let r = 0; r < 4; r++) {
      const yy = ly + hz * (0.18 + r * 0.2);
      const R = rng(70 + r);
      c.beginPath();
      let pen = false;
      for (let xx = cx0 + 4; xx <= cx1; xx += 3) {
        const on = Math.sin(xx * 0.045 + R() * 0.2 + r * 2.1 + s.t * 0.9) > -0.25;
        const yv = yy + Math.sin(xx * 0.09 + s.t * 2.2 + r * 1.7) * S * 0.006;
        if (on && !pen) {
          c.moveTo(xx, yv);
          pen = true;
        } else if (on) c.lineTo(xx, yv);
        else pen = false;
      }
      c.stroke();
    }
  }
  c.fillStyle = INK.limit;
  const limBox = { x: cx0 + (cx1 - cx0) * 0.3, y: ly - limitGap * 1.05, w: (cx1 - cx0) * 0.7 + pad * 0.2, h: limitGap };
  drawFitted(c, fitText(c, W.limit, limBox, { id: 'world/chorus/limit', family: 'Fraunces', weight: 800, maxSize: limitGap * 0.85, minSize: 9, maxLines: 1, upper: true, tracking: 0.08, align: 'right', valign: 'bottom', padding: 1 }));
  // the only words that say what the line is (sweep 9: they were ~7 px, red on the pink band, and from ~170 the curve's end ran over
  // HEAT): a size up, darker, in the band's middle, between the hour's cliff on the left and the day's last steps on the right
  const noteBox = { x: cx0 + (cx1 - cx0) * LIMIT_NOTE.x0, y: ly + 4, w: (cx1 - cx0) * (LIMIT_NOTE.x1 - LIMIT_NOTE.x0), h: tickH * LIMIT_NOTE.h };
  const noteFit = fitText(c, W.limitNote, noteBox, { id: 'world/chorus/limit-note', family: 'Fraunces', weight: 600, italic: true, maxSize: tickH * LIMIT_NOTE.size, minSize: 8, maxLines: 2, align: 'center', valign: 'top', padding: 2 });
  // a slip of the paper under it, so it reads off the pink rather than on it
  c.save();
  c.globalAlpha *= 0.88;
  c.fillStyle = PAPER_NOTE;
  c.fillRect(noteBox.x, noteBox.y - 1, noteBox.w, Math.min(noteBox.h, noteFit.lines.length * noteFit.size * 1.22 + 6));
  c.restore();
  c.fillStyle = 'rgba(132,36,20,1)';
  drawFitted(c, noteFit);

  // ── ×2 / DAY: a staircase, one step per day (a doubling at each day's end), Prussian, its fill wiped under it
  const dSteps = s.day.steps;
  const dWhole = Math.min(N, Math.floor(dSteps + 1e-6));
  const dayPts: [number, number][] = [[X(0), Y(0)]];
  for (let k = 0; k < dWhole; k++) dayPts.push([X(k + 1), Y(k)], [X(k + 1), Y(k + 1)]);
  if (dWhole < N) dayPts.push([X(dSteps), Y(dWhole)]);
  const dHead = dayPts[dayPts.length - 1];
  if (s.day.show > 0.01 && dayPts.length > 1) {
    c.globalAlpha = (o.alpha ?? 1) * pCol * s.day.show * 0.9;
    c.save();
    c.translate(1.4, -1.0);
    c.beginPath();
    c.moveTo(dayPts[0][0], cyBot);
    for (const p of dayPts) c.lineTo(p[0], p[1]);
    c.lineTo(dHead[0], cyBot);
    c.closePath();
    const gf = c.createLinearGradient(0, cyTop, 0, cyBot);
    gf.addColorStop(0, 'rgba(31,58,104,0.66)');
    gf.addColorStop(1, 'rgba(31,58,104,0.16)');
    c.fillStyle = gf;
    c.fill();
    c.fillStyle = grainFill(c);
    c.fill();
    c.restore();
    c.globalAlpha = (o.alpha ?? 1) * pKey * s.day.show;
    brush(c, dayPts, Math.max(2.2, S * 0.009), INK.day, 21, { taper: 0.02, wobble: 0.3 });
  }
  // ── ×2 / HOUR: the same 30 steps in 30 hours (1¼ days): a cliff hard by the axis, in sumi
  const hSteps = s.hour.steps;
  const hWhole = Math.min(N, Math.floor(hSteps + 1e-6));
  const hourPts: [number, number][] = [[X(0), Y(0)]];
  for (let k = 0; k < hWhole; k++) hourPts.push([X((k + 1) / 24), Y(k)], [X((k + 1) / 24), Y(k + 1)]);
  if (hWhole < N) hourPts.push([X(hSteps / 24), Y(hWhole)]);
  const hHead = hourPts[hourPts.length - 1];
  if (s.hour.show > 0.01 && hourPts.length > 1) {
    c.globalAlpha = (o.alpha ?? 1) * pKey * s.hour.show;
    brush(c, hourPts, Math.max(2.6, S * 0.011), INK.hour, 33, { taper: 0.02, wobble: 0.2 });
  }
  // the heads: printed dots (a pop when each reaches the line)
  const dot = (p: [number, number], ink: string, show: number, hitAmt: number) => {
    if (show <= 0.01) return;
    c.globalAlpha = (o.alpha ?? 1) * show;
    c.fillStyle = ink;
    c.beginPath();
    c.arc(p[0], p[1], Math.max(3.5, S * 0.017) * (1 + hitAmt * 0.7), 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = INK.sheet;
    c.lineWidth = 1.5;
    c.stroke();
  };
  dot(dHead, INK.day, s.day.show, s.day.hit);
  dot(hHead, INK.hour, s.hour.show, s.hour.hit);

  // ── the readouts: one printed slip per counter in the right column (hour on top, day under it)
  const gap = bodyH * 0.06;
  const slipH = (bodyH - gap) / 2;
  const readout = (yy: number, ink: string, name: string, clock: string, note: string, count: number, show: number, hitAmt: number, id: string) => {
    if (show <= 0.01) return;
    c.globalAlpha = (o.alpha ?? 1) * show;
    c.fillStyle = '#FBF5E6';
    c.fillRect(readX, yy, readW, slipH);
    c.fillStyle = paperFill(c, '#FBF5E6');
    c.fillRect(readX, yy, readW, slipH);
    c.strokeStyle = ink;
    c.lineWidth = Math.max(1.4, S * 0.005) * (1 + hitAmt);
    c.strokeRect(readX, yy, readW, slipH);
    c.fillStyle = ink;
    c.fillRect(readX, yy, Math.max(4, readW * 0.045), slipH);
    const ix = readX + readW * 0.09;
    const iw = readW * 0.86;
    // the counter's name as a printed chip (sheet-coloured letters on its pigment)
    const nr = fitText(c, name, { x: ix + slipH * 0.05, y: yy + slipH * 0.07, w: iw * 0.5, h: slipH * 0.27 }, { id: `${id}/name`, family: 'Fraunces', weight: 800, maxSize: slipH * 0.22, minSize: 8, maxLines: 1, upper: true, align: 'left', valign: 'middle', padding: 1 });
    // the chip hugs the name, the same margin both sides (r1 centred the name in its box but drew the chip from the
    // left, so the shorter ×2 / DAY ran its Y off the chip)
    const nw = (nr.lines[0]?.w ?? iw * 0.4) + slipH * 0.14;
    c.fillStyle = ink;
    c.fillRect(ix - slipH * 0.02, yy + slipH * 0.07, nw, slipH * 0.27);
    c.fillStyle = '#FBF5E6';
    drawFitted(c, nr);
    c.fillStyle = WD.sumi;
    const cx = ix - slipH * 0.02 + nw + slipH * 0.14;
    drawFitted(c, fitText(c, clock, { x: cx, y: yy + slipH * 0.05, w: Math.max(10, ix + iw - cx), h: slipH * 0.3 }, { id: `${id}/clock`, family: 'Fraunces', weight: 700, maxSize: slipH * 0.24, minSize: 8, maxLines: 1, upper: true, align: 'right', valign: 'middle', tracking: 0.04, padding: 1 }));
    drawFitted(c, fitText(c, commas(count), { x: ix, y: yy + slipH * 0.34, w: iw, h: slipH * 0.38 }, { id: `${id}/count`, family: 'Fraunces', weight: 700, maxSize: slipH * 0.34, minSize: 8, maxLines: 1, valign: 'middle', padding: 1 }));
    c.fillStyle = 'rgba(26,23,20,0.72)';
    drawFitted(c, fitText(c, W.unit, { x: ix, y: yy + slipH * 0.72, w: iw * 0.5, h: slipH * 0.24 }, { id: `${id}/unit`, family: 'Fraunces', weight: 600, maxSize: slipH * 0.17, minSize: 7, maxLines: 1, upper: true, tracking: 0.06, valign: 'middle', padding: 1 }));
    if (note) {
      c.fillStyle = WD.sumi;
      drawFitted(c, fitText(c, note, { x: ix + iw * 0.5, y: yy + slipH * 0.7, w: iw * 0.5, h: slipH * 0.26 }, { id: `${id}/note`, family: 'Fraunces', weight: 700, italic: true, maxSize: slipH * 0.2, minSize: 7, maxLines: 1, align: 'right', valign: 'middle', padding: 1 }));
    }
  };
  readout(bodyY, INK.hour, W.hour, W.hourClock(hWhole), s.hour.done ? W.hourNote : '', Math.pow(2, hWhole), s.hour.show, s.hour.hit, 'world/chorus/tag-hour');
  readout(bodyY + slipH + gap, INK.day, W.day, W.dayClock(dWhole), '', Math.pow(2, dWhole), s.day.show, s.day.hit, 'world/chorus/tag-day');

  // ── the footer caption: printed in once the hour counter hits the line
  if (s.caption > 0.01) {
    c.globalAlpha = (o.alpha ?? 1) * s.caption;
    const fy = y + h - pad * 0.4 - capH;
    c.strokeStyle = 'rgba(26,23,20,0.5)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x + pad, fy);
    c.lineTo(x + w - pad, fy);
    c.stroke();
    c.fillStyle = WD.sumi;
    drawFitted(c, fitText(c, W.caption, { x: x + pad, y: fy + 2, w: w - 2 * pad, h: capH - 2 }, { id: 'world/chorus/caption', family: 'Fraunces', weight: 700, maxSize: capH * 0.6, minSize: 9, maxLines: 1, upper: true, tracking: 0.05, align: 'center', valign: 'middle', padding: 2 }));
  }
  c.restore();
}
