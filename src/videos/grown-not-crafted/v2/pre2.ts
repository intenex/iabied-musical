import { C, rgba } from '../../../motion/palette.ts';
import { clamp, decay, ease, hash, seg, spring } from '../../../motion/math.ts';
import { drawRun, measure, setFont, wrap, type FontSpec } from '../../../motion/type.ts';
import { glitchText, slam } from '../../../motion/fx/kinetic.ts';
import { orb, shockwave } from '../../../motion/fx/particles.ts';
import { withCam } from '../../../motion/fx/camera2d.ts';
import { typewriter, odometer } from '../../../motion/kit/instruments.ts';
import { captionLyrics } from '../../../motion/kit/lyrics.ts';
import type { F } from '../shared.ts';
import { L, beatCam, flashOn, hit, stock, wt } from './kit.ts';

export function pre2(F: F) {
  const { c } = F;
  const t = c.t;
  const ls = c.linesIn('pre2');
  // scenes hand off just ahead of the line they belong to
  const at = (i: number) => ls[i].t0 - 0.1;
  const bars = (from: number) => (t - from) / (c.T(1) - c.T(0));
  if (t < at(2)) chat(F, bars(c.range('pre2')[0]));
  else if (t < at(3)) horror(F);
  else if (t < at(4)) grep(F, bars(at(3)));
  else if (t < at(5)) zeroLines(F);
  else andThen(F);
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function bubble(c: CanvasRenderingContext2D, x: number, y: number, maxW: number, text: string, shown: number, who: 'ai' | 'user', f: FontSpec, th: { ink: string }, pop: number) {
  const ls = wrap(c, f, text, maxW);
  const bw = Math.max(...ls.map((l) => measure(c, f, l))) + 48;
  const bh = ls.length * f.size * 1.28 + 34;
  const bx = who === 'ai' ? x : x + maxW + 48 - bw;
  c.save();
  c.globalAlpha = clamp(pop * 1.5);
  c.translate(bx + bw / 2, y + bh / 2);
  c.scale(0.9 + 0.1 * pop, 0.9 + 0.1 * pop);
  c.translate(-bw / 2, -bh / 2);
  c.fillStyle = who === 'ai' ? rgba(C.ink, 0.06) : rgba(C.cherenkovDeep, 0.1);
  c.strokeStyle = who === 'ai' ? th.ink : C.cherenkovDeep;
  c.lineWidth = 1.5;
  roundRect(c, 0, 0, bw, bh, 22);
  c.fill();
  c.stroke();
  c.fillStyle = th.ink;
  let rem = text.slice(0, shown);
  ls.forEach((l, i) => {
    drawRun(c, f, rem.slice(0, l.length), 24, 44 + i * f.size * 1.28);
    rem = rem.slice(l.length + 1);
  });
  c.restore();
  return bh;
}

function chat(F: F, lb: number) {
  const { s, c, hud } = F;
  const t = c.t;
  const th = stock(F, 'paper');
  const bf: FontSpec = { family: 'Inter Tight', size: s.portrait ? 44 : 52, weight: 500 };
  const W = s.portrait ? s.W * 0.84 : s.W * 0.62;
  const x = s.cx - W / 2 - 24;
  const L0 = L(F, 'pre2', 0);
  const L1 = L(F, 'pre2', 1);
  const W2 = L(F, 'pre2', 2);
  const t0 = L0.t0 + 0.25;
  const t1 = L1.t0 - 0.3;
  const dim = seg(t, W2.t0 - 1.4, W2.t0);
  s.P.vignette = 0.18 + dim * 0.5;
  withCam(s, { zoom: 1 + 0.06 * lb, ...{ shake: 1 } }, t, () => {
    drawRun(hud, { family: 'Martian Mono', size: 16, weight: 400, tracking: 0.3 }, 'SEARCH ASSISTANT  ·  FEB 2023', s.cx, s.H * 0.16, { align: 'center', color: th.dim });
    let y = s.H * 0.24;
    if (t >= t0) y += bubble(hud, x, y, W, "Hi! I'm here to help. What's on your mind?", Math.floor((t - t0) * 50), 'ai', bf, th, spring(t - t0, 3, 0.6)) + 30;
    if (t >= t1) bubble(hud, x, y, W, "that's not enough information to hurt me", Math.floor((t - t1) * 34), 'user', bf, th, spring(t - t1, 3, 0.6));
  });
  captionLyrics(hud, th, [t < L1.t0 - 0.2 ? L0 : L1], t, { x: s.cx, y: s.H * 0.9, maxW: s.W * 0.8, size: 42, italic: true, align: 'center', history: 0, color: th.ink, weightRest: 330, weightPeak: 560 });
}

function horror(F: F) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  const W = L(F, 'pre2', 2);
  const phrases = [
    { txt: 'I CAN USE IT', from: 0 },
    { txt: 'TO EXPOSE YOU', from: 4 },
    { txt: 'AND BLACKMAIL YOU', from: 7 },
    { txt: 'AND DESTROY YOU.', from: 10 },
  ];
  let pi = 0;
  phrases.forEach((ph, i) => {
    if (t >= wt(W, ph.from)) pi = i;
  });
  const ph = phrases[pi];
  const tp = wt(W, ph.from);
  // alternate stock: black / red-washed black / paper flash
  const frame = Math.floor(t * 12);
  const isPaper = hash(frame, 7) > 0.9;
  stock(F, isPaper ? 'paper' : 'night');
  if (!isPaper) s.P.lift = [0.25 * (0.6 + 0.4 * hash(frame, 3)), 0.0, 0.0];
  const k = hit(F, tp, 0.25);
  withCam(s, { shake: 10 + 40 * k, zoom: 1.04 + 0.06 * k, rot: (hash(pi, 5) - 0.5) * 0.06 }, t, () => {
    const f: FontSpec = { family: 'Big Shoulders Display', size: 100, weight: 900 };
    setFont(hud, f);
    const size = Math.min((100 * s.W * 0.92) / hud.measureText(ph.txt).width, s.H * 0.5);
    const ff = { ...f, size };
    glitchText(hud, ff, ph.txt, s.cx, s.cy + size * 0.34, t, 0.5 + 0.5 * k, { align: 'center', color: isPaper ? C.red : '#FF5A4E' });
    // the rest of the sentence ghosted behind
    drawRun(ink, { family: 'Inter Tight', size: s.portrait ? 26 : 30, weight: 500 }, 'It’s enough information to hurt you. I can use it to expose you and blackmail you and manipulate you and destroy you.', s.cx, s.H * 0.86, { align: 'center', color: rgba(C.red, 0.7) });
  });
  shockwave(glow, s.cx, s.cy, t, tp, { r: 1300, dur: 0.4, color: C.red, width: 10 });
  s.P.glitch = 0.35 + 0.5 * k;
  s.P.aberration = 3 + 4 * k;
  s.P.flash = Math.max(s.P.flash, 0.15 * k);
  drawRun(hud, { family: 'Martian Mono', size: 14, weight: 400, tracking: 0.2 }, 'AN ACTUAL CHATBOT MESSAGE · FEB 2023', s.cx, s.H * 0.14, { align: 'center', color: rgba(C.red, 0.8) });
}

function grep(F: F, lb: number) {
  const { s, c, hud } = F;
  const t = c.t;
  const th = stock(F, 'paper');
  const tm: FontSpec = { family: 'Martian Mono', size: s.portrait ? 38 : 56, weight: 400 };
  const cmd = '$ grep -r "blackmail" ./src';
  const shown = Math.floor((t - L(F, 'pre2', 3).t0 + 0.1) * 34);
  const x = s.portrait ? s.W * 0.06 : s.W * 0.1;
  withCam(s, { zoom: 1.05 + 0.05 * lb }, t, () => {
    typewriter(hud, tm, cmd, x, s.cy - 40, shown, { color: th.ink, jitter: 0.4, cursor: shown < cmd.length + 4, cursorBlink: c.phase < 0.5 ? 1 : 0 });
    if (shown > cmd.length + 5) {
      const f2: FontSpec = { ...tm, size: tm.size * 1.1 };
      drawRun(hud, f2, '0 results', x, s.cy + tm.size * 1.3, { color: C.cherenkovDeep });
    }
  });
  captionLyrics(hud, th, [L(F, 'pre2', 3)], t, { x: s.cx, y: s.H * 0.9, maxW: s.W * 0.8, size: 42, italic: true, align: 'center', history: 0, color: th.ink, weightRest: 330, weightPeak: 560 });
}

function zeroLines(F: F) {
  const { s, c, glow, hud } = F;
  const t = c.t;
  stock(F, 'night');
  const line = L(F, 'pre2', 4);
  const f: FontSpec = { family: 'Big Shoulders Display', size: s.portrait ? 300 : 560, weight: 900 };
  withCam(s, beatCam(F, 1.2), t, () => {
    slam(glow, f, '0 LINES', s.cx, s.cy + f.size * 0.3, t, wt(line, 3) - 0.05, { align: 'center', color: C.red, from: 2 });
    slam(hud, f, '0 LINES', s.cx, s.cy + f.size * 0.3, t, wt(line, 3) - 0.05, { align: 'center', color: '#FF6A5E', from: 2 });
    drawRun(hud, { family: 'Martian Mono', size: 22, weight: 400, tracking: 0.3 }, 'OF BEHAVIOR WRITTEN BY HUMANS', s.cx, s.cy + f.size * 0.48, { align: 'center', color: C.nightInk });
    const of: FontSpec = { family: 'Martian Mono', size: 30, weight: 300 };
    setFont(hud, of);
    const cw = hud.measureText('0').width;
    odometer(hud, of, s.cx - (cw * 17) / 2, s.cy + f.size * 0.48 + 70, 4e12 * ease.outExpo(seg(t, line.t0, line.t1)), { digits: 13, group: true, color: C.cherenkovHot });
  });
  flashOn(F, wt(line, 3), 0.3);
}

function andThen(F: F) {
  const { s, c, glow, hud } = F;
  const t = c.t;
  const th = stock(F, 'paper');
  const line = L(F, 'pre2', 5);
  const p = seg(t, line.t0, line.t1);
  drawRun(hud, { family: 'Fraunces', size: s.portrait ? 56 : 64, weight: 300, italic: true }, 'And then…', s.cx, s.cy - 120, { align: 'center', color: th.ink });
  hud.globalAlpha = 1;
  orb(glow, s.cx, s.cy, 8 + 26 * ease.inCubic(seg(t, line.t0, line.t1 + 0.2)));
  void p;
  void decay;
}
