import { C, rgba, rgbf } from '../../../motion/palette.ts';
import { clamp, decay, ease, hash, lerp, seg, spring } from '../../../motion/math.ts';
import { drawRun, measure, setFont, type FontSpec } from '../../../motion/type.ts';
import { drawOnText, extrudeText, flyText, glitchText, maskedText, scramble, slam, typeWall } from '../../../motion/fx/kinetic.ts';
import { embers, flare, orb, rays, shockwave, sparks } from '../../../motion/fx/particles.ts';
import { withCam } from '../../../motion/fx/camera2d.ts';
import { knockout } from '../../../motion/kit/plate.ts';
import type { Growth } from '../../../motion/growth.ts';
import { drawGrowthLight } from '../scenes-b.ts';
import { growthXf, type F } from '../shared.ts';
import { beatCam, flashOn, hit, leads, organism, stock, wordsFly, wt } from './kit.ts';

type ChorusId = 'ch1' | 'ch2' | 'ch3';
type DropId = 'drop1' | 'drop2' | 'drop3';
const NIGHT: [number, number, number] = [0.024, 0.031, 0.051];

function growthOf(F: F, id: string): Growth {
  if (id.endsWith('2')) return F.cache.growthB;
  if (id.endsWith('3')) return F.cache.growthC;
  return F.cache.growthA;
}

// ---------------------------------------------------------------------------
// CHORUS

export function chorus(F: F, id: ChorusId) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  const lb = c.rel(id);
  const g = growthOf(F, id);
  const startNight = id === 'ch3';
  const t0 = c.T(c.sec(id).bar);
  stock(F, startNight ? 'night' : 'paper');
  const prog = clamp(ease.outCubic(seg(lb, 0, 9)) * 0.92 + seg(lb, 9, 13) * 0.08);
  const cam = beatCam(F, 1.2);
  const zoom = 1 + 0.12 * seg(lb, 0, c.sec(id).bars);
  const xf = growthXf(s, zoom);
  if (!startNight) {
    const cover = ease.inOutCubic(seg(lb, 2.4, 5));
    s.P.night = cover;
    s.P.paper = [lerp(s.P.paper[0], NIGHT[0], cover), lerp(s.P.paper[1], NIGHT[1], cover), lerp(s.P.paper[2], NIGHT[2], cover)];
    F.th = { ...F.th, night: cover };
  }
  withCam(s, { ...cam, shake: cam.shake + hit(F, t0, 0.35) * 26 }, t, () => {
    if (!startNight) {
      g.draw(ink, prog, { color: rgba('#2B2016', 0.4), widthFn: (th, age) => (8 + th * 50) * Math.min(1, age * 12) + age * 1100 + 28, transform: xf });
      g.draw(ink, prog, { color: C.night, widthFn: (th, age) => (8 + th * 50) * Math.min(1, age * 12) + age * 1100, transform: xf });
    }
    // the grown mind itself appears behind in later choruses
    if (id !== 'ch1') {
      const size = Math.min(s.W, s.H) * (id === 'ch3' ? 1.15 : 0.95);
      organism().draw(
        s,
        { t, grow: 0.6 + 0.4 * seg(lb, 0, 6), pulse: c.audio.kickP(t, 0.18), rotY: t * 0.3, rotX: 0.3, arms: 13, glowGain: 0.45, ink: rgbf('#2E3A52'), glow: rgbf(C.cherenkov) },
        { x: s.cx - size / 2, y: s.cy - size / 2, w: size, h: size },
        seg(lb, 0.5, 2.5) * 0.9,
      );
    }
    drawGrowthLight(F, g, prog, xf, 1);
    rays(glow, s.cx, s.cy, t, { alpha: (startNight ? 0.1 : 0.05) + 0.2 * hit(F, t0, 0.6), len: 1800, n: 40 });
    embers(glow, t, { x: 0, y: 0, w: s.W, h: s.H, n: 110, alpha: 0.6 * seg(lb, 1, 3) });
    sparks(glow, s.cx, s.cy, t, t0, { n: 200, speed: 2200, life: 0.9, gravity: 500 });
    shockwave(glow, s.cx, s.cy, t, t0, { r: 1500, dur: 0.7, width: 12 });
    flare(glow, s.cx, s.cy, s.cx, s.cy, hit(F, t0, 0.5));
  });
  flashOn(F, t0, 0.7, 0.07);
  s.P.bloom = 1 + 0.6 * hit(F, t0, 0.3);
  gapWall(F, id);
  lines(F, id);
}

/** 0 it talks · 1 build · 2 grown · 3 nobody knows · 4 write · 5 grown again · 6 we know · 7 we don't know */
function chorusKind(ls: { text: string }[], li: number): number {
  const txt = ls[li].text;
  if (/^it talks/i.test(txt)) return 0;
  if (/build/i.test(txt)) return 1;
  if (/write/i.test(txt)) return 4;
  if (/^grown/i.test(txt)) return ls.slice(0, li).some((l) => /^grown/i.test(l.text)) ? 5 : 2;
  if (/^nobody/i.test(txt)) return 3;
  if (/don't know/i.test(txt)) return 7;
  return 6;
}

/** the three-bar instrumental in the middle of every chorus: the phrase as a moving wall */
function gapWall(F: F, id: ChorusId) {
  const { s, c, ink, glow } = F;
  const t = c.t;
  const ls = leads(F, id);
  const a = ls.find((l) => /^nobody/i.test(l.text));
  const b = ls.find((l) => /write/i.test(l.text));
  if (!a || !b) return;
  const k = seg(t, a.t1 + 0.2, a.t1 + 0.9) * (1 - seg(t, b.t0 - 0.7, b.t0 - 0.15));
  if (k <= 0) return;
  ink.save();
  ink.globalAlpha = k;
  typeWall(ink, t, {
    x: -100,
    y: -100,
    w: s.W + 200,
    h: s.H + 200,
    text: 'NOBODY KNOWS HOW',
    f: { family: 'Big Shoulders Display', size: s.portrait ? 120 : 170, weight: 900 },
    speed: 320,
    color: 'rgba(90,110,150,0.34)',
    alt: 'rgba(90,110,150,0.16)',
    outlineRows: (r) => r % 2 === 0,
    highlight: (r, col) => (r === Math.floor(t * 4) % 7 && col === 1 ? rgba(C.cherenkov, 0.85) : undefined),
    skew: -0.12,
  });
  ink.restore();
  // a kick-driven shockwave keeps the pulse alive while nothing is sung
  const kp = c.audio.kickP(t, 0.12);
  orb(glow, s.cx, s.cy, 20 + 60 * kp, k * 0.8);
}

function lines(F: F, id: ChorusId) {
  const { s, c, glow, hud, ink } = F;
  const t = c.t;
  const ls = leads(F, id);
  const backing = c.linesIn(id).filter((l) => l.voice === 'backing');
  const P = s.portrait;
  const W = s.W;
  // which line is current
  let li = 0;
  for (let k = 0; k < ls.length; k++) if (t >= ls[k].t0 - 0.12) li = k;
  const L = ls[li];
  const next = ls[li + 1];
  // treatments are keyed by what is sung, not by position (the final chorus
  // enters without "It talks")
  const i = chorusKind(ls, li);
  const endT = next ? Math.min(next.t0 - 0.12, L.t1 + 1.6) : L.t1 + 1.2;
  if (t > endT) return;
  const out = next && endT < next.t0 - 0.12 ? seg(t, endT - 0.5, endT) : next ? 0 : seg(t, L.t1 + 0.6, L.t1 + 1.2);
  knockout(glow, s.cx, s.cy, W * (P ? 0.55 : 0.47), s.H * (P ? 0.32 : 0.36), 0.92);
  const exitT = next ? next.t0 - 0.22 : undefined;
  const hot = C.cherenkovHot;
  const both = (fn: (cx: CanvasRenderingContext2D, col: string, a: number) => void) => {
    fn(glow, C.cherenkov, 0.45);
    fn(hud, hot, 1);
  };
  hud.save();
  hud.globalAlpha = 1 - out;
  switch (i) {
    case 0: {
      // IT TALKS: three different entrances across the three choruses
      if (id === 'ch2') {
        const f: FontSpec = { family: 'Martian Mono', size: P ? 150 : 230, weight: 200 };
        const p = seg(t, L.t0 - 0.05, L.t0 + 0.35);
        const txt = scramble('IT TALKS', p, t, 8);
        glitchText(hud, f, txt, s.cx, s.cy + f.size * 0.33, t, 0.3 + 0.7 * hit(F, L.t0, 0.25), { align: 'center', color: hot });
        drawRun(glow, f, txt, s.cx, s.cy + f.size * 0.33, { align: 'center', color: C.cherenkov });
      } else if (id === 'ch3') {
        const f: FontSpec = { family: 'Big Shoulders Display', size: P ? 260 : 420, weight: 900, tracking: 0.02 };
        const sc = spring(t - L.t0, 3, 0.45);
        hud.save();
        hud.translate(s.cx, s.cy + f.size * 0.34);
        hud.scale(lerp(2.2, 1, sc), lerp(2.2, 1, sc));
        extrudeText(hud, f, 'IT TALKS', 0, 0, { depth: 40, dx: 1.2, dy: 1.2, front: C.cherenkovHot, side: '#102a66', align: 'center' });
        hud.restore();
      } else {
        const f: FontSpec = { family: 'Fraunces', size: P ? 230 : 340, weight: 900, tracking: -0.03 };
        both((cx, col, a) => flyText(cx, f, 'It talks', s.cx, s.cy + f.size * 0.33, t, L.t0 - 0.05, { color: col, alpha: a, from: 'camera', trails: a === 1 ? 6 : 0, weightFrom: 200, weightTo: 900, stagger: 0.035, dur: 0.5, t1: exitT, exitTo: 'camera' }));
      }
      break;
    }
    case 1:
    case 4: {
      if (id === 'ch2') {
        // a column of slammed words, then the correction in light
        const verb = i === 1 ? 'BUILD' : 'WRITE';
        const words = ['WE', "DIDN'T", verb, 'IT,'];
        const f: FontSpec = { family: 'Big Shoulders Display', size: P ? 190 : 250, weight: 900, tracking: 0.02 };
        const rowH = f.size * 0.86;
        const y0 = s.cy - rowH * 1.5 + f.size * 0.34;
        const tGrew = wt(L, 4);
        words.forEach((w, k) => {
          const tk = wt(L, Math.min(k, 3));
          const fade = seg(t, tGrew, tGrew + 0.25);
          if (t < tk) return;
          hud.save();
          hud.globalAlpha = 1 - fade * 0.8;
          slam(hud, f, w, s.cx + (k % 2 ? 60 : -60), y0 + k * rowH, t, tk, { align: 'center', color: k === 2 ? C.red : C.nightInk, stroke: k === 2 ? undefined : 3, from: 1.8 });
          hud.restore();
        });
        const gf: FontSpec = { family: 'Fraunces', size: P ? 170 : 240, weight: 800, italic: true };
        both((cx, col, a) => flyText(cx, gf, 'we grew it', s.cx, s.cy + gf.size * 0.33, t, tGrew, { color: col, alpha: a, from: 'camera', trails: a === 1 ? 5 : 0, stagger: 0.04, weightFrom: 300, weightTo: 800, t1: exitT, exitTo: 'up' }));
        break;
      }
      // WE DIDN'T | BUILD IT, (struck) | WE GREW IT
      const verb = i === 1 ? 'BUILD IT,' : 'WRITE IT,';
      const m: FontSpec = { family: 'Martian Mono', size: P ? 34 : 44, weight: 400, tracking: 0.3 };
      const bf: FontSpec = { family: 'Big Shoulders Display', size: P ? 170 : 250, weight: 900, tracking: 0.02 };
      const gf: FontSpec = { family: 'Fraunces', size: P ? 140 : 190, weight: 800, italic: true };
      const yA = s.cy - (P ? 250 : 250);
      const yB = s.cy + (P ? 10 : 20);
      const yC = s.cy + (P ? 200 : 240);
      flyText(hud, m, "WE DIDN'T", s.cx, yA, t, wt(L, 0), { color: C.nightInk, from: 'left', stagger: 0.02, t1: exitT, exitTo: 'up' });
      flyText(ink, bf, verb, s.cx, yB, t, wt(L, 2), { color: C.nightInk, stroke: 3, from: 'depth', stagger: 0.03, t1: exitT, exitTo: 'depth' });
      // strike-through, drawn on
      const sp = seg(t, wt(L, 3), wt(L, 3) + 0.25);
      if (sp > 0 && (!exitT || t < exitT + 0.2)) {
        const ww = measure(hud, bf, verb);
        hud.save();
        hud.strokeStyle = C.red;
        hud.lineWidth = P ? 12 : 16;
        hud.lineCap = 'round';
        hud.beginPath();
        hud.moveTo(s.cx - ww / 2 - 20, yB - bf.size * 0.3);
        hud.lineTo(s.cx - ww / 2 - 20 + (ww + 40) * ease.outCubic(sp), yB - bf.size * 0.3 - 30 * ease.outCubic(sp));
        hud.stroke();
        hud.restore();
      }
      both((cx, col, a) => flyText(cx, gf, 'we grew it', s.cx, yC, t, wt(L, 4), { color: col, alpha: a, from: 'below', trails: a === 1 ? 4 : 0, stagger: 0.04, weightFrom: 300, weightTo: 800, t1: exitT, exitTo: 'up' }));
      break;
    }
    case 2:
    case 5: {
      // GROWN (window onto light / extruded) + not crafted (drawn outline)
      const gf: FontSpec = { family: 'Big Shoulders Display', size: P ? 330 : 520, weight: 900, tracking: 0.01 };
      const y = s.cy + gf.size * 0.12;
      const p = seg(t, L.t0 - 0.05, L.t0 + 0.2);
      if (i === 2) {
        const gg = growthOf(F, id);
        const xf = growthXf(s, 1.3);
        maskedText(s, glow, gf, 'GROWN', s.cx, y, (m) => {
          m.fillStyle = rgba(C.cherenkovDeep, 0.35);
          m.fillRect(-s.W, -s.H, s.W * 3, s.H * 3);
          gg.draw(m, 1, { color: C.cherenkovHot, widthFn: (th2) => 1 + th2 * 10, transform: xf });
        }, { align: 'center', alpha: clamp(p * 2), key: 'grown' });
        setFont(hud, gf);
        hud.save();
        hud.textAlign = 'center';
        hud.strokeStyle = C.cherenkovHot;
        hud.lineWidth = 2;
        hud.globalAlpha = clamp(p * 2);
        const sc = 1 + 0.15 * decay(t - L.t0, 0.1);
        hud.translate(s.cx, y);
        hud.scale(sc, sc);
        hud.strokeText('GROWN', 0, 0);
        hud.restore();
      } else {
        const sc = spring(t - L.t0, 3, 0.45);
        hud.save();
        hud.translate(s.cx, y);
        hud.scale(lerp(1.6, 1, sc), lerp(1.6, 1, sc));
        hud.globalAlpha = clamp(p * 3);
        extrudeText(hud, gf, 'GROWN', 0, 0, { depth: 36, dx: 1.3, dy: 1.1, front: C.cherenkovHot, side: '#15306e', align: 'center' });
        hud.restore();
        flare(glow, s.cx + 300, y - gf.size * 0.7, s.cx, s.cy, hit(F, L.t0, 0.6));
      }
      const nf: FontSpec = { family: 'Fraunces', size: P ? 100 : 140, weight: 250, italic: true };
      const tn = wt(L, 1);
      drawOnText(hud, nf, 'not crafted', s.cx, y + (P ? 150 : 210), seg(t, tn, tn + 0.45), { color: C.nightInk, width: 2.4 });
      sparks(glow, s.cx, y - gf.size * 0.4, t, L.t0, { n: 60, speed: 900, life: 0.5 });
      break;
    }
    case 3: {
      // words scatter in from everywhere
      const f: FontSpec = { family: 'Fraunces', size: P ? 96 : 128, weight: 700 };
      const placed = wordsFly(F, hud, L, f, s.cx, s.cy, W * (P ? 0.86 : 0.82), { color: hot, from: 'scatter', trails: 3, dur: 0.45, stagger: 0.012, lineHeight: 1.05, t1: exitT, exitTo: 'scatter', styleFor: (w) => (/numbers/i.test(w) ? { font: { family: 'Martian Mono', weight: 300 }, color: C.cherenkov } : {}) });
      void placed;
      break;
    }
    case 6: {
      // WE KNOW HOW TO MAKE IT + the recipe card
      const rx = P ? s.cx - 330 : s.W * 0.1;
      const ry = P ? s.H * 0.1 : s.cy - 230;
      const cp = seg(t, L.t0, L.t0 + 0.4);
      hud.save();
      hud.globalAlpha = cp;
      hud.translate((1 - ease.outCubic(cp)) * -120, 0);
      hud.strokeStyle = C.nightInk;
      hud.lineWidth = 1.5;
      hud.strokeRect(rx, ry, 660, 460);
      const mono: FontSpec = { family: 'Martian Mono', size: 22, weight: 400, tracking: 0.04 };
      const steps = ['text → numbers', 'fill a trillion random weights', 'multiply · add · zero negatives', 'guess the next letter', 'nudge every weight (gradient)', 'repeat × 10¹²'];
      drawRun(hud, { ...mono, size: 15, tracking: 0.3 }, 'RECIPE · FULLY UNDERSTOOD', rx + 30, ry + 44, { color: C.nightDim });
      steps.forEach((st, k) => {
        const kp = seg(t, L.t0 + 0.05 * k, L.t0 + 0.05 * k + 0.2);
        hud.globalAlpha = cp * kp;
        drawRun(hud, mono, `${String(k + 1).padStart(2, '0')}  ${st}`, rx + 30, ry + 110 + k * 56, { color: C.nightInk });
        drawRun(hud, mono, '✓', rx + 610, ry + 110 + k * 56, { color: C.cherenkovHot });
      });
      hud.restore();
      const f: FontSpec = { family: 'Fraunces', size: P ? 90 : 118, weight: 700 };
      wordsFly(F, hud, L, f, P ? s.cx : s.W * 0.7, P ? s.H * 0.72 : s.cy, P ? W * 0.84 : W * 0.46, { color: hot, from: 'right', dur: 0.35, lineHeight: 1.0, t1: exitT, exitTo: 'scatter' });
      break;
    }
    case 7: {
      // WE DON'T KNOW (glitch) / WHAT WE MADE (dissolving)
      const f1: FontSpec = { family: 'Big Shoulders Display', size: P ? 170 : 250, weight: 900, tracking: 0.02 };
      const f2: FontSpec = { family: 'Fraunces', size: P ? 120 : 170, weight: 800, italic: true };
      const tA = wt(L, 0);
      const tB = wt(L, 3);
      if (t >= tA) glitchText(hud, f1, "WE DON'T KNOW", s.cx, s.cy - 40, t, 0.4 + 0.6 * hit(F, wt(L, 2), 0.2), { align: 'center', color: C.nightInk });
      both((cx, col, a) =>
        flyText(cx, f2, 'what we made', s.cx, s.cy + (P ? 150 : 190), t, tB, { color: col, alpha: a, from: 'below', trails: a === 1 ? 3 : 0, stagger: 0.04, t1: L.t1 + 0.35, exitTo: 'scatter', exitDur: 0.8 }),
      );
      break;
    }
  }
  hud.restore();
  // backing echo: small mono under
  for (const bl of backing) {
    const p = seg(t, bl.t0, bl.t0 + 0.08) * (1 - seg(t, bl.t1 + 0.2, bl.t1 + 0.5));
    if (p <= 0) continue;
    hud.save();
    hud.globalAlpha = p;
    drawRun(hud, { family: 'Martian Mono', size: P ? 26 : 30, weight: 300, tracking: 0.4 }, '( GROWN · NOT CRAFTED )', s.cx, s.H * (P ? 0.86 : 0.88), { align: 'center', color: C.cherenkovMist });
    hud.restore();
  }
}

// ---------------------------------------------------------------------------
// DROP

export function drop(F: F, id: DropId) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  const lb = c.rel(id);
  stock(F, 'night');
  const g = growthOf(F, id);
  const k = c.audio.kickP(t, 0.1);
  const sn = c.audio.snareP(t, 0.1);
  // camera roll on every chop
  // chops the take never sang (no audio evidence) stay silent
  const ls = c.linesIn(id).filter((l) => l.detected !== false);
  let roll = 0;
  let chopAge = 9;
  let chopIdx = 0;
  ls.forEach((L) =>
    L.words.forEach((w) => {
      if (t >= w.t0) {
        chopAge = t - w.t0;
        chopIdx++;
      }
    }),
  );
  roll = (chopIdx % 2 ? 1 : -1) * 0.05 * decay(chopAge, 0.25);
  withCam(s, { zoom: 1.05 + 0.03 * k + 0.05 * decay(chopAge, 0.12), rot: roll, shake: 3 + sn * 10 }, t, () => {
    // type wall behind everything
    typeWall(ink, t, {
      x: -100,
      y: -100,
      w: s.W + 200,
      h: s.H + 200,
      text: id === 'drop3' ? "WE DON'T KNOW WHAT WE MADE" : 'GROWN NOT CRAFTED',
      f: { family: 'Big Shoulders Display', size: s.portrait ? 110 : 150, weight: 900 },
      speed: 260,
      color: 'rgba(90,110,150,0.32)',
      alt: 'rgba(90,110,150,0.18)',
      outlineRows: (r) => r % 2 === 1,
      highlight: (r, col) => (r === (Math.floor(t * 4) % 8) && col === 2 ? rgba(C.cherenkov, 0.8) : undefined),
      skew: -0.15,
    });
    const size = Math.min(s.W, s.H) * (id === 'drop3' ? 1.2 : 1.0);
    organism().draw(
      s,
      { t, grow: 1, pulse: k, rotY: t * 0.5, rotX: 0.3 + sn * 0.1, arms: 14, glowGain: 0.6 + sn * 0.6, ink: rgbf('#3A4966'), glow: rgbf(C.cherenkov) },
      { x: s.cx - size / 2, y: s.cy - size / 2, w: size, h: size },
      0.95,
    );
    drawGrowthLight(F, g, 1, growthXf(s, 1.1 + 0.05 * lb), 0.16 + 0.3 * k);
    embers(glow, t, { x: 0, y: 0, w: s.W, h: s.H, n: 140, alpha: 0.7, rise: 120 });
  });
  // chops: each sung word slams huge, alternating treatments
  const words = ls.flatMap((L) => L.words.map((w, wi) => ({ w, wi }))).sort((a, b) => a.w.t0 - b.w.t0);
  words.forEach(({ w, wi }, n) => {
    const nx = words[n + 1];
    const dur = Math.min(0.9, nx ? nx.w.t0 - w.t0 : 0.9);
    const age = t - w.t0;
    if (age < 0 || age > dur) return;
    {
      const word = w.text.replace(/[(),]/g, '').toUpperCase();
      const style = (n + 1 + wi) % 3;
      const f: FontSpec = { family: style === 1 ? 'Fraunces' : 'Big Shoulders Display', size: 100, weight: style === 1 ? 250 : 900, italic: style === 1 };
      setFont(hud, f);
      const fit = Math.min((100 * s.W * 0.92) / hud.measureText(word).width, s.H * 0.62);
      const ff = { ...f, size: fit };
      const y = s.cy + fit * 0.34;
      const sc = 1 + 0.25 * decay(age, 0.06) + age * 0.05;
      knockout(glow, s.cx, s.cy, s.W * 0.5, fit * 0.6, 0.85);
      hud.save();
      hud.translate(s.cx, y);
      hud.scale(sc, sc);
      if (style === 0) extrudeText(hud, ff, word, 0, 0, { depth: 28, dx: 1, dy: 1, front: C.cherenkovHot, side: '#12295e', align: 'center' });
      else if (style === 1) {
        setFont(hud, ff);
        hud.textAlign = 'center';
        hud.strokeStyle = C.nightInk;
        hud.lineWidth = 3 / sc;
        hud.strokeText(word, 0, 0);
      } else {
        setFont(hud, ff);
        hud.textAlign = 'center';
        hud.fillStyle = C.nightInk;
        hud.fillText(word, 0, 0);
      }
      hud.restore();
      shockwave(glow, s.cx, s.cy, t, w.t0, { r: 1100, dur: 0.45, width: 8 });
      sparks(glow, s.cx, s.cy, t, w.t0, { n: 50, speed: 1500, life: 0.45, seed: n });
      F.s.P.flash = Math.max(F.s.P.flash, 0.3 * decay(age, 0.04));
    }
  });
  // after the last chant of the finale, the letters of life come back as noise
  const last = words[words.length - 1];
  if (id === 'drop3' && last && t > last.w.t1 + 0.1) {
    const k = seg(t, last.w.t1 + 0.1, last.w.t1 + 0.5);
    const f: FontSpec = { family: 'Martian Mono', size: s.portrait ? 72 : 110, weight: 300 };
    const rows = s.portrait ? 9 : 7;
    for (let r = 0; r < rows; r++) {
      const src = Array.from({ length: 14 }, (_, j) => 'ACGT'[Math.floor(hash(r * 31 + j, Math.floor(t * 12)) * 4)]).join('');
      const y = s.cy + (r - (rows - 1) / 2) * f.size * 1.25;
      const on = seg(t, last.w.t1 + 0.1 + r * 0.05, last.w.t1 + 0.3 + r * 0.05);
      if (on <= 0) continue;
      hud.save();
      hud.globalAlpha = k * on;
      drawRun(hud, f, src, s.cx, y, { color: r === rows >> 1 ? C.cherenkovHot : C.nightDim, align: 'center' });
      hud.restore();
    }
    F.s.P.glitch = Math.max(F.s.P.glitch, 0.25 * k);
  }
  // strobe on snares, glitch at the end
  F.s.P.flash = Math.max(F.s.P.flash, sn * 0.12);
  if (c.audio.stutter(t) || lb > c.sec(id).bars - 0.5) {
    F.s.P.glitch = 0.5;
    F.s.P.aberration = 3;
  }
  // corner readout
  drawRun(hud, { family: 'Martian Mono', size: 13, weight: 400, tracking: 0.16 }, `NODES ${g.nodes.length} · DESIGNED BY: NOBODY · UNDERSTOOD BY: NOBODY`, s.W * 0.06, s.H * 0.93, { color: C.nightDim });
  void orb;
  void hash;
  void measure;
}
