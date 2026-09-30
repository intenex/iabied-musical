import { C, rgba } from '../../motion/palette.ts';
import { clamp, decay, ease, hash, lerp, seg } from '../../motion/math.ts';
import { drawRun, glyphs, measure, setFont, type FontSpec } from '../../motion/type.ts';
import { annotate, knockout } from '../../motion/kit/plate.ts';
import { typewriter } from '../../motion/kit/instruments.ts';
import { captionLyrics, wordP } from '../../motion/kit/lyrics.ts';
import { drawGrowthLight } from './scenes-b.ts';
import { growthXf, type F } from './shared.ts';

const NIGHT: [number, number, number] = [0.024, 0.031, 0.051];

// ---------------------------------------------------------------------------
// BRIDGE: bars 72-88 (half-time)

export function bridge(F: F) {
  const { s, c, th, ink, glow, hud } = F;
  const t = c.t;
  const lb = c.rel('bridge');
  const lines = c.linesIn('bridge');
  F.s.P.paper = NIGHT;
  F.s.P.grain = 0.085;
  F.s.P.paperTex = 0.45;
  // ---- part 1 (bars 0-7): attention gathers on the period
  const p1 = 1 - seg(lb, 6.8, 7.2);
  if (p1 > 0) periodScene(F, lb, p1);
  // ---- part 2 (bars 7-9): sailboat and plane, same shore
  const p2 = seg(lb, 6.9, 7.3) * (1 - seg(lb, 8.8, 9.2));
  if (p2 > 0) boatAndPlane(F, lb - 7, p2);
  // ---- part 3 (bars 9-16): the actor's mask; the growth behind it
  const p3 = seg(lb, 8.9, 9.4);
  if (p3 > 0) mask(F, lb - 9, p3);
  // captions sit on a pocket of darkness so they read over the growth
  if (lb > 8.5) knockout(glow, s.cx, s.portrait ? s.H * 0.92 : s.H * 0.89, s.W * 0.42, 70, 0.9);
  captionLyrics(ink, th, lines.filter((l) => l.voice !== 'spoken' && !l.text.startsWith('The quick')), t, {
    x: s.cx,
    y: s.portrait ? s.H * 0.92 : s.H * 0.9,
    maxW: s.W * (s.portrait ? 0.86 : 0.7),
    size: s.portrait ? 40 : 44,
    italic: true,
    align: 'center',
    history: 0,
    color: C.nightInk,
    weightRest: 320,
    weightPeak: 520,
  });
  void glow;
  void hud;
}

export function periodScene(F: F, lb: number, alpha: number) {
  const { s, c, th, ink, glow, hud } = F;
  const t = c.t;
  const sentence = ['The', 'quick', 'brown', 'fox', 'jumps', 'over', 'the', 'lazy', 'dog'];
  const size = s.portrait ? 50 : 76;
  const f: FontSpec = { family: 'Fraunces', size, weight: 300, italic: true };
  const space = measure(ink, f, ' ');
  const widths = sentence.map((w) => measure(ink, f, w));
  const dotW = measure(ink, f, '.');
  // portrait: two lines
  const rowsPlan = s.portrait ? [sentence.slice(0, 5), sentence.slice(5)] : [sentence];
  const boxes: { w: string; x: number; y: number; width: number }[] = [];
  let wi = 0;
  rowsPlan.forEach((row, ri) => {
    const rw = row.reduce((a, _, k) => a + widths[wi + k], 0) + space * (row.length - 1) + (ri === rowsPlan.length - 1 ? dotW : 0);
    let x = s.cx - rw / 2;
    const y = s.cy + 40 + ri * size * 1.4 - (rowsPlan.length - 1) * size * 0.7;
    row.forEach((w) => {
      boxes.push({ w, x, y, width: widths[wi] });
      x += widths[wi] + space;
      wi++;
    });
  });
  const last = boxes[boxes.length - 1];
  const dot = { x: last.x + last.width + dotW * 0.5, y: last.y - size * 0.08 };
  const sung = lines(F).find((l) => l.text.startsWith('The quick'));
  // words
  boxes.forEach((b, i) => {
    let lit = 0.55;
    if (sung) {
      const w = sung.words[i];
      if (w) {
        const p = wordP(t, w.t0, w.t1);
        lit = p < 0 ? 0.55 : p > 1 ? 0.8 : 1;
      }
    }
    ink.save();
    ink.globalAlpha = alpha * seg(lb, 0, 0.8) * lit;
    ink.fillStyle = C.nightInk;
    drawRun(ink, f, b.w, b.x, b.y);
    ink.restore();
  });
  // the period: it gathers
  const gather = ease.inOutCubic(seg(lb, 0.5, 4));
  const stopT = lines(F).find((l) => l.text === '(Stop.)')?.t0 ?? Infinity;
  const stop = t >= stopT ? decay(t - stopT, 0.15) : 0;
  ink.save();
  ink.globalAlpha = alpha;
  setFont(ink, f);
  ink.fillStyle = C.nightInk;
  ink.fillText('.', dot.x - dotW / 2, last.y);
  ink.restore();
  const pr = 2 + gather * 5 + stop * 18 + c.audio.kickP(t, 0.2) * 2;
  const g = glow.createRadialGradient(dot.x, dot.y, 0, dot.x, dot.y, pr * 5);
  g.addColorStop(0, rgba(C.cherenkovHot, alpha));
  g.addColorStop(0.3, rgba(C.cherenkov, alpha * 0.8));
  g.addColorStop(1, rgba(C.cherenkovDeep, 0));
  glow.fillStyle = g;
  glow.beginPath();
  glow.arc(dot.x, dot.y, pr * 5, 0, Math.PI * 2);
  glow.fill();
  // attention arcs: neighbors (dim, short) and the period (bright, long)
  const arcP = (i: number) => seg(lb, 0.8 + i * 0.3, 1.6 + i * 0.3);
  boxes.forEach((b, i) => {
    const bx = b.x + b.width / 2;
    const by = b.y - size * 0.95;
    // neighbor arcs
    if (i > 0) {
      const a = boxes[i - 1];
      const ax = a.x + a.width / 2;
      ink.save();
      ink.globalAlpha = alpha * 0.35 * seg(lb, 0.2, 1);
      ink.strokeStyle = C.nightDim;
      ink.lineWidth = 1;
      ink.beginPath();
      ink.moveTo(ax, by + 10);
      ink.quadraticCurveTo((ax + bx) / 2, by - 30, bx, by + 10);
      ink.stroke();
      ink.restore();
    }
    // period arc
    const p = arcP(i);
    if (p <= 0) return;
    const dx = dot.x;
    const dy = dot.y - size * 0.3;
    const h = Math.min(s.H * 0.26, 40 + Math.abs(dx - bx) * 0.26);
    glow.save();
    glow.globalAlpha = alpha * (0.5 + 0.5 * gather) * (0.6 + stop);
    glow.strokeStyle = rgba(C.cherenkov, 0.85);
    glow.lineWidth = 1.2 + 2.5 * gather;
    glow.beginPath();
    const steps = 40;
    for (let k = 0; k <= steps * p; k++) {
      const u = k / steps;
      const x = lerp(dx, bx, u);
      const y = lerp(dy, by, u) - Math.sin(u * Math.PI) * h;
      if (k === 0) glow.moveTo(x, y);
      else glow.lineTo(x, y);
    }
    glow.stroke();
    glow.restore();
  });
  annotate(hud, th, dot.x + 8, dot.y + 12, dot.x + (s.portrait ? -60 : 110), dot.y + 120, 'attention · most heads look at the “.”', seg(lb, 2, 3) * alpha, { size: 14, color: C.nightDim });
  if (stop > 0.02) {
    F.s.P.glitch = 0.5 * stop;
    F.s.P.flash = 0.15 * stop;
  }
}

function lines(F: F) {
  return F.c.linesIn('bridge');
}

export function boatAndPlane(F: F, lb: number, alpha: number) {
  const { s, ink, hud, th } = F;
  const shoreY = s.portrait ? s.H * 0.62 : s.H * 0.66;
  const meet = ease.inOutCubic(seg(lb, 0, 1.6));
  const u = s.portrait ? 1.0 : 1.7;
  ink.save();
  ink.globalAlpha = alpha;
  ink.strokeStyle = C.nightInk;
  ink.lineWidth = 2.2;
  // shore
  ink.beginPath();
  ink.moveTo(s.cx - 110, shoreY);
  ink.bezierCurveTo(s.cx - 40, shoreY - 34, s.cx + 40, shoreY - 34, s.cx + 110, shoreY);
  ink.stroke();
  // water lines
  for (let i = 0; i < 6; i++) {
    const y = shoreY + 14 + i * 12;
    ink.globalAlpha = alpha * (0.5 - i * 0.07);
    ink.beginPath();
    ink.moveTo(0, y);
    for (let x = 0; x <= s.W; x += 20) ink.lineTo(x, y + Math.sin(x * 0.03 + F.c.t * 2 + i) * 2);
    ink.stroke();
  }
  ink.globalAlpha = alpha;
  // sailboat from the left
  const bx = lerp(s.W * 0.12, s.cx - 150 * u, meet);
  const by = shoreY;
  ink.beginPath();
  ink.moveTo(bx - 90 * u, by - 10);
  ink.lineTo(bx + 90 * u, by - 10);
  ink.lineTo(bx + 60 * u, by + 12);
  ink.lineTo(bx - 60 * u, by + 12);
  ink.closePath();
  ink.stroke();
  ink.beginPath();
  ink.moveTo(bx, by - 10);
  ink.lineTo(bx, by - 200 * u);
  ink.lineTo(bx + 80 * u, by - 24);
  ink.closePath();
  ink.moveTo(bx - 4, by - 190 * u);
  ink.lineTo(bx - 70 * u, by - 30);
  ink.lineTo(bx - 4, by - 30);
  ink.stroke();
  // plane from the right, descending
  const px = lerp(s.W * 0.9, s.cx + 170 * u, meet);
  const py = lerp(shoreY - 260, shoreY - 70, meet);
  ink.save();
  ink.translate(px, py);
  ink.rotate(lerp(-0.18, -0.04, meet));
  ink.scale(u, u);
  ink.lineWidth = 2.2 / u;
  ink.beginPath();
  ink.moveTo(-120, 0);
  ink.bezierCurveTo(-110, -14, 90, -14, 120, -4);
  ink.bezierCurveTo(128, 0, 128, 6, 118, 8);
  ink.lineTo(-110, 10);
  ink.closePath();
  ink.moveTo(-10, 2);
  ink.lineTo(-50, 60);
  ink.lineTo(-30, 60);
  ink.lineTo(30, 4);
  ink.moveTo(-100, -2);
  ink.lineTo(-120, -40);
  ink.lineTo(-104, -40);
  ink.lineTo(-84, -4);
  ink.stroke();
  ink.restore();
  ink.restore();
  annotate(hud, th, bx, by - 110 * u, bx - 70, by - 240 * u, 'SAIL · wind', seg(lb, 0.4, 1) * alpha, { size: 18, color: C.nightDim });
  annotate(hud, th, px, py - 10, px + 60, py - 110, 'WING · jet', seg(lb, 0.6, 1.2) * alpha, { size: 18, color: C.nightDim });
  annotate(hud, th, s.cx, shoreY - 12, s.cx + 10, shoreY - 150, 'same shore · different machine', seg(lb, 1.2, 1.8) * alpha, { size: 18, color: C.nightDim });
}

export function mask(F: F, lb: number, alpha: number) {
  const { s, c, ink, glow } = F;
  const t = c.t;
  // the growth waits behind the mask, brightening
  const lift = ease.inOutCubic(seg(lb, 4.5, 7));
  const behind = seg(lb, 2, 7);
  const xf = growthXf(s, 0.55 + lift * 0.5, 0, -20);
  drawGrowthLight(F, F.cache.growthA, 0.35 + 0.65 * behind, xf, 0.25 + behind * 0.8);
  const S = (s.portrait ? 0.8 : 1) * (1 + lift * 0.15);
  const mx = s.cx;
  const my = s.cy - 30 - lift * s.H * 0.35;
  const rot = lift * -0.25;
  ink.save();
  ink.globalAlpha = alpha * (1 - seg(lb, 6.2, 7));
  ink.translate(mx, my);
  ink.rotate(rot);
  ink.scale(S, S);
  // mask face: paper white with engraved hatching
  const face = new Path2D();
  face.moveTo(0, -210);
  face.bezierCurveTo(150, -210, 190, -80, 175, 30);
  face.bezierCurveTo(160, 150, 80, 230, 0, 240);
  face.bezierCurveTo(-80, 230, -160, 150, -175, 30);
  face.bezierCurveTo(-190, -80, -150, -210, 0, -210);
  ink.fillStyle = C.bone;
  ink.fill(face);
  ink.save();
  ink.clip(face);
  ink.strokeStyle = rgba(C.ink, 0.25);
  ink.lineWidth = 1;
  for (let i = -260; i < 260; i += 7) {
    ink.beginPath();
    ink.moveTo(i, -260);
    ink.lineTo(i + 180, 260);
    ink.stroke();
  }
  ink.restore();
  ink.strokeStyle = C.ink;
  ink.lineWidth = 2;
  ink.stroke(face);
  // smile (the friendly performance)
  ink.lineWidth = 5;
  ink.beginPath();
  ink.moveTo(-80, 90);
  ink.quadraticCurveTo(0, 170, 80, 90);
  ink.stroke();
  // eye holes (cut out: we draw night, then light shows through)
  const eyes = [
    [-70, -40],
    [70, -40],
  ];
  for (const [ex, ey] of eyes) {
    ink.beginPath();
    ink.ellipse(ex, ey, 42, 24, 0, 0, Math.PI * 2);
    ink.fillStyle = C.night;
    ink.fill();
    ink.lineWidth = 2;
    ink.stroke();
  }
  ink.restore();
  // light through the eyes
  const eyeGlow = seg(lb, 3.5, 5) * (1 - seg(lb, 6.2, 7)) * alpha;
  if (eyeGlow > 0) {
    for (const [ex, ey] of eyes) {
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      const gx = mx + (ex * cos - ey * sin) * S;
      const gy = my + (ex * sin + ey * cos) * S;
      const r = (26 + c.audio.kickP(t, 0.2) * 8) * S;
      const g = glow.createRadialGradient(gx, gy, 0, gx, gy, r * 2.4);
      g.addColorStop(0, rgba(C.cherenkovHot, eyeGlow));
      g.addColorStop(0.4, rgba(C.cherenkov, eyeGlow * 0.8));
      g.addColorStop(1, rgba(C.cherenkovDeep, 0));
      glow.fillStyle = g;
      glow.beginPath();
      glow.ellipse(gx, gy, r * 2.4, r * 1.6, rot, 0, Math.PI * 2);
      glow.fill();
    }
  }
  // riser into the final chorus
  const rise = seg(lb, 6, 7);
  F.s.P.bloom = 0.9 + rise * 0.8;
  F.s.P.exposure = 1 + rise * 0.15;
}

// ---------------------------------------------------------------------------
// OUTRO: bars 104-112

export function outro(F: F) {
  const { s, c, th, ink, glow, hud } = F;
  const t = c.t;
  const lb = c.rel('outro');
  F.s.P.paper = NIGHT;
  // embers: the growth, dimming
  const ember = 1 - seg(lb, 0, 5);
  if (ember > 0) {
    const xf = growthXf(s, 1.2, 0, 0);
    drawGrowthLight(F, F.cache.growthC, 1, xf, 0.35 * ember);
  }
  const lines = c.linesIn('outro');
  const size = s.portrait ? 54 : 64;
  const f: FontSpec = { family: 'Martian Mono', size, weight: 300 };
  const text = 'Nobody knows';
  const w = measure(ink, f, text);
  const x = s.cx - w / 2;
  lines.forEach((L, i) => {
    if (L.voice === 'robot') return;
    const shown = Math.floor(clamp((t - L.t0) / Math.max(0.1, L.t1 - L.t0)) * text.length);
    if (t < L.t0) return;
    const y = s.cy - 40 + i * size * 1.6;
    const fade = 1 - seg(lb, 6.5, 7.6);
    ink.save();
    ink.globalAlpha = fade;
    typewriter(ink, f, text, x, y, shown, { color: C.nightInk, seed: 20 + i, cursor: i === 1 && t < lines[2].t0, cursorBlink: c.phase < 0.5 ? 1 : 0 });
    ink.restore();
  });
  const mL = lines.find((l) => l.voice === 'robot');
  if (mL && t >= mL.t0) {
    const age = t - mL.t0;
    const y = s.cy - 40 + 2 * size * 1.6;
    const mw = measure(ink, f, 'm');
    const a = (1 - seg(lb, 7, 7.9)) * clamp(age * 4);
    glow.save();
    setFont(glow, f);
    glow.globalAlpha = a * (0.7 + 0.3 * decay(age, 0.4));
    glow.fillStyle = C.cherenkov;
    glow.fillText('m', s.cx - mw / 2, y);
    glow.restore();
  }
  // end card
  const card = seg(lb, 6.2, 7.2) * (1 - seg(lb, 7.6, 8));
  if (card > 0) {
    hud.save();
    hud.globalAlpha = card;
    hud.fillStyle = C.nightDim;
    const mono: FontSpec = { family: 'Martian Mono', size: 14, weight: 400, tracking: 0.16 };
    drawRun(hud, mono, 'IF ANYONE BUILDS IT, EVERYONE DIES · THE INTERACTIVE MUSICAL', s.cx, s.H * 0.86, { align: 'center' });
    drawRun(hud, mono, 'NO. 03 · GROWN, NOT CRAFTED · BOOK CH. 2', s.cx, s.H * 0.86 + 26, { align: 'center' });
    hud.restore();
  }
  F.s.P.fade = seg(lb, 7.4, 8);
  void th;
  void hash;
  void glyphs;
}
