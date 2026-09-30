import { C, rgba } from '../../../motion/palette.ts';
import { clamp, decay, ease, hash, lerp, seg, spring } from '../../../motion/math.ts';
import { drawRun, measure, setFont, type FontSpec } from '../../../motion/type.ts';
import { extrudeText, flyText, mark, maskedText, scramble, slam } from '../../../motion/fx/kinetic.ts';
import { flare, orb, rays, shockwave, sparks } from '../../../motion/fx/particles.ts';
import { withCam } from '../../../motion/fx/camera2d.ts';
import { voxelField, neuralNet } from '../../../motion/fx/objects3d.ts';
import { Camera } from '../../../motion/lattice.ts';
import { odometer } from '../../../motion/kit/instruments.ts';
import { knockout, stamp } from '../../../motion/kit/plate.ts';
import { captionLyrics } from '../../../motion/kit/lyrics.ts';
import type { F } from '../shared.ts';
import { L, beatCam, flashOn, hit, stock, wt, lineShots } from './kit.ts';

export function verse1(F: F) {
  // one shot per sung line, each cut landing just ahead of its line
  const { shot, p, cut } = lineShots(F, 'v1', 8);
  // a flash frame on every cut
  if (shot > 0) F.s.P.flash = Math.max(F.s.P.flash, 0.22 * Math.exp(-(F.c.t - cut) / 0.035));
  [s8, s9, s10, s11, s12, s13, s14, s15][shot](F, p);
}

function sub(F: F, i: number, color?: string) {
  const { s, c, th, hud } = F;
  const line = L(F, 'v1', i);
  captionLyrics(hud, th, [line], c.t, {
    x: s.cx,
    y: s.portrait ? s.H * 0.9 : s.H * 0.88,
    maxW: s.W * 0.8,
    size: s.portrait ? 40 : 42,
    italic: true,
    align: 'center',
    history: 0,
    color: color ?? th.ink,
    weightRest: 330,
    weightPeak: 560,
  });
}

// ---- 8: letters become numbers (paper)
const TXT = 'Once upon a tim';
const NUM = ['15', '14', '3', '5', ' ', '21', '16', '15', '14', ' ', '1', ' ', '20', '9', '13'];
function s8(F: F, p: number) {
  const { s, c, ink, glow } = F;
  const t = c.t;
  const th = stock(F, 'paper');
  const size = s.portrait ? 60 : 96;
  const f: FontSpec = { family: 'Martian Mono', size, weight: 300 };
  const line = L(F, 'v1', 0);
  withCam(s, { ...beatCam(F, 0.6), zoom: 1 + 0.05 * p, rot: -0.012 + 0.024 * p }, t, () => {
    // token layout: letters morph to numbers, each decoding through noise
    const toks = TXT.split('');
    const nf: FontSpec = { ...f, weight: 400 };
    const gap = size * 0.18;
    const widths = toks.map((ch, i) => Math.max(measure(ink, f, ch), measure(ink, nf, NUM[i])));
    const total = widths.reduce((a, b) => a + b + gap, -gap);
    let x = s.cx - total / 2;
    const y = s.cy + size * 0.1 - (s.portrait ? 60 : 0);
    toks.forEach((ch, i) => {
      const t0 = wt(line, 0) + i * 0.07;
      const q = clamp((t - t0) / 0.32);
      const shown = q <= 0 ? ch : q >= 1 ? NUM[i] : scramble(NUM[i].padEnd(2), q, t, i).trim() || '#';
      const lit = q >= 1 && NUM[i] !== ' ';
      ink.save();
      ink.fillStyle = lit && i < 3 ? C.cherenkovDeep : th.ink;
      setFont(ink, q > 0 ? nf : f);
      ink.textAlign = 'center';
      const jump = q > 0 && q < 1 ? -size * 0.12 * Math.sin(q * Math.PI) : 0;
      ink.fillText(shown, x + widths[i] / 2, y + jump);
      ink.restore();
      if (q > 0 && q < 0.5) sparks(glow, x + widths[i] / 2, y - size * 0.4, t, t0, { n: 8, speed: 400, life: 0.35, seed: i + 3 });
      x += widths[i] + gap;
    });
    // tick marks under each token like a measuring rule
    ink.save();
    ink.strokeStyle = th.dim;
    ink.lineWidth = 1;
    ink.beginPath();
    ink.moveTo(s.cx - total / 2, y + size * 0.35);
    ink.lineTo(s.cx + total / 2, y + size * 0.35);
    ink.stroke();
    ink.restore();
    drawRun(ink, { family: 'Martian Mono', size: 15, weight: 400, tracking: 0.12 }, 'INPUT · A=1 B=2 C=3 … · ' + scramble('TOKENIZED', p * 2, t, 7), s.cx, y + size * 0.35 + 34, { align: 'center', color: th.dim });
  });
  sub(F, 0);
}

// ---- 9: fifteen / fourteen / three (night)
function s9(F: F, p: number) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  stock(F, 'night');
  const line = L(F, 'v1', 1);
  const H = s.H;
  const sz = s.portrait ? H * 0.3 : H * 0.52;
  const f: FontSpec = { family: 'Fraunces', size: sz, weight: 900, tracking: -0.04 };
  // lay the three numerals out edge to edge with generous gaps
  const ws = ['15', '14', '3'].map((n) => measure(hud, f, n));
  const gap = sz * 0.18;
  const tot = ws[0] + ws[1] + ws[2] + gap * 2;
  const x0 = s.cx - tot / 2;
  const xs = s.portrait ? [s.cx, s.cx, s.cx] : [x0 + ws[0] / 2, x0 + ws[0] + gap + ws[1] / 2, x0 + ws[0] + ws[1] + gap * 2 + ws[2] / 2];
  const ys = s.portrait ? [H * 0.36, H * 0.62, H * 0.88] : [s.cy + sz * 0.33, s.cy + sz * 0.33, s.cy + sz * 0.33];
  withCam(s, { ...beatCam(F, 1.2), zoom: 1.02 + 0.03 * p }, t, () => {
    ['15', '14', '3'].forEach((n, i) => {
      const t0 = wt(line, i);
      if (t < t0) return;
      const tgt = i === 2 ? glow : hud;
      if (i === 1) slam(ink, f, n, xs[i], ys[i], t, t0, { align: 'center', color: C.nightInk, stroke: 3, from: 2.6 });
      else slam(tgt, f, n, xs[i], ys[i], t, t0, { align: 'center', color: i === 2 ? C.cherenkov : C.nightInk, from: 2.6 });
      if (i === 2) slam(hud, f, n, xs[i], ys[i], t, t0, { align: 'center', color: C.cherenkovHot, from: 2.6 });
      shockwave(glow, xs[i], ys[i] - sz * 0.35, t, t0, { r: 700, dur: 0.5 });
      flashOn(F, t0, 0.18, 0.05);
      drawRun(hud, { family: 'Martian Mono', size: 18, weight: 400, tracking: 0.2 }, ['FIFTEEN', 'FOURTEEN', 'THREE'][i], xs[i], ys[i] + (s.portrait ? 40 : 70), { align: 'center', color: C.nightDim });
    });
  });
}

// ---- 10: a trillion slots (voxel flythrough, night)
function s10(F: F, p: number) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  stock(F, 'night');
  const line = L(F, 'v1', 2);
  const cam = new Camera().set({ eye: [Math.sin(t * 0.7) * 0.6, Math.cos(t * 0.5) * 0.4, -1], target: [0, 0, 10], fov: 72, cx: s.cx, cy: s.cy, h: s.H, roll: Math.sin(t * 0.4) * 0.06 });
  voxelField(ink, glow, cam, t, {
    nx: 13,
    ny: 13,
    nz: 22,
    gap: 1.2,
    zOff: t * 7,
    fill: clamp(0.1 + p * 0.7),
    ink: C.nightInk,
    glyphs: (i) => F.cache.weights[i % F.cache.weights.length],
    fog: 22,
    litRate: 4,
  });
  knockout(glow, s.cx, s.cy + 40, s.W * 0.46, s.H * 0.3, 0.9);
  ink.save();
  ink.globalCompositeOperation = 'destination-out';
  const kg = ink.createRadialGradient(s.cx, s.cy + 40, 0, s.cx, s.cy + 40, s.W * 0.42);
  kg.addColorStop(0, 'rgba(0,0,0,0.85)');
  kg.addColorStop(1, 'rgba(0,0,0,0)');
  ink.fillStyle = kg;
  ink.fillRect(0, 0, s.W, s.H);
  ink.restore();
  // A TRILLION
  const f: FontSpec = { family: 'Big Shoulders Display', size: s.portrait ? 200 : 300, weight: 900, tracking: 0.02 };
  flyText(hud, f, 'A TRILLION', s.cx, s.cy + f.size * 0.33, t, wt(line, 1), { color: C.nightInk, from: 'depth', stagger: 0.03, dur: 0.45, trails: 3 });
  const cnt = seg(t, wt(line, 1), line.t1);
  hud.save();
  hud.fillStyle = C.cherenkovHot;
  const of: FontSpec = { family: 'Martian Mono', size: s.portrait ? 30 : 40, weight: 300 };
  const w = odometer(hud, of, s.cx, s.cy + f.size * 0.33 + 90, 4e12 * ease.outExpo(cnt), { digits: 13, group: true, color: C.cherenkovHot });
  void w;
  drawRun(hud, { family: 'Martian Mono', size: 14, weight: 400, tracking: 0.2 }, 'SLOTS · FILLED WITH RANDOM NUMBERS', s.cx, s.cy + f.size * 0.33 + 130, { align: 'center', color: C.nightDim });
  hud.restore();
  sub(F, 2, C.nightInk);
}

// ---- 11: WEIGHTS as a window onto the numbers (paper)
function s11(F: F, p: number) {
  const { s, c, ink, hud } = F;
  const t = c.t;
  const th = stock(F, 'paper');
  const line = L(F, 'v1', 3);
  const f: FontSpec = { family: 'Big Shoulders Display', size: s.portrait ? 300 : 520, weight: 900, tracking: 0.01 };
  const y = s.cy + f.size * 0.34;
  const k = seg(t, wt(line, 2) - 0.1, wt(line, 2) + 0.25);
  withCam(s, { zoom: 1.12 - 0.1 * ease.outCubic(p) + 0.02 * c.audio.kickP(t), rot: 0.01 }, t, () => {
    // outline behind
    setFont(ink, f);
    ink.save();
    ink.textAlign = 'center';
    ink.strokeStyle = th.ink;
    ink.lineWidth = 2;
    ink.globalAlpha = 0.6;
    ink.strokeText('WEIGHTS', s.cx, y);
    ink.restore();
    maskedText(s, ink, f, 'WEIGHTS', s.cx, y, (m) => {
      m.fillStyle = C.ink;
      m.fillRect(-s.W, -s.H, s.W * 3, s.H * 3);
      m.font = '400 20px "Martian Mono"';
      for (let r = 0; r < 44; r++) {
        const dir = r % 2 ? 1 : -1;
        for (let q = -2; q < 22; q++) {
          const v = F.cache.weights[(r * 23 + q) % F.cache.weights.length];
          const lit = hash(r, q, Math.floor(t * 10)) > 0.9;
          m.fillStyle = lit ? C.cherenkov : C.bone;
          m.fillText(v, q * 96 + ((t * 80 * dir) % 96), r * 24 + s.cy - 500);
        }
      }
    }, { align: 'center', alpha: clamp(k * 1.5) });
  });
  drawRun(hud, { family: 'Martian Mono', size: 16, weight: 400, tracking: 0.2 }, scramble("CALL 'EM WEIGHTS AND LET 'EM BE", seg(t, line.t0, line.t1), t, 9), s.cx, s.portrait ? s.H * 0.26 : s.H * 0.16, { align: 'center', color: th.dim });
  sub(F, 3);
}

// ---- 12: multiply, add (neural net, night)
function s12(F: F, p: number) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  stock(F, 'night');
  const line = L(F, 'v1', 4);
  const ang = -0.9 + p * 0.9 + t * 0.05;
  const cam = new Camera().set({ eye: [Math.sin(ang) * 14, 3 + Math.sin(t * 0.5), -Math.cos(ang) * 14], target: [0, 0, 0], fov: 42, cx: s.cx, cy: s.cy, h: s.H });
  neuralNet(ink, glow, cam, t, { layers: [6, 10, 12, 12, 10, 4], spacing: 3.2, spread: 3.4, inkColor: C.nightInk, reveal: ease.outCubic(seg(p, 0, 0.5)) });
  const t0 = wt(line, 0);
  const t1 = wt(line, 2);
  const ms = s.portrait ? 300 : 420;
  const lx = s.portrait ? s.cx : s.W * 0.25;
  const rx = s.portrait ? s.cx : s.W * 0.75;
  mark(glow, '×', lx, s.cy, ms, t, t0, { color: C.cherenkov, t1: t1 - 0.05, width: ms * 0.16 });
  mark(hud, '×', lx, s.cy, ms, t, t0, { color: C.cherenkovHot, t1: t1 - 0.05, width: ms * 0.1 });
  mark(glow, '+', rx, s.cy, ms, t, t1, { color: C.cherenkov, width: ms * 0.16 });
  mark(hud, '+', rx, s.cy, ms, t, t1, { color: C.cherenkovHot, width: ms * 0.1 });
  shockwave(glow, lx, s.cy, t, t0, { r: 900, dur: 0.5 });
  shockwave(glow, rx, s.cy, t, t1, { r: 900, dur: 0.5 });
  flashOn(F, t0, 0.12);
  flashOn(F, t1, 0.12);
  sub(F, 4, C.nightInk);
}

// ---- 13: every negative to zero (paper)
function s13(F: F, p: number) {
  const { s, c, ink, glow } = F;
  const t = c.t;
  const th = stock(F, 'paper');
  const line = L(F, 'v1', 5);
  const cols = s.portrait ? 7 : 12;
  const rows = s.portrait ? 16 : 9;
  const cw = s.W / (cols + 1);
  const rh = (s.H * 0.72) / rows;
  const tz = wt(line, 2);
  const f: FontSpec = { family: 'Martian Mono', size: s.portrait ? 26 : 30, weight: 400 };
  setFont(ink, f);
  withCam(s, beatCam(F, 0.5), t, () => {
    ink.textAlign = 'center';
    for (let r = 0; r < rows; r++)
      for (let q = 0; q < cols; q++) {
        const i = r * cols + q;
        const v = F.cache.weights[i + 300];
        const neg = v.startsWith('−');
        const x = (q + 1) * cw;
        const y = s.H * 0.14 + r * rh + rh * 0.7;
        if (neg) {
          const fall = Math.max(0, t - tz - hash(i, 2) * 0.35);
          const dy = 0.5 * 3200 * fall * fall;
          const rot = fall * (hash(i, 4) - 0.5) * 8;
          if (y + dy < s.H + 60) {
            ink.save();
            ink.translate(x, y + dy);
            ink.rotate(rot);
            ink.fillStyle = C.red;
            ink.globalAlpha = 0.9;
            ink.fillText(v, 0, 0);
            ink.restore();
          }
          // the zero left behind
          const z = seg(t, tz + 0.1 + hash(i, 2) * 0.35, tz + 0.3 + hash(i, 2) * 0.35);
          if (z > 0) {
            ink.globalAlpha = z * 0.5;
            ink.fillStyle = th.dim;
            ink.fillText('0.000', x, y);
            ink.globalAlpha = 1;
          }
        } else {
          ink.fillStyle = th.ink;
          ink.fillText(v, x, y);
        }
      }
    // the hinge: max(0, x)
    const hp = seg(t, line.t0, wt(line, 2));
    if (hp > 0) {
      const hx = s.cx;
      const hy = s.H * 0.8;
      ink.save();
      ink.strokeStyle = C.cherenkovDeep;
      ink.lineWidth = 9;
      ink.lineCap = 'round';
      ink.beginPath();
      const L1 = s.W * 0.42;
      ink.moveTo(hx - L1 * Math.min(1, hp * 2), hy);
      ink.lineTo(hx, hy);
      if (hp > 0.5) {
        const k = (hp - 0.5) * 2;
        ink.lineTo(hx + L1 * 0.7 * k, hy - L1 * 0.7 * k * 0.9);
      }
      ink.stroke();
      ink.restore();
      glow.save();
      glow.strokeStyle = rgba(C.cherenkov, 0.5);
      glow.lineWidth = 3;
      glow.beginPath();
      glow.moveTo(hx - L1 * Math.min(1, hp * 2), hy);
      glow.lineTo(hx, hy);
      glow.stroke();
      glow.restore();
      drawRun(ink, { family: 'Martian Mono', size: 22, weight: 500 }, 'max( 0, x )', hx + 30, hy + 44, { color: C.cherenkovDeep });
    }
  });
  sub(F, 5);
}

// ---- 14: the guess, "b" (night)
function s14(F: F, p: number) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  stock(F, 'night');
  const line = L(F, 'v1', 6);
  const tb = wt(line, line.words.length - 1);
  const f: FontSpec = { family: 'Fraunces', size: s.portrait ? s.H * 0.5 : s.H * 0.95, weight: 700, italic: true };
  withCam(s, { ...beatCam(F, 1), zoom: 1 + 0.06 * p }, t, () => {
    flyText(hud, f, 'b', s.portrait ? s.cx : s.W * 0.38, s.cy + f.size * 0.28, t, tb - 0.08, { color: C.nightInk, from: 'camera', trails: 6, weightFrom: 200, weightTo: 800, dur: 0.4 });
    const pp = seg(t, tb, tb + 0.8);
    if (pp > 0) {
      const of: FontSpec = { family: 'Martian Mono', size: s.portrait ? 90 : 150, weight: 200 };
      const x = s.portrait ? s.cx - 160 : s.W * 0.56;
      const y = s.portrait ? s.H * 0.82 : s.cy + 40;
      hud.fillStyle = C.cherenkovHot;
      drawRun(hud, of, '0.' + String(Math.floor(652 * ease.outExpo(pp))).padStart(3, '0'), x, y, { color: C.cherenkovHot });
      drawRun(glow, of, '0.' + String(Math.floor(652 * ease.outExpo(pp))).padStart(3, '0'), x, y, { color: C.cherenkov });
      drawRun(hud, { family: 'Martian Mono', size: 16, weight: 400, tracking: 0.22 }, 'P( NEXT = "b" )  ·  ITS GUESS', x, y + 50, { color: C.nightDim });
    }
    // lead-in words fly as a phrase
    flyText(hud, { family: 'Martian Mono', size: s.portrait ? 30 : 38, weight: 300 }, 'out pops a guess:', s.portrait ? s.cx : s.W * 0.1, s.portrait ? s.H * 0.14 : s.H * 0.2, t, line.t0, { align: s.portrait ? 'center' : 'left', color: C.nightDim, from: 'left', stagger: 0.015 });
  });
}

// ---- 15: WRONG. here's the hero (paper -> night)
function s15(F: F, p: number) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  const line = L(F, 'v1', 7);
  const tHero = wt(line, 3);
  if (t < tHero - 0.05) {
    stock(F, 'paper');
    const f: FontSpec = { family: 'Fraunces', size: s.portrait ? s.H * 0.5 : s.H * 0.95, weight: 800, italic: true };
    withCam(s, { shake: hit(F, line.t0, 0.3) * 30 }, t, () => {
      ink.save();
      setFont(ink, f);
      ink.textAlign = 'center';
      ink.fillStyle = F.th.ink;
      ink.globalAlpha = 0.9;
      ink.fillText('b', s.portrait ? s.cx : s.W * 0.38, s.cy + f.size * 0.28);
      ink.restore();
      const sp = clamp((t - line.t0) / 0.5);
      stamp(hud, s.cx, s.cy, 'WRONG', sp, { size: s.portrait ? 170 : 260, color: C.red, rot: -0.14 });
    });
    s.P.glitch = hit(F, line.t0, 0.25) * 0.8;
    s.P.aberration = hit(F, line.t0, 0.3) * 4;
    flashOn(F, line.t0, 0.3, 0.05);
  } else {
    stock(F, 'night');
    const age = t - tHero;
    const hx = s.cx;
    const hy = s.cy;
    rays(glow, hx, hy - 60, t, { alpha: 0.2 * clamp(age * 3), len: 1500, n: 44 });
    flare(glow, hx, hy - 140, s.cx, s.cy, clamp(age * 4) * 0.9);
    const f: FontSpec = { family: 'Fraunces', size: s.portrait ? 420 : 560, weight: 250 };
    const dy = (1 - spring(age, 1.6, 0.55)) * -s.H * 0.8;
    slam(glow, f, '∇', hx, hy + f.size * 0.3 + dy, t, tHero, { align: 'center', color: C.cherenkov, from: 1 });
    slam(hud, f, '∇', hx, hy + f.size * 0.3 + dy, t, tHero, { align: 'center', color: C.cherenkovHot, from: 1 });
    drawRun(hud, { family: 'Martian Mono', size: 20, weight: 400, tracking: 0.3 }, scramble('THE GRADIENT', clamp(age * 2), t, 4), hx, hy + f.size * 0.45, { align: 'center', color: C.nightInk });
    sparks(glow, hx, hy - 100, t, tHero + 0.15, { n: 60, speed: 700, gravity: 300 });
    orb(glow, hx, hy - 150, 8 + 6 * c.audio.kickP(t));
  }
  sub(F, 7, t < tHero ? undefined : C.nightInk);
  void decay;
  void lerp;
  void extrudeText;
  void p;
}
