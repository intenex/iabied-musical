import { C, rgba } from '../../../motion/palette.ts';
import { clamp, decay, ease, hash, lerp, seg } from '../../../motion/math.ts';
import { drawRun, setFont, type FontSpec } from '../../../motion/type.ts';
import { flyText, mark, slam, typeWall } from '../../../motion/fx/kinetic.ts';
import { orb, sparks } from '../../../motion/fx/particles.ts';
import { withCam } from '../../../motion/fx/camera2d.ts';
import { Camera, onPlane, polyline3, type Vec3 } from '../../../motion/lattice.ts';
import { odometer } from '../../../motion/kit/instruments.ts';
import { captionLyrics } from '../../../motion/kit/lyrics.ts';
import type { F } from '../shared.ts';
import { beatCam, flashOn, hit, leads, stock, wt } from './kit.ts';

/** descent steps taken by bar b (accelerating) */
function stepsAt(b: number) {
  if (b < 16.5) return 0;
  if (b < 17.5) return 1;
  if (b < 18) return 2;
  if (b < 19) return 2 + Math.floor((b - 18) * 8);
  if (b < 20) return 10 + Math.floor((b - 19) * 32);
  return 42 + Math.floor(Math.pow(b - 20, 1.6) * 160);
}

export function pre1(F: F) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  // authored against a pre-chorus at bar 16; b is that virtual bar
  const lb = c.rel('pre1');
  const b = lb + 16;
  const T = (bar: number, beat = 0) => c.T(bar - 16 + c.sec('pre1').bar, beat);
  const th = stock(F, 'paper');
  const A = F.cache;
  const path = A.path;
  const field = A.field;
  const ls = leads(F, 'pre1');
  const backing = c.linesIn('pre1').filter((l) => l.voice === 'backing');
  const nSteps = Math.min(path.length - 1, stepsAt(b));
  const cur = path[nSteps];
  const hs = 5.5;
  const toW = (u: number, v: number, h: number): Vec3 => [(u - 0.5) * 12, h * hs - 1.2, (v - 0.5) * 8];
  const focus = toW(cur.u, cur.v, cur.h);
  // camera: a chase cam that stays close behind the bead, swooping
  const implode = seg(lb, 7, 7.7);
  const ang = -0.6 + lb * 0.18 + Math.sin(t * 0.4) * 0.1;
  const dist = lerp(9, 5.5, seg(lb, 0, 6)) - implode * 2.5;
  const height = lerp(4.2, 2.2, seg(lb, 2, 6));
  const cam = new Camera().set({
    eye: [focus[0] + Math.sin(ang) * dist, focus[1] + height, focus[2] - Math.cos(ang) * dist],
    target: [focus[0], focus[1] - 0.3, focus[2]],
    fov: s.portrait ? 68 : 52,
    cx: s.cx,
    cy: s.cy + (s.portrait ? 80 : 60),
    h: s.H,
    roll: Math.sin(t * 0.7) * 0.04 + (lb > 3 && lb < 4 ? Math.sin((lb - 3) * Math.PI) * 0.12 : 0),
  });
  const alpha = 1 - implode;
  withCam(s, beatCam(F, 0.7), t, () => {
    // terrain contours
    if (alpha > 0.01) {
      const draw = ease.inOutCubic(seg(lb, 0, 0.8));
      field.sets.forEach((set, li) => {
        const drawn = clamp(draw * field.sets.length * 1.3 - li);
        if (drawn <= 0) return;
        const index = li % 5 === 0;
        ink.save();
        ink.strokeStyle = th.ink;
        ink.globalAlpha = alpha * (index ? 0.9 : 0.5) * drawn;
        ink.lineWidth = index ? 1.8 : 0.9;
        ink.beginPath();
        const segs = set.segs;
        for (let i = 0; i < segs.length; i += 4) {
          const p = cam.project(toW(segs[i] / (field.cols - 1), segs[i + 1] / (field.rows - 1), set.level));
          const q = cam.project(toW(segs[i + 2] / (field.cols - 1), segs[i + 3] / (field.rows - 1), set.level));
          if (!p.ok || !q.ok) continue;
          ink.moveTo(p.x, p.y);
          ink.lineTo(q.x, q.y);
        }
        ink.stroke();
        ink.restore();
      });
    }
    // trail + bead
    const pts: Vec3[] = [];
    for (let i = 0; i <= nSteps; i++) pts.push(toW(path[i].u, path[i].v, path[i].h + 0.015));
    glow.save();
    polyline3(glow, cam, pts, { color: C.cherenkov, width: 5, alpha: 0.9 * alpha });
    polyline3(glow, cam, pts, { color: C.cherenkovHot, width: 2, alpha: alpha });
    glow.restore();
    const bp = cam.project(focus);
    if (bp.ok) {
      orb(glow, bp.x, bp.y, 10 + 6 * c.audio.kickP(t, 0.1) + implode * 18);
      // each step throws sparks
      if (lb < 4) sparks(glow, bp.x, bp.y, t, T(Math.floor(b * 4) / 4), { n: 10, speed: 300, life: 0.3, seed: Math.floor(b * 4) });
    }
    // lyric on the ground plane, near the bead (bars 16-18)
    if (lb < 2.2) {
      const Lx = ls[Math.min(1, Math.floor(lb))];
      const p = seg(t, Lx.t0 - 0.05, Lx.t0 + 0.3);
      const org: Vec3 = [focus[0] - 2.6, focus[1] + 0.02, focus[2] - 1.2];
      onPlane(ink, cam, org, [1, 0, 0], [0, 0, -1], (pc) => {
        pc.save();
        pc.scale(0.01, 0.01);
        setFont(pc, { family: 'Fraunces', size: 90, weight: 800 });
        pc.fillStyle = th.ink;
        pc.globalAlpha = clamp(p * 2) * alpha;
        pc.fillText(Lx.text.toUpperCase(), 0, 0);
        pc.restore();
      });
    }
    // target reticle at the minimum
    const minP = path[path.length - 1];
    const mp = cam.project(toW(minP.u, minP.v, minP.h));
    const rp = seg(lb, 2, 2.4) * alpha;
    if (mp.ok && rp > 0) {
      glow.save();
      glow.strokeStyle = rgba(C.cherenkov, rp);
      glow.lineWidth = 2;
      const r = 26 + 10 * Math.sin(t * 6);
      glow.beginPath();
      glow.arc(mp.x, mp.y, r, 0, Math.PI * 2);
      glow.moveTo(mp.x - r * 1.6, mp.y);
      glow.lineTo(mp.x - r * 0.6, mp.y);
      glow.moveTo(mp.x + r * 0.6, mp.y);
      glow.lineTo(mp.x + r * 1.6, mp.y);
      glow.stroke();
      glow.restore();
      drawRun(hud, { family: 'Martian Mono', size: 16, weight: 500, tracking: 0.2 }, 'THE ANSWER', mp.x + 50, mp.y - 30, { color: C.cherenkovDeep });
    }
  });
  // backing vocals: giant + / −
  backing.forEach((bl, i) => {
    const ms = s.portrait ? 360 : 520;
    const x = s.portrait ? s.cx : i === 0 ? s.W * 0.78 : s.W * 0.22;
    mark(hud, i === 0 ? '+' : '−', x, s.cy - 40, ms, t, bl.t0, { color: C.cherenkovDeep, t1: bl.t1 + 0.25, width: ms * 0.12 });
    mark(glow, i === 0 ? '+' : '−', x, s.cy - 40, ms, t, bl.t0, { color: C.cherenkov, t1: bl.t1 + 0.25, width: ms * 0.18 });
    const lp = seg(t, bl.t0, bl.t0 + 0.1) * (1 - seg(t, bl.t1 + 0.25, bl.t1 + 0.4));
    if (lp > 0) {
      hud.globalAlpha = lp;
      drawRun(hud, { family: 'Martian Mono', size: 20, weight: 500, tracking: 0.3 }, i === 0 ? 'A LITTLE BIGGER' : 'A LITTLE SMALLER', x, s.cy + ms * 0.45, { align: 'center', color: C.cherenkovDeep });
      hud.globalAlpha = 1;
    }
  });
  // bar 19: AGAIN, cloned on every 8th
  if (lb >= 3 && lb < 4) {
    const L3 = ls[3];
    const n = Math.floor((t - L3.t0) / (c.map.spb / 2)) + 1;
    for (let k = 0; k < Math.min(24, n); k++) {
      const sz = 60 + hash(k, 1) * (s.portrait ? 200 : 300);
      const f: FontSpec = { family: 'Big Shoulders Display', size: sz, weight: 900 };
      const x = hash(k, 2) * s.W;
      const y = hash(k, 3) * s.H;
      const style = k % 3;
      hud.save();
      hud.translate(x, y);
      hud.rotate((hash(k, 4) - 0.5) * 0.4);
      setFont(hud, f);
      hud.textAlign = 'center';
      const age = t - (L3.t0 + k * c.map.spb / 2);
      const sc = 1 + 0.3 * decay(age, 0.06);
      hud.scale(sc, sc);
      if (style === 1) {
        hud.strokeStyle = th.ink;
        hud.lineWidth = 2;
        hud.strokeText('AGAIN', 0, 0);
      } else {
        hud.fillStyle = style === 2 ? C.cherenkovDeep : th.ink;
        hud.fillText('AGAIN', 0, 0);
      }
      hud.restore();
    }
  }
  // bars 20-21: the counters, giant
  if (lb >= 4 && lb < 6) {
    const isWords = lb < 5;
    const Lx = ls[isWords ? 4 : 5];
    const p = seg(t, Lx.t0, Lx.t1);
    const of: FontSpec = { family: 'Martian Mono', size: s.portrait ? 64 : 118, weight: 200 };
    hud.save();
    hud.fillStyle = th.ink;
    // speed lines of tiny text streaming past
    setFont(hud, { family: 'Martian Mono', size: 13, weight: 400 });
    hud.globalAlpha = 0.35;
    for (let r = 0; r < 40; r++) {
      const y = hash(r, 7) * s.H;
      const x = ((t * (900 + hash(r, 8) * 1500) + hash(r, 9) * s.W) % (s.W + 800)) - 400;
      hud.fillText('once upon a time · the patient was given · def main(): · call me ishmael ·', s.W - x, y);
    }
    hud.globalAlpha = 1;
    const label = isWords ? 'WORDS READ' : 'DOLLARS SPENT';
    const val = isWords ? 1.4e12 * ease.outExpo(p) : 4e8 * ease.outExpo(p);
    const digits = isWords ? 13 : 9;
    setFont(hud, of);
    const cw0 = hud.measureText('0').width;
    const nch = digits + Math.floor((digits - 1) / 3);
    odometer(hud, of, s.cx - (cw0 * nch) / 2, s.cy + of.size * 0.35, val, { digits, group: true, color: th.ink });
    hud.restore();
    // center it: redraw aligned by measuring (odometer returns width)
    drawRun(hud, { family: 'Martian Mono', size: 20, weight: 400, tracking: 0.3 }, label + (isWords ? '  ·  MONTHS: 8' : '  ·  ON ONE TRAINING RUN'), s.cx, s.cy + of.size * 0.35 + 60, { align: 'center', color: C.cherenkovDeep });
  }
  // bar 22: nobody reads the numbers
  if (lb >= 6 && lb < 7) {
    const L6 = ls[6];
    typeWall(ink, t, {
      x: 0,
      y: 0,
      w: s.W,
      h: s.H,
      text: F.cache.weights.slice(40, 58).join(' '),
      f: { family: 'Martian Mono', size: 22, weight: 400 },
      speed: 700,
      color: rgba(C.ink, 0.55),
      alt: rgba(C.ink, 0.3),
      lineHeight: 1.5,
    });
    const nf: FontSpec = { family: 'Big Shoulders Display', size: s.portrait ? 260 : 420, weight: 900 };
    slam(hud, nf, 'NOBODY', s.cx, s.cy + nf.size * 0.33, t, L6.t0, { align: 'center', color: th.ink, from: 1.6 });
    slam(hud, { ...nf, size: nf.size * 0.25 }, 'READS THE NUMBERS', s.cx, s.cy + nf.size * 0.6, t, wt(L6, 1), { align: 'center', color: C.cherenkovDeep, from: 1.4 });
  }
  // bar 23: implosion
  if (lb >= 7) {
    const L7 = ls[7];
    flyText(hud, { family: 'Fraunces', size: s.portrait ? 64 : 84, weight: 300, italic: true }, 'Nobody could.', s.cx, s.cy - 140, t, L7.t0, { color: th.ink, from: 'below', t1: T(23, 2.6), exitTo: 'depth' });
    flyText(hud, { family: 'Fraunces', size: s.portrait ? 48 : 56, weight: 300, italic: true }, 'And then…', s.cx, s.cy + 190, t, wt(L7, 2), { color: C.cherenkovDeep, from: 'below', t1: T(23, 3.4), exitTo: 'depth' });
    // particles converge into the bead
    const k = seg(lb, 7, 7.75);
    glow.save();
    glow.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 160; i++) {
      const a = hash(i, 1) * Math.PI * 2;
      const r0 = 300 + hash(i, 2) * 900;
      const r = r0 * (1 - ease.inCubic(k));
      glow.fillStyle = rgba(C.cherenkov, 0.5 * k);
      glow.fillRect(s.cx + Math.cos(a) * r, s.cy + Math.sin(a) * r, 2.5, 2.5);
    }
    glow.restore();
    orb(glow, s.cx, s.cy, 8 + 30 * ease.inCubic(k));
  }
  // lyric caption for the terrain bars
  if (lb < 3) {
    captionLyrics(hud, th, ls.slice(0, 3), t, { x: s.cx, y: s.portrait ? s.H * 0.9 : s.H * 0.9, maxW: s.W * 0.8, size: s.portrait ? 40 : 44, italic: true, align: 'center', history: 0, color: th.ink, weightRest: 330, weightPeak: 560 });
  }
  flashOn(F, T(20), 0.15);
  flashOn(F, T(22), 0.2);
  void hit;
}
