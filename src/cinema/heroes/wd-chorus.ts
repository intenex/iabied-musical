import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import type { SectionCtx } from '../song.ts';
import { fitText, drawFitted, type FitBox } from '../kit/fit.ts';
import { WD } from '../songs/world/palette.ts';
import { SHARED, B_CHORUS } from '../songs/world/copy.ts';
import { paperCanvas, rng, frameMargin } from './wd-print.ts';
import { viewCam, shotOn, type ViewParams } from './wd-view.ts';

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
 *                                            birds (shotOn 'birds', o.push max 0.55) and a small kick on each hit
 *
 *   drawCounters(cin, s, o?)                 the printed inset (call in hud()). o.box (design units; default
 *                                            countersBox(cin)), o.alpha, o.words (default B_CHORUS + SHARED.counters)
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
  day: CounterState;
  hour: CounterState;
  caption: number;
  flash: number;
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
  const push = smooth(seg(t, T.l5 - 0.2, T.l5 + 2.4)) * (1 - smooth(seg(t, T.l6 - 0.6, T.l6 + 1.2)));
  return {
    t,
    N,
    chart: smooth(seg(t, showAt, showAt + 0.7)) * hide,
    day,
    hour,
    caption: smooth(seg(t, capAt, capAt + 0.5)) * hide,
    flash: Math.max(day.hit, hour.hit),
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
    heat: Math.min(1, base.heat + s.flash * (o.heatKick ?? 0.12)),
    singing: Math.max(base.singing, 1),
  };
}

/** the locked view with the hook's push toward the birds, and a small kick on each hit */
export function chorusCam(cin: Cinema, s: ChorusState, t: number, o: { push?: number } = {}) {
  const k = s.push * (o.push ?? 0.55);
  if (k < 1e-4) {
    const pose = viewCam(cin, { drift: 1, t });
    if (s.flash > 0.01) kick(cin, pose.pos, pose.target, s.flash, t);
    return;
  }
  const pose = shotOn(cin, 'birds', k);
  if (s.flash > 0.01) kick(cin, pose.pos, pose.target, s.flash, t);
}

function kick(cin: Cinema, pos: THREE.Vector3, target: THREE.Vector3, amt: number, t: number) {
  const a = amt * 0.012;
  const p = pos.clone().add(new THREE.Vector3(Math.sin(t * 61) * a, Math.sin(t * 47 + 1) * a, 0));
  cin.shot(p, target, { fov: cin.camera.fov, aperture: 0, focus: p.distanceTo(target) });
}

// ───────────────────────────────────────────────────────────── the printed inset (HUD)

/** the default placement of the inset (design units): the upper sky, in both aspects */
export function countersBox(cin: Cinema): FitBox {
  const m = frameMargin(cin);
  if (cin.portrait) {
    // the Prussian sky above the wires, left of the cartouche (x ≥ W - m - 100)
    return { x: m + 30, y: m + 40, w: cin.W - 2 * m - 30 - 150, h: Math.round(cin.H * 0.205) };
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

/** THE DOUBLING COUNTERS: the printed inset (call in hud()) */
export function drawCounters(cin: Cinema, s: ChorusState, o: { box?: FitBox; alpha?: number; words?: Partial<CounterWords> } = {}) {
  const a = (o.alpha ?? 1) * s.chart;
  if (a <= 0.002) return;
  const W = { ...DEFAULT_WORDS(), ...(o.words ?? {}) };
  const c = cin.hud;
  const box = o.box ?? countersBox(cin);
  const { x, y, w, h } = box;
  const S = Math.min(w, h);
  const pr = cin.portrait;
  c.save();
  // the inset prints on: the sheet first, then the key, then the colour (each a pass)
  const pSheet = smooth(seg(s.chart, 0, 0.45));
  const pKey = smooth(seg(s.chart, 0.15, 0.8));
  const pCol = smooth(seg(s.chart, 0.45, 1));
  c.globalAlpha = (o.alpha ?? 1) * pSheet;
  // ── the sheet: washi, an ichimonji band of Prussian wiped down from the top
  c.fillStyle = INK.sheet;
  c.fillRect(x, y, w, h);
  c.fillStyle = paperFill(c, INK.sheet);
  c.fillRect(x, y, w, h);
  const band = h * 0.075;
  const gb = c.createLinearGradient(0, y, 0, y + band * 1.8);
  gb.addColorStop(0, 'rgba(31,58,104,0.92)');
  gb.addColorStop(0.45, 'rgba(31,58,104,0.55)');
  gb.addColorStop(1, 'rgba(31,58,104,0)');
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

  // ── layout
  const pad = S * 0.05;
  const titleH = h * 0.13;
  const capH = h * (pr ? 0.14 : 0.13);
  const yLabW = w * (pr ? 0.17 : 0.15);
  const xLabH = h * 0.1;
  const limitGap = h * 0.1;
  const cx0 = x + pad + yLabW;
  const cx1 = x + w - pad * 1.1;
  const cyTop = y + band + titleH + limitGap;
  const cyBot = y + h - pad * 0.6 - capH - xLabH;
  const N = s.N;
  const DAYS = N * 1.12;
  const X = (days: number) => cx0 + (days / DAYS) * (cx1 - cx0);
  const Y = (dbl: number) => cyBot - (dbl / N) * (cyBot - cyTop);

  // ── title band (white on the Prussian band's light end): title left, how-to-read right
  c.globalAlpha = (o.alpha ?? 1) * pKey;
  c.fillStyle = INK.key;
  const tBox = { x: x + pad, y: y + band * 0.9, w: w * 0.5, h: titleH };
  drawFitted(c, fitText(c, W.title, tBox, { id: 'world/chorus/title', family: 'Fraunces', weight: 760, maxSize: titleH * 0.62, minSize: 10, maxLines: 1, upper: true, tracking: 0.06, valign: 'middle', padding: 1 }));
  c.fillStyle = 'rgba(26,23,20,0.78)';
  const kBox = { x: x + w * 0.52, y: y + band * 0.9, w: w * 0.48 - pad, h: titleH };
  drawFitted(c, fitText(c, W.key, kBox, { id: 'world/chorus/key', family: 'Fraunces', weight: 560, italic: true, maxSize: titleH * 0.46, minSize: 9, maxLines: 1, align: 'right', valign: 'middle', padding: 1 }));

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
  brush(c, [[cx0, cyTop - limitGap * 0.4], [cx0, cyBot]], Math.max(1.6, S * 0.006), INK.key, 3, { taper: 0.05 });
  brush(c, [[cx0, cyBot], [cx1, cyBot]], Math.max(1.6, S * 0.006), INK.key, 4, { taper: 0.05 });
  // y tick labels
  c.fillStyle = INK.key;
  for (let k = 0; k < W.yTicks.length; k++) {
    const yy = Y((k * N) / (W.yTicks.length - 1));
    const lb = { x: x + pad * 0.6, y: yy - h * 0.045, w: yLabW - pad * 0.5, h: h * 0.09 };
    drawFitted(c, fitText(c, W.yTicks[k], lb, { id: `world/chorus/ytick-${k}`, family: 'Fraunces', weight: 600, maxSize: h * 0.05, minSize: 8, maxLines: 1, upper: true, align: 'right', valign: 'middle', tracking: 0.03, padding: 1 }));
  }
  // x ticks + label
  for (let d = 0; d <= N; d += 10) {
    const lb = { x: X(d) - w * 0.05, y: cyBot + h * 0.005, w: w * 0.1, h: xLabH };
    drawFitted(c, fitText(c, String(d), lb, { id: `world/chorus/xtick-${d}`, family: 'Fraunces', weight: 600, maxSize: h * 0.05, minSize: 8, maxLines: 1, align: 'center', valign: 'middle', padding: 1 }));
  }
  const xl = { x: X(N) + w * 0.03, y: cyBot + h * 0.005, w: cx1 - X(N) - w * 0.02 + pad, h: xLabH };
  drawFitted(c, fitText(c, W.xLabel, xl, { id: 'world/chorus/xlabel', family: 'Fraunces', weight: 700, maxSize: h * 0.05, minSize: 8, maxLines: 1, upper: true, tracking: 0.08, align: 'left', valign: 'middle', padding: 1 }));

  // ── HEAT LIMIT: the ruled vermilion line at N doublings, a bokashi of heat wiped down under it
  const ly = Y(N);
  c.globalAlpha = (o.alpha ?? 1) * pCol;
  const gh = c.createLinearGradient(0, ly, 0, ly + (cyBot - cyTop) * 0.35);
  gh.addColorStop(0, `rgba(217,71,43,${0.28 + s.flash * 0.3})`);
  gh.addColorStop(1, 'rgba(217,71,43,0)');
  c.fillStyle = gh;
  c.fillRect(cx0 + 1, ly, cx1 - cx0 - 1, (cyBot - cyTop) * 0.35);
  c.globalAlpha = (o.alpha ?? 1) * pKey;
  const lw = Math.max(2.4, S * (0.012 + s.flash * 0.008));
  brush(c, [[cx0 - pad * 0.3, ly + 0.8], [cx1, ly - 0.6]], lw, INK.limit, 9, { taper: 0.03, wobble: 0.6 });
  // its label above the line, right; the note under it
  c.fillStyle = INK.limit;
  const limBox = { x: x + w * 0.42, y: ly - limitGap * 1.02, w: cx1 - (x + w * 0.42), h: limitGap * 0.95 };
  drawFitted(c, fitText(c, W.limit, limBox, { id: 'world/chorus/limit', family: 'Fraunces', weight: 800, maxSize: limitGap * 0.82, minSize: 9, maxLines: 1, upper: true, tracking: 0.08, align: 'right', valign: 'bottom', padding: 1 }));
  c.fillStyle = 'rgba(160,48,28,0.9)';
  const noteBox = { x: x + w * 0.38, y: ly + 2, w: cx1 - (x + w * 0.38), h: h * 0.07 };
  drawFitted(c, fitText(c, W.limitNote, noteBox, { id: 'world/chorus/limit-note', family: 'Fraunces', weight: 500, italic: true, maxSize: h * 0.045, minSize: 8, maxLines: 1, align: 'right', valign: 'top', padding: 1 }));

  // ── the two counters' lines
  // ×2 / DAY: a staircase, one step per day (a doubling at each day's end), Prussian, its fill wiped under it
  const dSteps = s.day.steps;
  const dWhole = Math.floor(dSteps + 1e-6);
  const dayPts: [number, number][] = [[X(0), Y(0)]];
  for (let k = 0; k < Math.min(dWhole, N); k++) {
    dayPts.push([X(k + 1), Y(k)], [X(k + 1), Y(k + 1)]);
  }
  const dHeadX = dWhole >= N ? X(N) : X(dWhole + (dSteps - dWhole));
  const dHeadY = Y(Math.min(N, dWhole));
  if (dWhole < N) dayPts.push([dHeadX, dHeadY]);
  if (s.day.show > 0.01 && dayPts.length > 1) {
    // the fill under the staircase (registration slipped a hair from the key)
    c.globalAlpha = (o.alpha ?? 1) * pCol * s.day.show * 0.9;
    c.save();
    c.translate(1.4, -1.0);
    c.beginPath();
    c.moveTo(dayPts[0][0], cyBot);
    for (const p of dayPts) c.lineTo(p[0], p[1]);
    c.lineTo(dayPts[dayPts.length - 1][0], cyBot);
    c.closePath();
    const gf = c.createLinearGradient(0, cyTop, 0, cyBot);
    gf.addColorStop(0, 'rgba(31,58,104,0.62)');
    gf.addColorStop(1, 'rgba(31,58,104,0.12)');
    c.fillStyle = gf;
    c.fill();
    c.fillStyle = grainFill(c);
    c.fill();
    c.restore();
    c.globalAlpha = (o.alpha ?? 1) * pKey * s.day.show;
    brush(c, dayPts, Math.max(2, S * 0.008), INK.day, 21, { taper: 0.02, wobble: 0.3 });
  }
  // ×2 / HOUR: the same 30 steps in 30 hours (1¼ days): a cliff hard by the axis, in sumi
  const hSteps = s.hour.steps;
  const hWhole = Math.floor(hSteps + 1e-6);
  const hourPts: [number, number][] = [[X(0), Y(0)]];
  for (let k = 0; k < Math.min(hWhole, N); k++) hourPts.push([X((k + 1) / 24), Y(k)], [X((k + 1) / 24), Y(k + 1)]);
  if (hWhole < N) hourPts.push([X((hSteps) / 24), Y(hWhole)]);
  const hHeadX = hourPts[hourPts.length - 1][0];
  const hHeadY = hourPts[hourPts.length - 1][1];
  if (s.hour.show > 0.01 && hourPts.length > 1) {
    c.globalAlpha = (o.alpha ?? 1) * pKey * s.hour.show;
    brush(c, hourPts, Math.max(2.4, S * 0.01), INK.hour, 33, { taper: 0.02, wobble: 0.2 });
  }

  // ── the counters' tags (printed slips riding the heads)
  const tagH = h * (pr ? 0.2 : 0.19);
  const tagW = w * (pr ? 0.34 : 0.3);
  const drawTag = (hx: number, hy: number, side: 'right' | 'left', ink: string, name: string, clock: string, note: string, count: number, show: number, hitAmt: number, id: string) => {
    if (show <= 0.01) return;
    // the head: a printed dot
    c.globalAlpha = (o.alpha ?? 1) * show;
    c.fillStyle = ink;
    c.beginPath();
    c.arc(hx, hy, Math.max(3, S * 0.016) * (1 + hitAmt * 0.6), 0, Math.PI * 2);
    c.fill();
    // the slip, kept inside the chart and under the line
    let tx = side === 'right' ? hx + S * 0.03 : hx - S * 0.03 - tagW;
    tx = Math.max(cx0 + 4, Math.min(cx1 - tagW, tx));
    let ty = hy - tagH * 0.5;
    ty = Math.max(ly + h * 0.075, Math.min(cyBot - tagH - 3, ty));
    c.globalAlpha = (o.alpha ?? 1) * show;
    c.fillStyle = '#FBF5E6';
    c.fillRect(tx, ty, tagW, tagH);
    c.fillStyle = paperFill(c, '#FBF5E6');
    c.fillRect(tx, ty, tagW, tagH);
    c.strokeStyle = ink;
    c.lineWidth = Math.max(1.4, S * 0.005);
    c.strokeRect(tx, ty, tagW, tagH);
    // a colour bar on the slip's left edge (its line's pigment)
    c.fillStyle = ink;
    c.fillRect(tx, ty, Math.max(3, tagW * 0.035), tagH);
    const ix = tx + tagW * 0.07;
    const iw = tagW * 0.89;
    // row 1: the counter's name (left) and its clock (right)
    c.fillStyle = ink;
    drawFitted(c, fitText(c, name, { x: ix, y: ty + tagH * 0.04, w: iw * 0.5, h: tagH * 0.34 }, { id: `${id}/name`, family: 'Fraunces', weight: 800, maxSize: tagH * 0.3, minSize: 8, maxLines: 1, upper: true, valign: 'middle', padding: 1 }));
    c.fillStyle = WD.sumi;
    drawFitted(c, fitText(c, clock, { x: ix + iw * 0.5, y: ty + tagH * 0.04, w: iw * 0.5, h: tagH * 0.34 }, { id: `${id}/clock`, family: 'Fraunces', weight: 700, maxSize: tagH * 0.28, minSize: 8, maxLines: 1, upper: true, align: 'right', valign: 'middle', tracking: 0.04, padding: 1 }));
    // row 2: the count, big
    drawFitted(c, fitText(c, commas(count), { x: ix, y: ty + tagH * 0.36, w: iw, h: tagH * 0.38 }, { id: `${id}/count`, family: 'Fraunces', weight: 700, maxSize: tagH * 0.36, minSize: 8, maxLines: 1, valign: 'middle', padding: 1 }));
    // row 3: the unit (and the hour counter's note once it stops)
    c.fillStyle = 'rgba(26,23,20,0.72)';
    drawFitted(c, fitText(c, note ? `${W.unit}  ${note}` : W.unit, { x: ix, y: ty + tagH * 0.72, w: iw, h: tagH * 0.24 }, { id: `${id}/unit`, family: 'Fraunces', weight: 600, maxSize: tagH * 0.18, minSize: 7, maxLines: 1, upper: true, tracking: 0.08, valign: 'middle', padding: 1 }));
  };
  drawTag(dHeadX, dHeadY, dHeadX > cx0 + (cx1 - cx0) * 0.6 ? 'left' : 'right', INK.day, W.day, W.dayClock(Math.min(N, dWhole)), '', Math.pow(2, Math.min(N, dWhole)), s.day.show, s.day.hit, 'world/chorus/tag-day');
  drawTag(hHeadX, hHeadY, 'right', INK.hour, W.hour, W.hourClock(Math.min(N, hWhole)), s.hour.done ? W.hourNote : '', Math.pow(2, Math.min(N, hWhole)), s.hour.show, s.hour.hit, 'world/chorus/tag-hour');

  // ── the footer caption: printed in once the hour counter hits the line
  if (s.caption > 0.01) {
    c.globalAlpha = (o.alpha ?? 1) * s.caption;
    const fy = y + h - pad * 0.5 - capH;
    c.strokeStyle = 'rgba(26,23,20,0.5)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x + pad, fy);
    c.lineTo(x + w - pad, fy);
    c.stroke();
    c.fillStyle = WD.sumi;
    drawFitted(c, fitText(c, W.caption, { x: x + pad, y: fy + 2, w: w - 2 * pad, h: capH - 2 }, { id: 'world/chorus/caption', family: 'Fraunces', weight: 700, maxSize: capH * 0.55, minSize: 9, maxLines: 1, upper: true, tracking: 0.05, align: 'center', valign: 'middle', padding: 2 }));
  }
  c.restore();
}
