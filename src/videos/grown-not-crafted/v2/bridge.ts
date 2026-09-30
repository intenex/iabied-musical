import { C, rgba, rgbf } from '../../../motion/palette.ts';
import { clamp, decay, ease, lerp, seg } from '../../../motion/math.ts';
import { drawRun, setFont, measure, type FontSpec } from '../../../motion/type.ts';
import { flyText, scramble } from '../../../motion/fx/kinetic.ts';
import { embers, flare, orb, rays, shockwave, sparks } from '../../../motion/fx/particles.ts';
import { withCam } from '../../../motion/fx/camera2d.ts';
import { accretion, wellGrid } from '../../../motion/fx/objects3d.ts';
import { Camera } from '../../../motion/lattice.ts';
import { knockout } from '../../../motion/kit/plate.ts';
import { captionLyrics, wordP } from '../../../motion/kit/lyrics.ts';
import { periodScene, boatAndPlane, mask } from '../scenes-d.ts';
import type { F } from '../shared.ts';
import { flashOn, hit, organism, stock } from './kit.ts';

const WORDS = ['The', 'quick', 'brown', 'fox', 'jumps', 'over', 'the', 'lazy', 'dog'];

export function bridge(F: F) {
  const { s, c, th, hud, glow } = F;
  const t = c.t;
  const lb = c.rel('bridge');
  const all = c.linesIn('bridge');
  const [, end] = c.range('bridge');
  const bar = c.T(1) - c.T(0);
  const at = (i: number) => all[i].t0 - 0.1;
  const bars = (from: number) => (t - from) / bar;
  // 0-1 gather on the period · 2 the fox · 3 Stop. · 4-5 boat and plane · 6-9 the mask
  const stopT = all[3].t0;
  if (t >= stopT - 0.05 && t < stopT + bar * 0.5) {
    stopFrame(F, stopT);
    return;
  }
  stock(F, 'night');
  if (t < at(2)) blackHole(F, lb);
  else if (t < stopT) periodScene(F, 2 + bars(at(2)), 1);
  else if (t < at(6)) {
    const b0 = stopT + bar * 0.5;
    boatAndPlane(F, bars(b0) - 0.5, clamp(bars(b0) * 3) * (1 - seg(t, at(6) - 0.4 * bar, at(6) + 0.2 * bar)));
  } else {
    // the mask lifts right as "doesn't make it your friend" lands
    const m = (7 * (t - at(6))) / (end - at(6));
    mask(F, m, seg(t, at(6) - 0.2 * bar, at(6) + 0.4 * bar));
  }
  const ls = c.linesIn('bridge').filter((l) => l.voice !== 'spoken' && !l.text.startsWith('The quick'));
  if (t > at(5) - 0.3) knockout(glow, s.cx, s.H * 0.89, s.W * 0.42, 70, 0.9);
  captionLyrics(hud, F.th, ls, t, {
    x: s.cx,
    y: s.portrait ? s.H * 0.92 : s.H * 0.9,
    maxW: s.W * (s.portrait ? 0.86 : 0.72),
    size: s.portrait ? 42 : 48,
    italic: true,
    align: 'center',
    history: 0,
    color: C.nightInk,
    weightRest: 320,
    weightPeak: 560,
  });
  void th;
}

function blackHole(F: F, lb: number) {
  const { s, c, ink, glow, hud } = F;
  const t = c.t;
  const ang = t * 0.12 + lb * 0.1;
  const cam = new Camera().set({ eye: [Math.sin(ang) * 11, 3.6 - lb * 0.3, -Math.cos(ang) * 11], target: [0, -0.4, 0], fov: s.portrait ? 62 : 46, cx: s.cx, cy: s.cy, h: s.H, roll: 0.05 });
  const inflow = ease.inOutCubic(seg(lb, 0.3, 4));
  withCam(s, { zoom: 1 + 0.05 * lb }, t, () => {
    wellGrid(ink, cam, { size: 12, step: 0.8, depth: 3.2, color: rgba(C.nightInk, 0.6), alpha: 0.35, t });
    const cp = cam.project([0, -0.6, 0]);
    // the period: a singularity
    if (cp.ok) {
      rays(glow, cp.x, cp.y, t, { alpha: 0.12 + 0.1 * inflow, len: 1200, n: 48 });
      orb(glow, cp.x, cp.y, 10 + 14 * inflow + 4 * c.audio.kickP(t, 0.2));
      flare(glow, cp.x, cp.y, s.cx, s.cy, 0.35 + 0.4 * inflow);
      // event horizon ring
      glow.save();
      glow.strokeStyle = rgba(C.cherenkov, 0.8);
      glow.lineWidth = 3;
      glow.beginPath();
      glow.ellipse(cp.x, cp.y, 60 + 40 * inflow, 14 + 10 * inflow, 0, 0, Math.PI * 2);
      glow.stroke();
      glow.restore();
      setFont(ink, { family: 'Fraunces', size: 120, weight: 700 });
      ink.fillStyle = C.night;
      ink.beginPath();
      ink.arc(cp.x, cp.y, 22 + 14 * inflow, 0, Math.PI * 2);
      ink.fill();
    }
    accretion(ink, glow, cam, t, WORDS.concat(WORDS.slice(0, 4)), {
      r0: 1.6,
      r1: 5.6,
      inflow,
      speed: 0.8,
      color: C.nightInk,
      size: 70,
      lit: (i) => (i % 3 === 0 ? 0.6 * inflow : 0),
    });
  });
  embers(glow, t, { x: 0, y: 0, w: s.W, h: s.H, n: 80, alpha: 0.5 });
  drawRun(hud, { family: 'Martian Mono', size: 14, weight: 400, tracking: 0.2 }, scramble('ATTENTION · THOUGHTS GATHER ON THE “.”', seg(lb, 0.5, 2), t, 3), s.W * 0.06, s.H * 0.12, { color: C.nightDim });
}

function stopFrame(F: F, t0: number) {
  const { s, c, ink, hud } = F;
  const t = c.t;
  stock(F, 'paper');
  const r = s.H * 0.28 * (1 + 0.08 * decay(t - t0, 0.08));
  ink.save();
  ink.fillStyle = C.ink;
  ink.beginPath();
  ink.arc(s.cx, s.cy, r, 0, Math.PI * 2);
  ink.fill();
  ink.restore();
  drawRun(hud, { family: 'Martian Mono', size: 20, weight: 400, tracking: 0.5 }, 'STOP.', s.cx, s.cy + r + 70, { align: 'center', color: C.ink });
  s.P.flash = Math.max(s.P.flash, 0.4 * decay(t - t0, 0.05));
  s.P.vignette = 0.1;
}

function reveal(F: F, lb: number) {
  const { s, c, glow, hud } = F;
  const t = c.t;
  // the mask is gone: the grown thing, face to face
  const size = Math.min(s.W, s.H) * (0.8 + 0.25 * ease.inCubic(seg(lb, 0, 3)));
  const riser = seg(lb, 1.5, 3);
  withCam(s, { zoom: 1 + 0.12 * riser, shake: riser * 8 }, t, () => {
    organism().draw(
      s,
      { t, grow: 0.4 + 0.6 * seg(lb, 0, 3), pulse: c.audio.kickP(t, 0.2) + riser, rotY: t * 0.4 + lb * 0.3, rotX: 0.2, arms: 14, glowGain: 0.5 + riser, ink: rgbf(C.nightInk), glow: rgbf(C.cherenkov) },
      { x: s.cx - size / 2, y: s.cy - size / 2, w: size, h: size },
      clamp(lb * 2),
    );
    rays(glow, s.cx, s.cy, t, { alpha: 0.08 + 0.3 * riser, len: 1800, n: 50, spin: 0.2 });
  });
  s.P.bloom = 1 + riser;
  s.P.exposure = 1 + riser * 0.2;
  embers(glow, t, { x: 0, y: 0, w: s.W, h: s.H, n: 120, alpha: 0.6, rise: 80 + riser * 300 });
  void hud;
  void flyText;
  void shockwave;
  void sparks;
  void flashOn;
  void hit;
  void lerp;
  void measure;
  void wordP;
}
