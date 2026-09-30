import { C, rgba } from '../../motion/palette.ts';
import { clamp, decay, ease, hash, lerp, seg } from '../../motion/math.ts';
import { drawRun, measure, setFont, type FontSpec } from '../../motion/type.ts';
import { chop, clean, heroLine } from '../../motion/kit/lyrics.ts';
import { knockout } from '../../motion/kit/plate.ts';
import { Camera, type Vec3 } from '../../motion/lattice.ts';
import type { Growth } from '../../motion/growth.ts';
import { growthXf, type F } from './shared.ts';

function growthFor(F: F, id: string): { g: Growth; ox: number; oy: number } {
  const A = F.cache;
  if (id === 'ch2' || id === 'drop2') return { g: A.growthB, ox: 0, oy: 0 };
  if (id === 'ch3' || id === 'drop3') return { g: A.growthC, ox: 0, oy: 0 };
  return { g: A.growthA, ox: 0, oy: 0 };
}

/** draw a growth as light: wide soft halo + core + hot hairline */
export function drawGrowthLight(F: F, g: Growth, prog: number, xf: (x: number, y: number) => [number, number], gain = 1) {
  const { glow } = F;
  const k = F.c.audio.kickP(F.c.t, 0.14);
  const bright = gain * (0.75 + 0.45 * k);
  glow.save();
  glow.globalCompositeOperation = 'lighter';
  g.draw(glow, prog, {
    color: rgba(C.cherenkovDeep, 0.28 * bright),
    widthFn: (th, age) => (1 + th * 13) * Math.min(1, age * 30),
    transform: xf,
  });
  g.draw(glow, prog, {
    color: rgba(C.cherenkov, 0.75 * bright),
    widthFn: (th, age) => (0.6 + th * 5) * Math.min(1, age * 40),
    transform: xf,
  });
  g.draw(glow, prog, {
    color: rgba(C.cherenkovHot, 0.9 * bright),
    widthFn: (th) => 0.5 + th * 2.2,
    transform: xf,
  });
  // growing tips spark
  const tips = g.tips(prog, 0.012);
  glow.fillStyle = rgba(C.cherenkovHot, 0.9);
  for (let i = 0; i < tips.length; i += 2) {
    const [x, y] = xf(tips[i].x, tips[i].y);
    glow.beginPath();
    glow.arc(x, y, 1.6 + hash(i, 4) * 1.8, 0, Math.PI * 2);
    glow.fill();
  }
  glow.restore();
}

/** hero lyric block for a chorus section */
function chorusLyrics(F: F, id: string) {
  const { s, c, glow, ink } = F;
  const t = c.t;
  const lines = c.linesIn(id);
  const lead = lines.filter((l) => l.voice !== 'backing');
  const size = s.portrait ? 92 : 118;
  const anyActive = lead.some((L) => t >= L.t0 - 0.2 && t <= L.t1 + 0.8);
  if (anyActive) knockout(glow, s.cx, s.cy - 10, s.W * (s.portrait ? 0.55 : 0.46), size * 1.25, 0.9);
  lead.forEach((L, i) => {
    const next = lead[i + 1];
    const hold = next ? Math.max(0, next.t0 - L.t1 - 0.16) : 1.2;
    const isItTalks = L.text === 'It talks';
    const isGrown = /^Grown, not crafted$/.test(L.text);
    let big = isItTalks ? 1.6 : isGrown ? 1.35 : 1;
    // long lines shrink (to a floor) before they wrap
    const maxW = s.W * (s.portrait ? 0.86 : 0.8);
    const wpk = measure(F.hud, { family: 'Fraunces', size: size * big, weight: 780 }, L.text);
    if (wpk > maxW) big *= Math.max(s.portrait ? 0.62 : 0.74, maxW / wpk);
    const base = {
      cx: s.cx,
      cy: s.cy + (isGrown ? -30 : 0),
      maxW: s.W * (s.portrait ? 0.86 : 0.8),
      size: size * big,
      weightRest: isItTalks ? 200 : 260,
      weightPeak: isItTalks ? 700 : 780,
      hold,
      fadeDur: next ? 0.12 : 0.5,
      outline: (w: string) => isGrown && /not|crafted/i.test(w),
    };
    // halo on the glow layer, crisp letterforms on the hud layer
    heroLine(glow, L, t, { ...base, color: C.cherenkov, alpha: 0.4 });
    heroLine(F.hud, L, t, { ...base, color: C.cherenkovHot });
  });
  // backing echoes, small mono under the hero
  for (const L of lines.filter((l) => l.voice === 'backing')) {
    const p = seg(t, L.t0, L.t0 + 0.08) * (1 - seg(t, L.t1 + 0.2, L.t1 + 0.6));
    if (p <= 0) continue;
    glow.save();
    glow.globalAlpha = p * 0.85;
    glow.fillStyle = C.cherenkovMist;
    drawRun(glow, { family: 'Martian Mono', size: s.portrait ? 24 : 26, weight: 300, tracking: 0.2 }, clean(L.text).toUpperCase(), s.cx, s.cy + size * 1.25, {
      align: 'center',
    });
    glow.restore();
  }
}

// ---------------------------------------------------------------------------
// CHORUS

export function chorus(F: F, id: 'ch1' | 'ch2' | 'ch3') {
  const { s, c, ink, glow } = F;
  const t = c.t;
  const lb = c.rel(id); // 0..8 bars
  const { g, ox, oy } = growthFor(F, id);
  const startNight = id === 'ch3';
  // growth progress: explosive start, then keeps creeping
  const prog = clamp(ease.outCubic(seg(lb, 0, 6.5)) * 0.92 + seg(lb, 6.5, 8) * 0.08);
  const zoom = 1 + 0.06 * seg(lb, 0, 8);
  const rootShift = id === 'ch2' ? { x: 0, y: 0 } : { x: 0, y: 0 };
  const xf = growthXf(s, zoom, ox + rootShift.x, oy + rootShift.y);
  // burn: the growth chars the paper, exposing night beneath
  if (!startNight) {
    const burn = seg(lb, 0, 5.5);
    const cover = ease.inOutCubic(seg(lb, 2.5, 5.2));
    // paper itself darkens as it's consumed
    F.s.P.paper = mixRGB(F.s.P.paper, [0.024, 0.031, 0.051], cover);
    ink.save();
    // charred edge: a graphite halo just outside the burn
    g.draw(ink, prog, {
      color: rgba('#2B2016', 0.35),
      widthFn: (th, age) => (8 + th * 50) * Math.min(1, age * 12) + age * 1100 + 26,
      transform: xf,
      alpha: 1 - cover,
    });
    g.draw(ink, prog, {
      color: C.night,
      widthFn: (th, age) => (8 + th * 50) * Math.min(1, age * 12) + age * 1100,
      transform: xf,
    });
    ink.restore();
  } else {
    F.s.P.paper = [0.024, 0.031, 0.051];
  }
  drawGrowthLight(F, g, prog, xf, 1);
  // impact at the downbeat
  const imp = decay(t - c.T(c.sec(id).bar), 0.18);
  F.s.P.flash = Math.max(F.s.P.flash, imp * 0.55);
  F.s.P.bloom = 1.0 + 0.6 * imp;
  // root flare
  const [rx, ry] = xf(g.nodes[0].x, g.nodes[0].y);
  const fr = 30 + 400 * imp;
  const rg = glow.createRadialGradient(rx, ry, 0, rx, ry, fr);
  rg.addColorStop(0, rgba(C.cherenkovHot, 0.9));
  rg.addColorStop(1, rgba(C.cherenkovDeep, 0));
  glow.fillStyle = rg;
  glow.fillRect(rx - fr, ry - fr, fr * 2, fr * 2);
  chorusLyrics(F, id);
}

function mixRGB(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

// ---------------------------------------------------------------------------
// DROP: the grown thing, alive; energy pulses from the root on every kick

export function drop(F: F, id: 'drop1' | 'drop2' | 'drop3') {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  const lb = c.rel(id);
  const chorusId = id === 'drop1' ? 'ch1' : id === 'drop2' ? 'ch2' : 'ch3';
  const { g, ox, oy } = growthFor(F, chorusId);
  F.s.P.paper = [0.024, 0.031, 0.051];
  const zoom = 1.06 + 0.1 * ease.inOutCubic(seg(lb, 0, 8)) + 0.03 * c.audio.kickP(t, 0.1);
  const xf = growthXf(s, zoom, ox, oy);
  numberTunnel(F, lb);
  drawGrowthLight(F, g, 1, xf, 0.55);
  // traveling fronts from the last kicks
  const kicks = c.audio.kick;
  let maxDepth = 1;
  for (const n of g.nodes) maxDepth = Math.max(maxDepth, n.depth);
  const speed = maxDepth * 1.6; // depth units per second
  glow.save();
  glow.globalCompositeOperation = 'lighter';
  glow.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const i = lastKickIndex(kicks, t) - k;
    if (i < 0) continue;
    const age = t - kicks[i];
    const front = age * speed;
    const band = maxDepth * 0.05;
    if (front > maxDepth + band) continue;
    const path = new Path2D();
    const pathHot = new Path2D();
    for (const n of g.nodes) {
      if (n.parent < 0) continue;
      const d = Math.abs(n.depth - front);
      if (d > band) continue;
      const p = g.nodes[n.parent];
      const [x0, y0] = xf(p.x, p.y);
      const [x1, y1] = xf(n.x, n.y);
      (d < band * 0.35 ? pathHot : path).moveTo(x0, y0);
      (d < band * 0.35 ? pathHot : path).lineTo(x1, y1);
    }
    const fade = 1 - age / 1.2;
    glow.globalAlpha = clamp(fade);
    glow.strokeStyle = rgba(C.cherenkov, 0.9);
    glow.lineWidth = 5;
    glow.stroke(path);
    glow.strokeStyle = rgba(C.cherenkovHot, 1);
    glow.lineWidth = 3;
    glow.stroke(pathHot);
  }
  glow.restore();
  // chops: one giant word per sung word
  const lines = c.linesIn(id);
  for (const L of lines) {
    L.words.forEach((w, wi) => {
      const next = L.words[wi + 1];
      const dur = next ? next.t0 - w.t0 : Math.max(0.6, L.t1 - w.t0 + 0.5);
      const word = clean(w.text).replace(/,$/, '').toUpperCase();
      const outline = /NOT|CRAFTED|MADE/.test(word);
      const co = { cx: s.cx, cy: s.cy, maxW: s.W * 0.9, maxH: s.H * 0.55, weight: outline ? 200 : 900, outline, dur };
      chop(glow, word, t, w.t0, { ...co, color: C.cherenkov, alpha: outline ? 0.3 : 0.4, lineWidth: outline ? 6 : undefined });
      chop(hud, word, t, w.t0, { ...co, color: outline ? C.nightInk : C.cherenkovHot, lineWidth: outline ? 2.5 : undefined });
      const age = t - w.t0;
      if (age >= 0 && age < 0.25) F.s.P.flash = Math.max(F.s.P.flash, 0.25 * decay(age, 0.05));
    });
  }
  // stutter / end-of-drop glitch
  const endGlitch = seg(lb, 7.5, 8);
  if (c.audio.stutter(t) || endGlitch > 0) {
    F.s.P.glitch = Math.max(0.35, endGlitch);
    F.s.P.aberration = 2.5;
  }
  // tally in the corner
  hud.save();
  hud.fillStyle = C.nightDim;
  const mono: FontSpec = { family: 'Martian Mono', size: 13, weight: 400, tracking: 0.12 };
  drawRun(hud, mono, `NODES ${String(g.nodes.length).padStart(6, '0')}  ·  DEPTH ${maxDepth}  ·  DESIGNED BY: NOBODY`, s.W * 0.075, s.H * 0.9);
  hud.restore();
  void ease;
}

function lastKickIndex(kicks: number[], t: number) {
  let lo = 0;
  let hi = kicks.length - 1;
  if (hi < 0 || kicks[0] > t) return -1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (kicks[m] <= t) lo = m;
    else hi = m - 1;
  }
  return lo;
}

/** the weights, in 3D, rushing past: a tunnel of numbers */
export function numberTunnel(F: F, lb: number) {
  const { s, c, hud } = F;
  const t = c.t;
  const cam = new Camera().set({ eye: [0, 0, 0], target: [0, 0, 1], fov: 70, cx: s.cx, cy: s.cy, h: s.H });
  const speed = 9;
  const depth = 60;
  const mono: FontSpec = { family: 'Martian Mono', size: 18, weight: 400 };
  setFont(hud, mono);
  hud.save();
  hud.fillStyle = C.nightInk;
  const N = 420;
  for (let i = 0; i < N; i++) {
    const ang = hash(i, 1) * Math.PI * 2;
    const rad = 3 + hash(i, 2) * 5;
    const z = depth - ((t * speed + hash(i, 3) * depth) % depth);
    const p: Vec3 = [Math.cos(ang) * rad, Math.sin(ang) * rad, z];
    const q = cam.project(p);
    if (!q.ok) continue;
    const a = clamp(1 - z / depth) * clamp(z / 4) * 0.45;
    if (a < 0.02) continue;
    const sc = q.s / 60;
    hud.globalAlpha = a;
    hud.save();
    hud.translate(q.x, q.y);
    hud.scale(sc, sc);
    hud.fillText(F.cache.weights[i * 7 % F.cache.weights.length], 0, 0);
    hud.restore();
  }
  hud.restore();
  void lb;
}
