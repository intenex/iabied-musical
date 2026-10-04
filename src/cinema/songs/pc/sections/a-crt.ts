import { drawChain, drawGrid, drawBurst, gridCount, fmt, treeRowY, CRT_INK, SPARKS, SLOW_CELLS } from '../../../heroes/pc-sparks.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { SHARED, PC_V1 } from '../copy.ts';
import type { V1Times } from './a-time.ts';

/**
 * V1's CRT screens (builder A): everything the SPARK MONITOR shows in verse 1, drawn onto the room's CRT canvas
 * (1024 × 768) as a pure function of t and the verse's word times. Phosphor green for the fast sparks and text,
 * slow-spark blue for the 65 slow ones (pc-sparks CRT_INK); the room's CRT shader adds the raster and the glow.
 *
 *   screen    from → to                       what it shows
 *   chain     "Split" → "So"                  one atom splits; its sparks split more; STEP n · n MILLIONTHS OF A SECOND
 *   ledger    "Out" → "They"                  10,000 sparks count up in a 100 × 100 grid; 65 turn blue on "sixty-five"
 *   burst     "They" → "Ten thousand"         fast ones fly at once; the slow ones hang for seconds, then fly (twice)
 *   rounds    "Ten thousand" → "Now"          THIS ROUND 10,000 → NEXT ROUND 10,000 / 10,006 (9,941 without the slow)
 *                                             / 10,065 (still 10,000 without the slow: the fast ones alone)
 *   blink     "Now" → end                     the chain again, doubling until the screen whites out on "blink"
 */

// ---------------------------------------------------------------- tweakables
/** the chain's generation reached at each word (fractional; the tree has CHAIN_MAX generations) */
const CHAIN_MAX = 11;
/** the slow ones turn blue over this long after "sixty-five" (s) */
const BLUE_DUR = 1.1;
/** NEXT ROUND: how long the slow ones take to lift out / the extras take to fly into the holes (s) */
const LIFT_DUR = 0.55;
const REFILL_DUR = 0.9;
/** after "ones" the slow ones come back this much later (s) */
const BACK_LAG = 0.15;
/** the chain: the young tree is stretched to fill the screen's height, up to this much (the rows close up as it grows) */
const CHAIN_STRETCH = 2.6;
/** the ledger's macro (v1 S4b, "sixty-five are slow"): the window of the 100 × 100 grid the camera fills, in cells
 *  (16:9 and 9:16), and the callout's type size (canvas px) */
export const MACRO = { cols: 26, rows: 15, colsP: 12, rowsP: 21, label: 7, band: 0.38 };

const MONO = 'Martian Mono';
/** the tube's curved face and bezel crop the canvas edges: keep text inside this margin (px) */
const SAFE = 92;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const ease = (u: number) => u * u * (3 - 2 * u);

/** piecewise-linear keys [t, v] */
function keys(t: number, k: [number, number][]) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (t <= k[i][0]) {
      const [t0, v0] = k[i - 1], [t1, v1] = k[i];
      return v0 + ((t - t0) / Math.max(1e-4, t1 - t0)) * (v1 - v0);
    }
  }
  return k[k.length - 1][1];
}

export type CrtScreen = 'chain' | 'ledger' | 'burst' | 'rounds' | 'blink' | 'idle';

export function screenAt(t: number, V: V1Times): CrtScreen {
  if (t < V.split - 0.4) return 'idle';
  if (t < V.so - 0.3) return 'chain';
  if (t < V.out - 0.25) return 'idle';
  if (t < V.they - 0.15) return 'ledger';
  if (t < V.tenK - 0.15) return 'burst';
  if (t < V.now - 0.15) return 'rounds';
  return 'blink';
}

// ---------------------------------------------------------------- phosphor text
function text(c: CanvasRenderingContext2D, s: string, box: { x: number; y: number; w: number; h: number }, o: { id: string; size: number; align?: 'left' | 'center' | 'right'; color?: string; alpha?: number; weight?: number; lines?: number }) {
  const a = o.alpha ?? 1;
  if (a <= 0.01) return;
  const r = fitText(c, s, box, { id: o.id, family: MONO, weight: o.weight ?? 500, maxSize: o.size, minSize: 12, upper: true, align: o.align ?? 'left', valign: 'middle', maxLines: o.lines ?? 1, padding: 2 });
  c.globalAlpha = a;
  c.fillStyle = o.color ?? CRT_INK.fast;
  drawFitted(c, r);
  c.globalAlpha = 1;
}

function banner(c: CanvasRenderingContext2D, w: number, t: number) {
  text(c, PC_V1.banner, { x: SAFE + 44, y: 44, w: w * 0.42, h: 32 }, { id: 'pc/v1/crt-banner', size: 24, alpha: 0.75 });
  // the cursor blinks at the end of the banner line (a real character cell)
  if (Math.floor(t * 2) % 2 === 0) {
    c.fillStyle = CRT_INK.fast;
    c.globalAlpha = 0.7;
    c.fillRect(SAFE + 44 + w * 0.42 + 6, 48, 14, 22);
    c.globalAlpha = 1;
  }
  c.strokeStyle = CRT_INK.fast;
  c.globalAlpha = 0.35;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(SAFE + 20, 84);
  c.lineTo(w - SAFE - 20, 84);
  c.stroke();
  c.globalAlpha = 1;
}

/** draw the whole V1 screen at t */
export function drawV1Crt(c: CanvasRenderingContext2D, w: number, h: number, t: number, V: V1Times, o: { portrait?: boolean; macroFrom?: number } = {}) {
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  const scr = screenAt(t, V);
  if (scr !== 'blink' || t < V.blink) banner(c, w, t);
  switch (scr) {
    case 'chain':
      return chainScreen(c, w, h, t, V);
    case 'ledger':
      return ledgerScreen(c, w, h, t, V, o);
    case 'burst':
      return burstScreen(c, w, h, t, V);
    case 'rounds':
      return roundsScreen(c, w, h, t, V);
    case 'blink':
      return blinkScreen(c, w, h, t, V);
    default:
      return;
  }
}

// ---------------------------------------------------------------- chain
export function chainGen(t: number, V: V1Times) {
  return keys(t, [
    [V.split, 0],
    [V.throws, 1],
    [V.every, 1.15],
    [V.split2, 2],
    [V.another, 3],
    [V.millionth, 3.2],
    [V.second, 4],
    [V.again, 5],
    [V.again2, 6],
    [V.oneAfter, 7],
    [V.another1, 8],
    [V.another2, 9.6],
    [V.chainEnd, CHAIN_MAX - 0.3],
  ]);
}

function chainScreen(c: CanvasRenderingContext2D, w: number, h: number, t: number, V: V1Times) {
  // a family tree: the first atom near the top, each generation of sparks one row down
  const cx = w / 2, cy = h * 0.17, R = h * 0.36;
  const gen = t < V.split ? -1 : chainGen(t, V);
  // the young tree fills the height down to the caption: rows stretched until the newest generations need the room
  const treeH = h * 0.6, room = h - 150 - cy;
  const ys = Math.min(CHAIN_STRETCH, Math.max(1, room / Math.max(1, treeRowY(Math.min(CHAIN_MAX, Math.max(1, gen + 1)), treeH, CHAIN_MAX))));
  if (gen < 0) {
    // the atom, waiting
    c.fillStyle = CRT_INK.fast;
    c.globalAlpha = 0.8 + 0.2 * Math.sin(t * 6);
    c.beginPath();
    c.arc(cx, cy, 7, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
  } else drawChain(c, { x: cx, y: cy, r: R, gen, maxGen: CHAIN_MAX, seed: 3, dot: 4.5, persist: 5, layout: 'down', w: w * 0.86, h: treeH, yScale: ys });
  // labels: the atom, its sparks, then the rule and the step counter
  const atomA = seg(t, V.split - 0.3, V.split) * (1 - seg(t, V.every - 0.2, V.every + 0.1));
  if (atomA > 0) {
    c.strokeStyle = CRT_INK.fast;
    c.globalAlpha = atomA * 0.7;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(cx + 14, cy + 4);
    c.lineTo(cx + 80, cy + 4);
    c.stroke();
    c.globalAlpha = 1;
    text(c, PC_V1.chain.atom, { x: cx + 88, y: cy - 20, w: 360, h: 48 }, { id: 'pc/v1/crt-atom', size: 38, alpha: atomA });
  }
  const sparkA = seg(t, V.sparks - 0.1, V.sparks + 0.15) * (1 - seg(t, V.every - 0.2, V.every + 0.1));
  // under the first two sparks (row 1 of the tree, wherever the stretch puts it)
  if (sparkA > 0) text(c, PC_V1.chain.sparks, { x: cx - 120, y: cy + treeRowY(1, treeH, CHAIN_MAX) * ys + 26, w: 240, h: 48 }, { id: 'pc/v1/crt-sparks', size: 38, alpha: sparkA, align: 'center' });
  const eachA = seg(t, V.every - 0.1, V.every + 0.2) * (1 - seg(t, V.millionth - 0.25, V.millionth));
  if (eachA > 0) text(c, PC_V1.chain.each, { x: SAFE, y: h - 104, w: w - 2 * SAFE, h: 56 }, { id: 'pc/v1/crt-each', size: 40, alpha: eachA, align: 'center' });
  if (t >= V.millionth - 0.25) {
    const n = Math.max(1, Math.floor(gen));
    const a = seg(t, V.millionth - 0.25, V.millionth);
    text(c, PC_V1.chain.step(n), { x: w - SAFE - 244, y: 44, w: 200, h: 32 }, { id: 'pc/v1/crt-step', size: 26, align: 'right', alpha: a });
    text(c, PC_V1.chain.elapsed(n), { x: SAFE, y: h - 104, w: w - 2 * SAFE, h: 56 }, { id: 'pc/v1/crt-elapsed', size: 40, alpha: a, align: 'center' });
  }
}

// ---------------------------------------------------------------- ledger
/** the ledger's 100 × 100 grid on the 1024 × 768 screen (canvas px) */
export function ledgerGeom(w = 1024, h = 768) {
  const size = h * 0.66;
  return { x: (w - size) / 2, y: h * 0.16, size, cell: size / 100 };
}

/** the macro's window of the grid: the one (of its size) holding the most slow cells in its open part (above the
 *  readout band, clear of the edges), and the slow cell nearest that part's centre (the one the callout rings). Pure. */
const macroCache = new Map<string, { c0: number; r0: number; cols: number; rows: number; focus: number }>();
export function macroWindow(portrait: boolean) {
  const cols = portrait ? MACRO.colsP : MACRO.cols, rows = portrait ? MACRO.rowsP : MACRO.rows;
  const key = `${cols}x${rows}`;
  const hit = macroCache.get(key);
  if (hit) return hit;
  const open = Math.floor(rows * (1 - MACRO.band));
  let best = { c0: 0, r0: 0, n: -1, d: 1e9 };
  for (let r0 = 4; r0 + rows <= 96; r0++) {
    for (let c0 = 4; c0 + cols <= 96; c0++) {
      let n = 0;
      for (const i of SLOW_CELLS) {
        const r = Math.floor(i / 100), cc = i % 100;
        if (r >= r0 + 1 && r < r0 + open - 1 && cc >= c0 + 1 && cc < c0 + cols - 1) n++;
      }
      // prefer the window nearest the grid's centre among the richest
      const d = Math.hypot(c0 + cols / 2 - 50, r0 + rows / 2 - 50);
      if (n > best.n || (n === best.n && d < best.d)) best = { c0, r0, n, d };
    }
  }
  let focus = -1, fd = 1e9;
  for (const i of SLOW_CELLS) {
    const r = Math.floor(i / 100), cc = i % 100;
    if (r < best.r0 + 1 || r >= best.r0 + open - 1 || cc < best.c0 + 1 || cc >= best.c0 + cols - 1) continue;
    const d = Math.hypot(cc - (best.c0 + cols / 2), (r - (best.r0 + open / 2)) * 1.3);
    if (d < fd) {
      fd = d;
      focus = i;
    }
  }
  const out = { c0: best.c0, r0: best.r0, cols, rows, focus };
  macroCache.set(key, out);
  return out;
}

/** the macro window as a canvas rect (px) */
export function macroRect(portrait: boolean, w = 1024, h = 768) {
  const g = ledgerGeom(w, h), m = macroWindow(portrait);
  return { x0: g.x + m.c0 * g.cell, y0: g.y + m.r0 * g.cell, x1: g.x + (m.c0 + m.cols) * g.cell, y1: g.y + (m.r0 + m.rows) * g.cell };
}

function ledgerScreen(c: CanvasRenderingContext2D, w: number, h: number, t: number, V: V1Times, o: { portrait?: boolean; macroFrom?: number }) {
  const { size, x, y } = ledgerGeom(w, h);
  const fill = ease(seg(t, V.out, V.tenSparks + 0.2));
  const blue = seg(t, V.sixtyFive, V.sixtyFive + BLUE_DUR);
  drawGrid(c, { x, y, size, fill, blue, t });
  const n = gridCount({ fill });
  text(c, PC_V1.ledger.title(fmt(n)), { x: SAFE, y: 80, w: w - 2 * SAFE, h: 48 }, { id: 'pc/v1/crt-ledger', size: 40, align: 'center' });
  const sA = seg(t, V.sixtyFive - 0.1, V.sixtyFive + 0.3);
  if (sA > 0) text(c, SHARED.sparks.slowLabel, { x: SAFE, y: h - 98, w: w - 2 * SAFE, h: 52 }, { id: 'pc/v1/crt-slow', size: 42, align: 'center', color: CRT_INK.slow, alpha: sA });
  // the macro's callout (only once the camera is in close): a reticle on one slow spark; a black readout band across
  // the window's foot with the label (the lyric sits on the band, under the label)
  if (o.macroFrom !== undefined && t >= o.macroFrom) {
    const a = seg(t, o.macroFrom, o.macroFrom + 0.25);
    const m = macroWindow(!!o.portrait), r = macroRect(!!o.portrait, w, h);
    const g = ledgerGeom(w, h);
    const fx = g.x + ((m.focus % 100) + 0.5) * g.cell, fy = g.y + (Math.floor(m.focus / 100) + 0.5) * g.cell;
    // corner brackets round the slow one
    const k = g.cell * 1.5, l = g.cell * 0.6;
    c.strokeStyle = CRT_INK.slow;
    c.lineWidth = 1.3;
    c.globalAlpha = a;
    c.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      c.moveTo(fx + sx * k, fy + sy * (k - l));
      c.lineTo(fx + sx * k, fy + sy * k);
      c.lineTo(fx + sx * (k - l), fy + sy * k);
    }
    c.stroke();
    const by = r.y0 + (r.y1 - r.y0) * (1 - MACRO.band);
    c.fillStyle = '#000';
    c.globalAlpha = a;
    c.fillRect(r.x0 - 3 * g.cell, by, r.x1 - r.x0 + 6 * g.cell, r.y1 - by + 3 * g.cell);
    c.strokeStyle = CRT_INK.slow;
    c.globalAlpha = a * 0.6;
    c.lineWidth = 0.5;
    c.beginPath();
    c.moveTo(r.x0 - 3 * g.cell, by + 0.4);
    c.lineTo(r.x1 + 3 * g.cell, by + 0.4);
    c.stroke();
    c.globalAlpha = 1;
    const pad = g.cell * 0.7;
    const box = { x: r.x0 + pad, y: by + pad * 0.6, w: r.x1 - r.x0 - 2 * pad, h: (r.y1 - by) * (o.portrait ? 0.42 : 0.36) };
    const fr = fitText(c, SHARED.sparks.slowLabel, { x: box.x, y: box.y, w: box.w, h: box.h }, { id: `pc/v1/crt-macro-${o.portrait ? 'p' : 'l'}`, family: MONO, weight: 600, maxSize: MACRO.label, minSize: 3, upper: true, align: 'center', valign: 'middle', maxLines: 2, padding: 0.8 });
    c.globalAlpha = a;
    c.fillStyle = CRT_INK.slow;
    drawFitted(c, fr);
    c.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- burst
function burstScreen(c: CanvasRenderingContext2D, w: number, h: number, t: number, V: V1Times) {
  const cx = w / 2, cy = h * 0.52, R = h * 0.4;
  // two splits: on "They" (the slow ones fly on "fly") and on "and that little wait" (they fly on "owed")
  const b2 = V.wait - 0.66; // the line's first word, "and"
  const first = t < b2 - 0.2;
  const t0 = first ? V.they : b2;
  const hang = first ? V.fly - V.they : V.owed - b2;
  drawBurst(c, { x: cx, y: cy, r: R, t: t - t0, n: 150, slowN: 7, hang, fly: 0.3, seed: first ? 5 : 9, dot: 4 });
  // labels: FAST (a millionth of a second) along the flying ones, SLOW (seconds) by the hanging ones
  const u = t - t0;
  const fastA = seg(u, 0.05, 0.3) * (1 - seg(u, hang + 0.2, hang + 0.5));
  text(c, SHARED.sparks.fastLabel, { x: SAFE, y: 84, w: w - 2 * SAFE, h: 48 }, { id: 'pc/v1/crt-fast', size: 38, align: 'center', alpha: fastA });
  const slowA = seg(u, 0.2, 0.5) * (1 - seg(u, hang - 0.1, hang + 0.2));
  if (slowA > 0) {
    text(c, SHARED.sparks.slowWait, { x: cx + 60, y: cy - 24, w: 360, h: 48 }, { id: 'pc/v1/crt-slowwait', size: 38, color: CRT_INK.slow, alpha: slowA });
    // a stopwatch sweep round the hanging ones: a full turn per second
    c.strokeStyle = CRT_INK.slow;
    c.globalAlpha = slowA * 0.8;
    c.lineWidth = 3;
    c.beginPath();
    const a0 = -Math.PI / 2;
    c.arc(cx, cy, 44, a0, a0 + ((u % 1) || 0.001) * Math.PI * 2);
    c.stroke();
    for (let k = 0; k < Math.floor(u); k++) {
      c.fillStyle = CRT_INK.slow;
      c.fillRect(cx - 44 + k * 18, cy + 56, 10, 10);
    }
    c.globalAlpha = 1;
  }
  if (!first) {
    const wA = seg(t, V.wait - 0.1, V.wait + 0.25);
    text(c, PC_V1.burst.wait, { x: SAFE, y: h - 104, w: w - 2 * SAFE, h: 56 }, { id: 'pc/v1/crt-wait', size: 40, align: 'center', alpha: wA });
  }
}

// ---------------------------------------------------------------- rounds
function roundsScreen(c: CanvasRenderingContext2D, w: number, h: number, t: number, V: V1Times) {
  const size = w * 0.32;
  const lx = w * 0.12, rx = w * 0.56, gy = h * 0.23;
  // THIS ROUND: 10,000, always
  drawGrid(c, { x: lx, y: gy, size, t, blue: 1 });
  text(c, PC_V1.rounds.now, { x: lx, y: gy - 56, w: size, h: 40 }, { id: 'pc/v1/crt-now', size: 30, align: 'center' });
  text(c, fmt(SPARKS.per), { x: lx, y: gy + size + 34, w: size, h: 56 }, { id: 'pc/v1/crt-now-n', size: 48, align: 'center' });
  // the arrow between
  const arrowA = seg(t, V.make - 0.2, V.make + 0.1);
  if (arrowA > 0) {
    c.globalAlpha = arrowA;
    c.strokeStyle = CRT_INK.fast;
    c.lineWidth = 5;
    const ay = gy + size / 2;
    c.beginPath();
    c.moveTo(lx + size + 22, ay);
    c.lineTo(rx - 22, ay);
    c.moveTo(rx - 42, ay - 18);
    c.lineTo(rx - 22, ay);
    c.lineTo(rx - 42, ay + 18);
    c.stroke();
    c.globalAlpha = 1;
  }
  // NEXT ROUND: counts up, then six more, then sixty-five more; the slow ones lift out and come back
  const fill = ease(seg(t, V.make, V.more + 0.2));
  const sixIn = t >= V.six - 0.1 && t < V.sixtyFive2 - 0.1;
  const gone = t >= V.sixtyFive2 - 0.1;
  let extra = 0, extraIn = 0, lift = 0, refill = 0;
  if (sixIn) {
    extra = 6;
    extraIn = seg(t, V.six - 0.1, V.six + 0.3);
    lift = seg(t, V.waitSlow, V.waitSlow + LIFT_DUR) * (1 - seg(t, V.ones + BACK_LAG, V.ones + BACK_LAG + LIFT_DUR));
  } else if (gone) {
    extra = 65;
    extraIn = seg(t, V.sixtyFive2 - 0.1, V.sixtyFive2 + 0.5);
    lift = seg(t, V.fast - 0.3, V.fast - 0.3 + LIFT_DUR);
    refill = seg(t, V.fast + 0.25, V.fast + 0.25 + REFILL_DUR);
  }
  // without the slow ones at 10,006 the chain dies: the grid fades
  const dying = sixIn ? lift : 0;
  const nextA = seg(t, V.make - 0.1, V.make + 0.1);
  if (nextA > 0) {
    drawGrid(c, { x: rx, y: gy, size, t, fill, blue: 1, extra, extraIn, lift, refill: gone ? refill : 0, dim: dying * 0.55, alpha: nextA });
    text(c, PC_V1.rounds.next, { x: rx, y: gy - 56, w: size, h: 40 }, { id: 'pc/v1/crt-next', size: 30, align: 'center', alpha: nextA });
    // the count: 10,000 − the slow ones lifted out + the extras (the extras flying into the holes don't change it)
    const n = gridCount({ fill, extra, extraIn, lift });
    text(c, fmt(n), { x: rx, y: gy + size + 34, w: size, h: 56 }, { id: 'pc/v1/crt-next-n', size: 48, align: 'center', alpha: nextA });
  }
  // the status line
  let s1 = '', s2 = '', col: string = CRT_INK.fast, a = 1;
  if (!sixIn && !gone) {
    if (t >= V.steady - 0.15) {
      s1 = SHARED.sparks.steady.label;
      s2 = PC_V1.rounds.holds;
      a = seg(t, V.steady - 0.15, V.steady + 0.1);
    }
  } else if (sixIn) {
    if (lift > 0.02) {
      s1 = PC_V1.rounds.without;
      s2 = PC_V1.rounds.dies;
      col = CRT_INK.slow;
      a = seg(lift, 0, 0.3);
      if (t > V.ones + BACK_LAG) {
        s1 = PC_V1.rounds.back;
        s2 = SHARED.sparks.safe.note;
        col = CRT_INK.fast;
        a = 1;
      }
    } else if (t > V.ones) {
      s1 = `${SHARED.sparks.safe.label} · ${PC_V1.rounds.back}`;
      s2 = SHARED.sparks.safe.note;
    } else {
      s1 = SHARED.sparks.safe.label;
      s2 = t >= V.creeps - 0.1 ? PC_V1.rounds.creeps : '';
      a = seg(t, V.six - 0.1, V.six + 0.2);
    }
  } else {
    if (lift > 0.02) {
      s1 = PC_V1.rounds.without;
      s2 = refill > 0.5 ? `${SHARED.sparks.gone.note} · ${PC_V1.rounds.keeps}` : '';
      a = 1;
    } else {
      s1 = `${SHARED.sparks.gone.n} · ${SHARED.sparks.gone.label}`;
      a = seg(t, V.sixtyFive2 - 0.1, V.sixtyFive2 + 0.2);
    }
  }
  if (s1) text(c, s1, { x: SAFE, y: h - 150, w: w - 2 * SAFE, h: 50 }, { id: 'pc/v1/crt-status1', size: 40, align: 'center', color: col, alpha: a });
  if (s2) text(c, s2, { x: SAFE, y: h - 98, w: w - 2 * SAFE, h: 50 }, { id: 'pc/v1/crt-status2', size: 40, align: 'center', alpha: a });
}

// ---------------------------------------------------------------- blink
function blinkScreen(c: CanvasRenderingContext2D, w: number, h: number, t: number, V: V1Times) {
  const gen = keys(t, [
    [V.now - 0.15, 0],
    [V.doubles, 3],
    [V.doubles2, 6],
    [V.faster, 9],
    [V.blink, CHAIN_MAX + 0.4],
    [V.blinkEnd, CHAIN_MAX + 1.6],
  ]);
  drawChain(c, { x: w / 2, y: h * 0.5, r: h * 0.42, gen, maxGen: CHAIN_MAX, seed: 7, dot: 4, persist: 3 });
  const a = seg(t, V.faster - 0.1, V.faster + 0.15) * (1 - seg(t, V.blink - 0.05, V.blink + 0.1));
  if (a > 0) text(c, PC_V1.blink, { x: SAFE, y: h - 108, w: w - 2 * SAFE, h: 60 }, { id: 'pc/v1/crt-blink', size: 48, align: 'center', alpha: a, weight: 700 });
}
