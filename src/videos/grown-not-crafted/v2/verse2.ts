import { C, rgba } from '../../../motion/palette.ts';
import { clamp, decay, ease, hash, lerp, seg } from '../../../motion/math.ts';
import { drawRun, measure, setFont, type FontSpec } from '../../../motion/type.ts';
import { flyText, glitchText, scramble, slam } from '../../../motion/fx/kinetic.ts';
import { orb, shockwave, sparks } from '../../../motion/fx/particles.ts';
import { withCam } from '../../../motion/fx/camera2d.ts';
import { helix } from '../../../motion/fx/objects3d.ts';
import { Camera, onPlane } from '../../../motion/lattice.ts';
import { odometer } from '../../../motion/kit/instruments.ts';
import { stamp } from '../../../motion/kit/plate.ts';
import { captionLyrics } from '../../../motion/kit/lyrics.ts';
import type { F } from '../shared.ts';
import { L, beatCam, flashOn, hit, stock, wt, lineShots } from './kit.ts';

export function verse2(F: F) {
  // one shot per sung line, each cut landing just ahead of its line
  const { shot, p, cut } = lineShots(F, 'v2', 8);
  // a flash frame on every cut
  if (shot > 0) F.s.P.flash = Math.max(F.s.P.flash, 0.22 * Math.exp(-(F.c.t - cut) / 0.035));
  [v40, v41, v42, v43, v44, v45, v46, v47][shot](F, p);
}

function sub(F: F, i: number, night = false) {
  const { s, c, th, hud } = F;
  captionLyrics(hud, th, [L(F, 'v2', i)], c.t, { x: s.cx, y: s.H * 0.9, maxW: s.W * 0.8, size: s.portrait ? 40 : 42, italic: true, align: 'center', history: 0, color: night ? C.nightInk : th.ink, weightRest: 330, weightPeak: 560 });
}

/** the genome printout as a ribbon flowing through 3D */
function ribbon(F: F, cam: Camera, scroll: number, alpha: number, highlightRow = -1, lit = 0) {
  const { ink } = F;
  const rows = 46;
  const rowH = 0.32;
  const width = 7;
  const mono: FontSpec = { family: 'Martian Mono', size: 22, weight: 500, stretch: 'condensed' };
  for (let r = 0; r < rows; r++) {
    const z = r * rowH - (scroll % rowH) - 2;
    const row = Math.floor(scroll / rowH) + r;
    // text runs toward the camera: the plane's +y points to -z
    const org: [number, number, number] = [-width / 2, -1.4, z + rowH];
    onPlane(ink, cam, org, [width, 0, 0], [0, 0, -rowH], (pc) => {
      pc.save();
      pc.scale(1 / 1000, 1 / 100);
      // paper band
      pc.globalAlpha = alpha;
      pc.fillStyle = row % 6 < 3 ? '#F2EFE6' : '#E4EBDD';
      pc.fillRect(0, 0, 1000, 100);
      pc.fillStyle = C.bone;
      pc.beginPath();
      pc.arc(24, 50, 12, 0, Math.PI * 2);
      pc.arc(976, 50, 12, 0, Math.PI * 2);
      pc.fill();
      setFont(pc, mono);
      let seq = '';
      for (let k = 0; k < 40; k++) seq += F.cache.dna[(row * 40 + k) % F.cache.dna.length];
      if (row === highlightRow) seq = 'CATTCA' + seq.slice(6);
      pc.fillStyle = rgba(C.ink, 0.5);
      pc.fillText(String(row * 40 + 1).padStart(9, '0'), 60, 64);
      let x = 250;
      for (let k = 0; k < 40; k++) {
        const ch = seq[k];
        if (row === highlightRow && k < lit) {
          pc.fillStyle = C.cherenkovDeep;
          pc.fillRect(x - 2, 30, 17, 44);
          pc.fillStyle = '#F2EFE6';
        } else pc.fillStyle = C.ink;
        pc.fillText(ch, x, 64);
        x += 17.5 + (k % 10 === 9 ? 10 : 0);
      }
      pc.restore();
    });
  }
}

function v40(F: F, p: number) {
  const { s, c, hud } = F;
  const t = c.t;
  const th = stock(F, 'paper');
  const cam = new Camera().set({ eye: [Math.sin(t * 0.3) * 0.8, 1.6, -2.2], target: [0, -1.2, 4], fov: 60, cx: s.cx, cy: s.cy, h: s.H, roll: -0.08 });
  withCam(s, beatCam(F, 0.5), t, () => ribbon(F, cam, t * 3.2, 1));
  const line = L(F, 'v2', 0);
  const f: FontSpec = { family: 'Fraunces', size: s.portrait ? 110 : 150, weight: 800, italic: true };
  flyText(hud, f, 'a printout', s.cx, s.H * (s.portrait ? 0.28 : 0.3), t, wt(line, 4), { color: th.ink, from: 'camera', trails: 4, weightFrom: 300, weightTo: 800 });
  sub(F, 0);
}

function v41(F: F, p: number) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  stock(F, 'night');
  const line = L(F, 'v2', 1);
  const cam = new Camera().set({ eye: [7, 0, -9], target: [0, 0, 0], fov: 50, cx: s.cx, cy: s.cy, h: s.H });
  withCam(s, beatCam(F, 0.8), t, () => helix(ink, glow, cam, t, { turns: 4, length: 16, radius: 1.6, spin: 1.2, inkColor: rgba(C.nightInk, 0.55), letters: F.cache.dna.slice(0, 64) }));
  const of: FontSpec = { family: 'Martian Mono', size: s.portrait ? 72 : 140, weight: 200 };
  setFont(hud, of);
  const cw = hud.measureText('0').width;
  const val = 3e9 * ease.outExpo(seg(t, line.t0, line.t1));
  odometer(hud, of, s.cx - (cw * 13) / 2, s.cy + of.size * 0.35, val, { digits: 10, group: true, color: C.nightInk });
  drawRun(hud, { family: 'Martian Mono', size: 20, weight: 400, tracking: 0.3 }, 'LETTERS · C · A · T · G', s.cx, s.cy + of.size * 0.35 + 60, { align: 'center', color: C.cherenkovHot });
  sub(F, 1, true);
}

function v42(F: F, p: number) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  const th = stock(F, 'paper');
  const line = L(F, 'v2', 2);
  const w = line.words[0];
  const letters = ['C', 'A', 'T', 'T', 'C', 'A'];
  const sz = s.portrait ? s.W * 0.3 : s.W * 0.155;
  const f: FontSpec = { family: 'Fraunces', size: sz * 1.6, weight: 900 };
  withCam(s, beatCam(F, 1.2), t, () => {
    letters.forEach((ch, k) => {
      const tk = w.t0 + ((w.t1 - w.t0) * k) / 6;
      const x = s.portrait ? s.cx + ((k % 3) - 1) * sz * 1.1 : s.W * 0.1 + k * sz;
      const y = s.portrait ? s.cy - sz * 0.5 + Math.floor(k / 3) * sz * 1.4 : s.cy + sz * 0.5;
      const style = k % 3;
      if (style === 1) {
        slam(glow, f, ch, x + (s.portrait ? 0 : sz / 2), y, t, tk, { align: 'center', color: C.cherenkov, from: 2.4 });
        slam(hud, f, ch, x + (s.portrait ? 0 : sz / 2), y, t, tk, { align: 'center', color: C.cherenkovDeep, from: 2.4 });
      } else slam(hud, f, ch, x + (s.portrait ? 0 : sz / 2), y, t, tk, { align: 'center', color: th.ink, from: 2.4, stroke: style === 2 ? 3 : undefined });
      if (t >= tk && t < tk + 0.1) sparks(glow, x + sz / 2, y - sz * 0.5, t, tk, { n: 20, speed: 500, life: 0.3, seed: k });
    });
    const rest = seg(t, wt(line, 1), wt(line, 1) + 0.3);
    if (rest > 0) drawRun(hud, { family: 'Fraunces', size: s.portrait ? 60 : 72, weight: 400, italic: true }, 'will my baby…', s.cx, s.H * 0.82, { align: 'center', color: C.cherenkovDeep });
  });
}

function v43(F: F, p: number) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  stock(F, 'night');
  const line = L(F, 'v2', 3);
  const cam = new Camera().set({ eye: [Math.sin(t * 0.5) * 9, 1, -Math.cos(t * 0.5) * 9], target: [0, 0, 0], fov: 46, cx: s.cx, cy: s.cy, h: s.H });
  helix(ink, glow, cam, t, { turns: 3, length: 12, radius: 1.5, spin: 0.8, inkColor: rgba(C.nightInk, 0.7), letters: 'CATTCAGGTACCATGGAT', litFrom: 0, litTo: Math.floor(seg(t, line.t0, line.t1) * 40) });
  const f: FontSpec = { family: 'Big Shoulders Display', size: s.portrait ? 170 : 240, weight: 900 };
  const lx = s.portrait ? s.cx : s.W * 0.2;
  const rx = s.portrait ? s.cx : s.W * 0.8;
  flyText(hud, f, 'KIND?', lx, s.portrait ? s.H * 0.25 : s.cy + 80, t, wt(line, 2), { color: C.cherenkovHot, from: 'left', trails: 4 });
  flyText(hud, f, 'WRONG?', rx, s.portrait ? s.H * 0.82 : s.cy + 80, t, wt(line, 6), { color: C.red, from: 'right', trails: 4 });
  sub(F, 3, true);
}

function v44(F: F, p: number) {
  const { s, c, hud, ink } = F;
  const t = c.t;
  const th = stock(F, 'paper');
  const line = L(F, 'v2', 4);
  const f: FontSpec = { family: 'Fraunces', size: s.portrait ? 380 : 640, weight: 900, tracking: -0.04 };
  const yrs = Math.floor(100 * ease.inOutCubic(seg(t, wt(line, 3), line.t1 + 0.2)));
  withCam(s, { ...beatCam(F, 0.8), zoom: 1.1 - 0.08 * p }, t, () => {
    setFont(hud, f);
    hud.textAlign = 'center';
    hud.fillStyle = th.ink;
    hud.fillText(String(yrs), s.cx, s.cy + f.size * 0.33);
    // a clock hand sweeping
    const cx = s.cx;
    const cy = s.cy;
    ink.save();
    ink.strokeStyle = rgba(C.cherenkovDeep, 0.8);
    ink.lineWidth = 4;
    const a = t * 18;
    ink.beginPath();
    ink.moveTo(cx, cy);
    ink.lineTo(cx + Math.cos(a) * s.H * 0.45, cy + Math.sin(a) * s.H * 0.45);
    ink.stroke();
    ink.restore();
  });
  drawRun(hud, { family: 'Martian Mono', size: 22, weight: 400, tracking: 0.35 }, 'YEARS TO READ IT ALL', s.cx, s.cy + f.size * 0.5, { align: 'center', color: C.cherenkovDeep });
  sub(F, 4);
}

function v45(F: F, p: number) {
  const { s, c, glow, hud } = F;
  const t = c.t;
  stock(F, 'night');
  const line = L(F, 'v2', 5);
  const f: FontSpec = { family: 'Martian Mono', size: s.portrait ? 110 : 190, weight: 200 };
  withCam(s, beatCam(F, 1), t, () => {
    drawRun(hud, { family: 'Martian Mono', size: 22, weight: 400, tracking: 0.4 }, 'UNDERSTANDING', s.cx, s.cy - f.size * 0.7, { align: 'center', color: C.nightDim });
    const txt = t < wt(line, 3) ? scramble('0.000%', seg(t, line.t0, wt(line, 3)), t, 2, '0123456789') : '0.000%';
    glitchText(hud, f, txt, s.cx, s.cy + f.size * 0.33, t, hit(F, wt(line, 3), 0.3), { align: 'center', color: C.nightInk });
  });
  orb(glow, s.cx, s.cy + f.size * 0.7, 3);
  sub(F, 5, true);
}

function v46(F: F, p: number) {
  const { s, c, ink, hud } = F;
  const t = c.t;
  const th = stock(F, 'paper');
  // infinite zoom: letters within letters
  const z = Math.pow(8, p * 2);
  withCam(s, {}, t, () => {
    for (let level = 0; level < 3; level++) {
      const sc = z / Math.pow(8, level);
      if (sc < 0.12 || sc > 40) continue;
      const size = 26 * sc;
      const a = clamp(Math.min(sc / 0.4, 12 / sc));
      setFont(ink, { family: 'Martian Mono', size, weight: 400 });
      ink.fillStyle = th.ink;
      ink.globalAlpha = a * 0.8;
      const cols = Math.ceil(s.W / (size * 0.62)) + 2;
      const rows = Math.ceil(s.H / (size * 1.2)) + 2;
      const ox = s.cx - (cols / 2) * size * 0.62;
      const oy = s.cy - (rows / 2) * size * 1.2;
      if (cols * rows > 4000) continue;
      for (let r = 0; r < rows; r++) {
        let str = '';
        for (let q = 0; q < cols; q++) {
          const v = hash(level, r, q);
          str += v < 0.25 ? 'A' : v < 0.5 ? 'C' : v < 0.75 ? 'G' : 'T';
        }
        ink.fillText(str, ox, oy + r * size * 1.2);
      }
    }
    ink.globalAlpha = 1;
  });
  const line = L(F, 'v2', 6);
  const f: FontSpec = { family: 'Fraunces', size: s.portrait ? 120 : 170, weight: 800, italic: true };
  flyText(hud, f, 'every number', s.cx, s.cy + 50, t, wt(line, 3), { color: C.cherenkovDeep, from: 'depth', trails: 4 });
  sub(F, 6);
}

function v47(F: F, p: number) {
  const { s, c, ink, hud } = F;
  const t = c.t;
  const th = stock(F, 'paper');
  const line = L(F, 'v2', 7);
  const cam = new Camera().set({ eye: [0, 1.6, -2.2], target: [0, -1.2, 4], fov: 60, cx: s.cx, cy: s.cy, h: s.H, roll: 0.06 });
  withCam(s, { shake: hit(F, wt(line, 1), 0.3) * 28 }, t, () => ribbon(F, cam, t * 1.2, 0.8));
  const sp = clamp((t - wt(line, 1)) / 0.5);
  stamp(hud, s.cx, s.cy, 'VISIBLE ≠ UNDERSTOOD', sp, { size: s.portrait ? 72 : 120, color: C.red, rot: -0.1 });
  flashOn(F, wt(line, 1), 0.2);
  sub(F, 7);
  void th;
  void ink;
}

export { lerp, decay, measure, shockwave };
